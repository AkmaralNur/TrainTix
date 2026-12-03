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
