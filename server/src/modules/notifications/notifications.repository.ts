import { config } from '../../config'
import type { Db } from '../../db/pool'

export type EmailType = 'BOOKING_CONFIRMED' | 'TICKET_CANCELLED' | 'TRIP_CANCELLED' | 'SCHEDULE_CHANGED'

// Поставить письма в очередь email_outbox (раздел 10.11) — по одному на каждый билет.
// Само письмо отправит отдельный отправщик позже. Здесь мы только записываем,
// что и кому отправить, в той же транзакции, что и изменение.
//
// Данные для письма собирает сама база (jsonb_build_object), время — по часовому поясу маршрута.
// extraByTicket — дополнительные поля для конкретных билетов (например, старое время).
export async function queueTicketEmails(
  db: Db,
  type: EmailType,
  ticketIds: number[],
  options: { reason?: string | null; extraByTicket?: Record<number, object> } = {},
): Promise<number> {
  if (ticketIds.length === 0) return 0

  const { rowCount } = await db.query(
    `INSERT INTO email_outbox (type, to_email, user_id, ticket_id, payload)
     SELECT $1, u.email, u.id, k.id,
            jsonb_build_object(
              'ticketId',      k.id,
              'ticketNumber',  k.ticket_number,
              'passengerName', k.passenger_name,
              'trainNumber',   k.train_number,
              'date',          to_char(t.service_date, 'DD.MM.YYYY'),
              'fromName',      k.from_station_name,
              'toName',        k.to_station_name,
              'departure',     to_char(fs.departure_at AT TIME ZONE r.timezone, 'HH24:MI'),
              'arrival',       to_char(ts.arrival_at AT TIME ZONE r.timezone, 'HH24:MI'),
              'carriageNo',    k.carriage_no,
              'seatLabel',     k.seat_label,
              'seatClass',     CASE k.seat_class WHEN 'BUSINESS' THEN 'Бизнес' ELSE 'Эконом' END,
              'price',         k.price::text || ' ' || k.currency,
              'reason',        $3::text,
              'ticketUrl',     $4::text || '/tickets/' || k.id
            ) || COALESCE($5::jsonb -> k.id::text, '{}'::jsonb)
       FROM tickets k
       JOIN users u       ON u.id = k.user_id
       JOIN trips t       ON t.id = k.trip_id
       JOIN routes r      ON r.id = t.route_id
       JOIN trip_stops fs ON fs.trip_id = k.trip_id AND fs.stop_order = k.from_stop_order
       JOIN trip_stops ts ON ts.trip_id = k.trip_id AND ts.stop_order = k.to_stop_order
      WHERE k.id = ANY($2::bigint[])`,
    [type, ticketIds, options.reason ?? null, config.appUrl, JSON.stringify(options.extraByTicket ?? {})],
  )
  return rowCount ?? 0
}
