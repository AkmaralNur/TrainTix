import { Link, useSearchParams } from 'react-router-dom'
import SearchForm, { type PublicStation } from '../components/SearchForm'
import { useLoad } from '../hooks/useLoad'
import { classText, formatDateLong, formatDuration, formatTime, seatsWord, type SeatClass } from '../utils/format'

// Карточка поезда из GET /api/trips/search (раздел 9.4, п. 6)
type TripCard = {
  tripId: number
  trainNumber: string
  from: { stationId: number; name: string; stopOrder: number; departureAt: string; timezone: string }
  to: { stationId: number; name: string; stopOrder: number; arrivalAt: string; timezone: string }
  durationMinutes: number
  minPrice: { amount: string; currency: string }
  classes: { seatClass: SeatClass; price: { amount: string; currency: string }; freeSeats: number }[]
  freeSeats: number
  hasSeats: boolean
}

// Фильтры поиска (раздел 10.13) — тоже в адресе страницы
const FILTER_KEYS = ['departAfter', 'departBefore', 'seatClass', 'maxPrice', 'onlyAvailable', 'sort'] as const

function SearchPage() {
  const [params, setParams] = useSearchParams()
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const date = params.get('date') ?? ''
  const sort = params.get('sort') ?? 'departure'

  const { data: stations } = useLoad<PublicStation[]>('/stations')
  const { data, error, loading } = useLoad<{ items: TripCard[] }>(`/trips/search?${params}`)

  const stationName = (id: string) => stations?.find((s) => String(s.id) === id)?.name ?? '…'

  // Изменить один фильтр: пустое значение — убрать из адреса
  function setFilter(key: (typeof FILTER_KEYS)[number], value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  function resetFilters() {
    const next = new URLSearchParams(params)
    FILTER_KEYS.forEach((k) => next.delete(k))
    setParams(next, { replace: true })
  }

  const hasFilters = FILTER_KEYS.some((k) => k !== 'sort' && params.get(k))

  return (
    <section>
      <SearchForm key={`${from}-${to}-${date}`} initial={{ from, to, date }} />

      <h1 className="page-title search-title">
        {stationName(from)} → {stationName(to)}
        {date && <span className="page-title__muted">, {formatDateLong(date)}</span>}
      </h1>

      <div className="card search-filters">
        <div className="form-field">
          <label htmlFor="f-after">Отправление с</label>
          <input id="f-after" type="time" value={params.get('departAfter') ?? ''} onChange={(e) => setFilter('departAfter', e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="f-before">до</label>
          <input id="f-before" type="time" value={params.get('departBefore') ?? ''} onChange={(e) => setFilter('departBefore', e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="f-class">Класс</label>
          <select id="f-class" value={params.get('seatClass') ?? ''} onChange={(e) => setFilter('seatClass', e.target.value)}>
            <option value="">Любой</option>
            <option value="ECONOMY">Эконом</option>
            <option value="BUSINESS">Бизнес</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="f-price">Цена до, EUR</label>
          <input id="f-price" type="number" min={0} step="0.01" value={params.get('maxPrice') ?? ''} onChange={(e) => setFilter('maxPrice', e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="f-sort">Сортировка</label>
          <select id="f-sort" value={sort} onChange={(e) => setFilter('sort', e.target.value === 'departure' ? '' : e.target.value)}>
            <option value="departure">По времени</option>
            <option value="price">По цене</option>
            <option value="duration">По длительности</option>
          </select>
        </div>
        <label className="search-filters__check">
          <input
            type="checkbox"
            checked={params.get('onlyAvailable') === 'true'}
            onChange={(e) => setFilter('onlyAvailable', e.target.checked ? 'true' : '')}
          />
          Только со свободными местами
        </label>
        {hasFilters && (
          <button type="button" className="btn btn--small btn--ghost" onClick={resetFilters}>
            Сбросить фильтры
          </button>
        )}
      </div>

      {error ? (
        <p className="alert alert--error">{error}</p>
      ) : loading && !data ? (
        <p className="page-loading">Ищем поезда…</p>
      ) : data?.items.length === 0 ? (
        // FR-08: понятное сообщение, если поездов нет
        <div className="card empty-state">
          <div className="empty-state__icon" aria-hidden="true">🚆</div>
          <p>{hasFilters ? 'Под эти фильтры поездов нет. Попробуйте изменить фильтры.' : 'На эту дату поездов нет. Попробуйте другую дату.'}</p>
        </div>
      ) : (
        <div className="trip-list">
          {(data?.items ?? []).map((t) => (
            <article key={t.tripId} className={`card trip-card ${t.hasSeats ? '' : 'trip-card--full'}`}>
              <div className="trip-card__main">
                <span className="trip-card__train">{t.trainNumber}</span>
                <div className="trip-card__times">
                  <div>
                    <div className="ticket__time">{formatTime(t.from.departureAt, t.from.timezone)}</div>
                    <div className="ticket__station">{t.from.name}</div>
                  </div>
                  <div className="trip-card__duration">
                    <span>{formatDuration(t.durationMinutes)}</span>
                    <span className="trip-card__line" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="ticket__time">{formatTime(t.to.arrivalAt, t.to.timezone)}</div>
                    <div className="ticket__station">{t.to.name}</div>
                  </div>
                </div>
                <div className="trip-card__price">
                  от <strong>{t.minPrice.amount}</strong> {t.minPrice.currency}
                </div>
              </div>

              <div className="trip-card__foot">
                <ul className="trip-card__classes">
                  {t.classes.map((c) => (
                    <li key={c.seatClass}>
                      {classText[c.seatClass]} {c.price.amount} {c.price.currency} ·{' '}
                      {c.freeSeats > 0 ? seatsWord(c.freeSeats) : <span className="trip-card__none">нет мест</span>}
                    </li>
                  ))}
                </ul>
                {t.hasSeats ? (
                  <Link to={`/trips/${t.tripId}?from=${t.from.stopOrder}&to=${t.to.stopOrder}`} className="btn btn--primary">
                    Выбрать
                  </Link>
                ) : (
                  <span className="btn btn--primary" aria-disabled="true">
                    Нет мест
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default SearchPage
