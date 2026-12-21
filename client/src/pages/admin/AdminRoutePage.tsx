import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api'
import { errorText } from '../../utils/errorText'
import { addMinutes, classText } from '../../admin/format'
import type { Fare, RouteDetails, RouteStop, SeatClass, Station, TrainListItem } from '../../admin/types'
import { useLoad } from '../../hooks/useLoad'

// После перестановки/удаления остановок номера меняются. Цены привязаны к номерам,
// поэтому переносим их по станциям: «Бишкек → Токмок» остаётся «Бишкек → Токмок»
function remapFares(oldStops: RouteStop[], newStops: RouteStop[], fares: Fare[]): Fare[] {
  return fares.flatMap((f) => {
    const from = newStops.findIndex((s) => s.stationId === oldStops[f.from]?.stationId)
    const to = newStops.findIndex((s) => s.stationId === oldStops[f.to]?.stationId)
    return from >= 0 && to > from ? [{ ...f, from, to }] : []
  })
}

// Те же правила, что проверяет сервер — чтобы показать ошибку сразу
function validate(route: RouteDetails): string[] {
  const errors: string[] = []
  const { stops } = route
  if (!route.name.trim()) errors.push('Введите название')
  if (stops.length < 2) errors.push('Нужно минимум 2 остановки')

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
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(f.price)) errors.push(`Цена «${f.price}» — число, например 19.00`)
  })
  return errors
}

// Остановки в том виде, в каком их ждёт сервер
const stopsBody = (stops: RouteStop[]) =>
  stops.map((s) => ({ stationId: s.stationId, arrivalOffsetMin: s.arrivalOffsetMin, departureOffsetMin: s.departureOffsetMin }))

function AdminRoutePage() {
  const { id } = useParams()
  const { data: original, setData: setOriginal, error: loadError, loading } = useLoad<RouteDetails>(`/admin/routes/${id}`)
  const { data: stations } = useLoad<Station[]>('/admin/stations')
  const { data: trains } = useLoad<TrainListItem[]>('/admin/trains')

  // Черновик: правим копию, на сервер уходит только по кнопке «Сохранить»
  const [draft, setDraft] = useState<RouteDetails | null>(null)
  const [fareClass, setFareClass] = useState<SeatClass>('ECONOMY')
  const [newStationId, setNewStationId] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  // Данные пришли с сервера — делаем из них черновик
  useEffect(() => {
    if (original) setDraft(structuredClone(original))
  }, [original])

  if (loading && !draft) return <p className="page-loading">Загрузка…</p>
  if (!draft || !original) {
    return (
      <div className="card empty-state">
        <p>{loadError || 'Маршрут не найден'}</p>
        <Link to="/admin/routes" className="btn btn--outline">
          К списку маршрутов
        </Link>
      </div>
    )
  }

  const route = draft
  const stationName = (sid: number) => stations?.find((s) => s.id === sid)?.name ?? `#${sid}`

  function change(next: Partial<RouteDetails>) {
    setDraft({ ...route, ...next })
    setMessage('')
  }

  // После любого изменения остановок приводим крайние в порядок:
  // у первой — нет прибытия и отправление 0, у последней — нет отправления,
  // у промежуточной без отправления — стоянка 5 минут после прибытия
  function setStops(changed: RouteStop[]) {
    const last = changed.length - 1
    const stops = changed.map((s, i) => {
      if (i === 0) return { ...s, arrivalOffsetMin: null, departureOffsetMin: 0 }
      if (i === last) return { ...s, departureOffsetMin: null }
      if (s.departureOffsetMin == null && s.arrivalOffsetMin != null) return { ...s, departureOffsetMin: s.arrivalOffsetMin + 5 }
      return s
    })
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
    // Новая остановка — через час после прибытия на бывшую последнюю.
    // Бывшей последней setStops сам добавит отправление (стоянка 5 минут)
    const lastArrival = route.stops[route.stops.length - 1]?.arrivalOffsetMin ?? 0
    setStops([...route.stops, { stationId: Number(newStationId), arrivalOffsetMin: lastArrival + 60, departureOffsetMin: null }])
    setNewStationId('')
  }

  function removeStop(index: number) {
    setStops(route.stops.filter((_, i) => i !== index))
  }

  const priceOf = (from: number, to: number) =>
    route.fares.find((f) => f.from === from && f.to === to && f.seatClass === fareClass)?.price ?? ''

  function setPrice(from: number, to: number, price: string) {
    const others = route.fares.filter((f) => !(f.from === from && f.to === to && f.seatClass === fareClass))
    change({ fares: price === '' ? others : [...others, { from, to, seatClass: fareClass, price }] })
  }

  // Сохранить: до трёх запросов — основное, остановки, цены. Отправляем только то, что поменялось
  async function save() {
    const found = validate(route)
    setErrors(found)
    if (found.length) return

    setSaving(true)
    try {
      const basics = { name: route.name.trim(), trainId: route.trainId, departureTime: route.departureTime, isActive: route.isActive }
      const basicsChanged =
        basics.name !== original!.name ||
        basics.trainId !== original!.trainId ||
        basics.departureTime !== original!.departureTime ||
        basics.isActive !== original!.isActive
      if (basicsChanged) await api(`/admin/routes/${route.id}`, { method: 'PATCH', body: basics })

      if (JSON.stringify(stopsBody(route.stops)) !== JSON.stringify(stopsBody(original!.stops))) {
        await api(`/admin/routes/${route.id}/stops`, { method: 'PUT', body: { stops: stopsBody(route.stops) } })
      }

      const saved = await api<RouteDetails>(`/admin/routes/${route.id}/fares`, {
        method: 'PUT',
        body: { fares: route.fares.map(({ from, to, seatClass, price }) => ({ from, to, seatClass, price })) },
      })
      setOriginal(saved) // ответ сервера — новые «исходные» данные, из них же новый черновик
      setErrors([])
      setMessage(
        saved.missingFares.length
          ? `Маршрут сохранён. Не хватает цен: ${saved.missingFares.length} — без них нельзя создать рейсы`
          : 'Маршрут сохранён',
      )
    } catch (err) {
      setErrors([errorText(err)])
    } finally {
      setSaving(false)
    }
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
              {(trains ?? [{ id: route.trainId, number: route.trainNumber }]).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.number}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="re-time">Отправление ({route.timezone})</label>
            <input id="re-time" type="time" value={route.departureTime} onChange={(e) => change({ departureTime: e.target.value })} />
          </div>
        </div>
        <label className="admin-check">
          <input type="checkbox" checked={route.isActive} onChange={(e) => change({ isActive: e.target.checked })} />
          Маршрут активен (по нему можно создавать рейсы)
        </label>
        <p className="admin-hint">Изменения маршрута действуют только на новые рейсы. Уже созданные рейсы не меняются.</p>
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
              {(stations ?? [])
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
        <h2 className="admin-form__title">Цены, сом (KGS)</h2>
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
        <p className="admin-hint">
          Цены нужны для каждого класса, который есть в поезде. Если цена не указана, рейсы по маршруту создать нельзя.
        </p>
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
        <button type="button" className="btn btn--primary" onClick={save} disabled={saving}>
          {saving ? 'Сохраняем…' : 'Сохранить маршрут'}
        </button>
        <button
          type="button"
          className="btn btn--outline"
          disabled={saving}
          onClick={() => {
            setDraft(structuredClone(original))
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
