import { pool, type Db } from '../../db/pool'
import type { SeatClass } from '../../db/types'

type SeatWithCarriage = {
  id: number
  trainId: number
  carriageNo: number
  rowNo: number
  seatLetter: string
  seatLabel: string
  seatClass: SeatClass
  isActive: boolean
}

// Место вместе с классом его вагона (класс места = класс вагона)
export async function findSeatWithCarriage(seatId: number, db: Db = pool) {
  const { rows } = await db.query<SeatWithCarriage>(
    `SELECT s.id,
            s.train_id    AS "trainId",
            s.carriage_no AS "carriageNo",
            s.row_no      AS "rowNo",
            s.seat_letter AS "seatLetter",
            s.seat_label  AS "seatLabel",
            c.seat_class  AS "seatClass",
            -- место продаётся, только если включено и само место, и его вагон
            (s.is_active AND c.is_active) AS "isActive"
       FROM seats s
       JOIN carriages c ON c.train_id = s.train_id AND c.carriage_no = s.carriage_no
      WHERE s.id = $1`,
    [seatId],
  )
  return rows[0]
}

// ===== Для администратора =====

export type Train = { id: number; number: string; name: string | null; isActive: boolean }

export type Carriage = {
  id: number
  trainId: number
  carriageNo: number
  seatClass: SeatClass
  rowsCount: number
  layout: string
  isActive: boolean
}

export type Seat = { id: number; rowNo: number; seatLetter: string; seatLabel: string; isActive: boolean }

const TRAIN_COLUMNS = `id, number, name, is_active AS "isActive"`
const CARRIAGE_COLUMNS = `
  id, train_id AS "trainId", carriage_no AS "carriageNo", seat_class AS "seatClass",
  rows_count AS "rowsCount", layout, is_active AS "isActive"`
const SEAT_COLUMNS = `id, row_no AS "rowNo", seat_letter AS "seatLetter", seat_label AS "seatLabel", is_active AS "isActive"`

// Поезда + сколько вагонов и мест (считаем только включённые места во включённых вагонах)
export async function findAllTrains() {
  const { rows } = await pool.query<Train & { carriagesCount: number; seatsCount: number }>(
    `SELECT t.id, t.number, t.name, t.is_active AS "isActive",
            (SELECT COUNT(*) FROM carriages c WHERE c.train_id = t.id)::int AS "carriagesCount",
            (SELECT COUNT(*) FROM seats s
               JOIN carriages c ON c.train_id = s.train_id AND c.carriage_no = s.carriage_no
              WHERE s.train_id = t.id AND s.is_active AND c.is_active)::int AS "seatsCount"
       FROM trains t
      ORDER BY t.number`,
  )
  return rows
}

export async function findTrainById(id: number, db: Db = pool) {
  const { rows } = await db.query<Train>(`SELECT ${TRAIN_COLUMNS} FROM trains WHERE id = $1`, [id])
  return rows[0]
}

export async function insertTrain(db: Db, data: { number: string; name: string | null }) {
  const { rows } = await db.query<Train>(
    `INSERT INTO trains (number, name) VALUES ($1, $2) RETURNING ${TRAIN_COLUMNS}`,
    [data.number, data.name],
  )
  return rows[0]
}

export async function updateTrain(db: Db, id: number, data: { number?: string; name?: string; isActive?: boolean }) {
  const { rows } = await db.query<Train>(
    `UPDATE trains
        SET number    = COALESCE($2, number),
            name      = COALESCE($3, name),
            is_active = COALESCE($4, is_active)
      WHERE id = $1
      RETURNING ${TRAIN_COLUMNS}`,
    [id, data.number ?? null, data.name ?? null, data.isActive ?? null],
  )
  return rows[0]
}

export async function findCarriagesWithSeats(trainId: number) {
  const carriages = await pool.query<Carriage>(
    `SELECT ${CARRIAGE_COLUMNS} FROM carriages WHERE train_id = $1 ORDER BY carriage_no`,
    [trainId],
  )
  const seats = await pool.query<Seat & { carriageNo: number }>(
    `SELECT ${SEAT_COLUMNS}, carriage_no AS "carriageNo"
       FROM seats WHERE train_id = $1
      ORDER BY carriage_no, row_no, seat_letter`,
    [trainId],
  )
  return carriages.rows.map((c) => ({
    ...c,
    seats: seats.rows.filter((s) => s.carriageNo === c.carriageNo).map(({ carriageNo: _no, ...seat }) => seat),
  }))
}

export async function findCarriageById(id: number, db: Db = pool) {
  const { rows } = await db.query<Carriage>(`SELECT ${CARRIAGE_COLUMNS} FROM carriages WHERE id = $1`, [id])
  return rows[0]
}

export async function insertCarriage(db: Db, trainId: number, data: Omit<Carriage, 'id' | 'trainId' | 'isActive'>) {
  const { rows } = await db.query<Carriage>(
    `INSERT INTO carriages (train_id, carriage_no, seat_class, rows_count, layout)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${CARRIAGE_COLUMNS}`,
    [trainId, data.carriageNo, data.seatClass, data.rowsCount, data.layout],
  )
  return rows[0]
}

// Алгоритм 10.10: все места вагона одним запросом.
// generate_series даёт ряды 1..N, unnest — буквы ['A','B','C','D'];
// CROSS JOIN — каждый ряд с каждой буквой: 1A, 1B, … 15D
export async function insertSeats(db: Db, trainId: number, carriageNo: number, rowsCount: number, layout: string) {
  const letters = layout.replace(/_/g, '').split('')
  const { rows } = await db.query<Seat>(
    `INSERT INTO seats (train_id, carriage_no, row_no, seat_letter, seat_label)
     SELECT $1, $2, r, l, r::text || l
       FROM generate_series(1, $3::int) AS r
      CROSS JOIN unnest($4::text[]) AS l
      ORDER BY r, l
     RETURNING ${SEAT_COLUMNS}`,
    [trainId, carriageNo, rowsCount, letters],
  )
  return rows
}

export async function updateCarriage(db: Db, id: number, data: { seatClass?: SeatClass; isActive?: boolean }) {
  const { rows } = await db.query<Carriage>(
    `UPDATE carriages
        SET seat_class = COALESCE($2, seat_class),
            is_active  = COALESCE($3, is_active)
      WHERE id = $1
      RETURNING ${CARRIAGE_COLUMNS}`,
    [id, data.seatClass ?? null, data.isActive ?? null],
  )
  return rows[0]
}

export async function findSeatById(id: number, db: Db = pool) {
  const { rows } = await db.query<Seat & { trainId: number; carriageNo: number }>(
    `SELECT ${SEAT_COLUMNS}, train_id AS "trainId", carriage_no AS "carriageNo" FROM seats WHERE id = $1`,
    [id],
  )
  return rows[0]
}

export async function updateSeat(db: Db, id: number, isActive: boolean) {
  const { rows } = await db.query<Seat>(
    `UPDATE seats SET is_active = $2 WHERE id = $1 RETURNING ${SEAT_COLUMNS}`,
    [id, isActive],
  )
  return rows[0]
}

// Будущие подтверждённые билеты (поезд ещё не ушёл с места посадки).
// Нужны для правила 10.8: нельзя выключить место/вагон/поезд, если на них уже продано.
const FUTURE_TICKETS = `
  SELECT k.id, k.ticket_number AS "ticketNumber"
    FROM tickets k
    JOIN seats s       ON s.id = k.seat_id
    JOIN trip_stops fs ON fs.trip_id = k.trip_id AND fs.stop_order = k.from_stop_order
   WHERE k.status = 'CONFIRMED' AND fs.departure_at > now()`

type TicketRef = { id: number; ticketNumber: string }

export async function findFutureTicketsForSeat(seatId: number, db: Db = pool) {
  return (await db.query<TicketRef>(`${FUTURE_TICKETS} AND s.id = $1`, [seatId])).rows
}

export async function findFutureTicketsForCarriage(trainId: number, carriageNo: number, db: Db = pool) {
  return (await db.query<TicketRef>(`${FUTURE_TICKETS} AND s.train_id = $1 AND s.carriage_no = $2`, [trainId, carriageNo])).rows
}

export async function findFutureTicketsForTrain(trainId: number, db: Db = pool) {
  return (await db.query<TicketRef>(`${FUTURE_TICKETS} AND s.train_id = $1`, [trainId])).rows
}
