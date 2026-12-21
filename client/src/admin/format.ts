// Общие помощники — из utils/format, здесь только то, что нужно админке
export { classText, formatDate, formatDuration, formatTime, todayIso } from '../utils/format'

// Кыргызстан и соседние страны: Казахстан, Узбекистан, Таджикистан
export const timezones = ['Asia/Bishkek', 'Asia/Almaty', 'Asia/Tashkent', 'Asia/Dushanbe']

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
