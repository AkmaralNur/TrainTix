import { db, type Ticket } from '../../db/store'

// Только работа с данными. Сейчас — память, потом — PostgreSQL.

export function findByUser(userId: number): Ticket[] {
  return db.tickets.filter((t) => t.userId === userId)
}
