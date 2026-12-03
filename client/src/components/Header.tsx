import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

function Header() {
  const { user } = useAuth()

  return (
    <header className="header">
      <div className="container header__inner">
        <Link to="/" className="header__logo">
          TrainTix
        </Link>

        <nav className="header__nav" aria-label="Главное меню">
          {user ? (
            <>
              {user.role === 'ADMIN' && <NavLink to="/admin">Админка</NavLink>}
              <NavLink to="/tickets">Мои билеты</NavLink>
              <NavLink to="/account">{user.name}</NavLink>
            </>
          ) : (
            <NavLink to="/login">Войти</NavLink>
          )}
        </nav>
      </div>
    </header>
  )
}

export default Header
