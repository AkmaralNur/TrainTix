// Вход, регистрация, права доступа и защита от CSRF (разделы 4, 12.4)
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { pool } from '../src/db/pool'
import { admin, app, passenger, resetDb } from './helpers'

beforeEach(resetDb)
afterAll(() => pool.end())

describe('регистрация и вход', () => {
  it('регистрирует пассажира и сразу выполняет вход', async () => {
    const agent = request.agent(app)
    const res = await agent
      .post('/api/auth/register')
      .send({ name: 'Нурлан Абдыкадыров', email: ' Nurlan@Mail.KG ', password: 'Parol123' })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ email: 'nurlan@mail.kg', role: 'PASSENGER' })
    expect(res.body).not.toHaveProperty('passwordHash')
    expect(res.headers['set-cookie'][0]).toMatch(/token=.+HttpOnly/i)

    await agent.get('/api/auth/me').expect(200)
  })

  it('хранит пароль только в виде bcrypt-хэша', async () => {
    const { id } = await passenger()
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [id])
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/)
    expect(rows[0].password_hash).not.toContain('Parol123')
  })

  it('не принимает слабый пароль', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Тест', email: 'a@test.kg', password: '12345678' })
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(res.body.error.details[0].field).toBe('password')
  })

  it('не регистрирует один email дважды', async () => {
    const { email } = await passenger()
    const res = await request(app).post('/api/auth/register').send({ name: 'Двойник', email, password: 'Parol123' })
    expect(res.status).toBe(409)
  })

  it('неверный пароль — 401, без подсказки, существует ли email', async () => {
    const { email } = await passenger()
    const wrongPassword = await request(app).post('/api/auth/login').send({ email, password: 'Nevernyi1' })
    const noSuchUser = await request(app).post('/api/auth/login').send({ email: 'nobody@test.kg', password: 'Nevernyi1' })

    expect(wrongPassword.status).toBe(401)
    expect(noSuchUser.status).toBe(401)
    expect(wrongPassword.body.error.code).toBe(noSuchUser.body.error.code)
  })

  it('после выхода cookie больше не работает в браузере', async () => {
    const { agent } = await passenger()
    await agent.post('/api/auth/logout').expect(204)
    await agent.get('/api/auth/me').expect(401)
  })
})

describe('права доступа', () => {
  it('без входа — 401', async () => {
    await request(app).get('/api/tickets').expect(401)
    await request(app).get('/api/admin/stations').expect(401)
  })

  it('подделанный токен — 401', async () => {
    await request(app).get('/api/auth/me').set('Cookie', 'token=abc.def.ghi').expect(401)
  })

  it('пассажир в админку не попадает — 403', async () => {
    const { agent } = await passenger()
    await agent.get('/api/admin/stations').expect(403)
    await agent.post('/api/admin/stations').send({ code: 'X', name: 'X' }).expect(403)
  })

  it('администратор попадает в админку', async () => {
    const { agent } = await admin()
    await agent.get('/api/admin/stations').expect(200)
  })
})

describe('защита от CSRF', () => {
  it('отклоняет изменяющий запрос с чужого сайта', async () => {
    const { agent } = await passenger()
    const res = await agent.post('/api/auth/logout').set('Origin', 'https://evil.example')
    expect(res.status).toBe(403)
  })

  it('пропускает запрос со своего сайта', async () => {
    const { agent } = await passenger()
    await agent.post('/api/auth/logout').set('Origin', 'http://localhost:5173').expect(204)
  })
})
