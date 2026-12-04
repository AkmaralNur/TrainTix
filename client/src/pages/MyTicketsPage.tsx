import { useEffect, useState } from 'react'
import { api, ApiError } from '../api'
import ConfirmDialog from '../components/ConfirmDialog'

type TicketStatus = 'upcoming' | 'completed' | 'cancelled'

// Билет в том виде, как его отдаёт GET /api/tickets (раздел 9.5)
type Ticket = {
  id: number
  ticketNumber: string
  trainNumber: string
  date: string // '2026-12-05'
  from: { name: string; departureAt: string }
  to: { name: string; arrivalAt: string }
  seat: { carriageNo: number; label: string; seatClass: 'ECONOMY' | 'BUSINESS' }
  price: { amount: string; currency: string }
  displayStatus: 'UPCOMING' | 'COMPLETED' | 'CANCELLED'
  canCancel: boolean // сервер разрешает отмену: билет подтверждён и поезд ещё не ушёл
}

type TicketsResponse = { items: Ticket[]; page: number; total: number }

const tabs: { key: TicketStatus; label: string }[] = [
  { key: 'upcoming', label: 'Предстоящие' },
  { key: 'completed', label: 'Завершённые' },
  { key: 'cancelled', label: 'Отменённые' },
]

const statusText: Record<TicketStatus, string> = {
  upcoming: 'Предстоящий',
  completed: 'Завершён',
  cancelled: 'Отменён',
}

const classText = { ECONOMY: 'Эконом', BUSINESS: 'Бизнес' }

// Время показываем по часовому поясу станций (Прага и Вена — один пояс)
function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Prague' })
}

// '2026-12-05' → '05.12.2026'
function formatDate(date: string) {
  return date.split('-').reverse().join('.')
}

function MyTicketsPage() {
  const [activeTab, setActiveTab] = useState<TicketStatus>('upcoming')
  const [query, setQuery] = useState('')
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0) // +1 — загрузить список заново
  const [cancelling, setCancelling] = useState<Ticket | null>(null) // билет, который хотим отменить
  const [cancelError, setCancelError] = useState('')
  const [message, setMessage] = useState('')

  // Загружаем билеты при смене вкладки или поиска.
  // Поиск ждёт 300 мс после последней буквы, чтобы не слать запрос на каждое нажатие.
  useEffect(() => {
    let cancelled = false // ответ на старый запрос не должен затереть новый
    const params = new URLSearchParams({ status: activeTab })
    if (query.trim()) params.set('q', query.trim())

    const timer = setTimeout(() => {
      setLoading(true)
      api<TicketsResponse>(`/tickets?${params}`)
        .then((data) => {
          if (!cancelled) {
            setTickets(data.items)
            setError('')
          }
        })
        .catch((err) => {
          if (!cancelled) setError(err instanceof ApiError ? err.message : 'Не удалось загрузить билеты')
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }, 300)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [activeTab, query, reloadKey])

  // POST /api/tickets/:id/cancel — билет не удаляется, а получает статус «Отменён»
  async function confirmCancel() {
    if (!cancelling) return
    setCancelError('')
    try {
      await api(`/tickets/${cancelling.id}/cancel`, { method: 'POST' })
      setMessage(`Билет ${cancelling.ticketNumber} отменён. Он теперь во вкладке «Отменённые»`)
      setCancelling(null)
      setReloadKey((k) => k + 1)
    } catch (err) {
      setCancelError(err instanceof ApiError ? err.message : 'Не удалось отменить билет')
    }
  }

  return (
    <section>
      <h1 className="page-title">Мои билеты</h1>

      <div className="tabs" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeTab === tab.key}
            className={`tabs__item ${activeTab === tab.key ? 'tabs__item--active' : ''}`}
            onClick={() => {
              setActiveTab(tab.key)
              setMessage('')
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="form-field tickets__search">
        <label htmlFor="ticket-search">Поиск по номеру или станции</label>
        <input
          id="ticket-search"
          placeholder="Например, TTX-7F3K или Prague"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {message && <p className="alert alert--success">{message}</p>}

      {error ? (
        <p className="alert alert--error">{error}</p>
      ) : loading ? (
        <p className="page-loading">Загрузка…</p>
      ) : tickets.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state__icon" aria-hidden="true">🎫</div>
          <p>Билетов нет</p>
        </div>
      ) : (
        <div className="tickets-list">
          {tickets.map((t) => {
            const status = t.displayStatus.toLowerCase() as TicketStatus
            return (
              <article key={t.id} className="card card--hover ticket">
                <div className="ticket__head">
                  <span className="ticket__number">{t.ticketNumber}</span>
                  <span className={`badge badge--${status}`}>{statusText[status]}</span>
                </div>

                <div className="ticket__route">
                  <div>
                    <div className="ticket__time">{formatTime(t.from.departureAt)}</div>
                    <div className="ticket__station">{t.from.name}</div>
                  </div>
                  <div className="ticket__line" aria-hidden="true">
                    ───►
                  </div>
                  <div>
                    <div className="ticket__time">{formatTime(t.to.arrivalAt)}</div>
                    <div className="ticket__station">{t.to.name}</div>
                  </div>
                </div>

                <div className="ticket__details">
                  <span>Поезд {t.trainNumber}</span>
                  <span>{formatDate(t.date)}</span>
                  <span>
                    Вагон {t.seat.carriageNo}, место {t.seat.label} · {classText[t.seat.seatClass]}
                  </span>
                  <strong className="ticket__price">
                    {t.price.amount} {t.price.currency}
                  </strong>
                </div>

                {t.canCancel && (
                  <div className="ticket__actions">
                    <button
                      type="button"
                      className="btn btn--small btn--ghost-danger"
                      onClick={() => {
                        setCancelError('')
                        setCancelling(t)
                      }}
                    >
                      Отменить билет
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {cancelling && (
        <ConfirmDialog
          title={`Отменить билет ${cancelling.ticketNumber}?`}
          confirmText="Отменить билет"
          danger
          onConfirm={confirmCancel}
          onCancel={() => setCancelling(null)}
        >
          <p>
            {cancelling.from.name} → {cancelling.to.name}, {formatDate(cancelling.date)}, отправление{' '}
            {formatTime(cancelling.from.departureAt)}. Место {cancelling.seat.label} снова станет свободным.
          </p>
          {cancelError && <p className="alert alert--error">{cancelError}</p>}
        </ConfirmDialog>
      )}
    </section>
  )
}

export default MyTicketsPage
