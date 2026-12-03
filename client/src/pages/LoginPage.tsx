import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../api'
import { useAuth } from '../auth/AuthContext'

function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()

    if (!email || !password) {
      setError('Введите email и пароль')
      return
    }

    setError('')
    setSending(true)
    try {
      await login(email, password) // POST /api/auth/login
      // Вернуть туда, куда человек хотел попасть, или на «Мои билеты»
      const from = (location.state as { from?: string } | null)?.from ?? '/tickets'
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Что-то пошло не так')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="auth">
      <form className="card auth__card" onSubmit={handleSubmit} noValidate>
        <h1 className="auth__title">Вход</h1>
        <p className="auth__subtitle">Войдите, чтобы бронировать и смотреть свои билеты</p>

        <div className="form-field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="anna@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="form-field">
          <label htmlFor="login-password">Пароль</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && <p className="alert alert--error">{error}</p>}

        <button type="submit" className="btn btn--primary btn--block" disabled={sending}>
          {sending ? 'Входим…' : 'Войти'}
        </button>

        <p className="auth__footer">
          Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
        </p>
      </form>
    </div>
  )
}

export default LoginPage
