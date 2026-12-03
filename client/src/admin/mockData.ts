// Тестовые данные админки. Повторяют таблицы из раздела 8 технического дизайна.
// Потом заменим на запросы к /api/admin/...

export type SeatClass = 'ECONOMY' | 'BUSINESS'

export type Station = {
  id: number
  code: string // 'PRG'
  name: string
  city: string
  timezone: string
  isActive: boolean
}

export type Carriage = {
  carriageNo: number
  seatClass: SeatClass
  rowsCount: number
  layout: string // 'AB_CD' — буквы мест, _ — проход
  isActive: boolean
  disabledSeats: string[] // выключенные места, например ['3C']
}

export type Train = {
  id: number
  number: string // 'T101'
  name: string
  isActive: boolean
  carriages: Carriage[]
}

export type RouteStop = {
  stationId: number
  arrivalOffsetMin: number | null // минут от отправления с первой станции; у первой — null
  departureOffsetMin: number | null // у последней — null
}

export type Fare = {
  fromStopOrder: number
  toStopOrder: number
  seatClass: SeatClass
  price: string // '19.00'
}

export type Route = {
  id: number
  name: string
  trainId: number
  departureTime: string // '07:00'
  isActive: boolean
  stops: RouteStop[] // порядок в массиве = stop_order
  fares: Fare[]
}

export type Trip = {
  id: number
  routeId: number
  serviceDate: string // '2026-12-05'
  status: 'SCHEDULED' | 'CANCELLED'
  cancelReason: string | null
  soldSeats: number
}

export type Booking = {
  id: number
  ticketNumber: string
  passengerName: string
  email: string
  trainNumber: string
  date: string
  from: string
  to: string
  carriageNo: number
  seatLabel: string
  seatClass: SeatClass
  price: string
  status: 'CONFIRMED' | 'CANCELLED'
  createdAt: string
}

export const initialStations: Station[] = [
  { id: 1, code: 'PRG', name: 'Prague', city: 'Praha', timezone: 'Europe/Prague', isActive: true },
  { id: 2, code: 'BRN', name: 'Brno', city: 'Brno', timezone: 'Europe/Prague', isActive: true },
  { id: 3, code: 'VIE', name: 'Vienna', city: 'Wien', timezone: 'Europe/Vienna', isActive: true },
  { id: 4, code: 'BTS', name: 'Bratislava', city: 'Bratislava', timezone: 'Europe/Bratislava', isActive: true },
  { id: 5, code: 'OSR', name: 'Ostrava', city: 'Ostrava', timezone: 'Europe/Prague', isActive: true },
  { id: 6, code: 'PAR', name: 'Pardubice', city: 'Pardubice', timezone: 'Europe/Prague', isActive: false },
]

const standardCarriages: Carriage[] = [
  { carriageNo: 1, seatClass: 'BUSINESS', rowsCount: 8, layout: 'A_BC', isActive: true, disabledSeats: [] },
  { carriageNo: 2, seatClass: 'ECONOMY', rowsCount: 15, layout: 'AB_CD', isActive: true, disabledSeats: ['15D'] },
  { carriageNo: 3, seatClass: 'ECONOMY', rowsCount: 15, layout: 'AB_CD', isActive: true, disabledSeats: [] },
]

export const initialTrains: Train[] = [
  { id: 1, number: 'T101', name: 'Prague – Vienna Express', isActive: true, carriages: standardCarriages },
  {
    id: 2,
    number: 'T205',
    name: 'Brno – Vienna',
    isActive: true,
    carriages: [
      { carriageNo: 1, seatClass: 'BUSINESS', rowsCount: 6, layout: 'A_BC', isActive: true, disabledSeats: [] },
      { carriageNo: 2, seatClass: 'ECONOMY', rowsCount: 12, layout: 'AB_CD', isActive: true, disabledSeats: [] },
    ],
  },
  { id: 3, number: 'T310', name: 'Vienna – Prague Express', isActive: true, carriages: standardCarriages },
]

// Цены для маршрута из 3 остановок: 0→1, 1→2, 0→2
function threeStopFares(e: [string, string, string], b: [string, string, string]): Fare[] {
  const pairs: [number, number][] = [[0, 1], [1, 2], [0, 2]]
  return pairs.flatMap(([from, to], i) => [
    { fromStopOrder: from, toStopOrder: to, seatClass: 'ECONOMY' as const, price: e[i] },
    { fromStopOrder: from, toStopOrder: to, seatClass: 'BUSINESS' as const, price: b[i] },
  ])
}

export const initialRoutes: Route[] = [
  {
    id: 1,
    name: 'Prague – Vienna',
    trainId: 1,
    departureTime: '07:00',
    isActive: true,
    stops: [
      { stationId: 1, arrivalOffsetMin: null, departureOffsetMin: 0 },
      { stationId: 2, arrivalOffsetMin: 150, departureOffsetMin: 155 },
      { stationId: 3, arrivalOffsetMin: 240, departureOffsetMin: null },
    ],
    fares: threeStopFares(['19.00', '15.00', '29.00'], ['35.00', '28.00', '55.00']),
  },
  {
    id: 2,
    name: 'Brno – Vienna',
    trainId: 2,
    departureTime: '13:15',
    isActive: true,
    stops: [
      { stationId: 2, arrivalOffsetMin: null, departureOffsetMin: 0 },
      { stationId: 3, arrivalOffsetMin: 90, departureOffsetMin: null },
    ],
    fares: [
      { fromStopOrder: 0, toStopOrder: 1, seatClass: 'ECONOMY', price: '15.00' },
      { fromStopOrder: 0, toStopOrder: 1, seatClass: 'BUSINESS', price: '28.00' },
    ],
  },
  {
    id: 3,
    name: 'Vienna – Prague',
    trainId: 3,
    departureTime: '16:00',
    isActive: true,
    stops: [
      { stationId: 3, arrivalOffsetMin: null, departureOffsetMin: 0 },
      { stationId: 2, arrivalOffsetMin: 85, departureOffsetMin: 90 },
      { stationId: 1, arrivalOffsetMin: 240, departureOffsetMin: null },
    ],
    fares: threeStopFares(['15.00', '19.00', '29.00'], ['28.00', '35.00', '55.00']),
  },
]

export const initialTrips: Trip[] = [
  { id: 1, routeId: 1, serviceDate: '2026-11-12', status: 'SCHEDULED', cancelReason: null, soldSeats: 87 },
  { id: 2, routeId: 1, serviceDate: '2026-12-05', status: 'SCHEDULED', cancelReason: null, soldSeats: 42 },
  { id: 3, routeId: 1, serviceDate: '2026-12-10', status: 'SCHEDULED', cancelReason: null, soldSeats: 12 },
  { id: 4, routeId: 2, serviceDate: '2026-12-20', status: 'SCHEDULED', cancelReason: null, soldSeats: 9 },
  { id: 5, routeId: 3, serviceDate: '2026-12-28', status: 'SCHEDULED', cancelReason: null, soldSeats: 3 },
  { id: 6, routeId: 3, serviceDate: '2026-12-31', status: 'CANCELLED', cancelReason: 'Ремонт путей', soldSeats: 0 },
]

export const initialBookings: Booking[] = [
  { id: 1, ticketNumber: 'TTX-7F3K9Q2M', passengerName: 'Anna Novak', email: 'anna@example.com', trainNumber: 'T101', date: '2026-12-05', from: 'Prague', to: 'Brno', carriageNo: 3, seatLabel: '3C', seatClass: 'ECONOMY', price: '19.00', status: 'CONFIRMED', createdAt: '2026-11-20T10:15:00Z' },
  { id: 2, ticketNumber: 'TTX-A2B4C6D8', passengerName: 'Anna Novak', email: 'anna@example.com', trainNumber: 'T205', date: '2026-12-20', from: 'Brno', to: 'Vienna', carriageNo: 1, seatLabel: '2A', seatClass: 'BUSINESS', price: '28.00', status: 'CONFIRMED', createdAt: '2026-11-21T08:40:00Z' },
  { id: 3, ticketNumber: 'TTX-Q9W8E7R6', passengerName: 'Anna Novak', email: 'anna@example.com', trainNumber: 'T101', date: '2026-11-12', from: 'Prague', to: 'Vienna', carriageNo: 2, seatLabel: '7B', seatClass: 'ECONOMY', price: '29.00', status: 'CONFIRMED', createdAt: '2026-11-01T17:02:00Z' },
  { id: 4, ticketNumber: 'TTX-Z1X2C3V4', passengerName: 'Anna Novak', email: 'anna@example.com', trainNumber: 'T310', date: '2026-12-28', from: 'Vienna', to: 'Prague', carriageNo: 3, seatLabel: '1D', seatClass: 'ECONOMY', price: '29.00', status: 'CANCELLED', createdAt: '2026-11-25T12:30:00Z' },
  { id: 5, ticketNumber: 'TTX-M4N5B6V7', passengerName: 'Petr Svoboda', email: 'petr@example.com', trainNumber: 'T101', date: '2026-12-05', from: 'Brno', to: 'Vienna', carriageNo: 3, seatLabel: '3C', seatClass: 'ECONOMY', price: '15.00', status: 'CONFIRMED', createdAt: '2026-11-26T09:11:00Z' },
  { id: 6, ticketNumber: 'TTX-K8L9P0O1', passengerName: 'Eva Dvořák', email: 'eva@example.com', trainNumber: 'T101', date: '2026-12-10', from: 'Prague', to: 'Vienna', carriageNo: 1, seatLabel: '4A', seatClass: 'BUSINESS', price: '55.00', status: 'CONFIRMED', createdAt: '2026-11-28T19:45:00Z' },
  { id: 7, ticketNumber: 'TTX-H2J3G4F5', passengerName: 'Jan Novotný', email: 'jan@example.com', trainNumber: 'T310', date: '2026-12-31', from: 'Vienna', to: 'Brno', carriageNo: 2, seatLabel: '10B', seatClass: 'ECONOMY', price: '15.00', status: 'CANCELLED', createdAt: '2026-11-29T14:20:00Z' },
  { id: 8, ticketNumber: 'TTX-D6S7A8Q9', passengerName: 'Petr Svoboda', email: 'petr@example.com', trainNumber: 'T205', date: '2026-12-20', from: 'Brno', to: 'Vienna', carriageNo: 2, seatLabel: '5D', seatClass: 'ECONOMY', price: '15.00', status: 'CONFIRMED', createdAt: '2026-12-01T07:05:00Z' },
]

// ===== Помощники =====

export const classText: Record<SeatClass, string> = { ECONOMY: 'Эконом', BUSINESS: 'Бизнес' }

export const timezones = ['Europe/Prague', 'Europe/Vienna', 'Europe/Bratislava', 'Europe/Berlin', 'Europe/Warsaw']

// Следующий свободный id
export function nextId(items: { id: number }[]) {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1
}

// Сколько мест в вагоне: буквы схемы (без _) × ряды
export function seatsInCarriage(c: Pick<Carriage, 'layout' | 'rowsCount'>) {
  return c.layout.replace(/_/g, '').length * c.rowsCount
}

// '07:00' + 150 минут → '09:30'
export function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(':').map(Number)
  const total = (h * 60 + m + minutes) % (24 * 60)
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
