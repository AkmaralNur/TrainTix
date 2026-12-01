import { useState } from 'react'

type TicketStatus = 'upcoming' | 'completed' | 'cancelled'

type Ticket = {
  id: number
  number: string
  train: string
  date: string
  from: string
  to: string
  departure: string
  arrival: string
  carriage: number
  seat: string
  seatClass: string
  price: string
  status: TicketStatus
}

// Тестовые данные — потом заменим на GET /api/tickets
const mockTickets: Ticket[] = [
  { id: 1, number: 'TTX-7F3K9Q2M', train: 'T101', date: '05.12.2026', from: 'Prague', to: 'Brno', departure: '07:00', arrival: '09:30', carriage: 3, seat: '3C', seatClass: 'Эконом', price: '19.00 EUR', status: 'upcoming' },
  { id: 2, number: 'TTX-A2B4C6D8', train: 'T205', date: '20.12.2026', from: 'Brno', to: 'Vienna', departure: '13:15', arrival: '14:45', carriage: 1, seat: '2A', seatClass: 'Бизнес', price: '35.00 EUR', status: 'upcoming' },
  { id: 3, number: 'TTX-Q9W8E7R6', train: 'T101', date: '12.11.2026', from: 'Prague', to: 'Vienna', departure: '07:00', arrival: '11:00', carriage: 2, seat: '7B', seatClass: 'Эконом', price: '29.00 EUR', status: 'completed' },
  { id: 4, number: 'TTX-Z1X2C3V4', train: 'T310', date: '28.11.2026', from: 'Vienna', to: 'Prague', departure: '16:00', arrival: '20:00', carriage: 4, seat: '1D', seatClass: 'Эконом', price: '29.00 EUR', status: 'cancelled' },
]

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

function MyTicketsPage() {
  const [activeTab, setActiveTab] = useState<TicketStatus>('upcoming')
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const tickets = mockTickets.filter(
    (t) =>
      t.status === activeTab &&
      (!q || t.number.toLowerCase().includes(q) || t.from.toLowerCase().includes(q) || t.to.toLowerCase().includes(q)),
  )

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
            onClick={() => setActiveTab(tab.key)}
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

      {tickets.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state__icon" aria-hidden="true">🎫</div>
          <p>Билетов нет</p>
        </div>
      ) : (
        <div className="tickets-list">
          {tickets.map((t) => (
            <article key={t.id} className="card card--hover ticket">
              <div className="ticket__head">
                <span className="ticket__number">{t.number}</span>
                <span className={`badge badge--${t.status}`}>{statusText[t.status]}</span>
              </div>

              <div className="ticket__route">
                <div>
                  <div className="ticket__time">{t.departure}</div>
                  <div className="ticket__station">{t.from}</div>
                </div>
                <div className="ticket__line" aria-hidden="true">
                  ───►
                </div>
                <div>
                  <div className="ticket__time">{t.arrival}</div>
                  <div className="ticket__station">{t.to}</div>
                </div>
              </div>

              <div className="ticket__details">
                <span>Поезд {t.train}</span>
                <span>{t.date}</span>
                <span>
                  Вагон {t.carriage}, место {t.seat} · {t.seatClass}
                </span>
                <strong className="ticket__price">{t.price}</strong>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default MyTicketsPage
