import { pool, type Db } from '../../db/pool'
import type { TripStatus } from '../../db/types'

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
