import 'express-async-errors' // чтобы ошибки из async-функций попадали в errorHandler
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { checkDatabaseConnection } from './db/pool'
import { config } from './config'
import { authenticate } from './middleware/authenticate'
import { checkOrigin } from './middleware/checkOrigin'
import { errorHandler, notFound } from './middleware/errorHandler'
import { requireRole } from './middleware/requireRole'
import adminRoutes from './modules/admin/admin.routes'
import authRoutes from './modules/auth/auth.routes'
import stationsRoutes from './modules/stations/stations.routes'
import ticketsRoutes from './modules/tickets/tickets.routes'
import tripsRoutes from './modules/trips/trips.routes'

export function createApp() {
  const app = express()

  // В продакшене сервер стоит за прокси хостинга: настоящий IP клиента — в заголовке X-Forwarded-For.
  // Без этого все пользователи были бы «с одного IP», и лимит входа блокировал бы всех сразу
  if (config.isProduction) app.set('trust proxy', 1)

  app.use(helmet())
  app.use(express.json())
  app.use(cookieParser())
  app.use('/api', checkOrigin) // защита от CSRF для всех адресов API

  // Проверка, что сервер и база живы
  app.get('/api/health', async (_req, res) => {
    try {
      await checkDatabaseConnection()
      res.json({ status: 'ok', database: 'ok' })
    } catch {
      res.status(503).json({ status: 'error', database: 'unavailable' })
    }
  })

  app.use('/api/auth', authRoutes)
  app.use('/api/stations', stationsRoutes)
  app.use('/api/trips', tripsRoutes)
  app.use('/api/tickets', ticketsRoutes)
  // Админка: сначала «кто ты?» (401), потом «админ ли ты?» (403) — раздел 4.3
  app.use('/api/admin', authenticate, requireRole('ADMIN'), adminRoutes)

  app.use('/api', notFound)
  app.use(errorHandler) // всегда последним

  return app
}
