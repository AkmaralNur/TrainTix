import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import CancelTicketDialog from '../components/CancelTicketDialog'
import { useLoad } from '../hooks/useLoad'
import { classText, formatDate, formatTime, type SeatClass } from '../utils/format'

// GET /api/tickets/:id (раздел 9.5, п. 11)
type Ticket = {
  id: number
  ticketNumber: string
  status: 'CONFIRMED' | 'CANCELLED'
  passengerName: string
  trainNumber: string
  date: string
  from: { name: string; departureAt: string; timezone: string }
  to: { name: string; arrivalAt: string; timezone: string }
  seat: { carriageNo: number; label: string; seatClass: SeatClass }
  price: { amount: string; currency: string }
  displayStatus: 'UPCOMING' | 'COMPLETED' | 'CANCELLED'
  canCancel: boolean
  createdAt: string
  cancelledAt: string | null
  cancelledBy: 'PASSENGER' | 'ADMIN' | null
  cancelReason: string | null
  scheduleChanged: boolean
}

const statusView = {
  UPCOMING: { text: '✅ Подтверждён', badge: 'upcoming' },
  COMPLETED: { text: 'Поездка завершена', badge: 'completed' },
  CANCELLED: { text: 'Отменён', badge: 'cancelled' },
}

// Полный билет (FR-16, FR-20). Чужой билет сервер не отдаст — будет 404
function TicketPage() {
  const { id } = useParams()
  const location = useLocation()
  const justBooked = (location.state as { justBooked?: boolean } | null)?.justBooked
  const { data: t, error, loading, reload } = useLoad<Ticket>(`/tickets/${id}`)
  const [cancelling, setCancelling] = useState(false)
  const [message, setMessage] = useState(justBooked ? 'Билет забронирован! Он уже в разделе «Мои билеты».' : '')

  if (loading && !t) return <p className="page-loading">Загрузка…</p>
  if (!t) {
    return (
      <div className="card empty-state">
        <div className="empty-state__icon" aria-hidden="true">🎫</div>
        <p>{error || 'Билет не найден'}</p>
        <Link to="/tickets" className="btn btn--outline">
          Мои билеты
        </Link>
      </div>
    )
  }

  const status = statusView[t.displayStatus]

  return (
    <section className="ticket-page">
      <Link to="/tickets" className="back-link">
        ← Мои билеты
      </Link>

      {message && <p className="alert alert--success">{message}</p>}
      {t.scheduleChanged && t.status === 'CONFIRMED' && (
        <p className="alert alert--info">Расписание рейса изменено — время ниже уже новое</p>
      )}
      {t.cancelledBy === 'ADMIN' && (
        <p className="alert alert--error">Рейс отменён перевозчиком{t.cancelReason ? `: ${t.cancelReason}` : ''}</p>
      )}

      <article className="card ticket-full">
        <header className="ticket-full__head">
          <h1 className="ticket-full__number">Билет {t.ticketNumber}</h1>
          <span className={`badge badge--${status.badge}`}>{status.text}</span>
        </header>

        <dl className="ticket-full__info">
          <div>
            <dt>Пассажир</dt>
            <dd>{t.passengerName}</dd>
          </div>
          <div>
            <dt>Поезд</dt>
            <dd>{t.trainNumber}</dd>
          </div>
          <div>
            <dt>Дата</dt>
            <dd>{formatDate(t.date)}</dd>
          </div>
        </dl>

        <div className="ticket__route ticket-full__route">
          <div>
            <div className="ticket__time">{formatTime(t.from.departureAt, t.from.timezone)}</div>
            <div className="ticket__station">{t.from.name}</div>
          </div>
          <div className="ticket__line" aria-hidden="true">
            ───►
          </div>
          <div>
            <div className="ticket__time">{formatTime(t.to.arrivalAt, t.to.timezone)}</div>
            <div className="ticket__station">{t.to.name}</div>
          </div>
        </div>

        <dl className="ticket-full__info">
          <div>
            <dt>Место</dt>
            <dd>
              Вагон {t.seat.carriageNo}, место {t.seat.label} · {classText[t.seat.seatClass]}
            </dd>
          </div>
          <div>
            <dt>Цена</dt>
            <dd>
              <strong>
                {t.price.amount} {t.price.currency}
              </strong>
            </dd>
          </div>
          <div>
            <dt>Куплен</dt>
            <dd>{new Date(t.createdAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</dd>
          </div>
          {t.cancelledAt && (
            <div>
              <dt>Отменён</dt>
              <dd>{new Date(t.cancelledAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</dd>
            </div>
          )}
        </dl>

        {t.canCancel && (
          <footer className="ticket-full__actions">
            <button type="button" className="btn btn--ghost-danger" onClick={() => setCancelling(true)}>
              Отменить билет
            </button>
          </footer>
        )}
      </article>

      {cancelling && (
        <CancelTicketDialog
          ticket={t}
          onClose={() => setCancelling(false)}
          onCancelled={() => {
            setCancelling(false)
            setMessage('Билет отменён. Место снова свободно.')
            reload()
          }}
        />
      )}
    </section>
  )
}

export default TicketPage
