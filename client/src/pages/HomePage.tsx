function HomePage() {
  return (
    <section className="home">
      <h1 className="home__title">Билеты на поезд</h1>
      <p className="home__subtitle">Найдите поезд, выберите место и забронируйте билет.</p>

      <form className="search-form" onSubmit={(e) => e.preventDefault()}>
        <div className="search-form__field">
          <label htmlFor="from">Откуда</label>
          <select id="from" name="from" defaultValue="">
            <option value="" disabled>
              Выберите станцию
            </option>
          </select>
        </div>

        <button type="button" className="search-form__swap" aria-label="Поменять станции местами">
          ⇄
        </button>

        <div className="search-form__field">
          <label htmlFor="to">Куда</label>
          <select id="to" name="to" defaultValue="">
            <option value="" disabled>
              Выберите станцию
            </option>
          </select>
        </div>

        <div className="search-form__field">
          <label htmlFor="date">Дата</label>
          <input id="date" name="date" type="date" />
        </div>

        <button type="submit" className="btn btn--primary">
          Найти поезда
        </button>
      </form>
    </section>
  )
}

export default HomePage
