import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import { AppError, MESSAGES } from '../utils/AppError'

// Единая обработка ошибок: всегда ответ вида { error: { code, message, details } }
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: MESSAGES.VALIDATION_ERROR,
        details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      },
    })
  }

  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details ?? null } })
  }

  // Битый JSON в теле запроса
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: MESSAGES.VALIDATION_ERROR, details: null } })
  }

  console.error('unexpected error', err)
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: MESSAGES.INTERNAL_ERROR, details: null } })
}

// Неизвестный адрес /api/...
export function notFound(_req: Request, _res: Response) {
  throw new AppError(404, 'NOT_FOUND')
}
