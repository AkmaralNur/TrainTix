import { Pool, types, type PoolClient } from 'pg'
import { config } from '../config'

// BIGINT (id) драйвер по умолчанию отдаёт строкой '42', потому что в JS
// число может не вместить очень большие значения. Наши id маленькие —
// просим отдавать обычным числом 42. (20 — это код типа BIGINT в PostgreSQL)
types.setTypeParser(20, (value) => Number(value))

// Один пул соединений на весь сервер.
// Пул держит готовые соединения и переиспользует их, а не открывает новое на каждый запрос.
export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10, // не больше 10 соединений одновременно
})

// Если соединение в пуле неожиданно оборвалось — пишем в лог, сервер не падает.
pool.on('error', (err) => {
  console.error('Ошибка соединения с PostgreSQL:', err.message)
})

// Через что можно выполнить запрос: через весь пул
// или через одно соединение, на котором открыта транзакция.
export type Db = Pool | PoolClient

// Проверка, что база доступна: простой запрос SELECT 1.
export async function checkDatabaseConnection(): Promise<void> {
  await pool.query('SELECT 1')
}

// Выполнить несколько запросов в одной транзакции:
// либо сохранится всё, либо ничего (ROLLBACK при любой ошибке).
export async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release() // вернуть соединение в пул
  }
}

// Коды ошибок PostgreSQL, которые мы обрабатываем
export const PG_UNIQUE_VIOLATION = '23505' // нарушено UNIQUE (например, email уже есть)
export const PG_FOREIGN_KEY_VIOLATION = '23503' // ссылка на несуществующую запись
export const PG_EXCLUSION_VIOLATION = '23P01' // нарушено EXCLUDE (место уже занято)

export function isPgError(err: unknown, code: string): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === code
}
