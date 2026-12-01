function Header() {
  return (
    <header className="header">
      <div className="container header__inner">
        <a href="/" className="header__logo">
          TrainTix
        </a>

        <nav className="header__nav" aria-label="Главное меню">
          <a href="/tickets">Мои билеты</a>
          <a href="/account">Аккаунт</a>
          <a href="/login">Войти</a>
        </nav>
      </div>
    </header>
  )
}

export default Header
