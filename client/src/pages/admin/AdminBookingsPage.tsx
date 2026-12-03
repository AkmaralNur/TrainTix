import { useState } from 'react'
import { useAdminData } from '../../admin/AdminDataContext'
import { classText, formatDate, type Booking } from '../../admin/mockData'

// Выгрузка в CSV: файл создаётся прямо в браузере и сохраняется
function downloadCsv(rows: Booking[]) {
  const header = ['Номер', 'Пассажир', 'Email', 'Поезд', 'Дата', 'Откуда', 'Куда', 'Вагон', 'Место', 'Класс', 'Цена', 'Статус', 'Создан']
  const lines = rows.map((b) =>
    [b.ticketNumber, b.passengerName, b.email, b.trainNumber, b.date, b.from, b.to, b.carriageNo, b.seatLabel, classText[b.seatClass], b.price, b.status, b.createdAt],
  )
  // Каждое значение в кавычках, кавычки внутри удваиваем — так требует формат CSV
  const csv = [header, ...lines].map((line) => line.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n')
  // \uFEFF в начале — чтобы Excel правильно показал русские буквы
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `bookings-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

const emptyFilters = { q: '', status: '', train: '', dateFrom: '', dateTo: '' }

function AdminBookingsPage() {
  const { bookings } = useAdminData()
  const [f, setF] = useState(emptyFilters)

  const trainNumbers = [...new Set(bookings.map((b) => b.trainNumber))].sort()
  const q = f.q.trim().toLowerCase()

  const visible = bookings
    .filter(
      (b) =>
        (!q || [b.ticketNumber, b.passengerName, b.email].some((v) => v.toLowerCase().includes(q))) &&
        (!f.status || b.status === f.status) &&
        (!f.train || b.trainNumber === f.train) &&
        (!f.dateFrom || b.date >= f.dateFrom) &&
        (!f.dateTo || b.date <= f.dateTo),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)) // новые сверху

  const total = visible.filter((b) => b.status === 'CONFIRMED').reduce((sum, b) => sum + Number(b.price), 0)

  return (
    <section>
      <div className="page-head">
        <h1 className="page-title">Бронирования</h1>
        <button type="button" className="btn btn--outline" onClick={() => downloadCsv(visible)} disabled={!visible.length}>
          ⬇ Скачать CSV
        </button>
      </div>

      <div className="card admin-filters">
        <div className="form-field admin-filters__wide">
          <label htmlFor="bf-q">Поиск</label>
          <input id="bf-q" placeholder="Номер билета, имя или email" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        </div>
        <div className="form-field">
          <label htmlFor="bf-status">Статус</label>
          <select id="bf-status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            <option value="">Все</option>
            <option value="CONFIRMED">Подтверждён</option>
            <option value="CANCELLED">Отменён</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="bf-train">Поезд</label>
          <select id="bf-train" value={f.train} onChange={(e) => setF({ ...f, train: e.target.value })}>
            <option value="">Все</option>
            {trainNumbers.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="bf-from">Дата поездки с</label>
          <input id="bf-from" type="date" value={f.dateFrom} onChange={(e) => setF({ ...f, dateFrom: e.target.value })} />
        </div>
        <div className="form-field">
          <label htmlFor="bf-to">по</label>
          <input id="bf-to" type="date" value={f.dateTo} onChange={(e) => setF({ ...f, dateTo: e.target.value })} />
        </div>
        <button type="button" className="btn btn--ghost admin-filters__reset" onClick={() => setF(emptyFilters)}>
          Сбросить
        </button>
      </div>

      <p className="admin-summary">
        Найдено: {visible.length} · Сумма подтверждённых: <strong>{total.toFixed(2)} EUR</strong>
      </p>

      {visible.length === 0 ? (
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
              {visible.map((b) => (
                <tr key={b.id} className={b.status === 'CANCELLED' ? 'table__row--off' : ''}>
                  <td>
                    <strong>{b.ticketNumber}</strong>
                  </td>
                  <td>
                    {b.passengerName}
                    <div className="table__muted">{b.email}</div>
                  </td>
                  <td>
                    {b.trainNumber}
                    <div className="table__muted">{formatDate(b.date)}</div>
                  </td>
                  <td>
                    {b.from} → {b.to}
                  </td>
                  <td>
                    {b.carriageNo} / {b.seatLabel}
                    <div className="table__muted">{classText[b.seatClass]}</div>
                  </td>
                  <td>{b.price} EUR</td>
                  <td>
                    <span className={`badge ${b.status === 'CONFIRMED' ? 'badge--upcoming' : 'badge--cancelled'}`}>
                      {b.status === 'CONFIRMED' ? 'Подтверждён' : 'Отменён'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default AdminBookingsPage
