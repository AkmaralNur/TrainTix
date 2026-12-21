// Демо-данные по Кыргызстану: станции, поезда с вагонами, маршруты с ценами и рейсы.
//
//   npm run db:seed
//
// Скрипт можно запускать много раз: то, что уже есть в базе, он пропускает
// (станции — по коду, поезда — по номеру, маршруты — по названию, рейсы — по дате),
// а рейсы просто «докладывает» на следующие дни.
import { withTransaction, pool, type Db } from './pool'
import * as trainsRepo from '../modules/trains/trains.repository'
import * as routesRepo from '../modules/routes/routes.repository'
import * as tripsRepo from '../modules/trips/trips.repository'
import type { SeatClass } from './types'

const TIMEZONE = 'Asia/Bishkek'
const CURRENCY = 'KGS'
const DAYS_AHEAD = 30 // на сколько дней вперёд создавать рейсы

// ===== Станции =====
// Северная ветка: Бишкек — Иссык-Куль, западная: Бишкек — Кара-Балта.
// Джалал-Абад и Ош — южная сеть, с северной напрямую не связана (поезда идут через Узбекистан),
// поэтому маршрутов к ним нет: станции есть, чтобы админ мог сам их использовать.
const stations = [
  { code: 'BSK1', name: 'Бишкек-1', city: 'Бишкек' },
  { code: 'BSK2', name: 'Бишкек-2', city: 'Бишкек' },
  { code: 'ALMD', name: 'Аламедин', city: 'Бишкек' },
  { code: 'KANT', name: 'Кант', city: 'Кант' },
  { code: 'TKMK', name: 'Токмок', city: 'Токмок' },
  { code: 'BYST', name: 'Быстровка', city: 'Кемин' },
  { code: 'BLKC', name: 'Балыкчы', city: 'Балыкчы' },
  { code: 'BLVD', name: 'Беловодское', city: 'Беловодское' },
  { code: 'KBLT', name: 'Кара-Балта', city: 'Кара-Балта' },
  { code: 'JLAB', name: 'Джалал-Абад', city: 'Джалал-Абад' },
  { code: 'OSH', name: 'Ош', city: 'Ош' },
]

// ===== Поезда =====
type CarriageSeed = { carriageNo: number; seatClass: SeatClass; rowsCount: number; layout: string }

const trains: { number: string; name: string; carriages: CarriageSeed[] }[] = [
  {
    number: '601',
    name: 'Бишкек – Балыкчы «Иссык-Куль»',
    carriages: [
      { carriageNo: 1, seatClass: 'BUSINESS', rowsCount: 10, layout: 'AB_C' },
      { carriageNo: 2, seatClass: 'ECONOMY', rowsCount: 15, layout: 'AB_CD' },
      { carriageNo: 3, seatClass: 'ECONOMY', rowsCount: 15, layout: 'AB_CD' },
    ],
  },
  {
    number: '603',
    name: 'Бишкек – Кара-Балта',
    carriages: [
      { carriageNo: 1, seatClass: 'ECONOMY', rowsCount: 15, layout: 'AB_CD' },
      { carriageNo: 2, seatClass: 'ECONOMY', rowsCount: 15, layout: 'AB_CD' },
    ],
  },
]

// ===== Маршруты =====
// km — расстояние от начала маршрута (для расчёта цены),
// arr/dep — минуты от отправления с первой станции.
type StopSeed = { code: string; km: number; arr: number | null; dep: number | null }

const issykKul: StopSeed[] = [
  { code: 'BSK2', km: 0, arr: null, dep: 0 },
  { code: 'ALMD', km: 8, arr: 15, dep: 17 },
  { code: 'KANT', km: 22, arr: 40, dep: 43 },
  { code: 'TKMK', km: 60, arr: 95, dep: 100 },
  { code: 'BYST', km: 85, arr: 145, dep: 148 },
  { code: 'BLKC', km: 160, arr: 260, dep: null },
]

const karaBalta: StopSeed[] = [
  { code: 'BSK1', km: 0, arr: null, dep: 0 },
  { code: 'BLVD', km: 40, arr: 45, dep: 47 },
  { code: 'KBLT', km: 62, arr: 80, dep: null },
]

const routes = [
  { train: '601', name: 'Бишкек-2 – Балыкчы', departureTime: '07:30', stops: issykKul },
  { train: '601', name: 'Балыкчы – Бишкек-2', departureTime: '15:30', stops: reverse(issykKul) },
  { train: '603', name: 'Бишкек-1 – Кара-Балта', departureTime: '08:15', stops: karaBalta },
  { train: '603', name: 'Кара-Балта – Бишкек-1', departureTime: '17:40', stops: reverse(karaBalta) },
]

// Обратный маршрут: те же станции в обратном порядке, время в пути между ними то же
function reverse(stops: StopSeed[]): StopSeed[] {
  const total = stops[stops.length - 1].arr!
  const fullKm = stops[stops.length - 1].km
  return [...stops].reverse().map((s) => ({
    code: s.code,
    km: fullKm - s.km,
    arr: s.dep === null ? null : total - s.dep,
    dep: s.arr === null ? null : total - s.arr,
  }))
}

// Цена в сомах: посадка + за километр, округляем до 10 сом. Бизнес — вдвое дороже.
function price(km: number, seatClass: SeatClass) {
  const economy = Math.round((40 + km * 2) / 10) * 10
  return (seatClass === 'BUSINESS' ? economy * 2 : economy).toFixed(2)
}

// Сегодня в Бишкеке + n дней: 'YYYY-MM-DD'
function dateIn(days: number) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date())
  const d = new Date(`${today}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

async function seedStations(db: Db) {
  const { rowCount } = await db.query(
    `INSERT INTO stations (code, name, city, timezone)
     SELECT code, name, city, $4 FROM unnest($1::text[], $2::text[], $3::text[]) AS s(code, name, city)
     ON CONFLICT (code) DO NOTHING`,
    [stations.map((s) => s.code), stations.map((s) => s.name), stations.map((s) => s.city), TIMEZONE],
  )
  console.log(`  станции: добавлено ${rowCount}, уже были ${stations.length - (rowCount ?? 0)}`)

  const { rows } = await db.query<{ id: number; code: string }>('SELECT id, code FROM stations WHERE code = ANY($1)', [
    stations.map((s) => s.code),
  ])
  return new Map(rows.map((r) => [r.code, r.id]))
}

async function seedTrains(db: Db) {
  const ids = new Map<string, number>()
  for (const t of trains) {
    const existing = await db.query<{ id: number }>('SELECT id FROM trains WHERE number = $1', [t.number])
    if (existing.rows[0]) {
      ids.set(t.number, existing.rows[0].id)
      console.log(`  поезд ${t.number}: уже есть, вагоны не трогаем`)
      continue
    }
    const train = await trainsRepo.insertTrain(db, { number: t.number, name: t.name })
    for (const c of t.carriages) {
      await trainsRepo.insertCarriage(db, train.id, c)
      await trainsRepo.insertSeats(db, train.id, c.carriageNo, c.rowsCount, c.layout)
    }
    ids.set(t.number, train.id)
    console.log(`  поезд ${t.number}: добавлен, вагонов ${t.carriages.length}`)
  }
  return ids
}

async function seedRoutes(db: Db, stationIds: Map<string, number>, trainIds: Map<string, number>) {
  const ids: number[] = []
  for (const r of routes) {
    const existing = await db.query<{ id: number }>('SELECT id FROM routes WHERE name = $1', [r.name])
    if (existing.rows[0]) {
      ids.push(existing.rows[0].id)
      console.log(`  маршрут «${r.name}»: уже есть`)
      continue
    }
    const trainId = trainIds.get(r.train)!
    const routeId = await routesRepo.insertRoute(db, { trainId, name: r.name, departureTime: r.departureTime, timezone: TIMEZONE })

    await routesRepo.replaceStops(
      db,
      routeId,
      r.stops.map((s) => ({ stationId: stationIds.get(s.code)!, arrivalOffsetMin: s.arr, departureOffsetMin: s.dep })),
    )

    // Цены для каждой пары остановок и каждого класса мест в поезде
    const classes = await routesRepo.findTrainSeatClasses(trainId, db)
    const fares = []
    for (const seatClass of classes) {
      for (let from = 0; from < r.stops.length; from++) {
        for (let to = from + 1; to < r.stops.length; to++) {
          fares.push({ from, to, seatClass, price: price(r.stops[to].km - r.stops[from].km, seatClass) })
        }
      }
    }
    await routesRepo.replaceFares(db, routeId, fares, CURRENCY)

    ids.push(routeId)
    console.log(`  маршрут «${r.name}»: добавлен, остановок ${r.stops.length}, цен ${fares.length}`)
  }
  return ids
}

// Рейсы каждый день с завтрашнего на DAYS_AHEAD дней; существующие даты пропускаются
async function seedTrips(db: Db, routeIds: number[]) {
  const dates = Array.from({ length: DAYS_AHEAD }, (_, i) => dateIn(i + 1))
  let created = 0
  for (const routeId of routeIds) {
    const route = await routesRepo.findRouteById(routeId, db)
    const tripIds = await tripsRepo.insertTrips(db, routeId, route.trainId, dates)
    await tripsRepo.insertTripStops(db, tripIds)
    created += tripIds.length
  }
  console.log(`  рейсы: добавлено ${created} (${dates[0]} … ${dates[dates.length - 1]})`)
}

async function main() {
  await withTransaction(async (tx) => {
    const stationIds = await seedStations(tx)
    const trainIds = await seedTrains(tx)
    const routeIds = await seedRoutes(tx, stationIds, trainIds)
    await seedTrips(tx, routeIds)
  })
  console.log('Демо-данные загружены')
}

main()
  .catch((err) => {
    console.error(err.message)
    process.exitCode = 1
  })
  .finally(() => pool.end())
