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
