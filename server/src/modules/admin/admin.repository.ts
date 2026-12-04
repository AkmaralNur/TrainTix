import { pool } from '../../db/pool'
import type { SeatClass, TicketStatus } from '../../db/types'
import type { ListAllTicketsQuery } from './admin.schema'

export type AdminTicketRow = {
  id: number
  ticketNumber: string
  status: TicketStatus
  passengerName: string
  userEmail: string
  tripId: number
  trainNumber: string
  serviceDate: string
  fromStationName: string
  toStationName: string
  departureAt: Date
  arrivalAt: Date
  carriageNo: number
  seatLabel: string
  seatClass: SeatClass
  price: string
  currency: string
  createdAt: Date
  cancelledAt: Date | null
  cancelledBy: string | null
}

// % и _ в ILIKE — спецсимволы, экранируем, чтобы искать буквально
const like = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`

// Все билеты с фильтрами. WHERE собирается только из переданных фильтров,
// все значения — параметрами $1, $2… (раздел 10.13).
// paged = false — без страниц (для выгрузки CSV, но не больше 10 000 строк)
export async function findAllTickets(q: ListAllTicketsQuery, paged: boolean) {
  const where: string[] = []
  const params: unknown[] = []
  const add = (sql: string, value: unknown) => {
    params.push(value)
    where.push(sql.replaceAll('?', `$${params.length}`))
  }

  if (q.status) add('k.status = ?', q.status)
  if (q.tripId) add('k.trip_id = ?', q.tripId)
  if (q.trainNumber) add('k.train_number = ?', q.trainNumber)
  if (q.dateFrom) add('t.service_date >= ?', q.dateFrom)
  if (q.dateTo) add('t.service_date <= ?', q.dateTo)
  if (q.stationId) add('(fs.station_id = ? OR ts.station_id = ?)', q.stationId) // посадка или выход
  if (q.email) add('u.email ILIKE ?', like(q.email))
  if (q.ticketNumber) add('k.ticket_number ILIKE ?', like(q.ticketNumber))

  const order = q.sort === 'departure_asc' ? 'fs.departure_at ASC, k.id ASC' : 'k.created_at DESC, k.id DESC'

  params.push(paged ? q.limit : 10_000, paged ? (q.page - 1) * q.limit : 0)
  const { rows } = await pool.query<AdminTicketRow & { total: number }>(
    `SELECT k.id, k.ticket_number AS "ticketNumber", k.status, k.passenger_name AS "passengerName",
            u.email AS "userEmail", k.trip_id AS "tripId", k.train_number AS "trainNumber",
            to_char(t.service_date, 'YYYY-MM-DD') AS "serviceDate",
            k.from_station_name AS "fromStationName", k.to_station_name AS "toStationName",
            fs.departure_at AS "departureAt", ts.arrival_at AS "arrivalAt",
            k.carriage_no AS "carriageNo", k.seat_label AS "seatLabel", k.seat_class AS "seatClass",
            k.price, k.currency, k.created_at AS "createdAt", k.cancelled_at AS "cancelledAt",
            k.cancelled_by AS "cancelledBy",
            COUNT(*) OVER () AS total
       FROM tickets k
       JOIN users u       ON u.id = k.user_id
       JOIN trips t       ON t.id = k.trip_id
       JOIN trip_stops fs ON fs.trip_id = k.trip_id AND fs.stop_order = k.from_stop_order
       JOIN trip_stops ts ON ts.trip_id = k.trip_id AND ts.stop_order = k.to_stop_order
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY ${order}
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  )
  return { rows: rows.map(({ total: _t, ...row }) => row), total: rows[0]?.total ?? 0 }
}
