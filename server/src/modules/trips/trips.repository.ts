import { pool, type Db } from '../../db/pool'
import type { SeatClass, TripStatus } from '../../db/types'

export type TripStopView = {
  stopOrder: number
  stationName: string
  arrivalAt: Date | null
  departureAt: Date | null
}

type TripRow = {
  id: number
  routeId: number
  trainId: number
  serviceDate: string // 'YYYY-MM-DD'
  status: TripStatus
  trainNumber: string
}

// Рейс вместе с номером поезда и расписанием по остановкам.
// db — пул или соединение с открытой транзакцией (при бронировании).
// lock = true — заблокировать строку рейса до конца транзакции (FOR SHARE):
// пока идёт бронирование, админ не сможет одновременно отменить этот рейс.
export async function findTripWithStops(tripId: number, db: Db = pool, lock = false) {
  const tripResult = await db.query<TripRow>(
    `SELECT t.id,
            t.route_id AS "routeId",
            t.train_id AS "trainId",
            to_char(t.service_date, 'YYYY-MM-DD') AS "serviceDate",
            t.status,
            tr.number  AS "trainNumber"
       FROM trips t
       JOIN trains tr ON tr.id = t.train_id
      WHERE t.id = $1
      ${lock ? 'FOR SHARE OF t' : ''}`,
    [tripId],
  )
  const trip = tripResult.rows[0]
  if (!trip) return undefined

  const stopsResult = await db.query<TripStopView>(
    `SELECT ts.stop_order   AS "stopOrder",
            s.name          AS "stationName",
            ts.arrival_at   AS "arrivalAt",
            ts.departure_at AS "departureAt"
       FROM trip_stops ts
       JOIN stations s ON s.id = ts.station_id
      WHERE ts.trip_id = $1
      ORDER BY ts.stop_order`,
    [tripId],
  )

  return { ...trip, stops: stopsResult.rows }
}

export type TripWithStops = NonNullable<Awaited<ReturnType<typeof findTripWithStops>>>

// ===== Для администратора =====

export type AdminTrip = {
  id: number
  routeId: number
  routeName: string
  trainNumber: string
  timezone: string
  serviceDate: string
  status: TripStatus
  scheduleChanged: boolean
  cancelReason: string | null
  departureAt: Date | null // отправление с первой станции
  arrivalAt: Date | null // прибытие на последнюю
  soldSeats: number // подтверждённых билетов
}

const ADMIN_TRIP_SELECT = `
  SELECT t.id, t.route_id AS "routeId", r.name AS "routeName", tr.number AS "trainNumber", r.timezone,
         to_char(t.service_date, 'YYYY-MM-DD') AS "serviceDate", t.status,
         t.schedule_changed AS "scheduleChanged", t.cancel_reason AS "cancelReason",
         (SELECT departure_at FROM trip_stops WHERE trip_id = t.id ORDER BY stop_order ASC  LIMIT 1) AS "departureAt",
         (SELECT arrival_at   FROM trip_stops WHERE trip_id = t.id ORDER BY stop_order DESC LIMIT 1) AS "arrivalAt",
         (SELECT COUNT(*) FROM tickets k WHERE k.trip_id = t.id AND k.status = 'CONFIRMED')::int AS "soldSeats"
    FROM trips t
    JOIN routes r  ON r.id = t.route_id
    JOIN trains tr ON tr.id = t.train_id`

// Список рейсов с фильтрами. WHERE собираем только из переданных фильтров (раздел 10.13)
export async function findTrips(f: {
  routeId?: number
  status?: TripStatus
  dateFrom?: string
  dateTo?: string
  limit: number
  offset: number
}) {
  const where: string[] = []
  const params: unknown[] = []
  const add = (sql: string, value: unknown) => {
    params.push(value)
    where.push(sql.replace('?', `$${params.length}`))
  }
  if (f.routeId) add('t.route_id = ?', f.routeId)
  if (f.status) add('t.status = ?', f.status)
  if (f.dateFrom) add('t.service_date >= ?', f.dateFrom)
  if (f.dateTo) add('t.service_date <= ?', f.dateTo)

  params.push(f.limit, f.offset)
  const { rows } = await pool.query<AdminTrip & { total: number }>(
    `SELECT * , COUNT(*) OVER () AS total FROM (${ADMIN_TRIP_SELECT}
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}) AS x
      ORDER BY "serviceDate", "departureAt"
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  )
  return { items: rows.map(({ total: _t, ...trip }) => trip), total: rows[0]?.total ?? 0 }
}

// lock = true — FOR UPDATE: строка рейса заблокирована до конца транзакции,
// поэтому два админа не отменят/не изменят один рейс одновременно, а бронь подождёт
export async function findAdminTrip(id: number, db: Db = pool, lock = false) {
  const { rows } = await db.query<AdminTrip>(
    `${ADMIN_TRIP_SELECT} WHERE t.id = $1 ${lock ? 'FOR UPDATE OF t' : ''}`,
    [id],
  )
  return rows[0]
}

export type TripStopRow = { stopOrder: number; stationName: string; arrivalAt: Date | null; departureAt: Date | null }

export async function findStopsForTrip(tripId: number, db: Db = pool) {
  const { rows } = await db.query<TripStopRow>(
    `SELECT ts.stop_order AS "stopOrder", s.name AS "stationName",
            ts.arrival_at AS "arrivalAt", ts.departure_at AS "departureAt"
       FROM trip_stops ts JOIN stations s ON s.id = ts.station_id
      WHERE ts.trip_id = $1 ORDER BY ts.stop_order`,
    [tripId],
  )
  return rows
}

// Алгоритм 10.1, шаг 2: рейс на каждую дату. Если рейс на эту дату уже есть —
// UNIQUE (route_id, service_date) не даст вставить второй, ON CONFLICT DO NOTHING его просто пропустит
export async function insertTrips(db: Db, routeId: number, trainId: number, dates: string[]): Promise<number[]> {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO trips (route_id, train_id, service_date)
     SELECT $1, $2, d FROM unnest($3::date[]) AS d
     ON CONFLICT (route_id, service_date) DO NOTHING
     RETURNING id`,
    [routeId, trainId, dates],
  )
  return rows.map((r) => r.id)
}

// Алгоритм 10.1, шаги 3–4: точное время остановок каждого нового рейса.
// (дата + время отправления) AT TIME ZONE пояс маршрута → момент в UTC,
// потом + минуты остановки. Летнее/зимнее время база учитывает сама.
export async function insertTripStops(db: Db, tripIds: number[]) {
  if (tripIds.length === 0) return
  await db.query(
    `INSERT INTO trip_stops (trip_id, stop_order, station_id, arrival_at, departure_at)
     SELECT t.id, rs.stop_order, rs.station_id,
            ((t.service_date + r.departure_time) AT TIME ZONE r.timezone) + make_interval(mins => rs.arrival_offset_min),
            ((t.service_date + r.departure_time) AT TIME ZONE r.timezone) + make_interval(mins => rs.departure_offset_min)
       FROM trips t
       JOIN routes r       ON r.id = t.route_id
       JOIN route_stops rs ON rs.route_id = r.id
      WHERE t.id = ANY($1::bigint[])`,
    [tripIds],
  )
}

export async function updateTripStop(db: Db, tripId: number, stopOrder: number, arrivalAt: Date | null, departureAt: Date | null) {
  await db.query(
    `UPDATE trip_stops SET arrival_at = $3, departure_at = $4 WHERE trip_id = $1 AND stop_order = $2`,
    [tripId, stopOrder, arrivalAt, departureAt],
  )
}

export async function markScheduleChanged(db: Db, tripId: number) {
  await db.query('UPDATE trips SET schedule_changed = true WHERE id = $1', [tripId])
}

export async function findConfirmedTickets(tripId: number, db: Db = pool) {
  const { rows } = await db.query<{ id: number; fromStopOrder: number; toStopOrder: number }>(
    `SELECT id, from_stop_order AS "fromStopOrder", to_stop_order AS "toStopOrder"
       FROM tickets WHERE trip_id = $1 AND status = 'CONFIRMED'`,
    [tripId],
  )
  return rows
}

export async function setTripCancelled(db: Db, tripId: number, reason: string) {
  await db.query(`UPDATE trips SET status = 'CANCELLED', cancel_reason = $2 WHERE id = $1`, [tripId, reason])
}

// Все подтверждённые билеты рейса → CANCELLED (отменил админ)
export async function cancelTripTickets(db: Db, tripId: number): Promise<number[]> {
  const { rows } = await db.query<{ id: number }>(
    `UPDATE tickets
        SET status = 'CANCELLED', cancelled_at = now(), cancelled_by = 'ADMIN'
      WHERE trip_id = $1 AND status = 'CONFIRMED'
      RETURNING id`,
    [tripId],
  )
  return rows.map((r) => r.id)
}

// ===== Для пассажира: поиск, рейс, карта мест =====

export type SearchRow = {
  tripId: number
  trainNumber: string
  fromStationId: number
  fromName: string
  fromTimezone: string
  fromOrder: number
  toStationId: number
  toName: string
  toTimezone: string
  toOrder: number
  departureAt: Date
  arrivalAt: Date
  durationMin: number
  seatClass: SeatClass
  price: string
  currency: string
  freeSeats: number
}

// Алгоритм 10.2: одна строка на «рейс + класс мест».
// Рейс подходит, если в его расписании есть обе станции и from раньше to (правильное направление),
// поезд уходит со станции from в нужную дату (по МЕСТНОМУ времени станции) и ещё не ушёл.
// Свободные места класса — места, на которые НЕТ подтверждённого билета с пересекающимся участком (алгоритм 11).
// Необязательные фильтры: если параметр NULL — условие всегда верно.
export async function searchTrips(q: {
  from: number
  to: number
  date: string
  seatClass?: SeatClass
  maxPrice?: number
  departAfter?: string
  departBefore?: string
}) {
  const { rows } = await pool.query<SearchRow>(
    `SELECT t.id AS "tripId", tr.number AS "trainNumber",
            sf.id AS "fromStationId", sf.name AS "fromName", sf.timezone AS "fromTimezone", fs.stop_order AS "fromOrder",
            st.id AS "toStationId",   st.name AS "toName",   st.timezone AS "toTimezone",   ts.stop_order AS "toOrder",
            fs.departure_at AS "departureAt", ts.arrival_at AS "arrivalAt",
            (EXTRACT(EPOCH FROM (ts.arrival_at - fs.departure_at)) / 60)::int AS "durationMin",
            f.seat_class AS "seatClass", f.price, f.currency,
            (SELECT COUNT(*) FROM seats s
               JOIN carriages c ON c.train_id = s.train_id AND c.carriage_no = s.carriage_no
              WHERE s.train_id = t.train_id AND s.is_active AND c.is_active
                AND c.seat_class = f.seat_class
                AND NOT EXISTS (
                  SELECT 1 FROM tickets k
                   WHERE k.trip_id = t.id AND k.seat_id = s.id AND k.status = 'CONFIRMED'
                     AND k.from_stop_order < ts.stop_order      -- пересечение участков:
                     AND fs.stop_order < k.to_stop_order)       -- A.from < B.to И B.from < A.to
            )::int AS "freeSeats"
       FROM trips t
       JOIN trains tr     ON tr.id = t.train_id
       JOIN trip_stops fs ON fs.trip_id = t.id AND fs.station_id = $1   -- откуда
       JOIN trip_stops ts ON ts.trip_id = t.id AND ts.station_id = $2   -- куда
       JOIN stations sf   ON sf.id = fs.station_id
       JOIN stations st   ON st.id = ts.station_id
       JOIN fares f       ON f.route_id = t.route_id
                         AND f.from_stop_order = fs.stop_order
                         AND f.to_stop_order   = ts.stop_order
      WHERE t.status = 'SCHEDULED'
        AND fs.stop_order < ts.stop_order                                -- правильное направление
        AND (fs.departure_at AT TIME ZONE sf.timezone)::date = $3::date  -- дата по местному времени
        AND fs.departure_at > now()                                      -- ещё не ушёл
        AND ($4::seat_class IS NULL OR f.seat_class = $4)                -- класс
        AND ($5::numeric    IS NULL OR f.price <= $5)                    -- макс. цена
        AND ($6::time IS NULL OR (fs.departure_at AT TIME ZONE sf.timezone)::time >= $6)  -- не раньше
        AND ($7::time IS NULL OR (fs.departure_at AT TIME ZONE sf.timezone)::time <= $7)  -- не позже
        -- в поезде есть включённый вагон этого класса
        AND EXISTS (SELECT 1 FROM carriages c WHERE c.train_id = t.train_id AND c.is_active AND c.seat_class = f.seat_class)
      ORDER BY fs.departure_at, f.seat_class`,
    [q.from, q.to, q.date, q.seatClass ?? null, q.maxPrice ?? null, q.departAfter ?? null, q.departBefore ?? null],
  )
  return rows
}

export type PublicTripStop = {
  stopOrder: number
  stationId: number
  name: string
  timezone: string
  arrivalAt: Date | null
  departureAt: Date | null
}

// Рейс для страницы выбора места: поезд, дата, статус и все остановки
export async function findPublicTrip(id: number) {
  const trip = await pool.query<{
    tripId: number
    routeId: number
    trainId: number
    trainNumber: string
    date: string
    status: TripStatus
    scheduleChanged: boolean
    cancelReason: string | null
  }>(
    `SELECT t.id AS "tripId", t.route_id AS "routeId", t.train_id AS "trainId", tr.number AS "trainNumber",
            to_char(t.service_date, 'YYYY-MM-DD') AS date, t.status,
            t.schedule_changed AS "scheduleChanged", t.cancel_reason AS "cancelReason"
       FROM trips t JOIN trains tr ON tr.id = t.train_id
      WHERE t.id = $1`,
    [id],
  )
  if (!trip.rows[0]) return undefined
  const stops = await pool.query<PublicTripStop>(
    `SELECT ts.stop_order AS "stopOrder", s.id AS "stationId", s.name, s.timezone,
            ts.arrival_at AS "arrivalAt", ts.departure_at AS "departureAt"
       FROM trip_stops ts JOIN stations s ON s.id = ts.station_id
      WHERE ts.trip_id = $1 ORDER BY ts.stop_order`,
    [id],
  )
  return { ...trip.rows[0], stops: stops.rows }
}

// Цены участка по классам
export async function findSegmentPrices(routeId: number, from: number, to: number) {
  const { rows } = await pool.query<{ seatClass: SeatClass; amount: string; currency: string }>(
    `SELECT seat_class AS "seatClass", price AS amount, currency
       FROM fares WHERE route_id = $1 AND from_stop_order = $2 AND to_stop_order = $3
      ORDER BY seat_class`,
    [routeId, from, to],
  )
  return rows
}

export type SeatMapRow = {
  carriageNo: number
  seatClass: SeatClass
  rowsCount: number
  layout: string
  seatId: number
  label: string
  row: number
  letter: string
  available: boolean
}

// Алгоритм 11.4: все места включённых вагонов + свободно ли место на участке [from, to).
// Занято, если есть подтверждённый билет на это место этого рейса с пересекающимся участком.
// Выключенное место показываем как недоступное — чтобы схема вагона была целой
export async function findSeatMap(tripId: number, trainId: number, from: number, to: number) {
  const { rows } = await pool.query<SeatMapRow>(
    `SELECT c.carriage_no AS "carriageNo", c.seat_class AS "seatClass", c.rows_count AS "rowsCount", c.layout,
            s.id AS "seatId", s.seat_label AS label, s.row_no AS row, s.seat_letter AS letter,
            (s.is_active AND NOT EXISTS (
               SELECT 1 FROM tickets k
                WHERE k.trip_id = $1 AND k.seat_id = s.id AND k.status = 'CONFIRMED'
                  AND k.from_stop_order < $4 AND $3 < k.to_stop_order
            )) AS available
       FROM seats s
       JOIN carriages c ON c.train_id = s.train_id AND c.carriage_no = s.carriage_no
      WHERE s.train_id = $2 AND c.is_active
      ORDER BY c.carriage_no, s.row_no, s.seat_letter`,
    [tripId, trainId, from, to],
  )
  return rows
}
