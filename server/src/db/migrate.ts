// Запуск миграций: npm run db:migrate
// Берёт SQL-файлы из server/db/migrations по порядку имён (001_, 002_, ...)
// и выполняет те, которые ещё не выполнялись.
import fs from 'node:fs'
import path from 'node:path'
import { pool } from './pool'

const MIGRATIONS_DIR = path.resolve(__dirname, '../../db/migrations')

async function migrate() {
  // Таблица-журнал: какие миграции уже применены
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `)

  const { rows } = await pool.query<{ name: string }>('SELECT name FROM schema_migrations')
  const applied = new Set(rows.map((r) => r.name))

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`  пропуск  ${file} (уже применена)`)
      continue
    }

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8')
    const client = await pool.connect()
    try {
      // Транзакция: либо вся миграция применится, либо ничего
      await client.query('BEGIN')
      await client.query(sql)
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file])
      await client.query('COMMIT')
      console.log(`  готово   ${file}`)
    } catch (err) {
      await client.query('ROLLBACK')
      throw new Error(`Миграция ${file} не применилась: ${(err as Error).message}`)
    } finally {
      client.release() // вернуть соединение в пул
    }
  }
}

migrate()
  .then(() => console.log('Миграции выполнены'))
  .catch((err) => {
    console.error(err.message)
    process.exitCode = 1
  })
  .finally(() => pool.end())
