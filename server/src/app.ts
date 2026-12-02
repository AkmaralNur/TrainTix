import 'express-async-errors' // чтобы ошибки из async-функций попадали в errorHandler
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { errorHandler, notFound } from './middleware/errorHandler'
import authRoutes from './modules/auth/auth.routes'
import ticketsRoutes from './modules/tickets/tickets.routes'

export function createApp() {
  const app = express()

  app.use(helmet())
  app.use(express.json())
  app.use(cookieParser())

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/api/auth', authRoutes)
  app.use('/api/tickets', ticketsRoutes)

  app.use('/api', notFound)
  app.use(errorHandler) // всегда последним

  return app
}
