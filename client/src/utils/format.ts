// Помощники для показа данных на сайте

export type SeatClass = 'ECONOMY' | 'BUSINESS'

export const classText: Record<SeatClass, string> = { ECONOMY: 'Эконом', BUSINESS: 'Бизнес' }

// Время 'HH:MM' по часовому поясу станции (раздел 17.7: «по местному времени станции»)
export function formatTime(iso: string | null, timezone = 'Europe/Prague') {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: timezone })
}

// '2026-12-05' → '05.12.2026'
export function formatDate(date: string) {
  return date.split('-').reverse().join('.')
}

// '2026-12-05' → '5 декабря 2026'
export function formatDateLong(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

// 150 → '2 ч 30 мин'
export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h && `${h} ч`, m && `${m} мин`].filter(Boolean).join(' ') || '0 мин'
}

// 1 место, 2 места, 5 мест
export function seatsWord(n: number) {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return `${n} место`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} места`
  return `${n} мест`
}

// Сегодня в формате 'YYYY-MM-DD' (по часам компьютера)
export function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
