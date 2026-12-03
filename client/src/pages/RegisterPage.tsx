import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '../api'
import { useAuth } from '../auth/AuthContext'

function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', repeat: '' })
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  function update(field: keyof typeof form, value: string) {
    setForm({ ...form, [field]: value })
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()

    // Быстрая проверка в браузере. Главная проверка — всё равно на сервере
    if (!form.name || !form.email || !form.password || !form.repeat) {
      setError('Заполните все поля')
      return
    }
    if (form.password.length < 8) {
      setError('Пароль должен быть не короче 8 символов')
      return
    }
    if (!/[A-Za-zА-Яа-яЁё]/.test(form.password) || !/\d/.test(form.password)) {
      setError('В пароле должны быть буквы и цифры')
      return
    }
    if (form.password !== form.repeat) {
      setError('Пароли не совпадают')
      return
    }

    setError('')
    setSending(true)
    try {
      await register(form.name, form.email, form.password) // POST /api/auth/register
      navigate('/account', { replace: true }) // после регистрации сразу вошли
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Что-то пошло не так')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="auth">
      <form className="card auth__card" onSubmit={handleSubmit} noValidate>
        <h1 className="auth__title">Регистрация</h1>
        <p className="auth__subtitle">Создайте аккаунт за минуту</p>

        <div className="form-field">
          <label htmlFor="reg-name">Имя</label>
          <input id="reg-name" autoComplete="name" value={form.name} onChange={(e) => update('name', e.target.value)} />
        </div>

        <div className="form-field">
          <label htmlFor="reg-email">Email</label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
          />
        </div>

        <div className="form-field">
          <label htmlFor="reg-password">Пароль</label>
          <input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => update('password', e.target.value)}
          />
        </div>

        <div className="form-field">
          <label htmlFor="reg-repeat">Повторите пароль</label>
          <input
            id="reg-repeat"
            type="password"
            autoComplete="new-password"
            value={form.repeat}
            onChange={(e) => update('repeat', e.target.value)}
          />
        </div>

        {error && <p className="alert alert--error">{error}</p>}

        <button type="submit" className="btn btn--primary btn--block" disabled={sending}>
          {sending ? 'Создаём аккаунт…' : 'Зарегистрироваться'}
        </button>

        <p className="auth__footer">
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </p>
      </form>
    </div>
  )
}

export default RegisterPage
