import { useState } from 'react'
import { classText, formatDate } from '../../admin/format'
import type { AdminTicket, Paged, Station, TrainListItem } from '../../admin/types'
import { useLoad } from '../../hooks/useLoad'

const PAGE_SIZE = 20
const emptyFilters = { ticketNumber: '', email: '', status: '', trainNumber: '', stationId: '', dateFrom: '', dateTo: '' }

function AdminBookingsPage() {
  const [f, setF] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  const { data: trains } = useLoad<TrainListItem[]>('/admin/trains')
  const { data: stations } = useLoad<Station[]>('/admin/stations')

  // Фильтры → параметры адреса. Пустые не отправляем (раздел 10.13)
  const params = new URLSearchParams()
  Object.entries(f).forEach(([k, v]) => v.trim() && params.set(k, v.trim()))
  const filterQuery = params.toString()
  params.set('page', String(page))
  params.set('limit', String(PAGE_SIZE))

  const { data, error, loading } = useLoad<Paged<AdminTicket>>(`/admin/tickets?${params}`)
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  // Изменился фильтр — возвращаемся на первую страницу
  function update(field: keyof typeof emptyFilters, value: string) {
    setF({ ...f, [field]: value })
    setPage(1)
  }

  return (
    <section>
      <div className="page-head">
        <h1 className="page-title">Бронирования</h1>
        {/* Обычная ссылка: браузер сам скачает файл, cookie со входом отправится автоматически */}
        <a className="btn btn--outline" href={`/api/admin/tickets/export?${filterQuery}`} download>
          ⬇ Скачать CSV
        </a>
      </div>

      <div className="card admin-filters">
        <div className="form-field">
          <label htmlFor="bf-num">Номер билета</label>
          <input id="bf-num" placeholder="TTX-…" value={f.ticketNumber} onChange={(e) => update('ticketNumber', e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="bf-email">Email пассажира</label>
          <input id="bf-email" placeholder="anna@" value={f.email} onChange={(e) => update('email', e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="bf-status">Статус</label>
          <select id="bf-status" value={f.status} onChange={(e) => update('status', e.target.value)}>
            <option value="">Все</option>
            <option value="CONFIRMED">Подтверждён</option>
            <option value="CANCELLED">Отменён</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="bf-train">Поезд</label>
          <select id="bf-train" value={f.trainNumber} onChange={(e) => update('trainNumber', e.target.value)}>
            <option value="">Все</option>
            {(trains ?? []).map((t) => (
              <option key={t.id}>{t.number}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="bf-station">Станция (посадка или выход)</label>
          <select id="bf-station" value={f.stationId} onChange={(e) => update('stationId', e.target.value)}>
            <option value="">Все</option>
            {(stations ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="bf-from">Дата поездки с</label>
          <input id="bf-from" type="date" value={f.dateFrom} onChange={(e) => update('dateFrom', e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="bf-to">по</label>
          <input id="bf-to" type="date" value={f.dateTo} onChange={(e) => update('dateTo', e.target.value)} />
        </div>
        <button
          type="button"
          className="btn btn--ghost admin-filters__reset"
          onClick={() => {
            setF(emptyFilters)
            setPage(1)
          }}
        >
          Сбросить
        </button>
      </div>

      <p className="admin-summary">Найдено: {data?.total ?? 0}</p>

      {error ? (
        <p className="alert alert--error">{error}</p>
      ) : loading && !data ? (
        <p className="page-loading">Загрузка…</p>
      ) : data?.items.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state__icon" aria-hidden="true">🎫</div>
          <p>Ничего не найдено</p>
        </div>
      ) : (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Номер</th>
                <th>Пассажир</th>
                <th>Поезд, дата</th>
                <th>Участок</th>
                <th>Место</th>
                <th>Цена</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {(data?.items ?? []).map((b) => (
                <tr key={b.id} className={b.status === 'CANCELLED' ? 'table__row--off' : ''}>
                  <td>
                    <strong>{b.ticketNumber}</strong>
                  </td>
                  <td>
                    {b.passengerName}
                    <div className="table__muted">{b.userEmail}</div>
                  </td>
                  <td>
                    {b.trainNumber}
                    <div className="table__muted">{formatDate(b.date)}</div>
                  </td>
                  <td>
                    {b.from.name} → {b.to.name}
                  </td>
                  <td>
                    {b.seat.carriageNo} / {b.seat.label}
                    <div className="table__muted">{classText[b.seat.seatClass]}</div>
                  </td>
                  <td>
                    {b.price.amount} {b.price.currency}
                  </td>
                  <td>
                    <span className={`badge ${b.status === 'CONFIRMED' ? 'badge--upcoming' : 'badge--cancelled'}`}>
                      {b.status === 'CONFIRMED' ? 'Подтверждён' : 'Отменён'}
                    </span>
                    {b.cancelledBy === 'ADMIN' && <div className="table__muted">рейс отменён</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="pager">
          <button type="button" className="btn btn--small btn--ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ← Назад
          </button>
          <span>
            Страница {page} из {pages}
          </span>
          <button type="button" className="btn btn--small btn--ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Вперёд →
          </button>
        </div>
      )}
    </section>
  )
}

export default AdminBookingsPage
