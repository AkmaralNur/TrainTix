// Один раз перед всеми тестами: создать базу traintix_test (если её нет),
// очистить её полностью и применить все миграции заново.
import fs from 'node:fs'
import path from 'node:path'
import { Client } from 'pg'
import { testDatabaseUrl } from './testDb'

export default async function setup() {
  const url = new URL(testDatabaseUrl())
  const dbName = decodeURIComponent(url.pathname.slice(1))

  // Создать базу: подключаемся к служебной базе postgres
  const adminUrl = new URL(url)
  adminUrl.pathname = '/postgres'
  const admin = new Client({ connectionString: adminUrl.toString() })
  await admin.connect()
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName])
  if (!exists.rowCount) await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`)
  await admin.end()

  // Чистая схема + миграции по порядку
  const db = new Client({ connectionString: url.toString() })
  await db.connect()
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;')
  const dir = path.resolve(__dirname, '../db/migrations')
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.query(fs.readFileSync(path.join(dir, file), 'utf8'))
  }
  await db.end()
}
