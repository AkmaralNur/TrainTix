import { db, type User } from '../../db/store'

// Только работа с данными. Сейчас — память, потом — PostgreSQL.

export function findByEmail(email: string): User | undefined {
  return db.users.find((u) => u.email === email)
}

export function findById(id: number): User | undefined {
  return db.users.find((u) => u.id === id)
}

export function insertUser(data: Pick<User, 'name' | 'email' | 'passwordHash'>): User {
  const user: User = { id: db.nextId.user++, role: 'PASSENGER', createdAt: new Date(), ...data }
  db.users.push(user)
  return user
}
