import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'

// Пускает только администратора (раздел 4.3: requireRole('ADMIN')).
// Это удобство для интерфейса. Настоящая защита — проверка роли на сервере.
function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <p className="page-loading">Загрузка…</p>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />

  if (user.role !== 'ADMIN') {
    return (
      <div className="card empty-state">
        <div className="empty-state__icon" aria-hidden="true">🔒</div>
        <h1 className="section-title">Нет доступа</h1>
        <p>Этот раздел только для администратора.</p>
        <Link to="/" className="btn btn--outline">
          На главную
        </Link>
      </div>
    )
  }

  return <>{children}</>
}

export default RequireAdmin
