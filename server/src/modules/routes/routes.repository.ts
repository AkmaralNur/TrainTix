import { pool, type Db } from '../../db/pool'
import type { SeatClass } from '../../db/types'

type Fare = { price: string; currency: string }

// Цена участка маршрута для класса места
export async function findFare(
  routeId: number,
  fromStopOrder: number,
  toStopOrder: number,
  seatClass: SeatClass,
  db: Db = pool,
) {
  const { rows } = await db.query<Fare>(
    `SELECT price, currency
       FROM fares
      WHERE route_id = $1 AND from_stop_order = $2 AND to_stop_order = $3 AND seat_class = $4`,
    [routeId, fromStopOrder, toStopOrder, seatClass],
  )
  return rows[0]
}

// ===== Для администратора =====

export type Route = {
  id: number
  trainId: number
  trainNumber: string
  name: string
  departureTime: string // '07:00'
  timezone: string
  isActive: boolean
}

export type RouteStop = {
  stopOrder: number
  stationId: number
  stationName: string
  arrivalOffsetMin: number | null
  departureOffsetMin: number | null
}

export type RouteFare = { from: number; to: number; seatClass: SeatClass; price: string; currency: string }

const ROUTE_SELECT = `
  SELECT r.id, r.train_id AS "trainId", tr.number AS "trainNumber", r.name,
         to_char(r.departure_time, 'HH24:MI') AS "departureTime", r.timezone, r.is_active AS "isActive"
    FROM routes r
    JOIN trains tr ON tr.id = r.train_id`

// Список маршрутов + станции по порядку и время в пути (прибытие на последнюю)
export async function findAllRoutes() {
  const { rows } = await pool.query<Route & { stations: string[]; durationMin: number | null }>(
    `SELECT r.id, r.train_id AS "trainId", tr.number AS "trainNumber", r.name,
            to_char(r.departure_time, 'HH24:MI') AS "departureTime", r.timezone, r.is_active AS "isActive",
            COALESCE((SELECT array_agg(s.name ORDER BY rs.stop_order)
                        FROM route_stops rs JOIN stations s ON s.id = rs.station_id
                       WHERE rs.route_id = r.id), '{}') AS stations,
            (SELECT MAX(rs.arrival_offset_min) FROM route_stops rs WHERE rs.route_id = r.id) AS "durationMin"
       FROM routes r
       JOIN trains tr ON tr.id = r.train_id
      ORDER BY r.name`,
  )
  return rows
}

export async function findRouteById(id: number, db: Db = pool) {
  const { rows } = await db.query<Route>(`${ROUTE_SELECT} WHERE r.id = $1`, [id])
  return rows[0]
}

export async function findStops(routeId: number, db: Db = pool) {
  const { rows } = await db.query<RouteStop>(
    `SELECT rs.stop_order AS "stopOrder", rs.station_id AS "stationId", s.name AS "stationName",
            rs.arrival_offset_min AS "arrivalOffsetMin", rs.departure_offset_min AS "departureOffsetMin"
       FROM route_stops rs
       JOIN stations s ON s.id = rs.station_id
      WHERE rs.route_id = $1
      ORDER BY rs.stop_order`,
    [routeId],
  )
  return rows
}

export async function findFares(routeId: number, db: Db = pool) {
  const { rows } = await db.query<RouteFare>(
    `SELECT from_stop_order AS "from", to_stop_order AS "to", seat_class AS "seatClass", price, currency
       FROM fares WHERE route_id = $1
      ORDER BY seat_class, from_stop_order, to_stop_order`,
    [routeId],
  )
  return rows
}

// Какие классы мест есть в поезде (по включённым вагонам) — для них нужны цены
export async function findTrainSeatClasses(trainId: number, db: Db = pool): Promise<SeatClass[]> {
  const { rows } = await db.query<{ seatClass: SeatClass }>(
    `SELECT DISTINCT seat_class AS "seatClass" FROM carriages WHERE train_id = $1 AND is_active ORDER BY 1`,
    [trainId],
  )
  return rows.map((r) => r.seatClass)
}

export async function insertRoute(
  db: Db,
  data: { trainId: number; name: string; departureTime: string; timezone: string },
): Promise<number> {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO routes (train_id, name, departure_time, timezone) VALUES ($1, $2, $3, $4) RETURNING id`,
    [data.trainId, data.name, data.departureTime, data.timezone],
  )
  return rows[0].id
}

export async function updateRoute(
  db: Db,
  id: number,
  data: { trainId?: number; name?: string; departureTime?: string; timezone?: string; isActive?: boolean },
) {
  const { rowCount } = await db.query(
    `UPDATE routes
        SET train_id       = COALESCE($2, train_id),
            name           = COALESCE($3, name),
            departure_time = COALESCE($4::time, departure_time),
            timezone       = COALESCE($5, timezone),
            is_active      = COALESCE($6, is_active)
      WHERE id = $1`,
    [id, data.trainId ?? null, data.name ?? null, data.departureTime ?? null, data.timezone ?? null, data.isActive ?? null],
  )
  return (rowCount ?? 0) > 0
}

// Заменить все остановки маршрута. unnest превращает массивы в строки таблицы,
// WITH ORDINALITY даёт номер элемента (1, 2, 3…) → stop_order = номер − 1
export async function replaceStops(
  db: Db,
  routeId: number,
  stops: { stationId: number; arrivalOffsetMin: number | null; departureOffsetMin: number | null }[],
) {
  await db.query('DELETE FROM route_stops WHERE route_id = $1', [routeId])
  await db.query(
    `INSERT INTO route_stops (route_id, station_id, stop_order, arrival_offset_min, departure_offset_min)
     SELECT $1, s.station_id, s.n - 1, s.arr, s.dep
       FROM unnest($2::bigint[], $3::int[], $4::int[]) WITH ORDINALITY AS s(station_id, arr, dep, n)`,
    [routeId, stops.map((s) => s.stationId), stops.map((s) => s.arrivalOffsetMin), stops.map((s) => s.departureOffsetMin)],
  )
}

// Заменить все цены маршрута
export async function replaceFares(
  db: Db,
  routeId: number,
  fares: { from: number; to: number; seatClass: SeatClass; price: string }[],
  currency: string,
) {
  await db.query('DELETE FROM fares WHERE route_id = $1', [routeId])
  if (fares.length === 0) return
  await db.query(
    `INSERT INTO fares (route_id, from_stop_order, to_stop_order, seat_class, price, currency)
     SELECT $1, f.from_order, f.to_order, f.seat_class::seat_class, f.price, $6
       FROM unnest($2::int[], $3::int[], $4::text[], $5::numeric[]) AS f(from_order, to_order, seat_class, price)`,
    [routeId, fares.map((f) => f.from), fares.map((f) => f.to), fares.map((f) => f.seatClass), fares.map((f) => f.price), currency],
  )
}
