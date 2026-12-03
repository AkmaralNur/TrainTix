import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAdminData } from '../../admin/AdminDataContext'
import CarriageMap from '../../admin/CarriageMap'
import { classText, seatsInCarriage, type Carriage, type SeatClass } from '../../admin/mockData'

// Схема: только A–Z и _, не начинается и не кончается проходом, без двух проходов подряд
function layoutError(layout: string): string {
  if (!/^[A-Z_]+$/.test(layout)) return 'Схема — заглавные латинские буквы и _ для прохода, например AB_CD'
  if (layout.startsWith('_') || layout.endsWith('_') || layout.includes('__')) return 'Проход должен быть между местами'
  if (new Set(layout.replace(/_/g, '')).size !== layout.replace(/_/g, '').length) return 'Буквы в схеме не должны повторяться'
  return ''
}

function AdminTrainPage() {
  const { id } = useParams()
  const { trains, setTrains } = useAdminData()
  const train = trains.find((t) => t.id === Number(id))

  const nextNo = (train?.carriages.reduce((max, c) => Math.max(max, c.carriageNo), 0) ?? 0) + 1
  const [form, setForm] = useState({ carriageNo: String(nextNo), seatClass: 'ECONOMY' as SeatClass, rowsCount: '15', layout: 'AB_CD' })
  const [error, setError] = useState('')

  if (!train) {
    return (
      <div className="card empty-state">
        <p>Поезд не найден</p>
        <Link to="/admin/trains" className="btn btn--outline">
          К списку поездов
        </Link>
      </div>
    )
  }

  // Изменить один вагон этого поезда
  function updateCarriage(carriageNo: number, change: (c: Carriage) => Carriage) {
    setTrains(
      trains.map((t) =>
        t.id === train!.id
          ? { ...t, carriages: t.carriages.map((c) => (c.carriageNo === carriageNo ? change(c) : c)) }
          : t,
      ),
    )
  }

  // Клик по месту: выключить (сломано кресло) или снова включить
  function toggleSeat(carriageNo: number, label: string) {
    updateCarriage(carriageNo, (c) => ({
      ...c,
      disabledSeats: c.disabledSeats.includes(label)
        ? c.disabledSeats.filter((s) => s !== label)
        : [...c.disabledSeats, label],
    }))
  }

  const layout = form.layout.trim().toUpperCase()
  const rows = Number(form.rowsCount)
  const carriageNo = Number(form.carriageNo)
  const draftValid = !layoutError(layout) && Number.isInteger(rows) && rows >= 1 && rows <= 30

  function handleAdd(e: FormEvent) {
    e.preventDefault()
    if (!Number.isInteger(carriageNo) || carriageNo < 1) return setError('Номер вагона — целое число от 1')
    if (train!.carriages.some((c) => c.carriageNo === carriageNo)) return setError(`Вагон ${carriageNo} уже есть`)
    if (!Number.isInteger(rows) || rows < 1 || rows > 30) return setError('Рядов — от 1 до 30')
    const layoutMsg = layoutError(layout)
    if (layoutMsg) return setError(layoutMsg)

    const carriage: Carriage = { carriageNo, seatClass: form.seatClass, rowsCount: rows, layout, isActive: true, disabledSeats: [] }
    setTrains(
      trains.map((t) =>
        t.id === train!.id
          ? { ...t, carriages: [...t.carriages, carriage].sort((a, b) => a.carriageNo - b.carriageNo) }
          : t,
      ),
    )
    setForm({ ...form, carriageNo: String(carriageNo + 1) })
    setError('')
  }

  const totalSeats = train.carriages.reduce((sum, c) => sum + seatsInCarriage(c), 0)

  return (
    <section>
      <Link to="/admin/trains" className="back-link">
        ← Все поезда
      </Link>
      <h1 className="page-title">
        Поезд {train.number} {train.name && <span className="page-title__muted">· {train.name}</span>}
      </h1>
      <p className="admin-summary">
        Вагонов: {train.carriages.length} · Мест: {totalSeats}
      </p>

      <form className="card admin-form" onSubmit={handleAdd} noValidate>
        <h2 className="admin-form__title">Добавить вагон</h2>
        <div className="admin-form__grid">
          <div className="form-field">
            <label htmlFor="c-no">Номер вагона</label>
            <input id="c-no" type="number" min={1} value={form.carriageNo} onChange={(e) => setForm({ ...form, carriageNo: e.target.value })} />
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
            <input id="c-rows" type="number" min={1} max={30} value={form.rowsCount} onChange={(e) => setForm({ ...form, rowsCount: e.target.value })} />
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
            <p className="admin-preview__title">
              Предпросмотр: {seatsInCarriage({ layout, rowsCount: rows })} мест
            </p>
            <CarriageMap carriage={{ carriageNo, rowsCount: rows, layout, disabledSeats: [] }} />
          </div>
        )}

        {error && <p className="alert alert--error">{error}</p>}
        <div className="admin-form__actions">
          <button type="submit" className="btn btn--primary">
            Добавить вагон
          </button>
        </div>
      </form>

      {train.carriages.length === 0 ? (
        <div className="card empty-state">
          <p>У поезда пока нет вагонов</p>
        </div>
      ) : (
        <>
          <div className="seat-legend">
            <span><i className="seat seat--sample" /> включено</span>
            <span><i className="seat seat--sample seat--disabled" /> выключено (не продаётся)</span>
            <span>Нажмите на место, чтобы включить или выключить его</span>
          </div>

          {train.carriages.map((c) => {
            const seats = seatsInCarriage(c)
            return (
              <article key={c.carriageNo} className={`card carriage-card ${c.isActive ? '' : 'carriage-card--off'}`}>
                <div className="carriage-card__head">
                  <h3 className="carriage-card__title">
                    Вагон {c.carriageNo} · {classText[c.seatClass]}
                  </h3>
                  <span className="carriage-card__info">
                    {c.rowsCount} рядов · схема <code>{c.layout}</code> · мест {seats - c.disabledSeats.length} из {seats}
                  </span>
                  <button
                    type="button"
                    className="btn btn--small btn--ghost"
                    onClick={() => updateCarriage(c.carriageNo, (x) => ({ ...x, isActive: !x.isActive }))}
                  >
                    {c.isActive ? 'Выключить вагон' : 'Включить вагон'}
                  </button>
                </div>
                <CarriageMap carriage={c} onSeatClick={(label) => toggleSeat(c.carriageNo, label)} />
              </article>
            )
          })}
        </>
      )}
    </section>
  )
}

export default AdminTrainPage
