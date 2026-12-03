import { createApp } from './app'
import { config } from './config'
import { seed } from './db/seed'

seed()

createApp().listen(config.port, () => {
  console.log(`TrainTix API запущен: http://localhost:${config.port}/api`)
})
