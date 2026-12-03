import { db } from '../../db/store'

// Место вместе с классом его вагона (класс места = класс вагона)
export function findSeatWithCarriage(seatId: number) {
  const seat = db.seats.find((s) => s.id === seatId)
  if (!seat) return undefined

  const carriage = db.carriages.find((c) => c.trainId === seat.trainId && c.carriageNo === seat.carriageNo)!
  return {
    ...seat,
    seatClass: carriage.seatClass,
    // место продаётся, только если включено и само место, и его вагон
    isActive: seat.isActive && carriage.isActive,
  }
}
