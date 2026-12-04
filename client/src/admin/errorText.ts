import { ApiError } from '../api'

// Текст ошибки сервера для админа — с подробностями, если они есть
export function errorText(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Что-то пошло не так. Попробуйте ещё раз.'

  const details = err.details as { tickets?: string[]; count?: number; missing?: unknown[] } | null
  // «Уже проданы билеты» — покажем, какие именно
  if (err.code === 'HAS_CONFIRMED_TICKETS' && details?.tickets?.length) {
    const more = (details.count ?? 0) > details.tickets.length ? ' …' : ''
    return `${err.message}. Билеты: ${details.tickets.join(', ')}${more}`
  }
  // «Заполните цены» — сколько не хватает
  if (err.code === 'FARES_MISSING' && details?.missing) {
    return `${err.message}: не хватает ${details.missing.length} цен. Откройте маршрут и заполните таблицу цен`
  }
  return err.message
}
