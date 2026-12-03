import { useState, type FormEvent } from 'react'
import { useAdminData } from '../../admin/AdminDataContext'
import { formatDate, nextId, type Trip } from '../../admin/mockData'
import ConfirmDialog from '../../components/ConfirmDialog'

// Дни недели в порядке getUTCDay(): 0 — воскресенье
const weekdays = [
  { day: 1, label: 'Пн' },
  { day: 2, label: 'Вт' },
  { day: 3, label: 'Ср' },
  { day: 4, label: 'Чт' },
  { day: 5, label: 'Пт' },
  { day: 6, label: 'Сб' },
  { day: 0, label: 'Вс' },
]

const TODAY = new Date().toISOString().slice(0, 10)

// Все даты от from до to включительно: ['2026-12-05', '2026-12-06', ...]
function datesBetween(from: string, to: string): string[] {
  const result: string[] = []
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    result.push(d.toISOString().slice(0, 10))
  }
  return result
}

function AdminTripsPage() {
  const { trips, setTrips, routes, trains } = useAdminData()
  const [form, setForm] = useState({ routeId: String(routes[0]?.id ?? ''), dateFrom: TODAY, dateTo: TODAY, days: [1, 2, 3, 4, 5, 6, 0] })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState({ routeId: '', status: '', from: '' })
  const [cancelling, setCancelling] = useState<Trip | null>(null) // рейс, который хотим отменить
  const [reason, setReason] = useState('')

  const routeOf = (id: number) => routes.find((r) => r.id === id)
  const trainOf = (routeId: number) => trains.find((t) => t.id === routeOf(routeId)?.trainId)

  function toggleDay(day: number) {
    setForm({ ...form, days: form.days.includes(day) ? form.days.filter((d) => d !== day) : [...form.days, day] })
  }

  // Создать рейсы на каждый подходящий день. Даты, где рейс уже есть, пропускаем (UNIQUE route_id + date)
  function handleCreate(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    const routeId = Number(form.routeId)
    if (!routeId) return setError('Выберите маршрут')
    if (form.dateFrom < TODAY) return setError('Нельзя создавать рейсы в прошлом')
    if (form.dateTo < form.dateFrom) return setError('Дата «по» раньше даты «с»')
    if (form.days.length === 0) return setError('Выберите хотя бы один день недели')

    const dates = datesBetween(form.dateFrom, form.dateTo)
    if (dates.length > 366) return setError('Не больше года за один раз')

    const wanted = dates.filter((d) => form.days.includes(new Date(`${d}T00:00:00Z`).getUTCDay()))
    const existing = new Set(trips.filter((t) => t.routeId === routeId).map((t) => t.serviceDate))
    const fresh = wanted.filter((d) => !existing.has(d))

    let id = nextId(trips)
    const created: Trip[] = fresh.map((serviceDate) => ({ id: id++, routeId, serviceDate, status: 'SCHEDULED', cancelReason: null, soldSeats: 0 }))
    setTrips([...trips, ...created])
    setError('')
    setMessage(`Создано рейсов: ${created.length}. Пропущено (уже были): ${wanted.length - fresh.length}`)
  }

  function confirmCancel() {
    if (!cancelling) return
    setTrips(trips.map((t) => (t.id === cancelling.id ? { ...t, status: 'CANCELLED', cancelReason: reason.trim() } : t)))
    setMessage(
      cancelling.soldSeats
        ? `Рейс отменён. ${cancelling.soldSeats} пассажирам ушло бы письмо об отмене`
        : 'Рейс отменён',
    )
    setCancelling(null)
    setReason('')
  }

  const visible = trips
    .filter(
      (t) =>
        (!filter.routeId || t.routeId === Number(filter.routeId)) &&
        (!filter.status || t.status === filter.status) &&
        (!filter.from || t.serviceDate >= filter.from),
    )
    .sort((a, b) => a.serviceDate.localeCompare(b.serviceDate))

  return (
    <section>
      <h1 className="page-title">Рейсы</h1>

      <form className="card admin-form" onSubmit={handleCreate} noValidate>
        <h2 className="admin-form__title">Создать рейсы на даты</h2>
        <div className="admin-form__grid">
          <div className="form-field">
            <label htmlFor="tp-route">Маршрут</label>
            <select id="tp-route" value={form.routeId} onChange={(e) => setForm({ ...form, routeId: e.target.value })}>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.departureTime})
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="tp-from">С</label>
            <input id="tp-from" type="date" min={TODAY} value={form.dateFrom} onChange={(e) => setForm({ ...form, dateFrom: e.target.value })} />
          </div>
          <div className="form-field">
            <label htmlFor="tp-to">По</label>
            <input id="tp-to" type="date" min={form.dateFrom} value={form.dateTo} onChange={(e) => setForm({ ...form, dateTo: e.target.value })} />
          </div>
        </div>

        <fieldset className="weekdays">
          <legend>Дни недели</legend>
          {weekdays.map((w) => (
            <label key={w.day} className={`weekdays__item ${form.days.includes(w.day) ? 'weekdays__item--on' : ''}`}>
              <input type="checkbox" checked={form.days.includes(w.day)} onChange={() => toggleDay(w.day)} />
              {w.label}
            </label>
          ))}
        </fieldset>

        {error && <p className="alert alert--error">{error}</p>}
        {message && <p className="alert alert--success">{message}</p>}
        <div className="admin-form__actions">
          <button type="submit" className="btn btn--primary">
            Создать рейсы
          </button>
        </div>
      </form>

      <div className="admin-toolbar">
        <div className="form-field">
          <label htmlFor="tf-route">Маршрут</label>
          <select id="tf-route" value={filter.routeId} onChange={(e) => setFilter({ ...filter, routeId: e.target.value })}>
            <option value="">Все</option>
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="tf-status">Статус</label>
          <select id="tf-status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
            <option value="">Все</option>
            <option value="SCHEDULED">По расписанию</option>
            <option value="CANCELLED">Отменённые</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="tf-from">Начиная с даты</label>
          <input id="tf-from" type="date" value={filter.from} onChange={(e) => setFilter({ ...filter, from: e.target.value })} />
        </div>
        <span className="admin-toolbar__count">Найдено: {visible.length}</span>
      </div>

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Дата</th>
              <th>Маршрут</th>
              <th>Поезд</th>
              <th>Отправление</th>
              <th>Продано</th>
              <th>Статус</th>
              <th aria-label="Действия" />
            </tr>
          </thead>
          <tbody>
            {visible.map((t) => {
              const route = routeOf(t.routeId)
              const past = t.serviceDate < TODAY
              return (
                <tr key={t.id} className={t.status === 'CANCELLED' ? 'table__row--off' : ''}>
                  <td>
                    <strong>{formatDate(t.serviceDate)}</strong>
                  </td>
                  <td>{route?.name}</td>
                  <td>{trainOf(t.routeId)?.number}</td>
                  <td>{route?.departureTime ?? '—'}</td>
                  <td>{t.soldSeats}</td>
                  <td>
                    {t.status === 'CANCELLED' ? (
                      <span className="badge badge--cancelled" title={t.cancelReason ?? ''}>
                        Отменён{t.cancelReason ? `: ${t.cancelReason}` : ''}
                      </span>
                    ) : past ? (
                      <span className="badge badge--completed">Прошёл</span>
                    ) : (
                      <span className="badge badge--upcoming">По расписанию</span>
                    )}
                  </td>
                  <td className="table__actions">
                    {t.status === 'SCHEDULED' && !past && (
                      <button type="button" className="btn btn--small btn--ghost-danger" onClick={() => setCancelling(t)}>
                        Отменить
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {cancelling && (
        <ConfirmDialog
          title={`Отменить рейс ${formatDate(cancelling.serviceDate)}?`}
          confirmText="Отменить рейс"
          danger
          confirmDisabled={!reason.trim()}
          onConfirm={confirmCancel}
          onCancel={() => {
            setCancelling(null)
            setReason('')
          }}
        >
          <p>
            {routeOf(cancelling.routeId)?.name}. Продано билетов: <strong>{cancelling.soldSeats}</strong>. Все они будут отменены,
            пассажиры получат письмо.
          </p>
          <div className="form-field">
            <label htmlFor="cancel-reason">Причина (увидят пассажиры)</label>
            <input id="cancel-reason" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ремонт путей" />
          </div>
        </ConfirmDialog>
      )}
    </section>
  )
}

export default AdminTripsPage
