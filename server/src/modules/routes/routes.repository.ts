import { db, type SeatClass } from '../../db/store'

export function findFare(routeId: number, fromStopOrder: number, toStopOrder: number, seatClass: SeatClass) {
  return db.fares.find(
    (f) =>
      f.routeId === routeId &&
      f.fromStopOrder === fromStopOrder &&
      f.toStopOrder === toStopOrder &&
      f.seatClass === seatClass,
  )
}
