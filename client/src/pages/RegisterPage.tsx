import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '', repeat: '' })
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  function update(field: keyof typeof form, value: string) {
    setForm({ ...form, [field]: value })
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setInfo('')

    if (!form.name || !form.email || !form.password || !form.repeat) {
      setError('Заполните все поля')
      return
    }
    if (form.password.length < 8) {
      setError('Пароль должен быть не короче 8 символов')
      return
    }
    if (form.password !== form.repeat) {
      setError('Пароли не совпадают')
      return
    }

    setError('')
    // TODO: подключить POST /api/auth/register, когда будет готов бэкенд
    setInfo('Форма заполнена верно. Регистрация заработает после подключения сервера.')
  }

  return (
    <div className="auth">
      <form className="card auth__card" onSubmit={handleSubmit} noValidate>
        <h1 className="auth__title">Регистрация</h1>
        <p className="auth__subtitle">Создайте аккаунт за минуту</p>

        <div className="form-field">
          <label htmlFor="reg-name">Имя</label>
          <input id="reg-name" value={form.name} onChange={(e) => update('name', e.target.value)} />
        </div>

        <div className="form-field">
          <label htmlFor="reg-email">Email</label>
          <input id="reg-email" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} />
        </div>

        <div className="form-field">
          <label htmlFor="reg-password">Пароль</label>
          <input
            id="reg-password"
            type="password"
            value={form.password}
            onChange={(e) => update('password', e.target.value)}
          />
        </div>

        <div className="form-field">
          <label htmlFor="reg-repeat">Повторите пароль</label>
          <input
            id="reg-repeat"
            type="password"
            value={form.repeat}
            onChange={(e) => update('repeat', e.target.value)}
          />
        </div>

        {error && <p className="alert alert--error">{error}</p>}
        {info && <p className="alert alert--info">{info}</p>}

        <button type="submit" className="btn btn--primary btn--block">
          Зарегистрироваться
        </button>

        <p className="auth__footer">
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </p>
      </form>
    </div>
  )
}

export default RegisterPage
