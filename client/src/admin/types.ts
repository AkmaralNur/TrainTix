// Что присылает сервер на адреса /api/admin/... (раздел 9.6)

export type SeatClass = 'ECONOMY' | 'BUSINESS'

export type Station = {
  id: number
  code: string
  name: string
  city: string | null
  timezone: string
  isActive: boolean
}

export type TrainListItem = {
  id: number
  number: string
  name: string | null
  isActive: boolean
  carriagesCount: number
  seatsCount: number
}

export type Seat = { id: number; rowNo: number; seatLetter: string; seatLabel: string; isActive: boolean }

export type Carriage = {
  id: number
  trainId: number
  carriageNo: number
  seatClass: SeatClass
  rowsCount: number
  layout: string
  isActive: boolean
  seats: Seat[]
}

export type TrainDetails = { id: number; number: string; name: string | null; isActive: boolean; carriages: Carriage[] }

export type RouteListItem = {
  id: number
  trainId: number
  trainNumber: string
  name: string
  departureTime: string
  timezone: string
  isActive: boolean
  stations: string[]
  durationMin: number | null
}

export type RouteStop = {
  stopOrder?: number
  stationId: number
  stationName?: string
  arrivalOffsetMin: number | null
  departureOffsetMin: number | null
}

export type Fare = { from: number; to: number; seatClass: SeatClass; price: string; currency?: string }

export type RouteDetails = Omit<RouteListItem, 'stations' | 'durationMin'> & {
  stops: RouteStop[]
  fares: Fare[]
  missingFares: { from: number; to: number; seatClass: SeatClass }[]
}

export type Trip = {
  id: number
  routeId: number
  routeName: string
  trainNumber: string
  timezone: string
  serviceDate: string
  status: 'SCHEDULED' | 'CANCELLED'
  scheduleChanged: boolean
  cancelReason: string | null
  departureAt: string | null
  arrivalAt: string | null
  soldSeats: number
}

export type TripStop = { stopOrder: number; stationName: string; arrivalAt: string | null; departureAt: string | null }

export type TripDetails = Trip & { stops: TripStop[] }

export type Paged<T> = { items: T[]; page: number; total: number }

export type AdminTicket = {
  id: number
  ticketNumber: string
  status: 'CONFIRMED' | 'CANCELLED'
  passengerName: string
  userEmail: string
  tripId: number
  trainNumber: string
  date: string
  from: { name: string; departureAt: string }
  to: { name: string; arrivalAt: string }
  seat: { carriageNo: number; label: string; seatClass: SeatClass }
  price: { amount: string; currency: string }
  createdAt: string
  cancelledAt: string | null
  cancelledBy: string | null
}
