import { useState, type FormEvent } from 'react'
import { useAdminData } from '../../admin/AdminDataContext'
import { nextId, timezones, type Station } from '../../admin/mockData'

const emptyForm = { code: '', name: '', city: '', timezone: 'Europe/Prague' }

function AdminStationsPage() {
  const { stations, setStations } = useAdminData()
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<number | null>(null) // null — добавляем новую
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [query, setQuery] = useState('')

  function update(field: keyof typeof form, value: string) {
    setForm({ ...form, [field]: value })
  }

  function startEdit(s: Station) {
    setEditingId(s.id)
    setForm({ code: s.code, name: s.name, city: s.city, timezone: s.timezone })
    setError('')
    setMessage('')
  }

  function resetForm() {
    setEditingId(null)
    setForm(emptyForm)
    setError('')
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    const code = form.code.trim().toUpperCase()
    const name = form.name.trim()

    if (!/^[A-Z]{2,10}$/.test(code)) return setError('Код — от 2 до 10 латинских букв, например PRG')
    if (!name) return setError('Введите название станции')
    if (stations.some((s) => s.code === code && s.id !== editingId)) return setError(`Код ${code} уже занят`)

    const data = { code, name, city: form.city.trim(), timezone: form.timezone }
    if (editingId) {
      setStations(stations.map((s) => (s.id === editingId ? { ...s, ...data } : s)))
      setMessage(`Станция ${name} изменена`)
    } else {
      setStations([...stations, { id: nextId(stations), ...data, isActive: true }])
      setMessage(`Станция ${name} добавлена`)
    }
    resetForm()
  }

  // Станции не удаляем, а выключаем (раздел 8.9) — старые билеты на неё ссылаются
  function toggleActive(id: number) {
    setStations(stations.map((s) => (s.id === id ? { ...s, isActive: !s.isActive } : s)))
  }

  const q = query.trim().toLowerCase()
  const visible = stations.filter(
    (s) => !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || s.city.toLowerCase().includes(q),
  )

  return (
    <section>
      <h1 className="page-title">Станции</h1>

      <form className="card admin-form" onSubmit={handleSubmit} noValidate>
        <h2 className="admin-form__title">{editingId ? 'Изменить станцию' : 'Новая станция'}</h2>
        <div className="admin-form__grid">
          <div className="form-field">
            <label htmlFor="st-code">Код</label>
            <input id="st-code" placeholder="PRG" value={form.code} onChange={(e) => update('code', e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="st-name">Название</label>
            <input id="st-name" placeholder="Prague" value={form.name} onChange={(e) => update('name', e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="st-city">Город</label>
            <input id="st-city" placeholder="Praha" value={form.city} onChange={(e) => update('city', e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="st-tz">Часовой пояс</label>
            <select id="st-tz" value={form.timezone} onChange={(e) => update('timezone', e.target.value)}>
              {timezones.map((tz) => (
                <option key={tz}>{tz}</option>
              ))}
            </select>
          </div>
        </div>

        {error && <p className="alert alert--error">{error}</p>}
        {message && <p className="alert alert--success">{message}</p>}

        <div className="admin-form__actions">
          <button type="submit" className="btn btn--primary">
            {editingId ? 'Сохранить' : 'Добавить'}
          </button>
          {editingId && (
            <button type="button" className="btn btn--outline" onClick={resetForm}>
              Отмена
            </button>
          )}
        </div>
      </form>

      <div className="admin-toolbar">
        <div className="form-field">
          <label htmlFor="st-search">Поиск</label>
          <input id="st-search" placeholder="Название, код или город" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <span className="admin-toolbar__count">Найдено: {visible.length}</span>
      </div>

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Код</th>
              <th>Название</th>
              <th>Город</th>
              <th>Часовой пояс</th>
              <th>Статус</th>
              <th aria-label="Действия" />
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => (
              <tr key={s.id} className={s.isActive ? '' : 'table__row--off'}>
                <td>
                  <strong>{s.code}</strong>
                </td>
                <td>{s.name}</td>
                <td>{s.city || '—'}</td>
                <td>{s.timezone}</td>
                <td>
                  <span className={`badge ${s.isActive ? 'badge--upcoming' : 'badge--cancelled'}`}>
                    {s.isActive ? 'Включена' : 'Выключена'}
                  </span>
                </td>
                <td className="table__actions">
                  <button type="button" className="btn btn--small btn--outline" onClick={() => startEdit(s)}>
                    Изменить
                  </button>
                  <button type="button" className="btn btn--small btn--ghost" onClick={() => toggleActive(s.id)}>
                    {s.isActive ? 'Выключить' : 'Включить'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default AdminStationsPage
