import 'dotenv/config'

// Адрес тестовой базы: TEST_DATABASE_URL или DATABASE_URL с «_test» в конце имени базы
// (postgresql://…/traintix → postgresql://…/traintix_test).
// Тесты очищают таблицы, поэтому имя обязательно должно кончаться на _test —
// так рабочую базу случайно не стереть.
export function testDatabaseUrl() {
  const source = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL
  if (!source) throw new Error('Не задан DATABASE_URL (или TEST_DATABASE_URL) в server/.env')

  const url = new URL(source)
  if (!process.env.TEST_DATABASE_URL) url.pathname = `${url.pathname}_test`
  if (!url.pathname.endsWith('_test')) throw new Error(`Имя тестовой базы должно кончаться на _test: ${url.pathname}`)
  return url.toString()
}
