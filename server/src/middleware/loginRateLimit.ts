import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../utils/AppError'

// Защита от подбора пароля (раздел 12.4): не больше 10 НЕУДАЧНЫХ попыток входа
// за 15 минут с одного IP-адреса. 11-я попытка → 429 TOO_MANY_REQUESTS.
// Удачный вход не считается — обычный пользователь, который ввёл пароль правильно, не пострадает.
//
// Счётчики хранятся в памяти сервера (Map). Для одного сервера этого хватает;
// если серверов станет несколько, счётчики нужно будет держать в общей базе (например, Redis).

export const MAX_FAILED_ATTEMPTS = 10
export const WINDOW_MS = 15 * 60 * 1000

type Counter = { count: number; windowStart: number }
const attempts = new Map<string, Counter>()

// Прячем email в логах: anna@example.com → a***@example.com
function maskEmail(email: unknown) {
  if (typeof email !== 'string' || !email.includes('@')) return '***'
  const [name, domain] = email.split('@')
  return `${name[0]}***@${domain}`
}

export function loginRateLimit(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip ?? 'unknown'
  const now = Date.now()

  // Окно в 15 минут закончилось — начинаем считать заново
  let counter = attempts.get(ip)
  if (!counter || now - counter.windowStart > WINDOW_MS) {
    counter = { count: 0, windowStart: now }
    attempts.set(ip, counter)
  }

  if (counter.count >= MAX_FAILED_ATTEMPTS) {
    const waitSeconds = Math.ceil((counter.windowStart + WINDOW_MS - now) / 1000)
    res.setHeader('Retry-After', String(waitSeconds)) // браузеру и программам: через сколько секунд можно снова
    throw new AppError(429, 'TOO_MANY_REQUESTS')
  }

  // Когда ответ уйдёт, смотрим результат: 401 — неверный пароль, засчитываем попытку
  res.on('finish', () => {
    if (res.statusCode === 401) {
      counter!.count++
      console.warn(`Неудачный вход: ${maskEmail(req.body?.email)}, IP ${ip}, попытка ${counter!.count}`)
    }
  })

  next()
}

// Раз в 15 минут чистим старые счётчики, чтобы Map не росла бесконечно.
// unref() — этот таймер не мешает программе завершиться
setInterval(() => {
  const now = Date.now()
  for (const [ip, c] of attempts) if (now - c.windowStart > WINDOW_MS) attempts.delete(ip)
}, WINDOW_MS).unref()
