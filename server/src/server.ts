import { createApp } from './app'
import { config } from './config'
import { checkDatabaseConnection } from './db/pool'
import { seed } from './db/seed'

async function start() {
  // Сначала проверяем базу: без неё сервер не запускаем
  await checkDatabaseConnection()
  console.log('PostgreSQL подключена')

  seed()

  createApp().listen(config.port, () => {
    console.log(`TrainTix API запущен: http://localhost:${config.port}/api`)
  })
}

start().catch((err) => {
  console.error('Не удалось подключиться к PostgreSQL:', err.message)
  process.exit(1)
})
