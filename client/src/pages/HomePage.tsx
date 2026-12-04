import SearchForm from '../components/SearchForm'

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

        <SearchForm />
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
