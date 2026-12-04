import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api'
import CarriageMap from '../../components/CarriageMap'
import { errorText } from '../../utils/errorText'
import { classText, seatsInCarriage } from '../../admin/format'
import type { Carriage, SeatClass, TrainDetails } from '../../admin/types'
import { useLoad } from '../../hooks/useLoad'

// Схема: только A–Z и _, проход между местами, буквы не повторяются (то же проверяет сервер)
function layoutError(layout: string): string {
  if (!/^[A-Z_]+$/.test(layout)) return 'Схема — заглавные латинские буквы и _ для прохода, например AB_CD'
  if (layout.length > 10) return 'Схема — не длиннее 10 символов'
  if (layout.startsWith('_') || layout.endsWith('_') || layout.includes('__')) return 'Проход должен быть между местами'
  const letters = layout.replace(/_/g, '')
  if (new Set(letters).size !== letters.length) return 'Буквы в схеме не должны повторяться'
  return ''
}

function AdminTrainPage() {
  const { id } = useParams()
  const { data: train, error: loadError, loading, reload } = useLoad<TrainDetails>(`/admin/trains/${id}/carriages`)
  const [form, setForm] = useState({ carriageNo: '', seatClass: 'ECONOMY' as SeatClass, rowsCount: '15', layout: 'AB_CD' })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading && !train) return <p className="page-loading">Загрузка…</p>
  if (!train) {
    return (
      <div className="card empty-state">
        <p>{loadError || 'Поезд не найден'}</p>
        <Link to="/admin/trains" className="btn btn--outline">
          К списку поездов
        </Link>
      </div>
    )
  }

  // Номер нового вагона по умолчанию — следующий после последнего
  const nextNo = train.carriages.reduce((max, c) => Math.max(max, c.carriageNo), 0) + 1
  const carriageNo = Number(form.carriageNo || nextNo)
  const layout = form.layout.trim().toUpperCase()
  const rows = Number(form.rowsCount)
  const draftValid = !layoutError(layout) && Number.isInteger(rows) && rows >= 1 && rows <= 50

  // Любое изменение: отправить на сервер, показать ошибку или перезагрузить данные
  async function send(path: string, method: string, body: unknown, success: string) {
    setError('')
    setMessage('')
    setBusy(true)
    try {
      await api(path, { method, body })
      setMessage(success)
      reload()
      return true
    } catch (err) {
      setError(errorText(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    if (!Number.isInteger(carriageNo) || carriageNo < 1) return setError('Номер вагона — целое число от 1')
    if (!Number.isInteger(rows) || rows < 1 || rows > 50) return setError('Рядов — от 1 до 50')
    const layoutMsg = layoutError(layout)
    if (layoutMsg) return setError(layoutMsg)

    // POST /api/admin/trains/:id/carriages — сервер сам создаст все места по схеме
    const ok = await send(
      `/admin/trains/${train!.id}/carriages`,
      'POST',
      { carriageNo, seatClass: form.seatClass, rowsCount: rows, layout },
      `Вагон ${carriageNo} добавлен: ${seatsInCarriage({ layout, rowsCount: rows })} мест`,
    )
    if (ok) setForm({ ...form, carriageNo: '' })
  }

  // Клик по месту — выключить (сломано кресло) или включить.
  // Если на место уже продан будущий билет, сервер не даст выключить (409)
  function toggleSeat(c: Carriage, label: string) {
    const seat = c.seats.find((s) => s.seatLabel === label)
    if (!seat) return
    send(`/admin/seats/${seat.id}`, 'PATCH', { isActive: !seat.isActive }, `Место ${label} ${seat.isActive ? 'выключено' : 'включено'}`)
  }

  function toggleCarriage(c: Carriage) {
    send(`/admin/carriages/${c.id}`, 'PATCH', { isActive: !c.isActive }, `Вагон ${c.carriageNo} ${c.isActive ? 'выключен' : 'включён'}`)
  }

  function changeClass(c: Carriage, seatClass: SeatClass) {
    send(`/admin/carriages/${c.id}`, 'PATCH', { seatClass }, `Вагон ${c.carriageNo}: класс ${classText[seatClass]}`)
  }

  const activeSeats = train.carriages.reduce((sum, c) => sum + c.seats.filter((s) => s.isActive).length, 0)

  return (
    <section>
      <Link to="/admin/trains" className="back-link">
        ← Все поезда
      </Link>
      <h1 className="page-title">
        Поезд {train.number} {train.name && <span className="page-title__muted">· {train.name}</span>}
      </h1>
      <p className="admin-summary">
        Вагонов: {train.carriages.length} · Включённых мест: {activeSeats}
      </p>

      <form className="card admin-form" onSubmit={handleAdd} noValidate>
        <h2 className="admin-form__title">Добавить вагон</h2>
        <div className="admin-form__grid">
          <div className="form-field">
            <label htmlFor="c-no">Номер вагона</label>
            <input id="c-no" type="number" min={1} placeholder={String(nextNo)} value={form.carriageNo} onChange={(e) => setForm({ ...form, carriageNo: e.target.value })} />
          </div>
          <div className="form-field">
            <label htmlFor="c-class">Класс</label>
            <select id="c-class" value={form.seatClass} onChange={(e) => setForm({ ...form, seatClass: e.target.value as SeatClass })}>
              <option value="ECONOMY">Эконом</option>
              <option value="BUSINESS">Бизнес</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="c-rows">Рядов</label>
            <input id="c-rows" type="number" min={1} max={50} value={form.rowsCount} onChange={(e) => setForm({ ...form, rowsCount: e.target.value })} />
          </div>
          <div className="form-field">
            <label htmlFor="c-layout">Схема ряда</label>
            <input id="c-layout" placeholder="AB_CD" value={form.layout} onChange={(e) => setForm({ ...form, layout: e.target.value })} />
          </div>
        </div>
        <p className="admin-hint">
          Схема ряда: буквы — места, <code>_</code> — проход. <code>AB_CD</code> — по 2 места с каждой стороны,{' '}
          <code>A_BC</code> — 1 и 2 (бизнес).
        </p>

        {draftValid && (
          <div className="admin-preview">
            <p className="admin-preview__title">Предпросмотр: {seatsInCarriage({ layout, rowsCount: rows })} мест</p>
            <CarriageMap carriageNo={carriageNo} rowsCount={rows} layout={layout} />
          </div>
        )}

        <div className="admin-form__actions">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            Добавить вагон
          </button>
        </div>
      </form>

      {error && <p className="alert alert--error">{error}</p>}
      {message && <p className="alert alert--success">{message}</p>}

      {train.carriages.length === 0 ? (
        <div className="card empty-state">
          <p>У поезда пока нет вагонов</p>
        </div>
      ) : (
        <>
          <div className="seat-legend">
            <span><i className="seat seat--sample" /> включено</span>
            <span><i className="seat seat--sample seat--off" /> выключено (не продаётся)</span>
            <span>Нажмите на место, чтобы включить или выключить его</span>
          </div>

          {train.carriages.map((c) => {
            const disabledSeats = c.seats.filter((s) => !s.isActive).map((s) => s.seatLabel)
            return (
              <article key={c.id} className={`card carriage-card ${c.isActive ? '' : 'carriage-card--off'}`}>
                <div className="carriage-card__head">
                  <h3 className="carriage-card__title">
                    Вагон {c.carriageNo} · {classText[c.seatClass]}
                  </h3>
                  <span className="carriage-card__info">
                    {c.rowsCount} рядов · схема <code>{c.layout}</code> · мест {c.seats.length - disabledSeats.length} из {c.seats.length}
                  </span>
                  <select
                    className="carriage-card__class"
                    aria-label={`Класс вагона ${c.carriageNo}`}
                    value={c.seatClass}
                    disabled={busy}
                    onChange={(e) => changeClass(c, e.target.value as SeatClass)}
                  >
                    <option value="ECONOMY">Эконом</option>
                    <option value="BUSINESS">Бизнес</option>
                  </select>
                  <button type="button" className="btn btn--small btn--ghost" disabled={busy} onClick={() => toggleCarriage(c)}>
                    {c.isActive ? 'Выключить вагон' : 'Включить вагон'}
                  </button>
                </div>
                <CarriageMap
                  carriageNo={c.carriageNo}
                  rowsCount={c.rowsCount}
                  layout={c.layout}
                  seatState={(label) => (disabledSeats.includes(label) ? 'off' : 'free')}
                  onSeatClick={busy ? undefined : (label) => toggleSeat(c, label)}
                />
              </article>
            )
          })}
        </>
      )}
    </section>
  )
}

export default AdminTrainPage
