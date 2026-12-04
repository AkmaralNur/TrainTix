import { pool, type Db } from '../../db/pool'

export type Station = {
  id: number
  code: string
  name: string
  city: string | null
  timezone: string
  isActive: boolean
}

const STATION_COLUMNS = `id, code, name, city, timezone, is_active AS "isActive"`

export async function findAll() {
  const { rows } = await pool.query<Station>(`SELECT ${STATION_COLUMNS} FROM stations ORDER BY name`)
  return rows
}

export async function findById(id: number, db: Db = pool) {
  const { rows } = await db.query<Station>(`SELECT ${STATION_COLUMNS} FROM stations WHERE id = $1`, [id])
  return rows[0]
}

export async function findByIds(ids: number[], db: Db = pool) {
  const { rows } = await db.query<Station>(`SELECT ${STATION_COLUMNS} FROM stations WHERE id = ANY($1::bigint[])`, [ids])
  return rows
}

export async function insert(db: Db, data: { code: string; name: string; city: string | null; timezone: string }) {
  const { rows } = await db.query<Station>(
    `INSERT INTO stations (code, name, city, timezone)
     VALUES ($1, $2, $3, $4)
     RETURNING ${STATION_COLUMNS}`,
    [data.code, data.name, data.city, data.timezone],
  )
  return rows[0]
}

// Меняем только переданные поля: COALESCE(новое, старое)
export async function update(
  db: Db,
  id: number,
  data: { code?: string; name?: string; city?: string; timezone?: string; isActive?: boolean },
) {
  const { rows } = await db.query<Station>(
    `UPDATE stations
        SET code      = COALESCE($2, code),
            name      = COALESCE($3, name),
            city      = COALESCE($4, city),
            timezone  = COALESCE($5, timezone),
            is_active = COALESCE($6, is_active)
      WHERE id = $1
      RETURNING ${STATION_COLUMNS}`,
    [id, data.code ?? null, data.name ?? null, data.city ?? null, data.timezone ?? null, data.isActive ?? null],
  )
  return rows[0]
}

// Для всех (форма поиска): только включённые станции
export async function findActive() {
  const { rows } = await pool.query<Pick<Station, 'id' | 'code' | 'name' | 'city' | 'timezone'>>(
    `SELECT id, code, name, city, timezone FROM stations WHERE is_active ORDER BY name`,
  )
  return rows
}
