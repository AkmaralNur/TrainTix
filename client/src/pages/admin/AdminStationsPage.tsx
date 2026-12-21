import { useState, type FormEvent } from 'react'
import { api } from '../../api'
import { errorText } from '../../utils/errorText'
import { timezones } from '../../admin/format'
import type { Station } from '../../admin/types'
import { useLoad } from '../../hooks/useLoad'

const emptyForm = { code: '', name: '', city: '', timezone: 'Asia/Bishkek' }

function AdminStationsPage() {
  const { data: stations, error: loadError, loading, reload } = useLoad<Station[]>('/admin/stations')
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<number | null>(null) // null — добавляем новую
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [query, setQuery] = useState('')

  function update(field: keyof typeof form, value: string) {
    setForm({ ...form, [field]: value })
  }

  function startEdit(s: Station) {
    setEditingId(s.id)
    setForm({ code: s.code, name: s.name, city: s.city ?? '', timezone: s.timezone })
    setError('')
    setMessage('')
  }

  function resetForm() {
    setEditingId(null)
    setForm(emptyForm)
    setError('')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    // Быстрая проверка в браузере. Главная — на сервере
    if (!/^[A-Za-z]{2,10}$/.test(form.code.trim())) return setError('Код — от 2 до 10 латинских букв, например PRG')
    if (!form.name.trim()) return setError('Введите название станции')

    setSending(true)
    try {
      const body = { code: form.code.trim(), name: form.name.trim(), city: form.city.trim(), timezone: form.timezone }
      const saved = editingId
        ? await api<Station>(`/admin/stations/${editingId}`, { method: 'PATCH', body })
        : await api<Station>('/admin/stations', { method: 'POST', body })
      setMessage(`Станция ${saved.name} ${editingId ? 'изменена' : 'добавлена'}`)
      resetForm()
      reload()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSending(false)
    }
  }

  // Станции не удаляем, а выключаем (раздел 8.9) — старые билеты на них ссылаются
  async function toggleActive(s: Station) {
    setMessage('')
    setError('')
    try {
      await api(`/admin/stations/${s.id}`, { method: 'PATCH', body: { isActive: !s.isActive } })
      reload()
    } catch (err) {
      setError(errorText(err))
    }
  }

  const q = query.trim().toLowerCase()
  const visible = (stations ?? []).filter(
    (s) => !q || [s.name, s.code, s.city ?? ''].some((v) => v.toLowerCase().includes(q)),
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
            <input id="st-name" placeholder="Бишкек-2" value={form.name} onChange={(e) => update('name', e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="st-city">Город</label>
            <input id="st-city" placeholder="Бишкек" value={form.city} onChange={(e) => update('city', e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="st-tz">Часовой пояс</label>
            <select id="st-tz" value={form.timezone} onChange={(e) => update('timezone', e.target.value)}>
              {[...new Set([...timezones, form.timezone])].map((tz) => (
                <option key={tz}>{tz}</option>
              ))}
            </select>
          </div>
        </div>

        {error && <p className="alert alert--error">{error}</p>}
        {message && <p className="alert alert--success">{message}</p>}

        <div className="admin-form__actions">
          <button type="submit" className="btn btn--primary" disabled={sending}>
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

      {loadError && <p className="alert alert--error">{loadError}</p>}
      {loading && !stations ? (
        <p className="page-loading">Загрузка…</p>
      ) : (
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
                    <button type="button" className="btn btn--small btn--ghost" onClick={() => toggleActive(s)}>
                      {s.isActive ? 'Выключить' : 'Включить'}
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

export default AdminStationsPage
