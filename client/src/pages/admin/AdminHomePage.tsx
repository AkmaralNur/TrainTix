import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { errorText } from '../../admin/errorText'
import { todayIso } from '../../admin/format'
import type { AdminTicket, Paged, RouteListItem, Station, TrainListItem, Trip } from '../../admin/types'

const sections = [
  { to: '/admin/stations', icon: '🚉', title: 'Станции', text: 'Добавить станцию, изменить название, выключить' },
  { to: '/admin/trains', icon: '🚆', title: 'Поезда', text: 'Поезда, вагоны, схема мест' },
  { to: '/admin/routes', icon: '🗺️', title: 'Маршруты', text: 'Остановки, время в пути, цены' },
  { to: '/admin/trips', icon: '📅', title: 'Рейсы', text: 'Создать рейсы на даты, изменить время, отменить' },
  { to: '/admin/bookings', icon: '🎫', title: 'Бронирования', text: 'Все билеты, фильтры, выгрузка в CSV' },
]

type Stat = { label: string; value: string | number }

function AdminHomePage() {
  const [stats, setStats] = useState<Stat[] | null>(null)
  const [error, setError] = useState('')

  // Цифры собираем из нескольких запросов сразу (Promise.all — параллельно)
  useEffect(() => {
    Promise.all([
      api<Station[]>('/admin/stations'),
      api<TrainListItem[]>('/admin/trains'),
      api<RouteListItem[]>('/admin/routes'),
      api<Paged<Trip>>(`/admin/trips?status=SCHEDULED&dateFrom=${todayIso()}&limit=1`),
      api<Paged<AdminTicket>>('/admin/tickets?status=CONFIRMED&limit=1'),
      api<Paged<AdminTicket>>('/admin/tickets?status=CANCELLED&limit=1'),
    ])
      .then(([stations, trains, routes, trips, sold, cancelled]) =>
        setStats([
          { label: 'Активных станций', value: stations.filter((s) => s.isActive).length },
          { label: 'Поездов / мест', value: `${trains.length} / ${trains.reduce((sum, t) => sum + t.seatsCount, 0)}` },
          { label: 'Маршрутов', value: routes.length },
          { label: 'Рейсов впереди', value: trips.total },
          { label: 'Билетов продано', value: sold.total },
          { label: 'Билетов отменено', value: cancelled.total },
        ]),
      )
      .catch((err) => setError(errorText(err)))
  }, [])

  return (
    <section>
      <h1 className="page-title">Обзор</h1>

      {error && <p className="alert alert--error">{error}</p>}
      {!stats && !error && <p className="page-loading">Загрузка…</p>}
      {stats && (
        <div className="stats">
          {stats.map((s) => (
            <div key={s.label} className="card stat">
              <div className="stat__value">{s.value}</div>
              <div className="stat__label">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      <h2 className="section-title">Разделы</h2>
      <div className="cards-grid">
        {sections.map((s) => (
          <Link key={s.to} to={s.to} className="card card--hover">
            <div className="card__icon" aria-hidden="true">
              {s.icon}
            </div>
            <h3 className="card__title">{s.title}</h3>
            <p className="card__text">{s.text}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}

export default AdminHomePage
