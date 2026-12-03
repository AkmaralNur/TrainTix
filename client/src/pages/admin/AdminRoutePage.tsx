import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAdminData } from '../../admin/AdminDataContext'
import { addMinutes, classText, type Fare, type Route, type RouteStop, type SeatClass } from '../../admin/mockData'

// После перестановки/удаления остановок номера остановок меняются.
// Цены привязаны к номерам, поэтому переносим их по станциям: «Prague → Brno» остаётся «Prague → Brno».
function remapFares(oldStops: RouteStop[], newStops: RouteStop[], fares: Fare[]): Fare[] {
  return fares.flatMap((f) => {
    const from = newStops.findIndex((s) => s.stationId === oldStops[f.fromStopOrder]?.stationId)
    const to = newStops.findIndex((s) => s.stationId === oldStops[f.toStopOrder]?.stationId)
    return from >= 0 && to > from ? [{ ...f, fromStopOrder: from, toStopOrder: to }] : []
  })
}

// Проверка маршрута перед сохранением (раздел 8.5 — те же правила, что в базе)
function validate(route: Route): string[] {
  const errors: string[] = []
  const { stops } = route
  if (stops.length < 2) errors.push('Нужно минимум 2 остановки')
  if (new Set(stops.map((s) => s.stationId)).size !== stops.length) errors.push('Станция не может повторяться в маршруте')

  stops.forEach((s, i) => {
    const n = i + 1
    const isFirst = i === 0
    const isLast = i === stops.length - 1
    if (isFirst && s.departureOffsetMin !== 0) errors.push('У первой остановки отправление должно быть 0 мин')
    if (!isFirst && s.arrivalOffsetMin == null) errors.push(`Остановка ${n}: укажите прибытие`)
    if (!isLast && s.departureOffsetMin == null) errors.push(`Остановка ${n}: укажите отправление`)
    if (s.arrivalOffsetMin != null && s.departureOffsetMin != null && s.departureOffsetMin < s.arrivalOffsetMin)
      errors.push(`Остановка ${n}: отправление раньше прибытия`)
    const prev = stops[i - 1]
    if (prev?.departureOffsetMin != null && s.arrivalOffsetMin != null && s.arrivalOffsetMin <= prev.departureOffsetMin)
      errors.push(`Остановка ${n}: прибытие должно быть позже отправления с предыдущей`)
  })

  route.fares.forEach((f) => {
    if (!/^\d+(\.\d{1,2})?$/.test(f.price)) errors.push(`Цена «${f.price}» — число, например 19.00`)
  })
  return errors
}

function AdminRoutePage() {
  const { id } = useParams()
  const { routes, setRoutes, stations, trains } = useAdminData()
  const original = routes.find((r) => r.id === Number(id))

  // Черновик: правим копию, в общий список попадёт только по кнопке «Сохранить»
  const [draft, setDraft] = useState<Route | null>(() => (original ? structuredClone(original) : null))
  const [fareClass, setFareClass] = useState<SeatClass>('ECONOMY')
  const [newStationId, setNewStationId] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [message, setMessage] = useState('')

  if (!draft) {
    return (
      <div className="card empty-state">
        <p>Маршрут не найден</p>
        <Link to="/admin/routes" className="btn btn--outline">
          К списку маршрутов
        </Link>
      </div>
    )
  }

  const route = draft
  const stationName = (sid: number) => stations.find((s) => s.id === sid)?.name ?? '?'

  function change(next: Partial<Route>) {
    setDraft({ ...route, ...next })
    setMessage('')
  }

  function setStops(stops: RouteStop[]) {
    change({ stops, fares: remapFares(route.stops, stops, route.fares) })
  }

  function updateStop(index: number, field: 'arrivalOffsetMin' | 'departureOffsetMin', value: string) {
    setStops(route.stops.map((s, i) => (i === index ? { ...s, [field]: value === '' ? null : Number(value) } : s)))
  }

  function moveStop(index: number, dir: -1 | 1) {
    const stops = [...route.stops]
    ;[stops[index], stops[index + dir]] = [stops[index + dir], stops[index]]
    setStops(stops)
  }

  function addStop() {
    if (!newStationId) return
    const last = route.stops[route.stops.length - 1]
    // Новая остановка — в конец. Бывшая последняя теперь не последняя: ей нужно отправление
    const lastArrival = last?.arrivalOffsetMin ?? 0
    const stops = route.stops.map((s, i) =>
      i === route.stops.length - 1 && i > 0 ? { ...s, departureOffsetMin: lastArrival + 5 } : s,
    )
    stops.push({
      stationId: Number(newStationId),
      arrivalOffsetMin: last ? lastArrival + 60 : null,
      departureOffsetMin: last ? null : 0,
    })
    setStops(stops)
    setNewStationId('')
  }

  function removeStop(index: number) {
    setStops(route.stops.filter((_, i) => i !== index))
  }

  const priceOf = (from: number, to: number) =>
    route.fares.find((f) => f.fromStopOrder === from && f.toStopOrder === to && f.seatClass === fareClass)?.price ?? ''

  function setPrice(from: number, to: number, price: string) {
    const others = route.fares.filter((f) => !(f.fromStopOrder === from && f.toStopOrder === to && f.seatClass === fareClass))
    change({ fares: price === '' ? others : [...others, { fromStopOrder: from, toStopOrder: to, seatClass: fareClass, price }] })
  }

  function save() {
    const found = validate(route)
    setErrors(found)
    if (found.length) return
    // Цены приводим к виду 19.00
    const saved = { ...route, fares: route.fares.map((f) => ({ ...f, price: Number(f.price).toFixed(2) })) }
    setDraft(saved)
    setRoutes(routes.map((r) => (r.id === saved.id ? saved : r)))
    setMessage('Маршрут сохранён')
  }

  const n = route.stops.length
  const pairsTotal = (n * (n - 1)) / 2
  const pairsFilled = (cls: SeatClass) => route.fares.filter((f) => f.seatClass === cls).length
  const usedStations = new Set(route.stops.map((s) => s.stationId))

  return (
    <section>
      <Link to="/admin/routes" className="back-link">
        ← Все маршруты
      </Link>
      <h1 className="page-title">{route.name || 'Маршрут'}</h1>

      {/* Основное */}
      <div className="card admin-form">
        <h2 className="admin-form__title">Основное</h2>
        <div className="admin-form__grid">
          <div className="form-field admin-form__wide">
            <label htmlFor="re-name">Название</label>
            <input id="re-name" value={route.name} onChange={(e) => change({ name: e.target.value })} />
          </div>
          <div className="form-field">
            <label htmlFor="re-train">Поезд</label>
            <select id="re-train" value={route.trainId} onChange={(e) => change({ trainId: Number(e.target.value) })}>
              {trains.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.number}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="re-time">Отправление с первой станции</label>
            <input id="re-time" type="time" value={route.departureTime} onChange={(e) => change({ departureTime: e.target.value })} />
          </div>
        </div>
      </div>

      {/* Остановки */}
      <div className="card admin-form">
        <h2 className="admin-form__title">Остановки</h2>
        <p className="admin-hint">Время — в минутах от отправления с первой станции. Справа видно, во сколько это будет.</p>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>№</th>
                <th>Станция</th>
                <th>Прибытие, мин</th>
                <th>Отправление, мин</th>
                <th>Время</th>
                <th aria-label="Действия" />
              </tr>
            </thead>
            <tbody>
              {route.stops.map((s, i) => (
                <tr key={s.stationId}>
                  <td>{i}</td>
                  <td>
                    <strong>{stationName(s.stationId)}</strong>
                  </td>
                  <td>
                    <input
                      className="table__input"
                      type="number"
                      min={0}
                      aria-label={`Прибытие на ${stationName(s.stationId)}`}
                      value={s.arrivalOffsetMin ?? ''}
                      disabled={i === 0}
                      onChange={(e) => updateStop(i, 'arrivalOffsetMin', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      className="table__input"
                      type="number"
                      min={0}
                      aria-label={`Отправление с ${stationName(s.stationId)}`}
                      value={s.departureOffsetMin ?? ''}
                      disabled={i === n - 1 && n > 1}
                      onChange={(e) => updateStop(i, 'departureOffsetMin', e.target.value)}
                    />
                  </td>
                  <td className="table__muted">
                    {s.arrivalOffsetMin != null && `приб. ${addMinutes(route.departureTime, s.arrivalOffsetMin)}`}
                    {s.arrivalOffsetMin != null && s.departureOffsetMin != null && ' · '}
                    {s.departureOffsetMin != null && `отпр. ${addMinutes(route.departureTime, s.departureOffsetMin)}`}
                  </td>
                  <td className="table__actions">
                    <button type="button" className="btn btn--small btn--ghost" onClick={() => moveStop(i, -1)} disabled={i === 0} aria-label="Выше">
                      ↑
                    </button>
                    <button type="button" className="btn btn--small btn--ghost" onClick={() => moveStop(i, 1)} disabled={i === n - 1} aria-label="Ниже">
                      ↓
                    </button>
                    <button type="button" className="btn btn--small btn--ghost" onClick={() => removeStop(i)} aria-label="Удалить">
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="admin-inline">
          <div className="form-field">
            <label htmlFor="re-add">Добавить остановку в конец</label>
            <select id="re-add" value={newStationId} onChange={(e) => setNewStationId(e.target.value)}>
              <option value="">Выберите станцию</option>
              {stations
                .filter((s) => s.isActive && !usedStations.has(s.id))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
            </select>
          </div>
          <button type="button" className="btn btn--outline" onClick={addStop} disabled={!newStationId}>
            Добавить
          </button>
        </div>
      </div>

      {/* Цены */}
      <div className="card admin-form">
        <h2 className="admin-form__title">Цены, EUR</h2>
        <div className="tabs" role="tablist">
          {(['ECONOMY', 'BUSINESS'] as const).map((cls) => (
            <button
              key={cls}
              type="button"
              role="tab"
              aria-selected={fareClass === cls}
              className={`tabs__item ${fareClass === cls ? 'tabs__item--active' : ''}`}
              onClick={() => setFareClass(cls)}
            >
              {classText[cls]} ({pairsFilled(cls)}/{pairsTotal})
            </button>
          ))}
        </div>

        {n < 2 ? (
          <p className="admin-hint">Добавьте хотя бы 2 остановки, чтобы указать цены.</p>
        ) : (
          <div className="table-wrap">
            <table className="table fares">
              <thead>
                <tr>
                  <th>Откуда \ Куда</th>
                  {route.stops.slice(1).map((s) => (
                    <th key={s.stationId}>{stationName(s.stationId)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {route.stops.slice(0, -1).map((from, i) => (
                  <tr key={from.stationId}>
                    <th>{stationName(from.stationId)}</th>
                    {route.stops.slice(1).map((to, k) => {
                      const j = k + 1
                      return (
                        <td key={to.stationId}>
                          {j > i ? (
                            <input
                              className="table__input"
                              inputMode="decimal"
                              placeholder="—"
                              aria-label={`${classText[fareClass]}: ${stationName(from.stationId)} → ${stationName(to.stationId)}`}
                              value={priceOf(i, j)}
                              onChange={(e) => setPrice(i, j, e.target.value.replace(',', '.'))}
                            />
                          ) : (
                            <span className="table__muted">—</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="admin-hint">Если цена не указана, этот участок нельзя будет купить в этом классе.</p>
      </div>

      {errors.length > 0 && (
        <div className="alert alert--error">
          <strong>Не сохранено:</strong>
          <ul className="admin-errors">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      {message && <p className="alert alert--success">{message}</p>}

      <div className="admin-form__actions">
        <button type="button" className="btn btn--primary" onClick={save}>
          Сохранить маршрут
        </button>
        <button
          type="button"
          className="btn btn--outline"
          onClick={() => {
            setDraft(original ? structuredClone(original) : null)
            setErrors([])
            setMessage('')
          }}
        >
          Отменить изменения
        </button>
      </div>
    </section>
  )
}

export default AdminRoutePage
