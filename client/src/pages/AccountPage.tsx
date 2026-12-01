import { Link } from 'react-router-dom'

// Тестовые данные — потом заменим на GET /api/auth/me
const user = {
  name: 'Anna Novak',
  email: 'anna@example.com',
  createdAt: '15.11.2026',
}

function AccountPage() {
  return (
    <section className="account">
      <h1 className="page-title">Аккаунт</h1>

      <div className="card account__card">
        <div className="account__avatar" aria-hidden="true">
          {user.name.charAt(0)}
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
            <dd>{user.createdAt}</dd>
          </div>
        </dl>

        <div className="account__actions">
          <Link to="/tickets" className="btn btn--outline">
            Мои билеты
          </Link>
          <button type="button" className="btn btn--danger">
            Выйти
          </button>
        </div>
      </div>
    </section>
  )
}

export default AccountPage
