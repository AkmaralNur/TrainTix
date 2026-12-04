import { useState, type FormEvent } from 'react'
import { api, ApiError } from '../../api'
import { errorText } from '../../admin/errorText'
import { formatDate, formatTime, todayIso } from '../../admin/format'
import type { Paged, RouteListItem, Trip, TripDetails } from '../../admin/types'
import { useLoad } from '../../admin/useLoad'
import ConfirmDialog from '../../components/ConfirmDialog'

// 1 — понедельник … 7 — воскресенье (так ждёт сервер, раздел 9.6)
const weekdays = [
  { day: 1, label: 'Пн' },
  { day: 2, label: 'Вт' },
  { day: 3, label: 'Ср' },
  { day: 4, label: 'Чт' },
  { day: 5, label: 'Пт' },
  { day: 6, label: 'Сб' },
  { day: 7, label: 'Вс' },
]

// Время ISO + минуты → новое время ISO
const shift = (iso: string | null, minutes: number) => (iso ? new Date(Date.parse(iso) + minutes * 60_000).toISOString() : null)

function AdminTripsPage() {
  const { data: routes } = useLoad<RouteListItem[]>('/admin/routes')
  const [filter, setFilter] = useState({ routeId: '', status: '', dateFrom: todayIso() })

  // Фильтры уходят на сервер в адресе: /admin/trips?routeId=1&status=SCHEDULED&dateFrom=…
  const params = new URLSearchParams({ limit: '100' })
  Object.entries(filter).forEach(([k, v]) => v && params.set(k, v))
  const { data: trips, error: loadError, loading, reload } = useLoad<Paged<Trip>>(`/admin/trips?${params}`)

  const [form, setForm] = useState({ routeId: '', dateFrom: todayIso(), dateTo: todayIso(), days: [1, 2, 3, 4, 5, 6, 7] })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  // Отмена рейса
  const [cancelling, setCancelling] = useState<Trip | null>(null)
  const [reason, setReason] = useState('')

  // Задержка рейса: сдвинуть время, начиная с выбранной остановки
  const [delaying, setDelaying] = useState<TripDetails | null>(null)
  const [delay, setDelay] = useState({ fromStop: 0, minutes: '15' })
  const [needConfirm, setNeedConfirm] = useState(0) // сколько билетов затронуто (если сервер попросил подтвердить)
  const [dialogError, setDialogError] = useState('')

  function toggleDay(day: number) {
    setForm({ ...form, days: form.days.includes(day) ? form.days.filter((d) => d !== day) : [...form.days, day] })
  }

  // POST /api/admin/trips — рейсы на каждый подходящий день; уже существующие даты сервер пропустит
  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    if (!form.routeId) return setError('Выберите маршрут')
    if (form.dateTo < form.dateFrom) return setError('Дата «по» раньше даты «с»')
    if (form.days.length === 0) return setError('Выберите хотя бы один день недели')

    setSending(true)
    try {
      const result = await api<{ created: number; skipped: number }>('/admin/trips', {
        method: 'POST',
        body: { routeId: Number(form.routeId), dateFrom: form.dateFrom, dateTo: form.dateTo, weekdays: form.days },
      })
      setError('')
      setMessage(`Создано рейсов: ${result.created}. Пропущено (уже были): ${result.skipped}`)
      reload()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSending(false)
    }
  }

  // POST /api/admin/trips/:id/cancel. Окно подтверждения уже показало число билетов → confirm: true
  async function confirmCancel() {
    if (!cancelling) return
    setDialogError('')
    try {
      const result = await api<{ ticketsCancelled: number; emailsQueued: number }>(`/admin/trips/${cancelling.id}/cancel`, {
        method: 'POST',
        body: { reason: reason.trim(), confirm: true },
      })
      setMessage(
        result.ticketsCancelled
          ? `Рейс отменён. Отменено билетов: ${result.ticketsCancelled}, писем в очереди: ${result.emailsQueued}`
          : 'Рейс отменён',
      )
      closeDialogs()
      reload()
    } catch (err) {
      setDialogError(errorText(err))
    }
  }

  async function openDelay(t: Trip) {
    setMessage('')
    setError('')
    try {
      setDelaying(await api<TripDetails>(`/admin/trips/${t.id}`)) // нужны остановки рейса
      setDelay({ fromStop: 0, minutes: '15' })
    } catch (err) {
      setError(errorText(err))
    }
  }

  // PATCH /api/admin/trips/:id/schedule. Если есть билеты, сервер сначала ответит 409 —
  // показываем, сколько пассажиров затронуто, и повторяем с confirm: true
  async function confirmDelay() {
    if (!delaying) return
    const minutes = Number(delay.minutes)
    if (!Number.isInteger(minutes) || minutes === 0) return setDialogError('Минуты — целое число, не 0 (можно отрицательное)')
    setDialogError('')

    const stops = delaying.stops
      .filter((s) => s.stopOrder >= delay.fromStop)
      .map((s) => ({
        stopOrder: s.stopOrder,
        // На первой из сдвигаемых остановок прибытие оставляем, если сдвиг начинается со стоянки
        arrivalAt: s.stopOrder === delay.fromStop ? s.arrivalAt : shift(s.arrivalAt, minutes),
        departureAt: shift(s.departureAt, minutes),
      }))
    try {
      const result = await api<{ emailsQueued: number }>(`/admin/trips/${delaying.id}/schedule`, {
        method: 'PATCH',
        body: { stops, confirm: needConfirm > 0 },
      })
      setMessage(`Время рейса изменено. Писем пассажирам в очереди: ${result.emailsQueued}`)
      closeDialogs()
      reload()
    } catch (err) {
      if (err instanceof ApiError && err.code === 'HAS_CONFIRMED_TICKETS') {
        setNeedConfirm((err.details as { count: number }).count)
      } else {
        setDialogError(errorText(err))
      }
    }
  }

  function closeDialogs() {
    setCancelling(null)
    setDelaying(null)
    setReason('')
    setNeedConfirm(0)
    setDialogError('')
  }

  const now = Date.now()
  const delayStops = delaying?.stops.filter((s) => s.departureAt) ?? []

  return (
    <section>
      <h1 className="page-title">Рейсы</h1>

      <form className="card admin-form" onSubmit={handleCreate} noValidate>
        <h2 className="admin-form__title">Создать рейсы на даты</h2>
        <div className="admin-form__grid">
          <div className="form-field">
            <label htmlFor="tp-route">Маршрут</label>
            <select id="tp-route" value={form.routeId} onChange={(e) => setForm({ ...form, routeId: e.target.value })}>
              <option value="">Выберите</option>
              {(routes ?? []).filter((r) => r.isActive).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.departureTime})
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="tp-from">С</label>
            <input id="tp-from" type="date" min={todayIso()} value={form.dateFrom} onChange={(e) => setForm({ ...form, dateFrom: e.target.value })} />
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
          <button type="submit" className="btn btn--primary" disabled={sending}>
            Создать рейсы
          </button>
        </div>
      </form>

      <div className="admin-toolbar">
        <div className="form-field">
          <label htmlFor="tf-route">Маршрут</label>
          <select id="tf-route" value={filter.routeId} onChange={(e) => setFilter({ ...filter, routeId: e.target.value })}>
            <option value="">Все</option>
            {(routes ?? []).map((r) => (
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
          <input id="tf-from" type="date" value={filter.dateFrom} onChange={(e) => setFilter({ ...filter, dateFrom: e.target.value })} />
        </div>
        <span className="admin-toolbar__count">
          Найдено: {trips?.total ?? 0}
          {trips && trips.total > trips.items.length && ` (показаны первые ${trips.items.length})`}
        </span>
      </div>

      {loadError && <p className="alert alert--error">{loadError}</p>}
      {loading && !trips ? (
        <p className="page-loading">Загрузка…</p>
      ) : trips?.items.length === 0 ? (
        <div className="card empty-state">
          <p>Рейсов нет</p>
        </div>
      ) : (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Дата</th>
                <th>Маршрут</th>
                <th>Поезд</th>
                <th>Время</th>
                <th>Продано</th>
                <th>Статус</th>
                <th aria-label="Действия" />
              </tr>
            </thead>
            <tbody>
              {(trips?.items ?? []).map((t) => {
                const departed = t.departureAt ? Date.parse(t.departureAt) <= now : false
                return (
                  <tr key={t.id} className={t.status === 'CANCELLED' ? 'table__row--off' : ''}>
                    <td>
                      <strong>{formatDate(t.serviceDate)}</strong>
                    </td>
                    <td>{t.routeName}</td>
                    <td>{t.trainNumber}</td>
                    <td>
                      {formatTime(t.departureAt, t.timezone)} → {formatTime(t.arrivalAt, t.timezone)}
                      {t.scheduleChanged && <div className="table__muted">время изменено</div>}
                    </td>
                    <td>{t.soldSeats}</td>
                    <td>
                      {t.status === 'CANCELLED' ? (
                        <span className="badge badge--cancelled" title={t.cancelReason ?? ''}>
                          Отменён{t.cancelReason ? `: ${t.cancelReason}` : ''}
                        </span>
                      ) : departed ? (
                        <span className="badge badge--completed">Ушёл</span>
                      ) : (
                        <span className="badge badge--upcoming">По расписанию</span>
                      )}
                    </td>
                    <td className="table__actions">
                      {t.status === 'SCHEDULED' && !departed && (
                        <>
                          <button type="button" className="btn btn--small btn--ghost" onClick={() => openDelay(t)} title="Изменить время рейса">
                            Время
                          </button>
                          <button type="button" className="btn btn--small btn--ghost-danger" onClick={() => setCancelling(t)}>
                            Отменить
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {cancelling && (
        <ConfirmDialog
          title={`Отменить рейс ${formatDate(cancelling.serviceDate)}?`}
          confirmText="Отменить рейс"
          danger
          confirmDisabled={!reason.trim()}
          onConfirm={confirmCancel}
          onCancel={closeDialogs}
        >
          <p>
            {cancelling.routeName}. Продано билетов: <strong>{cancelling.soldSeats}</strong>.
            {cancelling.soldSeats > 0 && ' Все они будут отменены, пассажиры получат письмо.'}
          </p>
          <div className="form-field">
            <label htmlFor="cancel-reason">Причина (увидят пассажиры)</label>
            <input id="cancel-reason" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ремонт путей" />
          </div>
          {dialogError && <p className="alert alert--error">{dialogError}</p>}
        </ConfirmDialog>
      )}

      {delaying && (
        <ConfirmDialog
          title={`Изменить время рейса ${formatDate(delaying.serviceDate)}`}
          confirmText={needConfirm ? `Да, изменить (${needConfirm} бил.)` : 'Изменить'}
          danger={needConfirm > 0}
          onConfirm={confirmDelay}
          onCancel={closeDialogs}
        >
          <p className="admin-hint">Сдвинуть время, начиная с выбранной станции. Плюс — задержка, минус — раньше.</p>
          <div className="form-field">
            <label htmlFor="delay-stop">Начиная с отправления из</label>
            <select id="delay-stop" value={delay.fromStop} onChange={(e) => { setDelay({ ...delay, fromStop: Number(e.target.value) }); setNeedConfirm(0) }}>
              {delayStops.map((s) => (
                <option key={s.stopOrder} value={s.stopOrder}>
                  {s.stationName} ({formatTime(s.departureAt, delaying.timezone)})
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="delay-min">На сколько минут</label>
            <input id="delay-min" type="number" value={delay.minutes} onChange={(e) => { setDelay({ ...delay, minutes: e.target.value }); setNeedConfirm(0) }} />
          </div>
          {needConfirm > 0 && (
            <p className="alert alert--error">
              На этот рейс продано билетов: {needConfirm}. Пассажиры, у которых изменится время, получат письмо. Подтвердите изменение.
            </p>
          )}
          {dialogError && <p className="alert alert--error">{dialogError}</p>}
        </ConfirmDialog>
      )}
    </section>
  )
}

export default AdminTripsPage
