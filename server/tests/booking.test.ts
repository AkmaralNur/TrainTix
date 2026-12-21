// Бронирование и отмена билетов — самая важная часть сервиса (разделы 10.4, 10.5, 14)
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { pool } from '../src/db/pool'
import request from 'supertest'
import { admin, app, createTrip, passenger, resetDb } from './helpers'

let trip: Awaited<ReturnType<typeof createTrip>>

beforeEach(async () => {
  await resetDb()
  trip = await createTrip()
})

afterAll(() => pool.end())

// Тело запроса на бронь: по умолчанию место 1A на всём пути 0 → 2
function booking(seatId: number, fromStopOrder = 0, toStopOrder = 2, extra: object = {}) {
  return { tripId: trip.tripId, seatId, fromStopOrder, toStopOrder, ...extra }
}

describe('бронирование', () => {
  it('создаёт билет, цену считает сервер', async () => {
    const { agent } = await passenger('Бакыт Асанов')
    const res = await agent.post('/api/tickets').send(booking(trip.seat['1A']))

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      status: 'CONFIRMED',
      passengerName: 'Бакыт Асанов',
      trainNumber: '601',
      from: { name: 'Бишкек-2' },
      to: { name: 'Токмок' },
      seat: { carriageNo: 1, label: '1A', seatClass: 'ECONOMY' },
      price: { amount: '160.00', currency: 'KGS' },
      canCancel: true,
    })
    expect(res.body.ticketNumber).toMatch(/^TTX-[A-Z2-9]{8}$/)

    // В той же транзакции: запись в журнал и письмо в очередь
    const audit = await pool.query(`SELECT 1 FROM audit_log WHERE action = 'TICKET_BOOKED'`)
    const outbox = await pool.query(`SELECT 1 FROM email_outbox WHERE type = 'BOOKING_CONFIRMED'`)
    expect(audit.rowCount).toBe(1)
    expect(outbox.rowCount).toBe(1)
  })

  it('не продаёт занятое место второй раз', async () => {
    const first = await passenger()
    const second = await passenger()
    await first.agent.post('/api/tickets').send(booking(trip.seat['1A'])).expect(201)

    const res = await second.agent.post('/api/tickets').send(booking(trip.seat['1A']))
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('SEAT_UNAVAILABLE')
  })

  it('одно место можно продать на разные участки, но не на пересекающиеся', async () => {
    const a = await passenger()
    const b = await passenger()
    const c = await passenger()

    // Бишкек-2 → Кант и Кант → Токмок не пересекаются
    await a.agent.post('/api/tickets').send(booking(trip.seat['1A'], 0, 1)).expect(201)
    await b.agent.post('/api/tickets').send(booking(trip.seat['1A'], 1, 2)).expect(201)

    // Весь путь пересекается с обоими
    const res = await c.agent.post('/api/tickets').send(booking(trip.seat['1A'], 0, 2))
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('SEAT_UNAVAILABLE')
  })

  it('при одновременной покупке одного места билет получает ровно один пассажир', async () => {
    const buyers = await Promise.all(Array.from({ length: 8 }, () => passenger()))
    const results = await Promise.all(buyers.map((p) => p.agent.post('/api/tickets').send(booking(trip.seat['2B']))))

    const statuses = results.map((r) => r.status).sort()
    expect(statuses.filter((s) => s === 201)).toHaveLength(1)
    expect(statuses.filter((s) => s === 409)).toHaveLength(7)

    const sold = await pool.query(`SELECT 1 FROM tickets WHERE seat_id = $1 AND status = 'CONFIRMED'`, [trip.seat['2B']])
    expect(sold.rowCount).toBe(1)
  })

  it('не бронирует, если цена изменилась', async () => {
    const { agent } = await passenger()
    const res = await agent.post('/api/tickets').send(booking(trip.seat['1A'], 0, 2, { expectedPrice: '150.00' }))

    expect(res.status).toBe(409)
    expect(res.body.error).toMatchObject({ code: 'PRICE_CHANGED', details: { newPrice: '160.00' } })
  })

  it('отклоняет участок «туда-обратно» и несуществующую остановку', async () => {
    const { agent } = await passenger()
    const backwards = await agent.post('/api/tickets').send(booking(trip.seat['1A'], 2, 0))
    const missing = await agent.post('/api/tickets').send(booking(trip.seat['1A'], 0, 7))

    expect(backwards.status).toBe(400)
    expect(backwards.body.error.code).toBe('INVALID_JOURNEY')
    expect(missing.status).toBe(400)
  })

  it('не продаёт билет на поезд, который уже ушёл', async () => {
    await pool.query(
      `UPDATE trip_stops SET departure_at = now() - interval '1 hour' WHERE trip_id = $1 AND stop_order = 0`,
      [trip.tripId],
    )
    const { agent } = await passenger()
    const res = await agent.post('/api/tickets').send(booking(trip.seat['1A']))

    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('ALREADY_DEPARTED')
  })

  it('не продаёт выключенное место', async () => {
    await pool.query('UPDATE seats SET is_active = false WHERE id = $1', [trip.seat['1A']])
    const { agent } = await passenger()
    await agent.post('/api/tickets').send(booking(trip.seat['1A'])).expect(404)
  })

  it('без входа бронировать нельзя, администратору тоже', async () => {
    const { agent } = await admin()
    const adminRes = await agent.post('/api/tickets').send(booking(trip.seat['1A']))
    expect(adminRes.status).toBe(403)

    const anonRes = await request(app).post('/api/tickets').send(booking(trip.seat['1A']))
    expect(anonRes.status).toBe(401)
  })
})

describe('отмена билета пассажиром', () => {
  it('освобождает место, и его можно купить снова', async () => {
    const first = await passenger()
    const second = await passenger()
    const ticket = (await first.agent.post('/api/tickets').send(booking(trip.seat['1A'])).expect(201)).body

    const res = await first.agent.post(`/api/tickets/${ticket.id}/cancel`)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'CANCELLED', cancelledBy: 'PASSENGER', canCancel: false })

    await second.agent.post('/api/tickets').send(booking(trip.seat['1A'])).expect(201)
  })

  it('второй раз отменить нельзя', async () => {
    const { agent } = await passenger()
    const ticket = (await agent.post('/api/tickets').send(booking(trip.seat['1A'])).expect(201)).body
    await agent.post(`/api/tickets/${ticket.id}/cancel`).expect(200)

    const res = await agent.post(`/api/tickets/${ticket.id}/cancel`)
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('ALREADY_CANCELLED')
  })

  it('чужой билет не видно и не отменить', async () => {
    const owner = await passenger()
    const stranger = await passenger()
    const ticket = (await owner.agent.post('/api/tickets').send(booking(trip.seat['1A'])).expect(201)).body

    await stranger.agent.get(`/api/tickets/${ticket.id}`).expect(404)
    await stranger.agent.post(`/api/tickets/${ticket.id}/cancel`).expect(404)

    const list = await stranger.agent.get('/api/tickets').expect(200)
    expect(list.body.total).toBe(0)
  })
})

describe('отмена рейса администратором', () => {
  it('требует подтверждения, потом отменяет все билеты и ставит письма в очередь', async () => {
    const p = await passenger()
    const ticket = (await p.agent.post('/api/tickets').send(booking(trip.seat['1A'])).expect(201)).body
    const { agent } = await admin()

    const noConfirm = await agent.post(`/api/admin/trips/${trip.tripId}/cancel`).send({ reason: 'Ремонт пути' })
    expect(noConfirm.status).toBe(409)
    expect(noConfirm.body.error.code).toBe('HAS_CONFIRMED_TICKETS')

    const res = await agent.post(`/api/admin/trips/${trip.tripId}/cancel`).send({ reason: 'Ремонт пути', confirm: true })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'CANCELLED', ticketsCancelled: 1 })

    const mine = await p.agent.get(`/api/tickets/${ticket.id}`).expect(200)
    expect(mine.body).toMatchObject({ status: 'CANCELLED', cancelledBy: 'ADMIN', cancelReason: 'Ремонт пути' })

    const outbox = await pool.query(`SELECT 1 FROM email_outbox WHERE type = 'TRIP_CANCELLED'`)
    expect(outbox.rowCount).toBe(1)

    // На отменённый рейс билет не купить
    const again = await p.agent.post('/api/tickets').send(booking(trip.seat['2A']))
    expect(again.status).toBe(409)
    expect(again.body.error.code).toBe('TRIP_CANCELLED')
  })
})
