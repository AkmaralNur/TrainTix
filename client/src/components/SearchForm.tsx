import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLoad } from '../hooks/useLoad'
import { todayIso } from '../utils/format'

export type PublicStation = { id: number; code: string; name: string; city: string | null; timezone: string }

type Props = {
  initial?: { from?: string; to?: string; date?: string }
}

// Форма поиска: откуда, куда, дата, кнопка «поменять местами» (раздел 17.4, SearchForm).
// Отправка ведёт на /search?from=1&to=2&date=… — параметры в адресе, страницу можно обновить или отправить ссылкой
function SearchForm({ initial = {} }: Props) {
  const navigate = useNavigate()
  const { data: stations, error } = useLoad<PublicStation[]>('/stations') // GET /api/stations
  const [from, setFrom] = useState(initial.from ?? '')
  const [to, setTo] = useState(initial.to ?? '')
  const [date, setDate] = useState(initial.date ?? todayIso())

  const sameStations = from !== '' && from === to // FR-09: одинаковые станции искать нельзя
  const canSearch = from !== '' && to !== '' && !!date && !sameStations

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSearch) return
    navigate(`/search?${new URLSearchParams({ from, to, date })}`)
  }

  return (
    <form className="search-form card" onSubmit={handleSubmit}>
      <div className="search-form__field">
        <label htmlFor="from">Откуда</label>
        <select id="from" value={from} onChange={(e) => setFrom(e.target.value)}>
          <option value="" disabled>
            Выберите станцию
          </option>
          {(stations ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        className="search-form__swap"
        aria-label="Поменять станции местами"
        onClick={() => {
          setFrom(to)
          setTo(from)
        }}
      >
        ⇄
      </button>

      <div className="search-form__field">
        <label htmlFor="to">Куда</label>
        <select id="to" value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="" disabled>
            Выберите станцию
          </option>
          {(stations ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <div className="search-form__field">
        <label htmlFor="date">Дата</label>
        <input id="date" type="date" min={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      <button type="submit" className="btn btn--primary" disabled={!canSearch}>
        Найти поезда
      </button>

      {sameStations && <p className="search-form__hint">Станции отправления и прибытия должны быть разными</p>}
      {error && <p className="search-form__hint">{error}</p>}
    </form>
  )
}

export default SearchForm
