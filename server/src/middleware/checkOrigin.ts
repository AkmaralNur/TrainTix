import type { NextFunction, Request, Response } from 'express'
import { config } from '../config'
import { AppError } from '../utils/AppError'

// Вторая защита от CSRF (раздел 12.4), вместе с cookie sameSite=lax.
// CSRF — когда чужой сайт заставляет браузер пользователя отправить запрос к нам
// (браузер сам приложит cookie со входом). Браузер всегда пишет в заголовке Origin,
// С КАКОГО сайта ушёл запрос, и подделать этот заголовок из JavaScript нельзя.
//
// Правило: запросы, которые что-то меняют (POST, PUT, PATCH, DELETE), принимаем,
// только если Origin — наш сайт. Нет заголовка Origin — это не браузер (curl, тесты): пропускаем,
// потому что без браузера нет и чужих cookie.

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'] // только читают — их не проверяем

export function checkOrigin(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.includes(req.method)) return next()

  const origin = req.get('origin')
  if (!origin) return next()

  // Свой адрес сервера (тот же сайт) + адреса из настроек (сайт на Vite при разработке)
  const ownOrigin = `${req.protocol}://${req.get('host')}`
  if (origin === ownOrigin || config.allowedOrigins.includes(origin)) return next()

  console.warn(`Отклонён запрос с чужого сайта: ${req.method} ${req.originalUrl}, Origin ${origin}`)
  throw new AppError(403, 'FORBIDDEN')
}
