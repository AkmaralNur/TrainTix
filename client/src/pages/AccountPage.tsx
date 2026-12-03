import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

function AccountPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(false)

  if (!user) return null // сюда не попасть без входа (RequireAuth), это для TypeScript

  async function handleLogout() {
    setLeaving(true)
    try {
      await logout() // POST /api/auth/logout — сервер удаляет cookie
      navigate('/', { replace: true })
    } finally {
      setLeaving(false)
    }
  }

  return (
    <section className="account">
      <h1 className="page-title">Аккаунт</h1>

      <div className="card account__card">
        <div className="account__avatar" aria-hidden="true">
          {user.name.charAt(0).toUpperCase()}
        </div>

        <dl className="account__info">
          <div>
            <dt>Имя</dt>
            <dd>{user.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Дата регистрации</dt>
            <dd>{new Date(user.createdAt).toLocaleDateString('ru-RU')}</dd>
          </div>
        </dl>

        <div className="account__actions">
          <Link to="/tickets" className="btn btn--outline">
            Мои билеты
          </Link>
          <button type="button" className="btn btn--danger" onClick={handleLogout} disabled={leaving}>
            {leaving ? 'Выходим…' : 'Выйти'}
          </button>
        </div>
      </div>
    </section>
  )
}

export default AccountPage
