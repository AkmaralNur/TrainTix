const steps = [
  { icon: '🔍', title: 'Найдите поезд', text: 'Укажите станции и дату — покажем все рейсы с ценами.' },
  { icon: '💺', title: 'Выберите место', text: 'Схема вагона покажет свободные места в классах Эконом и Бизнес.' },
  { icon: '🎫', title: 'Получите билет', text: 'Билет сразу появится в разделе «Мои билеты», его можно скачать в PDF.' },
]

function HomePage() {
  return (
    <>
      <section className="hero">
        <h1 className="hero__title">Билеты на поезд</h1>
        <p className="hero__subtitle">Найдите поезд, выберите место и забронируйте билет.</p>

        <form className="search-form card" onSubmit={(e) => e.preventDefault()}>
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

      <section className="steps">
        <h2 className="section-title">Как это работает</h2>
        <div className="cards-grid">
          {steps.map((step) => (
            <article key={step.title} className="card card--hover">
              <div className="card__icon" aria-hidden="true">
                {step.icon}
              </div>
              <h3 className="card__title">{step.title}</h3>
              <p className="card__text">{step.text}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  )
}

export default HomePage
