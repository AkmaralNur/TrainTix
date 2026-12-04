import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { saveSelection } from '../booking/selection'
import CarriageMap from '../components/CarriageMap'
import { useLoad } from '../hooks/useLoad'
import { classText, formatDateLong, formatTime, seatsWord, type SeatClass } from '../utils/format'

// GET /api/trips/:id?from&to (раздел 9.4, п. 7)
type Trip = {
  tripId: number
  trainNumber: string
  date: string
  status: 'SCHEDULED' | 'CANCELLED'
  scheduleChanged: boolean
  cancelReason: string | null
  stops: { stopOrder: number; stationId: number; name: string; timezone: string; arrivalAt: string | null; departureAt: string | null }[]
}

// GET /api/trips/:id/seats?from&to (п. 8)
type SeatMap = {
  carriages: {
    carriageNo: number
    seatClass: SeatClass
    price: { amount: string; currency: string } | null
    rowsCount: number
    layout: string
    seats: { seatId: number; label: string; row: number; letter: string; available: boolean }[]
  }[]
}

function TripPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const from = Number(params.get('from'))
  const to = Number(params.get('to'))
  const segment = `from=${from}&to=${to}`

  const { data: trip, error: tripError } = useLoad<Trip>(`/trips/${id}?${segment}`)
  const { data: map, error: mapError } = useLoad<SeatMap>(`/trips/${id}/seats?${segment}`)

  const [carriageNo, setCarriageNo] = useState<number | null>(null) // открытый вагон
  const [seatLabel, setSeatLabel] = useState<string | null>(null) // выбранное место

  const error = tripError || mapError
  if (error) {
    return (
      <div className="card empty-state">
        <p>{error}</p>
        <Link to="/" className="btn btn--outline">
          К поиску
        </Link>
      </div>
    )
  }
  if (!trip || !map) return <p className="page-loading">Загрузка…</p>

  const fromStop = trip.stops.find((s) => s.stopOrder === from)!
  const toStop = trip.stops.find((s) => s.stopOrder === to)!
  const departed = !fromStop.departureAt || Date.parse(fromStop.departureAt) <= Date.now()
  const canBook = trip.status === 'SCHEDULED' && !departed

  // По умолчанию открыт первый вагон, где есть свободные места
  const carriages = map.carriages
  const freeIn = (c: SeatMap['carriages'][number]) => c.seats.filter((s) => s.available).length
  const current = carriages.find((c) => c.carriageNo === carriageNo) ?? carriages.find((c) => freeIn(c) > 0) ?? carriages[0]
  const selectedSeat = current?.seats.find((s) => s.label === seatLabel) ?? null

  function chooseCarriage(no: number) {
    setCarriageNo(no)
    setSeatLabel(null) // место выбирается в одном вагоне
  }

  // «Далее»: запоминаем выбор и идём на проверку брони. Если не вошёл — RequireAuth отправит на вход и вернёт
  function next() {
    if (!current || !selectedSeat || !current.price) return
    saveSelection({
      tripId: trip!.tripId,
      from,
      to,
      seatId: selectedSeat.seatId,
      seatLabel: selectedSeat.label,
      carriageNo: current.carriageNo,
      seatClass: current.seatClass,
      price: current.price,
    })
    navigate('/booking/review')
  }

  return (
    <section>
      <Link to={`/search?from=${fromStop.stationId}&to=${toStop.stationId}&date=${trip.date}`} className="back-link">
        ← Назад к поиску
      </Link>
      <h1 className="page-title">
        Поезд {trip.trainNumber} <span className="page-title__muted">· {formatDateLong(trip.date)}</span>
      </h1>

      {trip.status === 'CANCELLED' && (
        <p className="alert alert--error">Рейс отменён{trip.cancelReason ? `: ${trip.cancelReason}` : ''}</p>
      )}
      {trip.status === 'SCHEDULED' && departed && <p className="alert alert--error">Поезд уже отправился со станции {fromStop.name}</p>}
      {trip.scheduleChanged && <p className="alert alert--info">Расписание этого рейса изменено — проверьте время</p>}

      <div className="trip-layout">
        {/* Остановки: свой участок выделен (StopsTimeline) */}
        <aside className="card timeline">
          <h2 className="admin-form__title">Остановки</h2>
          <ol className="timeline__list">
            {trip.stops.map((s) => {
              const inside = s.stopOrder >= from && s.stopOrder <= to
              const mark = s.stopOrder === from ? 'посадка' : s.stopOrder === to ? 'выход' : ''
              return (
                <li key={s.stopOrder} className={`timeline__stop ${inside ? 'timeline__stop--on' : ''} ${s.stopOrder < to && s.stopOrder >= from ? 'timeline__stop--ride' : ''}`}>
                  <span className="timeline__dot" aria-hidden="true" />
                  <span className="timeline__name">{s.name}</span>
                  <span className="timeline__time">
                    {s.arrivalAt && formatTime(s.arrivalAt, s.timezone)}
                    {s.arrivalAt && s.departureAt && ' – '}
                    {s.departureAt && formatTime(s.departureAt, s.timezone)}
                  </span>
                  {mark && <span className="timeline__mark">{mark}</span>}
                </li>
              )
            })}
          </ol>
        </aside>

        <div className="trip-seats">
          {/* Вкладки вагонов с классом и ценой (CarriageTabs) */}
          <div className="carriage-tabs" role="tablist" aria-label="Вагоны">
            {carriages.map((c) => (
              <button
                key={c.carriageNo}
                type="button"
                role="tab"
                aria-selected={c.carriageNo === current?.carriageNo}
                className={`carriage-tab ${c.carriageNo === current?.carriageNo ? 'carriage-tab--active' : ''}`}
                onClick={() => chooseCarriage(c.carriageNo)}
              >
                <strong>Вагон {c.carriageNo}</strong>
                <span>
                  {classText[c.seatClass]} · {c.price ? `${c.price.amount} ${c.price.currency}` : 'не продаётся'}
                </span>
                <span className="carriage-tab__free">{seatsWord(freeIn(c))} свободно</span>
              </button>
            ))}
          </div>

          {current ? (
            <div className="card">
              <h2 className="admin-form__title">
                Вагон {current.carriageNo} · {classText[current.seatClass]}
              </h2>
              <CarriageMap
                carriageNo={current.carriageNo}
                rowsCount={current.rowsCount}
                layout={current.layout}
                seatState={(label) => {
                  const seat = current.seats.find((s) => s.label === label)
                  if (!seat?.available) return 'taken'
                  return label === seatLabel ? 'selected' : 'free'
                }}
                onSeatClick={canBook ? (label) => setSeatLabel(label === seatLabel ? null : label) : undefined}
              />
              <div className="seat-legend seat-legend--passenger">
                <span><i className="seat seat--sample seat--free" /> свободно</span>
                <span><i className="seat seat--sample seat--taken" /> занято</span>
                <span><i className="seat seat--sample seat--selected" /> выбрано</span>
              </div>
            </div>
          ) : (
            <div className="card empty-state">
              <p>В поезде нет вагонов для продажи</p>
            </div>
          )}

          {/* Итог выбора + «Далее» */}
          <div className="card booking-bar">
            {selectedSeat && current?.price ? (
              <p>
                Выбрано: вагон {current.carriageNo}, место <strong>{selectedSeat.label}</strong>, {classText[current.seatClass]} ·{' '}
                <strong>
                  {current.price.amount} {current.price.currency}
                </strong>
                <br />
                <span className="table__muted">
                  {fromStop.name} {formatTime(fromStop.departureAt, fromStop.timezone)} → {toStop.name}{' '}
                  {formatTime(toStop.arrivalAt, toStop.timezone)}
                </span>
              </p>
            ) : (
              <p className="table__muted">{canBook ? 'Выберите свободное место на схеме' : 'Бронирование недоступно'}</p>
            )}
            {user?.role === 'ADMIN' && <p className="table__muted">Администратор не может бронировать билеты</p>}
            <button type="button" className="btn btn--primary" disabled={!selectedSeat || !canBook || user?.role === 'ADMIN'} onClick={next}>
              Далее
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export default TripPage
