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
export async function findTripWithStops(tripId: number, db: Db = pool) {
  const tripResult = await db.query<TripRow>(
    `SELECT t.id,
            t.route_id AS "routeId",
            t.train_id AS "trainId",
            to_char(t.service_date, 'YYYY-MM-DD') AS "serviceDate",
            t.status,
            tr.number  AS "trainNumber"
       FROM trips t
       JOIN trains tr ON tr.id = t.train_id
      WHERE t.id = $1`,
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
