import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { errorText } from '../../utils/errorText'
import type { TrainListItem } from '../../admin/types'
import { useLoad } from '../../hooks/useLoad'

function AdminTrainsPage() {
  const { data: trains, error: loadError, loading, reload } = useLoad<TrainListItem[]>('/admin/trains')
  const [number, setNumber] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    if (!/^[A-Za-z0-9-]{2,20}$/.test(number.trim())) return setError('Номер — латинские буквы и цифры, например T101')

    setSending(true)
    try {
      const train = await api<TrainListItem>('/admin/trains', { method: 'POST', body: { number: number.trim(), name: name.trim() } })
      setMessage(`Поезд ${train.number} добавлен. Откройте его, чтобы добавить вагоны`)
      setNumber('')
      setName('')
      setError('')
      reload()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSending(false)
    }
  }

  // Выключить нельзя, если на поезд проданы будущие билеты — сервер ответит 409 со списком
  async function toggleActive(t: TrainListItem) {
    setMessage('')
    setError('')
    try {
      await api(`/admin/trains/${t.id}`, { method: 'PATCH', body: { isActive: !t.isActive } })
      reload()
    } catch (err) {
      setError(errorText(err))
    }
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
          <button type="submit" className="btn btn--primary" disabled={sending}>
            Добавить
          </button>
        </div>
      </form>

      {loadError && <p className="alert alert--error">{loadError}</p>}
      {loading && !trains ? (
        <p className="page-loading">Загрузка…</p>
      ) : (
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
              {(trains ?? []).map((t) => (
                <tr key={t.id} className={t.isActive ? '' : 'table__row--off'}>
                  <td>
                    <strong>{t.number}</strong>
                  </td>
                  <td>{t.name || '—'}</td>
                  <td>{t.carriagesCount}</td>
                  <td>{t.seatsCount}</td>
                  <td>
                    <span className={`badge ${t.isActive ? 'badge--upcoming' : 'badge--cancelled'}`}>
                      {t.isActive ? 'Работает' : 'Выключен'}
                    </span>
                  </td>
                  <td className="table__actions">
                    <Link to={`/admin/trains/${t.id}`} className="btn btn--small btn--outline">
                      Вагоны и места
                    </Link>
                    <button type="button" className="btn btn--small btn--ghost" onClick={() => toggleActive(t)}>
                      {t.isActive ? 'Выключить' : 'Включить'}
                    </button>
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

export default AdminTrainsPage
