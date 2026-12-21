import request from 'supertest'
import { createApp } from '../src/app'
import { pool } from '../src/db/pool'
import * as trainsRepo from '../src/modules/trains/trains.repository'
import * as routesRepo from '../src/modules/routes/routes.repository'
import * as tripsRepo from '../src/modules/trips/trips.repository'

export const app = createApp()

// Пустые таблицы перед каждым тестом: тесты не зависят друг от друга
export async function resetDb() {
  await pool.query(`
    TRUNCATE email_outbox, audit_log, tickets, trip_stops, trips, fares, route_stops,
             routes, seats, carriages, trains, stations, users
    RESTART IDENTITY CASCADE`)
}

let userCounter = 0

// Новый пассажир, уже вошедший: agent сам хранит cookie со входом
export async function passenger(name = 'Айгерим Токтогулова') {
  const agent = request.agent(app)
  const email = `user${++userCounter}@test.kg`
  const res = await agent.post('/api/auth/register').send({ name, email, password: 'Parol123' })
  if (res.status !== 201) throw new Error(`Регистрация не удалась: ${res.status} ${JSON.stringify(res.body)}`)
  return { agent, id: res.body.id as number, email }
}

// Администратор: регистрируем как пассажира, меняем роль в базе и входим заново
// (роль записана в токене, поэтому нужен новый вход)
export async function admin() {
  const user = await passenger('Админ')
  await pool.query(`UPDATE users SET role = 'ADMIN' WHERE id = $1`, [user.id])
  const agent = request.agent(app)
  await agent.post('/api/auth/login').send({ email: user.email, password: 'Parol123' }).expect(200)
  return { agent, id: user.id }
}

// Сегодня + n дней в Бишкеке: 'YYYY-MM-DD'
export function dateIn(days: number) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bishkek' }).format(new Date())
  const d = new Date(`${today}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// Рейс на завтра: Бишкек-2 (0) → Кант (1) → Токмок (2).
// Один вагон эконом-класса, 2 ряда × 2 места = 4 места (1A, 1B, 2A, 2B).
// Цены: 0→1 — 60, 1→2 — 110, 0→2 — 160 сом.
export async function createTrip() {
  const { rows: st } = await pool.query<{ id: number }>(
    `INSERT INTO stations (code, name, city) VALUES
       ('BSK2', 'Бишкек-2', 'Бишкек'), ('KANT', 'Кант', 'Кант'), ('TKMK', 'Токмок', 'Токмок')
     RETURNING id`,
  )
  const train = await trainsRepo.insertTrain(pool, { number: '601', name: 'Тестовый' })
  await trainsRepo.insertCarriage(pool, train.id, { carriageNo: 1, seatClass: 'ECONOMY', rowsCount: 2, layout: 'A_B' })
  const seats = await trainsRepo.insertSeats(pool, train.id, 1, 2, 'A_B')

  const routeId = await routesRepo.insertRoute(pool, {
    trainId: train.id,
    name: 'Бишкек-2 – Токмок',
    departureTime: '08:00',
    timezone: 'Asia/Bishkek',
  })
  await routesRepo.replaceStops(pool, routeId, [
    { stationId: st[0].id, arrivalOffsetMin: null, departureOffsetMin: 0 },
    { stationId: st[1].id, arrivalOffsetMin: 40, departureOffsetMin: 43 },
    { stationId: st[2].id, arrivalOffsetMin: 95, departureOffsetMin: null },
  ])
  await routesRepo.replaceFares(
    pool,
    routeId,
    [
      { from: 0, to: 1, seatClass: 'ECONOMY', price: '60.00' },
      { from: 1, to: 2, seatClass: 'ECONOMY', price: '110.00' },
      { from: 0, to: 2, seatClass: 'ECONOMY', price: '160.00' },
    ],
    'KGS',
  )

  const [tripId] = await tripsRepo.insertTrips(pool, routeId, train.id, [dateIn(1)])
  await tripsRepo.insertTripStops(pool, [tripId])

  const seat = Object.fromEntries(seats.map((s) => [s.seatLabel, s.id])) as Record<'1A' | '1B' | '2A' | '2B', number>
  return { tripId, routeId, trainId: train.id, stationIds: st.map((s) => s.id), seat }
}
