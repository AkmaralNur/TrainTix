import { Link } from 'react-router-dom'
import { useAdminData } from '../../admin/AdminDataContext'
import { seatsInCarriage } from '../../admin/mockData'

const TODAY = new Date().toISOString().slice(0, 10)

const sections = [
  { to: '/admin/stations', icon: '🚉', title: 'Станции', text: 'Добавить станцию, изменить название, выключить' },
  { to: '/admin/trains', icon: '🚆', title: 'Поезда', text: 'Поезда, вагоны, схема мест' },
  { to: '/admin/routes', icon: '🗺️', title: 'Маршруты', text: 'Остановки, время в пути, цены' },
  { to: '/admin/trips', icon: '📅', title: 'Рейсы', text: 'Создать рейсы на даты, отменить рейс' },
  { to: '/admin/bookings', icon: '🎫', title: 'Бронирования', text: 'Все билеты, фильтры, выгрузка в CSV' },
]

function AdminHomePage() {
  const { stations, trains, routes, trips, bookings } = useAdminData()

  const seats = trains.reduce((sum, t) => sum + t.carriages.reduce((s, c) => s + seatsInCarriage(c), 0), 0)
  const confirmed = bookings.filter((b) => b.status === 'CONFIRMED')
  const revenue = confirmed.reduce((sum, b) => sum + Number(b.price), 0)

  const stats = [
    { label: 'Активных станций', value: stations.filter((s) => s.isActive).length },
    { label: 'Поездов / мест', value: `${trains.length} / ${seats}` },
    { label: 'Маршрутов', value: routes.length },
    { label: 'Рейсов впереди', value: trips.filter((t) => t.status === 'SCHEDULED' && t.serviceDate >= TODAY).length },
    { label: 'Билетов продано', value: confirmed.length },
    { label: 'Выручка', value: `${revenue.toFixed(2)} EUR` },
  ]

  return (
    <section>
      <h1 className="page-title">Обзор</h1>

      <div className="stats">
        {stats.map((s) => (
          <div key={s.label} className="card stat">
            <div className="stat__value">{s.value}</div>
            <div className="stat__label">{s.label}</div>
          </div>
        ))}
      </div>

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
