import { pool, withTransaction, type Db } from '../../db/pool'
import { AppError } from '../../utils/AppError'
import { validationError } from '../../utils/validationError'
import { logAction } from '../audit/audit.repository'
import { queueTicketEmails } from '../notifications/notifications.repository'
import * as routesRepo from '../routes/routes.repository'
import * as stationsRepo from '../stations/stations.repository'
import { findMissingFares } from '../routes/routes.service'
import * as trainsRepo from '../trains/trains.repository'
import * as repo from './trips.repository'
import type { CancelTripDto, CreateTripsDto, ListTripsQuery, SearchQuery, UpdateScheduleDto } from './trips.schema'

// Сегодняшняя дата в часовом поясе маршрута: 'YYYY-MM-DD'
function todayIn(timezone: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date())
}

// Время 'HH:MM' в часовом поясе маршрута — для писем
function hhmm(date: Date | null, timezone: string) {
  return date ? new Intl.DateTimeFormat('ru-RU', { timeZone: timezone, hour: '2-digit', minute: '2-digit' }).format(date) : null
}

// Рейс целиком: данные + остановки
async function getTripDetails(id: number, db: Db = pool) {
  const trip = await repo.findAdminTrip(id, db)
  if (!trip) throw new AppError(404, 'NOT_FOUND')
  return { ...trip, stops: await repo.findStopsForTrip(id, db) }
}

export async function listTrips(q: ListTripsQuery) {
  const { items, total } = await repo.findTrips({ ...q, limit: q.limit, offset: (q.page - 1) * q.limit })
  return { items, page: q.page, total }
}

export function getTrip(id: number) {
  return getTripDetails(id)
}

// ===== Создание рейсов (алгоритм 10.1) =====

export async function createTrips(adminId: number, dto: CreateTripsDto) {
  return withTransaction(async (tx) => {
    // 1. Маршрут активен, остановки есть, поезд работает
    const route = await routesRepo.findRouteById(dto.routeId, tx)
    if (!route) throw validationError('routeId', 'Маршрут не найден')
    if (!route.isActive) throw validationError('routeId', 'Маршрут выключен')

    const train = await trainsRepo.findTrainById(route.trainId, tx)
    if (!train?.isActive) throw validationError('routeId', 'Поезд маршрута выключен')

    const stops = await routesRepo.findStops(route.id, tx)
    if (stops.length < 2) throw validationError('routeId', 'У маршрута меньше 2 остановок')

    // …и для всех пар остановок есть цены для каждого класса мест, который есть в поезде
    const classes = await routesRepo.findTrainSeatClasses(route.trainId, tx)
    if (classes.length === 0) throw validationError('routeId', 'У поезда нет включённых вагонов')
    const fares = await routesRepo.findFares(route.id, tx)
    const missing = findMissingFares(stops.length, fares, classes)
    if (missing.length) throw new AppError(400, 'FARES_MISSING', undefined, { missing })

    if (dto.dateFrom < todayIn(route.timezone)) throw validationError('dateFrom', 'Нельзя создавать рейсы в прошлом')

    // 2. Все даты из диапазона с подходящим днём недели (1 — Пн … 7 — Вс)
    const dates: string[] = []
    for (let d = new Date(`${dto.dateFrom}T00:00:00Z`); d <= new Date(`${dto.dateTo}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
      const weekday = d.getUTCDay() === 0 ? 7 : d.getUTCDay()
      if (dto.weekdays.includes(weekday)) dates.push(d.toISOString().slice(0, 10))
    }

    // 3–4. Рейсы (уже существующие даты пропускаются) + точное время остановок
    const tripIds = await repo.insertTrips(tx, route.id, route.trainId, dates)
    await repo.insertTripStops(tx, tripIds)

    const result = { created: tripIds.length, skipped: dates.length - tripIds.length }
    await logAction(tx, { userId: adminId, action: 'TRIPS_CREATED', entity: 'route', entityId: route.id, details: { ...dto, ...result } })
    return result
  })
}

// ===== Изменить время рейса (10.8) =====

export async function updateSchedule(adminId: number, tripId: number, dto: UpdateScheduleDto) {
  return withTransaction(async (tx) => {
    const trip = await repo.findAdminTrip(tripId, tx, true)
    if (!trip) throw new AppError(404, 'NOT_FOUND')
    if (trip.status === 'CANCELLED') throw new AppError(409, 'TRIP_CANCELLED')
    if (trip.departureAt && trip.departureAt <= new Date()) throw new AppError(409, 'ALREADY_DEPARTED')

    // Новое расписание = старое + то, что прислал админ
    const oldStops = await repo.findStopsForTrip(tripId, tx)
    const newStops = oldStops.map((s) => ({ ...s }))
    for (const change of dto.stops) {
      const stop = newStops.find((s) => s.stopOrder === change.stopOrder)
      if (!stop) throw validationError('stops', `Остановки ${change.stopOrder} нет в этом рейсе`)
      if (change.arrivalAt !== undefined) stop.arrivalAt = change.arrivalAt ? new Date(change.arrivalAt) : null
      if (change.departureAt !== undefined) stop.departureAt = change.departureAt ? new Date(change.departureAt) : null
    }

    // Проверяем расписание целиком: время идёт только вперёд
    newStops.forEach((s, i) => {
      const isFirst = i === 0
      const isLast = i === newStops.length - 1
      if (!isFirst && !s.arrivalAt) throw validationError('stops', `${s.stationName}: укажите прибытие`)
      if (!isLast && !s.departureAt) throw validationError('stops', `${s.stationName}: укажите отправление`)
      if (s.arrivalAt && s.departureAt && s.departureAt < s.arrivalAt) throw validationError('stops', `${s.stationName}: отправление раньше прибытия`)
      const prev = newStops[i - 1]
      if (prev?.departureAt && s.arrivalAt && s.arrivalAt <= prev.departureAt)
        throw validationError('stops', `${s.stationName}: прибытие раньше отправления с предыдущей станции`)
    })
    if (newStops[0].departureAt! <= new Date()) throw validationError('stops', 'Отправление не может быть в прошлом')

    // Есть проданные билеты — нужно явное подтверждение
    const tickets = await repo.findConfirmedTickets(tripId, tx)
    if (tickets.length && !dto.confirm) {
      throw new AppError(409, 'HAS_CONFIRMED_TICKETS', undefined, { count: tickets.length, needConfirm: true })
    }

    const changed = newStops.filter((s, i) => s.arrivalAt?.getTime() !== oldStops[i].arrivalAt?.getTime() || s.departureAt?.getTime() !== oldStops[i].departureAt?.getTime())
    for (const s of changed) await repo.updateTripStop(tx, tripId, s.stopOrder, s.arrivalAt, s.departureAt)
    if (changed.length) await repo.markScheduleChanged(tx, tripId)

    // Письма только тем, у кого поменялось время посадки или выхода. В письме — старое время
    const tz = trip.timezone
    const affected = tickets.filter((k) =>
      changed.some((s) => s.stopOrder === k.fromStopOrder || s.stopOrder === k.toStopOrder),
    )
    const extraByTicket = Object.fromEntries(
      affected.map((k) => [
        k.id,
        { oldDeparture: hhmm(oldStops[k.fromStopOrder].departureAt, tz), oldArrival: hhmm(oldStops[k.toStopOrder].arrivalAt, tz) },
      ]),
    )
    const emails = await queueTicketEmails(tx, 'SCHEDULE_CHANGED', affected.map((k) => k.id), { extraByTicket })

    await logAction(tx, {
      userId: adminId,
      action: 'TRIP_SCHEDULE_CHANGED',
      entity: 'trip',
      entityId: tripId,
      details: { stops: dto.stops, ticketsAffected: affected.length },
    })
    return { ...(await getTripDetails(tripId, tx)), emailsQueued: emails }
  })
}

// ===== Отменить рейс (10.8) =====

export async function cancelTrip(adminId: number, tripId: number, dto: CancelTripDto) {
  return withTransaction(async (tx) => {
    const trip = await repo.findAdminTrip(tripId, tx, true)
    if (!trip) throw new AppError(404, 'NOT_FOUND')
    if (trip.status === 'CANCELLED') throw new AppError(409, 'TRIP_CANCELLED')
    if (trip.departureAt && trip.departureAt <= new Date()) throw new AppError(409, 'ALREADY_DEPARTED')

    // Есть проданные билеты — нужно явное подтверждение
    if (trip.soldSeats > 0 && !dto.confirm) {
      throw new AppError(409, 'HAS_CONFIRMED_TICKETS', undefined, { count: trip.soldSeats, needConfirm: true })
    }

    await repo.setTripCancelled(tx, tripId, dto.reason)
    const cancelledIds = await repo.cancelTripTickets(tx, tripId)
    const emails = await queueTicketEmails(tx, 'TRIP_CANCELLED', cancelledIds, { reason: dto.reason })

    await logAction(tx, {
      userId: adminId,
      action: 'TRIP_CANCELLED',
      entity: 'trip',
      entityId: tripId,
      details: { reason: dto.reason, ticketsCancelled: cancelledIds.length },
    })
    return { ...(await getTripDetails(tripId, tx)), ticketsCancelled: cancelledIds.length, emailsQueued: emails }
  })
}

// ===== Для пассажира: поиск, рейс, карта мест (разделы 9.4, 10.2, 11) =====

// Поиск рейсов. SQL возвращает строку на «рейс + класс», здесь собираем по одной карточке на рейс
export async function searchTrips(q: SearchQuery) {
  // 1. Одинаковые станции — ошибка
  if (q.from === q.to) throw new AppError(400, 'SAME_STATIONS')

  // 2. Станции существуют и включены
  const stations = await stationsRepo.findByIds([q.from, q.to])
  if (stations.filter((s) => s.isActive).length !== 2) throw new AppError(404, 'STATION_NOT_FOUND')

  // 3–6. Рейсы + цены + свободные места + фильтры — в SQL
  const rows = await repo.searchTrips(q)

  // 7. Склеиваем строки одного рейса: список классов, цена «от», всего свободных мест
  const cards = new Map<number, ReturnType<typeof toCard>>()
  function toCard(r: repo.SearchRow) {
    return {
      tripId: r.tripId,
      trainNumber: r.trainNumber,
      from: { stationId: r.fromStationId, name: r.fromName, stopOrder: r.fromOrder, departureAt: r.departureAt, timezone: r.fromTimezone },
      to: { stationId: r.toStationId, name: r.toName, stopOrder: r.toOrder, arrivalAt: r.arrivalAt, timezone: r.toTimezone },
      durationMinutes: r.durationMin,
      minPrice: { amount: r.price, currency: r.currency },
      classes: [] as { seatClass: string; price: { amount: string; currency: string }; freeSeats: number }[],
      freeSeats: 0,
      hasSeats: false,
    }
  }
  for (const r of rows) {
    const card = cards.get(r.tripId) ?? toCard(r)
    card.classes.push({ seatClass: r.seatClass, price: { amount: r.price, currency: r.currency }, freeSeats: r.freeSeats })
    card.freeSeats += r.freeSeats
    card.hasSeats = card.freeSeats > 0
    if (Number(r.price) < Number(card.minPrice.amount)) card.minPrice = { amount: r.price, currency: r.currency }
    cards.set(r.tripId, card)
  }

  // 8. «Только со свободными местами»
  let items = [...cards.values()]
  if (q.onlyAvailable) items = items.filter((c) => c.hasSeats)

  // 9. Сортировка (по времени отправления — уже из SQL)
  if (q.sort === 'price') items.sort((a, b) => Number(a.minPrice.amount) - Number(b.minPrice.amount))
  if (q.sort === 'duration') items.sort((a, b) => a.durationMinutes - b.durationMinutes)

  return { items }
}

// Участок рейса: обе остановки есть и from раньше to — иначе 400 INVALID_JOURNEY
function checkJourney(stops: { stopOrder: number }[], from: number, to: number) {
  const ok = from < to && stops.some((s) => s.stopOrder === from) && stops.some((s) => s.stopOrder === to)
  if (!ok) throw new AppError(400, 'INVALID_JOURNEY')
}

// GET /api/trips/:id — рейс и его остановки (+ цены участка, если он передан)
export async function getPublicTrip(id: number, from?: number, to?: number) {
  const trip = await repo.findPublicTrip(id)
  if (!trip) throw new AppError(404, 'NOT_FOUND')

  const { routeId: _r, trainId: _t, ...publicTrip } = trip
  if (from === undefined && to === undefined) return { ...publicTrip, selected: null }

  checkJourney(trip.stops, from ?? -1, to ?? -1)
  const prices = await repo.findSegmentPrices(trip.routeId, from!, to!)
  return { ...publicTrip, selected: { from, to, prices } }
}

// GET /api/trips/:id/seats — карта мест на участке, сгруппированная по вагонам
export async function getSeatMap(id: number, from: number, to: number) {
  const trip = await repo.findPublicTrip(id)
  if (!trip) throw new AppError(404, 'NOT_FOUND')
  checkJourney(trip.stops, from, to)

  const prices = await repo.findSegmentPrices(trip.routeId, from, to)
  const rows = await repo.findSeatMap(id, trip.trainId, from, to)

  const carriages: {
    carriageNo: number
    seatClass: string
    price: { amount: string; currency: string } | null
    rowsCount: number
    layout: string
    seats: { seatId: number; label: string; row: number; letter: string; available: boolean }[]
  }[] = []
  for (const r of rows) {
    let carriage = carriages.find((c) => c.carriageNo === r.carriageNo)
    if (!carriage) {
      const price = prices.find((p) => p.seatClass === r.seatClass)
      carriage = {
        carriageNo: r.carriageNo,
        seatClass: r.seatClass,
        price: price ? { amount: price.amount, currency: price.currency } : null, // нет цены — класс не продаётся
        rowsCount: r.rowsCount,
        layout: r.layout,
        seats: [],
      }
      carriages.push(carriage)
    }
    carriage.seats.push({ seatId: r.seatId, label: r.label, row: r.row, letter: r.letter, available: r.available && !!carriage.price })
  }
  return { tripId: id, from, to, carriages }
}
