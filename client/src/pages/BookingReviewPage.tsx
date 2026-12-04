import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, ApiError } from '../api'
import { useAuth } from '../auth/AuthContext'
import { clearSelection, loadSelection } from '../booking/selection'
import { useLoad } from '../hooks/useLoad'
import { classText, formatDateLong, formatTime } from '../utils/format'
import { errorText } from '../utils/errorText'

type Trip = {
  tripId: number
  trainNumber: string
  date: string
  stops: { stopOrder: number; name: string; timezone: string; arrivalAt: string | null; departureAt: string | null }[]
}

// Проверка брони (FR-14): пассажир видит рейс, место и цену и нажимает «Подтвердить».
// Выбор места берём из sessionStorage — он пережил переход на страницу входа
function BookingReviewPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [selection] = useState(loadSelection)
  const { data: trip, error: loadError } = useLoad<Trip>(selection ? `/trips/${selection.tripId}?from=${selection.from}&to=${selection.to}` : null)

  // Цена, которую пассажир видит и подтверждает. Если на сервере она изменилась — придёт новая
  const [price, setPrice] = useState(selection?.price)
  const [error, setError] = useState('')
  const [priceChanged, setPriceChanged] = useState(false)
  const [seatTaken, setSeatTaken] = useState(false)
  const [sending, setSending] = useState(false)

  if (!selection || !price) {
    return (
      <div className="card empty-state">
        <p>Место не выбрано. Найдите поезд и выберите место.</p>
        <Link to="/" className="btn btn--primary">
          К поиску
        </Link>
      </div>
    )
  }
  if (loadError) return <p className="alert alert--error">{loadError}</p>
  if (!trip) return <p className="page-loading">Загрузка…</p>

  const fromStop = trip.stops.find((s) => s.stopOrder === selection.from)!
  const toStop = trip.stops.find((s) => s.stopOrder === selection.to)!
  const tripLink = `/trips/${selection.tripId}?from=${selection.from}&to=${selection.to}`

  // POST /api/tickets. expectedPrice — цена, которую видел пассажир (защита от подмены цены, раздел 10.4)
  async function confirm() {
    setError('')
    setSending(true)
    try {
      const ticket = await api<{ id: number }>('/tickets', {
        method: 'POST',
        body: {
          tripId: selection!.tripId,
          seatId: selection!.seatId,
          fromStopOrder: selection!.from,
          toStopOrder: selection!.to,
          expectedPrice: price!.amount,
        },
      })
      clearSelection()
      navigate(`/tickets/${ticket.id}`, { replace: true, state: { justBooked: true } })
    } catch (err) {
      setSending(false)
      if (err instanceof ApiError && err.code === 'PRICE_CHANGED') {
        // Цена изменилась — показываем новую, пассажир подтверждает ещё раз
        const newPrice = (err.details as { newPrice: string }).newPrice
        setPrice({ ...price!, amount: newPrice })
        setPriceChanged(true)
        setError(`${err.message}. Новая цена: ${newPrice} ${price!.currency}`)
        return
      }
      if (err instanceof ApiError && err.code === 'SEAT_UNAVAILABLE') setSeatTaken(true) // место заняли, пока думал
      setError(errorText(err))
    }
  }

  return (
    <section className="review">
      <Link to={tripLink} className="back-link">
        ← Изменить место
      </Link>
      <h1 className="page-title">Проверка брони</h1>

      <div className="card review__card">
        <dl className="review__list">
          <div>
            <dt>Пассажир</dt>
            <dd>{user?.name}</dd>
          </div>
          <div>
            <dt>Поезд</dt>
            <dd>
              {trip.trainNumber}, {formatDateLong(trip.date)}
            </dd>
          </div>
          <div>
            <dt>Маршрут</dt>
            <dd>
              {fromStop.name} {formatTime(fromStop.departureAt, fromStop.timezone)} → {toStop.name}{' '}
              {formatTime(toStop.arrivalAt, toStop.timezone)}
            </dd>
          </div>
          <div>
            <dt>Место</dt>
            <dd>
              Вагон {selection.carriageNo}, место {selection.seatLabel} · {classText[selection.seatClass]}
            </dd>
          </div>
          <div>
            <dt>Цена</dt>
            <dd className="review__price">
              {price.amount} {price.currency}
            </dd>
          </div>
        </dl>
        <p className="admin-hint">Оплата не нужна: билет подтверждается сразу (FR-36). Отменить можно до отправления поезда.</p>

        {error && <p className="alert alert--error">{error}</p>}

        <div className="admin-form__actions">
          {seatTaken ? (
            <Link to={tripLink} className="btn btn--primary">
              Выбрать другое место
            </Link>
          ) : (
            <button type="button" className="btn btn--primary" onClick={confirm} disabled={sending}>
              {sending ? 'Бронируем…' : priceChanged ? 'Подтвердить с новой ценой' : 'Подтвердить бронь'}
            </button>
          )}
          <Link to={tripLink} className="btn btn--outline">
            Назад
          </Link>
        </div>
      </div>
    </section>
  )
}

export default BookingReviewPage
