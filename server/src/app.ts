import 'express-async-errors' // чтобы ошибки из async-функций попадали в errorHandler
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { checkDatabaseConnection } from './db/pool'
import { errorHandler, notFound } from './middleware/errorHandler'
import authRoutes from './modules/auth/auth.routes'
import ticketsRoutes from './modules/tickets/tickets.routes'

export function createApp() {
  const app = express()

  app.use(helmet())
  app.use(express.json())
  app.use(cookieParser())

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
  app.use('/api/tickets', ticketsRoutes)

  app.use('/api', notFound)
  app.use(errorHandler) // всегда последним

  return app
}
