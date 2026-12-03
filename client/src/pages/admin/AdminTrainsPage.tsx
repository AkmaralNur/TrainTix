import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAdminData } from '../../admin/AdminDataContext'
import { nextId, seatsInCarriage } from '../../admin/mockData'

function AdminTrainsPage() {
  const { trains, setTrains } = useAdminData()
  const [number, setNumber] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    const num = number.trim().toUpperCase()

    if (!/^[A-Z0-9-]{2,20}$/.test(num)) return setError('Номер — латинские буквы и цифры, например T101')
    if (trains.some((t) => t.number === num)) return setError(`Поезд ${num} уже есть`)

    setTrains([...trains, { id: nextId(trains), number: num, name: name.trim(), isActive: true, carriages: [] }])
    setMessage(`Поезд ${num} добавлен. Откройте его, чтобы добавить вагоны`)
    setNumber('')
    setName('')
    setError('')
  }

  function toggleActive(id: number) {
    setTrains(trains.map((t) => (t.id === id ? { ...t, isActive: !t.isActive } : t)))
  }

  return (
    <section>
      <h1 className="page-title">Поезда</h1>

      <form className="card admin-form" onSubmit={handleSubmit} noValidate>
        <h2 className="admin-form__title">Новый поезд</h2>
        <div className="admin-form__grid">
          <div className="form-field">
            <label htmlFor="tr-number">Номер</label>
            <input id="tr-number" placeholder="T450" value={number} onChange={(e) => setNumber(e.target.value)} />
          </div>
          <div className="form-field admin-form__wide">
            <label htmlFor="tr-name">Название (необязательно)</label>
            <input id="tr-name" placeholder="Prague – Ostrava" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        </div>

        {error && <p className="alert alert--error">{error}</p>}
        {message && <p className="alert alert--success">{message}</p>}

        <div className="admin-form__actions">
          <button type="submit" className="btn btn--primary">
            Добавить
          </button>
        </div>
      </form>

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Номер</th>
              <th>Название</th>
              <th>Вагонов</th>
              <th>Мест</th>
              <th>Статус</th>
              <th aria-label="Действия" />
            </tr>
          </thead>
          <tbody>
            {trains.map((t) => {
              const seats = t.carriages.reduce((sum, c) => sum + seatsInCarriage(c), 0)
              return (
                <tr key={t.id} className={t.isActive ? '' : 'table__row--off'}>
                  <td>
                    <strong>{t.number}</strong>
                  </td>
                  <td>{t.name || '—'}</td>
                  <td>{t.carriages.length}</td>
                  <td>{seats}</td>
                  <td>
                    <span className={`badge ${t.isActive ? 'badge--upcoming' : 'badge--cancelled'}`}>
                      {t.isActive ? 'Работает' : 'Выключен'}
                    </span>
                  </td>
                  <td className="table__actions">
                    <Link to={`/admin/trains/${t.id}`} className="btn btn--small btn--outline">
                      Вагоны и места
                    </Link>
                    <button type="button" className="btn btn--small btn--ghost" onClick={() => toggleActive(t.id)}>
                      {t.isActive ? 'Выключить' : 'Включить'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default AdminTrainsPage
