import { pool } from '../../db/pool'
import type { User } from '../../db/types'

// Только работа с данными: SQL-запросы к таблице users.
// Значения всегда передаём параметрами $1, $2 — так SQL-инъекция невозможна.

const USER_COLUMNS = `
  id, name, email,
  password_hash AS "passwordHash",
  role,
  created_at    AS "createdAt"
`

export async function findByEmail(email: string): Promise<User | undefined> {
  const { rows } = await pool.query<User>(`SELECT ${USER_COLUMNS} FROM users WHERE email = $1`, [email])
  return rows[0]
}

export async function findById(id: number): Promise<User | undefined> {
  const { rows } = await pool.query<User>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id])
  return rows[0]
}

// role не передаём — база сама поставит DEFAULT 'PASSENGER'
export async function insertUser(data: Pick<User, 'name' | 'email' | 'passwordHash'>): Promise<User> {
  const { rows } = await pool.query<User>(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING ${USER_COLUMNS}`,
    [data.name, data.email, data.passwordHash],
  )
  return rows[0]
}
