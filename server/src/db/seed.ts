import bcrypt from 'bcryptjs'
import { db, type Fare, type SeatClass, type TicketStatus } from './store'

// Тестовые данные. Вход: anna@example.com / secret123

function addStation(name: string) {
  const station = { id: db.nextId.station++, name }
  db.stations.push(station)
  return station
}

// Места создаются автоматически по схеме вагона (раздел 10.10)
function addCarriage(trainId: number, carriageNo: number, seatClass: SeatClass, rowsCount: number, layout: string) {
  db.carriages.push({ id: db.nextId.carriage++, trainId, carriageNo, seatClass, rowsCount, layout, isActive: true })

  const letters = layout.split('').filter((ch) => ch !== '_')
  for (let row = 1; row <= rowsCount; row++) {
    for (const letter of letters) {
      db.seats.push({
        id: db.nextId.seat++,
        trainId,
        carriageNo,
        rowNo: row,
        seatLetter: letter,
        seatLabel: `${row}${letter}`,
        isActive: true,
      })
    }
  }
}

function addTrain(trainNumber: string, carriages: [SeatClass, number, string][]) {
  const train = { id: db.nextId.train++, trainNumber }
  db.trains.push(train)
  carriages.forEach(([seatClass, rows, layout], i) => addCarriage(train.id, i + 1, seatClass, rows, layout))
  return train
}

type StopInput = [stationId: number, arrivalOffsetMin: number | null, departureOffsetMin: number | null]
// [from, to, эконом, бизнес]
type FareInput = [from: number, to: number, economy: string, business: string]

function addRoute(trainId: number, name: string, departureTime: string, stops: StopInput[], fares: FareInput[]) {
  const route = { id: db.nextId.route++, trainId, name, departureTime, utcOffsetMin: 60 }
  db.routes.push(route)

  stops.forEach(([stationId, arrivalOffsetMin, departureOffsetMin], stopOrder) =>
    db.routeStops.push({ routeId: route.id, stationId, stopOrder, arrivalOffsetMin, departureOffsetMin }),
  )

  for (const [fromStopOrder, toStopOrder, economy, business] of fares) {
    const base: Omit<Fare, 'seatClass' | 'price'> = { routeId: route.id, fromStopOrder, toStopOrder, currency: 'EUR' }
    db.fares.push({ ...base, seatClass: 'ECONOMY', price: economy }, { ...base, seatClass: 'BUSINESS', price: business })
  }
  return route
}

// Рейс на дату: точное время каждой остановки = старт + смещение (раздел 10.1)
function addTrip(routeId: number, serviceDate: string) {
  const route = db.routes.find((r) => r.id === routeId)!
  const trip = { id: db.nextId.trip++, routeId, trainId: route.trainId, serviceDate, status: 'SCHEDULED' as const }
  db.trips.push(trip)

  const [y, m, d] = serviceDate.split('-').map(Number)
  const [hh, mm] = route.departureTime.split(':').map(Number)
  const startUtc = Date.UTC(y, m - 1, d, hh, mm) - route.utcOffsetMin * 60_000
  const at = (offset: number | null) => (offset === null ? null : new Date(startUtc + offset * 60_000))

  for (const stop of db.routeStops.filter((s) => s.routeId === routeId)) {
    db.tripStops.push({
      tripId: trip.id,
      stopOrder: stop.stopOrder,
      stationId: stop.stationId,
      arrivalAt: at(stop.arrivalOffsetMin),
      departureAt: at(stop.departureOffsetMin),
    })
  }
  return trip
}

function addTicket(
  ticketNumber: string,
  userId: number,
  tripId: number,
  carriageNo: number,
  seatLabel: string,
  fromStopOrder: number,
  toStopOrder: number,
  status: TicketStatus = 'CONFIRMED',
) {
  const trip = db.trips.find((t) => t.id === tripId)!
  const train = db.trains.find((t) => t.id === trip.trainId)!
  const seat = db.seats.find((s) => s.trainId === train.id && s.carriageNo === carriageNo && s.seatLabel === seatLabel)!
  const carriage = db.carriages.find((c) => c.trainId === train.id && c.carriageNo === carriageNo)!
  const fare = db.fares.find(
    (f) =>
      f.routeId === trip.routeId &&
      f.fromStopOrder === fromStopOrder &&
      f.toStopOrder === toStopOrder &&
      f.seatClass === carriage.seatClass,
  )!
  const stationName = (order: number) => {
    const stop = db.tripStops.find((s) => s.tripId === tripId && s.stopOrder === order)!
    return db.stations.find((s) => s.id === stop.stationId)!.name
  }

  db.tickets.push({
    id: db.nextId.ticket++,
    ticketNumber,
    userId,
    tripId,
    seatId: seat.id,
    fromStopOrder,
    toStopOrder,
    price: fare.price,
    currency: fare.currency,
    status,
    passengerName: db.users.find((u) => u.id === userId)!.name,
    trainNumber: train.trainNumber,
    carriageNo,
    seatLabel,
    seatClass: carriage.seatClass,
    fromStationName: stationName(fromStopOrder),
    toStationName: stationName(toStopOrder),
    createdAt: new Date('2026-11-10T09:00:00Z'),
    cancelledAt: status === 'CANCELLED' ? new Date('2026-11-29T12:00:00Z') : null,
  })
}

export function seed() {
  // Пользователь
  const anna = {
    id: db.nextId.user++,
    name: 'Anna Novak',
    email: 'anna@example.com',
    passwordHash: bcrypt.hashSync('secret123', 12),
    role: 'PASSENGER' as const,
    createdAt: new Date('2026-11-15T10:00:00Z'),
  }
  db.users.push(anna)

  // Станции
  const prague = addStation('Prague')
  const brno = addStation('Brno')
  const vienna = addStation('Vienna')

  // Поезда: вагон 1 — Бизнес (A_BC), остальные — Эконом (AB_CD)
  const t101 = addTrain('T101', [['BUSINESS', 8, 'A_BC'], ['ECONOMY', 15, 'AB_CD'], ['ECONOMY', 15, 'AB_CD']])
  const t205 = addTrain('T205', [['BUSINESS', 6, 'A_BC'], ['ECONOMY', 12, 'AB_CD']])
  const t310 = addTrain('T310', [['BUSINESS', 8, 'A_BC'], ['ECONOMY', 15, 'AB_CD'], ['ECONOMY', 15, 'AB_CD']])

  // Маршруты: остановки [станция, прибытие, отправление] в минутах от старта + цены
  const r101 = addRoute(
    t101.id,
    'Prague – Vienna утренний',
    '07:00',
    [[prague.id, null, 0], [brno.id, 150, 155], [vienna.id, 240, null]],
    [[0, 1, '19.00', '35.00'], [1, 2, '15.00', '28.00'], [0, 2, '29.00', '55.00']],
  )
  const r205 = addRoute(
    t205.id,
    'Brno – Vienna дневной',
    '13:15',
    [[brno.id, null, 0], [vienna.id, 90, null]],
    [[0, 1, '15.00', '28.00']],
  )
  const r310 = addRoute(
    t310.id,
    'Vienna – Prague вечерний',
    '16:00',
    [[vienna.id, null, 0], [brno.id, 85, 90], [prague.id, 240, null]],
    [[0, 1, '15.00', '28.00'], [1, 2, '19.00', '35.00'], [0, 2, '29.00', '55.00']],
  )

  // Рейсы
  const t101Nov12 = addTrip(r101.id, '2026-11-12')
  const t101Dec05 = addTrip(r101.id, '2026-12-05')
  addTrip(r101.id, '2026-12-10')
  const t205Dec20 = addTrip(r205.id, '2026-12-20')
  const t310Dec28 = addTrip(r310.id, '2026-12-28')

  // Билеты Анны (как на макетах фронтенда)
  addTicket('TTX-7F3K9Q2M', anna.id, t101Dec05.id, 3, '3C', 0, 1)
  addTicket('TTX-A2B4C6D8', anna.id, t205Dec20.id, 1, '2A', 0, 1)
  addTicket('TTX-Q9W8E7R6', anna.id, t101Nov12.id, 2, '7B', 0, 2)
  addTicket('TTX-Z1X2C3V4', anna.id, t310Dec28.id, 3, '1D', 0, 2, 'CANCELLED')
}
