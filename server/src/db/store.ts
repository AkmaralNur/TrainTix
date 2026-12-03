// ВРЕМЕННОЕ хранилище в памяти вместо PostgreSQL.
// Таблицы повторяют раздел 8 технического дизайна.
// Данные пропадают при перезапуске сервера. Когда подключим БД,
// поменяются только файлы *.repository.ts — сервисы и контроллеры останутся как есть.

export type Role = 'PASSENGER' | 'ADMIN'
export type SeatClass = 'ECONOMY' | 'BUSINESS'
export type TicketStatus = 'CONFIRMED' | 'CANCELLED'
export type TripStatus = 'SCHEDULED' | 'CANCELLED'

export type User = {
  id: number
  name: string
  email: string
  passwordHash: string
  role: Role
  createdAt: Date
}

export type Station = { id: number; name: string }

export type Train = { id: number; trainNumber: string }

export type Carriage = {
  id: number
  trainId: number
  carriageNo: number
  seatClass: SeatClass
  rowsCount: number
  layout: string // 'AB_CD' — буквы мест и _ для прохода
  isActive: boolean
}

export type Seat = {
  id: number
  trainId: number
  carriageNo: number
  rowNo: number
  seatLetter: string
  seatLabel: string // '12A'
  isActive: boolean
}

export type Route = {
  id: number
  trainId: number
  name: string
  departureTime: string // '07:00' — местное время первой станции
  utcOffsetMin: number // смещение часового пояса (зимой Европа = +60)
}

export type RouteStop = {
  routeId: number
  stationId: number
  stopOrder: number
  arrivalOffsetMin: number | null // у первой остановки — null
  departureOffsetMin: number | null // у последней — null
}

export type Fare = {
  routeId: number
  fromStopOrder: number
  toStopOrder: number
  seatClass: SeatClass
  price: string // '19.00'
  currency: string
}

export type Trip = {
  id: number
  routeId: number
  trainId: number
  serviceDate: string // YYYY-MM-DD
  status: TripStatus
}

export type TripStop = {
  tripId: number
  stopOrder: number
  stationId: number
  arrivalAt: Date | null
  departureAt: Date | null
}

export type Ticket = {
  id: number
  ticketNumber: string
  userId: number
  tripId: number
  seatId: number
  fromStopOrder: number
  toStopOrder: number
  price: string
  currency: string
  status: TicketStatus
  // Копии на момент покупки (см. раздел 8 «Зачем копии?»)
  passengerName: string
  trainNumber: string
  carriageNo: number
  seatLabel: string
  seatClass: SeatClass
  fromStationName: string
  toStationName: string
  createdAt: Date
  cancelledAt: Date | null
}

export const db = {
  users: [] as User[],
  stations: [] as Station[],
  trains: [] as Train[],
  carriages: [] as Carriage[],
  seats: [] as Seat[],
  routes: [] as Route[],
  routeStops: [] as RouteStop[],
  fares: [] as Fare[],
  trips: [] as Trip[],
  tripStops: [] as TripStop[],
  tickets: [] as Ticket[],
  nextId: {
    user: 1,
    station: 1,
    train: 1,
    carriage: 1,
    seat: 1,
    route: 1,
    trip: 1,
    ticket: 1,
  },
}
