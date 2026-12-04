import { pool, type Db } from '../../db/pool'
import type { Ticket } from '../../db/types'

// Только работа с данными: SQL-запросы к таблице tickets.

// Билет + дата рейса и время из расписания (не копия!),
// чтобы пассажир видел актуальное время, если расписание поменяли
export type TicketView = Ticket & {
  serviceDate: string
  departureAt: Date
  arrivalAt: Date
  fromTimezone: string // часовой пояс станции — чтобы показать местное время
  toTimezone: string
  scheduleChanged: boolean // админ менял время рейса
  tripCancelReason: string | null // причина, если рейс отменил админ
  cancelledBy: string | null
}

const TICKET_COLUMNS = `
  k.id,
  k.ticket_number     AS "ticketNumber",
  k.user_id           AS "userId",
  k.trip_id           AS "tripId",
  k.seat_id           AS "seatId",
  k.from_stop_order   AS "fromStopOrder",
  k.to_stop_order     AS "toStopOrder",
  k.price,
  k.currency,
  k.status,
  k.passenger_name    AS "passengerName",
  k.train_number      AS "trainNumber",
  k.carriage_no       AS "carriageNo",
  k.seat_label        AS "seatLabel",
  k.seat_class        AS "seatClass",
  k.from_station_name AS "fromStationName",
  k.to_station_name   AS "toStationName",
  k.created_at        AS "createdAt",
  k.cancelled_at      AS "cancelledAt"
`

// tickets k + рейс t + остановка посадки fs + остановка выхода ts
const TICKET_VIEW_FROM = `
  FROM tickets k
  JOIN trips t       ON t.id = k.trip_id
  JOIN trip_stops fs ON fs.trip_id = k.trip_id AND fs.stop_order = k.from_stop_order
  JOIN trip_stops ts ON ts.trip_id = k.trip_id AND ts.stop_order = k.to_stop_order
  JOIN stations sf   ON sf.id = fs.station_id
  JOIN stations st   ON st.id = ts.station_id
`

const VIEW_COLUMNS = `
  ${TICKET_COLUMNS},
  to_char(t.service_date, 'YYYY-MM-DD') AS "serviceDate",
  fs.departure_at AS "departureAt",
  ts.arrival_at   AS "arrivalAt",
  sf.timezone     AS "fromTimezone",
  st.timezone     AS "toTimezone",
  t.schedule_changed AS "scheduleChanged",
  t.cancel_reason    AS "tripCancelReason",
  k.cancelled_by     AS "cancelledBy"
`

export type FindByUserOptions = {
  status?: 'upcoming' | 'completed' | 'cancelled'
  q?: string
  limit: number
  offset: number
}

// Мои билеты: фильтр, поиск, сортировка и страницы — всё делает база
export async function findByUser(userId: number, opts: FindByUserOptions) {
  const where = ['k.user_id = $1']
  const params: unknown[] = [userId]

  // Статус для пассажира (раздел 10.7)
  if (opts.status === 'upcoming') where.push(`k.status = 'CONFIRMED' AND fs.departure_at > now()`)
  if (opts.status === 'completed') where.push(`k.status = 'CONFIRMED' AND fs.departure_at <= now()`)
  if (opts.status === 'cancelled') where.push(`k.status = 'CANCELLED'`)

  if (opts.q) {
    // % и _ в ILIKE — спецсимволы, экранируем их, чтобы искать буквально
    params.push(`%${opts.q.replace(/[\\%_]/g, '\\$&')}%`)
    const p = `$${params.length}`
    where.push(`(k.ticket_number ILIKE ${p} OR k.from_station_name ILIKE ${p} OR k.to_station_name ILIKE ${p})`)
  }

  // Предстоящие — сначала ближайшие, остальные — сначала новые
  const order = opts.status === 'upcoming' ? 'ASC' : 'DESC'

  params.push(opts.limit, opts.offset)
  const { rows } = await pool.query<TicketView & { total: number }>(
    `SELECT ${VIEW_COLUMNS},
            COUNT(*) OVER () AS total  -- сколько всего найдено (для страниц)
     ${TICKET_VIEW_FROM}
     WHERE ${where.join(' AND ')}
     ORDER BY fs.departure_at ${order}, k.id ${order}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  )

  return { items: rows, total: rows[0]?.total ?? 0 }
}

// Чужой билет не находится — так пассажир не увидит чужие билеты
export async function findByIdForUser(id: number, userId: number, db: Db = pool) {
  const { rows } = await db.query<TicketView>(
    `SELECT ${VIEW_COLUMNS} ${TICKET_VIEW_FROM} WHERE k.id = $1 AND k.user_id = $2`,
    [id, userId],
  )
  return rows[0]
}

export async function existsByNumber(ticketNumber: string, db: Db = pool) {
  const { rowCount } = await db.query('SELECT 1 FROM tickets WHERE ticket_number = $1', [ticketNumber])
  return (rowCount ?? 0) > 0
}

// status не передаём — база поставит DEFAULT 'CONFIRMED'
export async function insertTicket(
  data: Omit<Ticket, 'id' | 'createdAt' | 'cancelledAt' | 'status'>,
  db: Db = pool,
): Promise<number> {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO tickets (
       ticket_number, user_id, trip_id, seat_id, from_stop_order, to_stop_order,
       price, currency, passenger_name, train_number, carriage_no, seat_label,
       seat_class, from_station_name, to_station_name
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     RETURNING id`,
    [
      data.ticketNumber, data.userId, data.tripId, data.seatId, data.fromStopOrder, data.toStopOrder,
      data.price, data.currency, data.passengerName, data.trainNumber, data.carriageNo, data.seatLabel,
      data.seatClass, data.fromStationName, data.toStationName,
    ],
  )
  return rows[0].id
}

// Отмена билета пассажиром (раздел 10.5) — один безопасный запрос.
// Отменится только СВОЙ, ПОДТВЕРЖДЁННЫЙ билет, и только ДО отправления со станции посадки.
// Если нажать «Отменить» дважды, второй раз ничего не обновится (0 строк).
// Билет не удаляется — остаётся в истории со статусом CANCELLED
export async function cancelForUser(db: Db, id: number, userId: number): Promise<boolean> {
  const { rowCount } = await db.query(
    `UPDATE tickets k
        SET status = 'CANCELLED', cancelled_at = now(), cancelled_by = 'PASSENGER'
       FROM trip_stops s
      WHERE k.id = $1
        AND k.user_id = $2
        AND k.status = 'CONFIRMED'
        AND s.trip_id = k.trip_id AND s.stop_order = k.from_stop_order
        AND s.departure_at > now()`,
    [id, userId],
  )
  return (rowCount ?? 0) > 0
}
