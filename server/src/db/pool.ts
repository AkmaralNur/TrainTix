import { Pool } from 'pg'
import { config } from '../config'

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

// Проверка, что база доступна: простой запрос SELECT 1.
export async function checkDatabaseConnection(): Promise<void> {
  await pool.query('SELECT 1')
}
