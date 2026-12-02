import bcrypt from 'bcryptjs'

// ВРЕМЕННОЕ хранилище в памяти вместо PostgreSQL.
// Данные пропадают при перезапуске сервера. Когда подключим БД,
// поменяются только файлы *.repository.ts — сервисы и контроллеры останутся как есть.

export type Role = 'PASSENGER' | 'ADMIN'

export type User = {
  id: number
  name: string
  email: string
  passwordHash: string
  role: Role
  createdAt: Date
}

export type SeatClass = 'ECONOMY' | 'BUSINESS'
export type TicketStatus = 'CONFIRMED' | 'CANCELLED'

export type Ticket = {
  id: number
  ticketNumber: string
  userId: number
  status: TicketStatus
  trainNumber: string
  date: string // YYYY-MM-DD
  fromName: string
  toName: string
  departureAt: Date
  arrivalAt: Date
  carriageNo: number
  seatLabel: string
  seatClass: SeatClass
  priceAmount: string
  currency: string
  createdAt: Date
  cancelledAt: Date | null
}

export const db = {
  users: [] as User[],
  tickets: [] as Ticket[],
  nextUserId: 1,
  nextTicketId: 1,
}

type SeedTicket = Omit<Ticket, 'id' | 'userId' | 'currency' | 'createdAt' | 'cancelledAt'> & {
  cancelledAt?: Date
}

// Тестовые данные — те же, что на макетах фронтенда.
// Вход: anna@example.com / secret123
export function seed() {
  const anna: User = {
    id: db.nextUserId++,
    name: 'Anna Novak',
    email: 'anna@example.com',
    passwordHash: bcrypt.hashSync('secret123', 12),
    role: 'PASSENGER',
    createdAt: new Date('2026-11-15T10:00:00Z'),
  }
  db.users.push(anna)

  const tickets: SeedTicket[] = [
    { ticketNumber: 'TTX-7F3K9Q2M', status: 'CONFIRMED', trainNumber: 'T101', date: '2026-12-05', fromName: 'Prague', toName: 'Brno', departureAt: new Date('2026-12-05T06:00:00Z'), arrivalAt: new Date('2026-12-05T08:30:00Z'), carriageNo: 3, seatLabel: '3C', seatClass: 'ECONOMY', priceAmount: '19.00' },
    { ticketNumber: 'TTX-A2B4C6D8', status: 'CONFIRMED', trainNumber: 'T205', date: '2026-12-20', fromName: 'Brno', toName: 'Vienna', departureAt: new Date('2026-12-20T12:15:00Z'), arrivalAt: new Date('2026-12-20T13:45:00Z'), carriageNo: 1, seatLabel: '2A', seatClass: 'BUSINESS', priceAmount: '35.00' },
    { ticketNumber: 'TTX-Q9W8E7R6', status: 'CONFIRMED', trainNumber: 'T101', date: '2026-11-12', fromName: 'Prague', toName: 'Vienna', departureAt: new Date('2026-11-12T06:00:00Z'), arrivalAt: new Date('2026-11-12T10:00:00Z'), carriageNo: 2, seatLabel: '7B', seatClass: 'ECONOMY', priceAmount: '29.00' },
    { ticketNumber: 'TTX-Z1X2C3V4', status: 'CANCELLED', trainNumber: 'T310', date: '2026-12-28', fromName: 'Vienna', toName: 'Prague', departureAt: new Date('2026-12-28T15:00:00Z'), arrivalAt: new Date('2026-12-28T19:00:00Z'), carriageNo: 4, seatLabel: '1D', seatClass: 'ECONOMY', priceAmount: '29.00', cancelledAt: new Date('2026-11-29T12:00:00Z') },
  ]

  for (const t of tickets) {
    db.tickets.push({
      id: db.nextTicketId++,
      userId: anna.id,
      currency: 'EUR',
      createdAt: new Date('2026-11-10T09:00:00Z'),
      cancelledAt: null,
      ...t,
    })
  }
}
