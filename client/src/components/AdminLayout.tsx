import { NavLink, Outlet } from 'react-router-dom'

const links = [
  { to: '/admin', label: 'Обзор', icon: '📊', end: true },
  { to: '/admin/stations', label: 'Станции', icon: '🚉' },
  { to: '/admin/trains', label: 'Поезда', icon: '🚆' },
  { to: '/admin/routes', label: 'Маршруты', icon: '🗺️' },
  { to: '/admin/trips', label: 'Рейсы', icon: '📅' },
  { to: '/admin/bookings', label: 'Бронирования', icon: '🎫' },
]

// Каркас админки: меню слева, страница справа (<Outlet /> — место для вложенной страницы)
function AdminLayout() {
  return (
    <div className="admin">
      <aside className="admin__sidebar">
        <p className="admin__sidebar-title">Администратор</p>
        <nav className="admin__nav" aria-label="Меню администратора">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className="admin__link">
              <span aria-hidden="true">{link.icon}</span> {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="admin__content">
        <p className="alert alert--info admin__demo">
          Демо-режим: данные тестовые, изменения не сохраняются на сервере и пропадут после обновления страницы.
        </p>
        <Outlet />
      </div>
    </div>
  )
}

export default AdminLayout
