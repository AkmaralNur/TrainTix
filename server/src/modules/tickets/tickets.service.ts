import type { Ticket } from '../../db/store'
import { AppError } from '../../utils/AppError'
import { segmentsOverlap } from '../../utils/segments'
import { generateTicketNumber } from '../../utils/ticketNumber'
import * as usersRepo from '../auth/auth.repository'
import * as routesRepo from '../routes/routes.repository'
import * as trainsRepo from '../trains/trains.repository'
import * as tripsRepo from '../trips/trips.repository'
import * as repo from './tickets.repository'
import type { BookTicketDto, ListTicketsQuery } from './tickets.schema'

type DisplayStatus = 'UPCOMING' | 'COMPLETED' | 'CANCELLED'

// Время отправления/прибытия берём из расписания рейса (не копию),
// чтобы пассажир видел актуальное время, если расписание поменяли
function getTimes(t: Ticket) {
  const trip = tripsRepo.findTripWithStops(t.tripId)!
  const from = trip.stops.find((s) => s.stopOrder === t.fromStopOrder)!
  const to = trip.stops.find((s) => s.stopOrder === t.toStopOrder)!
  return { date: trip.serviceDate, departureAt: from.departureAt!, arrivalAt: to.arrivalAt! }
}

// Статус для пассажира (раздел 10.7): отменён / поезд уже ушёл / ещё впереди
function getDisplayStatus(t: Ticket, departureAt: Date, now: Date): DisplayStatus {
  if (t.status === 'CANCELLED') return 'CANCELLED'
  return departureAt <= now ? 'COMPLETED' : 'UPCOMING'
}

function toTicketDto(t: Ticket, now = new Date()) {
  const { date, departureAt, arrivalAt } = getTimes(t)
  const displayStatus = getDisplayStatus(t, departureAt, now)
  return {
    id: t.id,
    ticketNumber: t.ticketNumber,
    status: t.status,
    passengerName: t.passengerName,
    trainNumber: t.trainNumber,
    date,
    from: { name: t.fromStationName, departureAt: departureAt.toISOString() },
    to: { name: t.toStationName, arrivalAt: arrivalAt.toISOString() },
    seat: { carriageNo: t.carriageNo, label: t.seatLabel, seatClass: t.seatClass },
    price: { amount: t.price, currency: t.currency },
    displayStatus,
    canCancel: displayStatus === 'UPCOMING',
    createdAt: t.createdAt.toISOString(),
    cancelledAt: t.cancelledAt?.toISOString() ?? null,
  }
}

// ===== Получение =====

export function listMyTickets(userId: number, query: ListTicketsQuery) {
  const now = new Date()
  const q = query.q?.toLowerCase()

  let tickets = repo.findByUser(userId).map((t) => ({ t, departureAt: getTimes(t).departureAt }))

  if (query.status) {
    const wanted = query.status.toUpperCase() as DisplayStatus
    tickets = tickets.filter(({ t, departureAt }) => getDisplayStatus(t, departureAt, now) === wanted)
  }

  if (q) {
    tickets = tickets.filter(
      ({ t }) =>
        t.ticketNumber.toLowerCase().includes(q) ||
        t.fromStationName.toLowerCase().includes(q) ||
        t.toStationName.toLowerCase().includes(q),
    )
  }

  // Предстоящие — сначала ближайшие, остальные — сначала новые
  tickets.sort((a, b) =>
    query.status === 'upcoming'
      ? a.departureAt.getTime() - b.departureAt.getTime()
      : b.departureAt.getTime() - a.departureAt.getTime(),
  )

  const start = (query.page - 1) * query.limit
  return {
    items: tickets.slice(start, start + query.limit).map(({ t }) => toTicketDto(t, now)),
    page: query.page,
    total: tickets.length,
  }
}

export function getMyTicket(userId: number, ticketId: number) {
  const ticket = repo.findByIdForUser(ticketId, userId)
  if (!ticket) throw new AppError(404, 'NOT_FOUND') // чужой или несуществующий
  return toTicketDto(ticket)
}

// ===== Добавление (бронирование, раздел 10.4) =====

function newTicketNumber(): string {
  // Совпадение почти невозможно, но на всякий случай — до 3 попыток
  for (let i = 0; i < 3; i++) {
    const number = generateTicketNumber()
    if (!repo.existsByNumber(number)) return number
  }
  throw new AppError(500, 'INTERNAL_ERROR')
}

export function bookTicket(userId: number, dto: BookTicketDto) {
  // ВАЖНО: функция синхронная — между проверкой места и записью билета
  // нет await, поэтому два запроса не могут занять одно место одновременно.
  // С PostgreSQL эту защиту даст транзакция + правило EXCLUDE (раздел 14).

  // 1. Рейс
  const trip = tripsRepo.findTripWithStops(dto.tripId)
  if (!trip) throw new AppError(404, 'NOT_FOUND')
  if (trip.status === 'CANCELLED') throw new AppError(409, 'TRIP_CANCELLED')

  // 2. Участок
  const from = trip.stops.find((s) => s.stopOrder === dto.fromStopOrder)
  const to = trip.stops.find((s) => s.stopOrder === dto.toStopOrder)
  if (!from || !to || from.stopOrder >= to.stopOrder) throw new AppError(400, 'INVALID_JOURNEY')
  if (!from.departureAt || from.departureAt <= new Date()) throw new AppError(409, 'ALREADY_DEPARTED')

  // 3. Место (класс берём из вагона, а не из запроса)
  const seat = trainsRepo.findSeatWithCarriage(dto.seatId)
  if (!seat || seat.trainId !== trip.trainId || !seat.isActive) throw new AppError(404, 'NOT_FOUND')

  // 4. Цена считается только на сервере
  const fare = routesRepo.findFare(trip.routeId, from.stopOrder, to.stopOrder, seat.seatClass)
  if (!fare) throw new AppError(400, 'INVALID_JOURNEY')
  if (dto.expectedPrice && fare.price !== dto.expectedPrice) {
    throw new AppError(409, 'PRICE_CHANGED', undefined, { newPrice: fare.price })
  }

  // 5. Свободно ли место на этом участке (раздел 11)
  const taken = repo
    .findConfirmedForSeat(trip.id, seat.id)
    .some((t) => segmentsOverlap(from.stopOrder, to.stopOrder, t.fromStopOrder, t.toStopOrder))
  if (taken) throw new AppError(409, 'SEAT_UNAVAILABLE')

  // 6. Сохранить билет с копиями данных на момент покупки
  const user = usersRepo.findById(userId)
  if (!user) throw new AppError(401, 'UNAUTHENTICATED')

  const ticket = repo.insertTicket({
    ticketNumber: newTicketNumber(),
    userId,
    tripId: trip.id,
    seatId: seat.id,
    fromStopOrder: from.stopOrder,
    toStopOrder: to.stopOrder,
    price: fare.price,
    currency: fare.currency,
    passengerName: user.name,
    trainNumber: trip.trainNumber,
    carriageNo: seat.carriageNo,
    seatLabel: seat.seatLabel,
    seatClass: seat.seatClass,
    fromStationName: from.stationName,
    toStationName: to.stationName,
  })

  return toTicketDto(ticket)
}
