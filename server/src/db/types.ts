// Типы строк из таблиц PostgreSQL (раздел 8 технического дизайна).
// В базе колонки называются через подчёркивание (password_hash),
// а в коде — camelCase (passwordHash). Перевод делаем в SQL через AS "passwordHash".

export type Role = 'PASSENGER' | 'ADMIN'
export type SeatClass = 'ECONOMY' | 'BUSINESS'
export type TicketStatus = 'CONFIRMED' | 'CANCELLED'
export type TripStatus = 'SCHEDULED' | 'CANCELLED'

// Таблица users
export type User = {
  id: number
  name: string
  email: string
  passwordHash: string
  role: Role
  createdAt: Date
}

// Таблица tickets
export type Ticket = {
  id: number
  ticketNumber: string
  userId: number
  tripId: number
  seatId: number
  fromStopOrder: number
  toStopOrder: number
  price: string // NUMERIC приходит из базы строкой '19.00' — без ошибок округления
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
