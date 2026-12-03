import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAdminData } from '../../admin/AdminDataContext'
import { formatDuration, nextId } from '../../admin/mockData'

function AdminRoutesPage() {
  const { routes, setRoutes, trains, stations } = useAdminData()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', trainId: String(trains[0]?.id ?? ''), departureTime: '08:00' })
  const [error, setError] = useState('')

  const stationName = (id: number) => stations.find((s) => s.id === id)?.name ?? '?'
  const trainNumber = (id: number) => trains.find((t) => t.id === id)?.number ?? '?'

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) return setError('Введите название маршрута')
    if (!form.trainId) return setError('Выберите поезд')

    const id = nextId(routes)
    setRoutes([
      ...routes,
      { id, name: form.name.trim(), trainId: Number(form.trainId), departureTime: form.departureTime, isActive: true, stops: [], fares: [] },
    ])
    navigate(`/admin/routes/${id}`) // сразу открываем редактор: добавить остановки и цены
  }

  return (
    <section>
      <h1 className="page-title">Маршруты</h1>

      <form className="card admin-form" onSubmit={handleSubmit} noValidate>
        <h2 className="admin-form__title">Новый маршрут</h2>
        <div className="admin-form__grid">
          <div className="form-field admin-form__wide">
            <label htmlFor="r-name">Название</label>
            <input id="r-name" placeholder="Prague – Ostrava" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="form-field">
            <label htmlFor="r-train">Поезд</label>
            <select id="r-train" value={form.trainId} onChange={(e) => setForm({ ...form, trainId: e.target.value })}>
              {trains.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.number}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="r-time">Отправление</label>
            <input id="r-time" type="time" value={form.departureTime} onChange={(e) => setForm({ ...form, departureTime: e.target.value })} />
          </div>
        </div>
        {error && <p className="alert alert--error">{error}</p>}
        <div className="admin-form__actions">
          <button type="submit" className="btn btn--primary">
            Создать и настроить
          </button>
        </div>
      </form>

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Маршрут</th>
              <th>Поезд</th>
              <th>Отправление</th>
              <th>Остановки</th>
              <th>В пути</th>
              <th aria-label="Действия" />
            </tr>
          </thead>
          <tbody>
            {routes.map((r) => {
              const last = r.stops[r.stops.length - 1]
              return (
                <tr key={r.id}>
                  <td>
                    <strong>{r.name}</strong>
                  </td>
                  <td>{trainNumber(r.trainId)}</td>
                  <td>{r.departureTime}</td>
                  <td>{r.stops.length ? r.stops.map((s) => stationName(s.stationId)).join(' → ') : 'нет остановок'}</td>
                  <td>{last?.arrivalOffsetMin != null ? formatDuration(last.arrivalOffsetMin) : '—'}</td>
                  <td className="table__actions">
                    <Link to={`/admin/routes/${r.id}`} className="btn btn--small btn--outline">
                      Остановки и цены
                    </Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default AdminRoutesPage
