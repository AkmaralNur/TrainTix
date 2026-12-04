import { isPgError, PG_EXCLUSION_VIOLATION, withTransaction } from '../../db/pool'
import { AppError } from '../../utils/AppError'
import { generateTicketNumber } from '../../utils/ticketNumber'
import { logAction } from '../audit/audit.repository'
import * as usersRepo from '../auth/auth.repository'
import { queueTicketEmails } from '../notifications/notifications.repository'
import * as routesRepo from '../routes/routes.repository'
import * as trainsRepo from '../trains/trains.repository'
import * as tripsRepo from '../trips/trips.repository'
import * as repo from './tickets.repository'
import type { TicketView } from './tickets.repository'
import type { BookTicketDto, ListTicketsQuery } from './tickets.schema'

type DisplayStatus = 'UPCOMING' | 'COMPLETED' | 'CANCELLED'

// Статус для пассажира (раздел 10.7): отменён / поезд уже ушёл / ещё впереди
function getDisplayStatus(t: TicketView, now: Date): DisplayStatus {
  if (t.status === 'CANCELLED') return 'CANCELLED'
  return t.departureAt <= now ? 'COMPLETED' : 'UPCOMING'
}

// Билет в формате ответа API (раздел 9.5)
function toTicketDto(t: TicketView, now = new Date()) {
  const displayStatus = getDisplayStatus(t, now)
  return {
    id: t.id,
    ticketNumber: t.ticketNumber,
    status: t.status,
    passengerName: t.passengerName,
    trainNumber: t.trainNumber,
    date: t.serviceDate,
    from: { name: t.fromStationName, departureAt: t.departureAt.toISOString(), timezone: t.fromTimezone },
    to: { name: t.toStationName, arrivalAt: t.arrivalAt.toISOString(), timezone: t.toTimezone },
    seat: { carriageNo: t.carriageNo, label: t.seatLabel, seatClass: t.seatClass },
    price: { amount: t.price, currency: t.currency },
    displayStatus,
    canCancel: displayStatus === 'UPCOMING',
    createdAt: t.createdAt.toISOString(),
    cancelledAt: t.cancelledAt?.toISOString() ?? null,
    cancelledBy: t.cancelledBy, // PASSENGER — отменил сам, ADMIN — отменили рейс
    cancelReason: t.cancelledBy === 'ADMIN' ? t.tripCancelReason : null,
    scheduleChanged: t.scheduleChanged, // «Расписание изменено» (раздел 10.8)
  }
}

// ===== Получение =====

export async function listMyTickets(userId: number, query: ListTicketsQuery) {
  const { items, total } = await repo.findByUser(userId, {
    status: query.status,
    q: query.q || undefined,
    limit: query.limit,
    offset: (query.page - 1) * query.limit,
  })
  const now = new Date()
  return { items: items.map((t) => toTicketDto(t, now)), page: query.page, total }
}

export async function getMyTicket(userId: number, ticketId: number) {
  const ticket = await repo.findByIdForUser(ticketId, userId)
  if (!ticket) throw new AppError(404, 'NOT_FOUND') // чужой или несуществующий
  return toTicketDto(ticket)
}

// ===== Добавление (бронирование, раздел 10.4) =====

export async function bookTicket(userId: number, dto: BookTicketDto) {
  try {
    // Всё бронирование — одна транзакция: если на любом шаге ошибка, в базе ничего не меняется
    return await withTransaction(async (tx) => {
      // 1. Рейс
      const trip = await tripsRepo.findTripWithStops(dto.tripId, tx, true)
      if (!trip) throw new AppError(404, 'NOT_FOUND')
      if (trip.status === 'CANCELLED') throw new AppError(409, 'TRIP_CANCELLED')

      // 2. Участок
      const from = trip.stops.find((s) => s.stopOrder === dto.fromStopOrder)
      const to = trip.stops.find((s) => s.stopOrder === dto.toStopOrder)
      if (!from || !to || from.stopOrder >= to.stopOrder) throw new AppError(400, 'INVALID_JOURNEY')
      if (!from.departureAt || from.departureAt <= new Date()) throw new AppError(409, 'ALREADY_DEPARTED')

      // 3. Место (класс берём из вагона, а не из запроса)
      const seat = await trainsRepo.findSeatWithCarriage(dto.seatId, tx)
      if (!seat || seat.trainId !== trip.trainId || !seat.isActive) throw new AppError(404, 'NOT_FOUND')

      // 4. Цена считается только на сервере
      const fare = await routesRepo.findFare(trip.routeId, from.stopOrder, to.stopOrder, seat.seatClass, tx)
      if (!fare) throw new AppError(400, 'INVALID_JOURNEY')
      if (dto.expectedPrice && fare.price !== dto.expectedPrice) {
        throw new AppError(409, 'PRICE_CHANGED', undefined, { newPrice: fare.price })
      }

      // 5. Пассажир (имя копируем в билет)
      const user = await usersRepo.findById(userId)
      if (!user) throw new AppError(401, 'UNAUTHENTICATED')

      // 6. Номер билета. Совпадение почти невозможно, но на всякий случай — до 3 попыток
      let ticketNumber = generateTicketNumber()
      for (let i = 0; i < 3 && (await repo.existsByNumber(ticketNumber, tx)); i++) {
        ticketNumber = generateTicketNumber()
      }

      // 7. Сохранить билет с копиями данных на момент покупки.
      // Свободно ли место, проверяет САМА БАЗА правилом no_double_booking (раздел 14):
      // если участок пересекается с другим подтверждённым билетом — INSERT упадёт с кодом 23P01.
      const id = await repo.insertTicket(
        {
          ticketNumber,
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
        },
        tx,
      )

      // 8. В той же транзакции: запись в журнал и письмо «Бронирование подтверждено» в очередь
      // (разделы 15.5 и 10.11). Если что-то не сохранится — не будет ни билета, ни письма
      await logAction(tx, {
        userId,
        action: 'TICKET_BOOKED',
        entity: 'ticket',
        entityId: id,
        details: { tripId: trip.id, carriageNo: seat.carriageNo, seat: seat.seatLabel, from: from.stopOrder, to: to.stopOrder },
      })
      await queueTicketEmails(tx, 'BOOKING_CONFIRMED', [id])

      const ticket = await repo.findByIdForUser(id, userId, tx)
      return toTicketDto(ticket!)
    })
  } catch (err) {
    // Место уже занято на пересекающемся участке
    if (isPgError(err, PG_EXCLUSION_VIOLATION)) throw new AppError(409, 'SEAT_UNAVAILABLE')
    throw err
  }
}

// ===== Отмена билета пассажиром (раздел 10.5) =====

export async function cancelMyTicket(userId: number, ticketId: number) {
  return withTransaction(async (tx) => {
    const cancelled = await repo.cancelForUser(tx, ticketId, userId)

    if (!cancelled) {
      // Ничего не отменилось — выясняем почему, чтобы вернуть понятную ошибку
      const ticket = await repo.findByIdForUser(ticketId, userId, tx)
      if (!ticket) throw new AppError(404, 'NOT_FOUND') // нет или чужой
      if (ticket.status === 'CANCELLED') throw new AppError(409, 'ALREADY_CANCELLED')
      throw new AppError(409, 'ALREADY_DEPARTED') // поезд уже ушёл со станции посадки
    }

    // В той же транзакции: запись в журнал и письмо «Билет отменён» в очередь.
    // Место освобождается само: правило EXCLUDE учитывает только CONFIRMED билеты
    await logAction(tx, { userId, action: 'TICKET_CANCELLED', entity: 'ticket', entityId: ticketId, details: { by: 'PASSENGER' } })
    await queueTicketEmails(tx, 'TICKET_CANCELLED', [ticketId])

    const ticket = await repo.findByIdForUser(ticketId, userId, tx)
    return toTicketDto(ticket!)
  })
}
