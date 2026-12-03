import { db } from '../../db/store'

export type TripStopView = {
  stopOrder: number
  stationName: string
  arrivalAt: Date | null
  departureAt: Date | null
}

// Рейс вместе с номером поезда и расписанием по остановкам
export function findTripWithStops(tripId: number) {
  const trip = db.trips.find((t) => t.id === tripId)
  if (!trip) return undefined

  const train = db.trains.find((t) => t.id === trip.trainId)!
  const stops: TripStopView[] = db.tripStops
    .filter((s) => s.tripId === tripId)
    .sort((a, b) => a.stopOrder - b.stopOrder)
    .map((s) => ({
      stopOrder: s.stopOrder,
      stationName: db.stations.find((st) => st.id === s.stationId)!.name,
      arrivalAt: s.arrivalAt,
      departureAt: s.departureAt,
    }))

  return { ...trip, trainNumber: train.trainNumber, stops }
}

export type TripWithStops = NonNullable<ReturnType<typeof findTripWithStops>>
