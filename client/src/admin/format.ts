import type { SeatClass } from './types'

// Помощники для показа данных в админке

export const classText: Record<SeatClass, string> = { ECONOMY: 'Эконом', BUSINESS: 'Бизнес' }

export const timezones = ['Europe/Prague', 'Europe/Vienna', 'Europe/Bratislava', 'Europe/Berlin', 'Europe/Warsaw']

// Сколько мест в вагоне: буквы схемы (без _) × ряды
export function seatsInCarriage(c: { layout: string; rowsCount: number }) {
  return c.layout.replace(/_/g, '').length * c.rowsCount
}

// '07:00' + 150 минут → '09:30'
export function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(':').map(Number)
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

// 150 → '2 ч 30 мин'
export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h && `${h} ч`, m && `${m} мин`].filter(Boolean).join(' ') || '0 мин'
}

// '2026-12-05' → '05.12.2026'
export function formatDate(date: string) {
  return date.split('-').reverse().join('.')
}

// Время 'HH:MM' по часовому поясу маршрута/станции
export function formatTime(iso: string | null, timezone = 'Europe/Prague') {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: timezone })
}

// Сегодня в формате 'YYYY-MM-DD' (по часам компьютера)
export function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
