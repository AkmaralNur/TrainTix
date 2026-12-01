import { Link, NavLink } from 'react-router-dom'

function Header() {
  return (
    <header className="header">
      <div className="container header__inner">
        <Link to="/" className="header__logo">
          TrainTix
        </Link>

        <nav className="header__nav" aria-label="Главное меню">
          <NavLink to="/tickets">Мои билеты</NavLink>
          <NavLink to="/account">Аккаунт</NavLink>
          <NavLink to="/login">Войти</NavLink>
        </nav>
      </div>
    </header>
  )
}

export default Header
