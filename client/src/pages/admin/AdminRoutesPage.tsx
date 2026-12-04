import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api'
import { errorText } from '../../admin/errorText'
import { formatDuration } from '../../admin/format'
import type { RouteDetails, RouteListItem, Station, TrainListItem } from '../../admin/types'
import { useLoad } from '../../admin/useLoad'

function AdminRoutesPage() {
  const navigate = useNavigate()
  const { data: routes, error: loadError, loading } = useLoad<RouteListItem[]>('/admin/routes')
  const { data: trains } = useLoad<TrainListItem[]>('/admin/trains')
  const { data: stations } = useLoad<Station[]>('/admin/stations')
  const [form, setForm] = useState({ name: '', trainId: '', departureTime: '08:00', fromId: '', toId: '', minutes: '120' })
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  const activeStations = (stations ?? []).filter((s) => s.isActive)

  // Новый маршрут создаётся сразу с первой и последней станцией (сервер требует минимум 2 остановки).
  // Промежуточные остановки и цены добавляются потом в редакторе
  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const minutes = Number(form.minutes)
    if (!form.name.trim()) return setError('Введите название маршрута')
    if (!form.trainId) return setError('Выберите поезд')
    if (!form.fromId || !form.toId) return setError('Выберите станции отправления и прибытия')
    if (form.fromId === form.toId) return setError('Станции должны быть разными')
    if (!Number.isInteger(minutes) || minutes < 1) return setError('Время в пути — целое число минут')

    setSending(true)
    try {
      const route = await api<RouteDetails>('/admin/routes', {
        method: 'POST',
        body: {
          name: form.name.trim(),
          trainId: Number(form.trainId),
          departureTime: form.departureTime,
          stops: [
            { stationId: Number(form.fromId), arrivalOffsetMin: null, departureOffsetMin: 0 },
            { stationId: Number(form.toId), arrivalOffsetMin: minutes, departureOffsetMin: null },
          ],
        },
      })
      navigate(`/admin/routes/${route.id}`) // сразу в редактор: остановки и цены
    } catch (err) {
      setError(errorText(err))
      setSending(false)
    }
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
              <option value="">Выберите</option>
              {(trains ?? []).map((t) => (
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
          <div className="form-field">
            <label htmlFor="r-from">Откуда</label>
            <select id="r-from" value={form.fromId} onChange={(e) => setForm({ ...form, fromId: e.target.value })}>
              <option value="">Выберите</option>
              {activeStations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="r-to">Куда</label>
            <select id="r-to" value={form.toId} onChange={(e) => setForm({ ...form, toId: e.target.value })}>
              <option value="">Выберите</option>
              {activeStations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="r-min">В пути, минут</label>
            <input id="r-min" type="number" min={1} value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} />
          </div>
        </div>
        {error && <p className="alert alert--error">{error}</p>}
        <div className="admin-form__actions">
          <button type="submit" className="btn btn--primary" disabled={sending}>
            Создать и настроить
          </button>
        </div>
      </form>

      {loadError && <p className="alert alert--error">{loadError}</p>}
      {loading && !routes ? (
        <p className="page-loading">Загрузка…</p>
      ) : (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Маршрут</th>
                <th>Поезд</th>
                <th>Отправление</th>
                <th>Остановки</th>
                <th>В пути</th>
                <th>Статус</th>
                <th aria-label="Действия" />
              </tr>
            </thead>
            <tbody>
              {(routes ?? []).map((r) => (
                <tr key={r.id} className={r.isActive ? '' : 'table__row--off'}>
                  <td>
                    <strong>{r.name}</strong>
                  </td>
                  <td>{r.trainNumber}</td>
                  <td>{r.departureTime}</td>
                  <td>{r.stations.length ? r.stations.join(' → ') : 'нет остановок'}</td>
                  <td>{r.durationMin != null ? formatDuration(r.durationMin) : '—'}</td>
                  <td>
                    <span className={`badge ${r.isActive ? 'badge--upcoming' : 'badge--cancelled'}`}>
                      {r.isActive ? 'Активен' : 'Выключен'}
                    </span>
                  </td>
                  <td className="table__actions">
                    <Link to={`/admin/routes/${r.id}`} className="btn btn--small btn--outline">
                      Остановки и цены
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default AdminRoutesPage
