import { Link } from 'react-router-dom'

function NotFoundPage() {
  return (
    <div className="card empty-state">
      <div className="empty-state__icon" aria-hidden="true">🚉</div>
      <h1 className="page-title">404 — Страница не найдена</h1>
      <Link to="/" className="btn btn--primary">
        На главную
      </Link>
    </div>
  )
}

export default NotFoundPage
