import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setInfo('')

    if (!email || !password) {
      setError('Введите email и пароль')
      return
    }

    setError('')
    // TODO: подключить POST /api/auth/login, когда будет готов бэкенд
    setInfo('Форма заполнена верно. Вход заработает после подключения сервера.')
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
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && <p className="alert alert--error">{error}</p>}
        {info && <p className="alert alert--info">{info}</p>}

        <button type="submit" className="btn btn--primary btn--block">
          Войти
        </button>

        <p className="auth__footer">
          Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
        </p>
      </form>
    </div>
  )
}

export default LoginPage
