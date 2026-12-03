import { db, type Ticket } from '../../db/store'

// Только работа с данными. Сейчас — память, потом — PostgreSQL.

export function findByUser(userId: number): Ticket[] {
  return db.tickets.filter((t) => t.userId === userId)
}

// Чужой билет не находится — так пассажир не увидит чужие билеты
export function findByIdForUser(id: number, userId: number): Ticket | undefined {
  return db.tickets.find((t) => t.id === id && t.userId === userId)
}

export function findConfirmedForSeat(tripId: number, seatId: number): Ticket[] {
  return db.tickets.filter((t) => t.tripId === tripId && t.seatId === seatId && t.status === 'CONFIRMED')
}

export function existsByNumber(ticketNumber: string): boolean {
  return db.tickets.some((t) => t.ticketNumber === ticketNumber)
}

export function insertTicket(data: Omit<Ticket, 'id' | 'createdAt' | 'cancelledAt' | 'status'>): Ticket {
  const ticket: Ticket = {
    id: db.nextId.ticket++,
    status: 'CONFIRMED',
    createdAt: new Date(),
    cancelledAt: null,
    ...data,
  }
  db.tickets.push(ticket)
  return ticket
}
