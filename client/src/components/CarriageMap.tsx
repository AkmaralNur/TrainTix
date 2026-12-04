// Схема вагона «сверху» (раздел 10.10): столбцы — ряды 1..N, строки — буквы мест, _ — проход.
// Пример для 'AB_CD':   A ▢▢▢
//                       B ▢▢▢
//                         проход
//                       C ▢▢▢
//                       D ▢▢▢
// Один компонент для пассажира (выбор места) и для админа (включить/выключить место).

export type SeatState = 'free' | 'taken' | 'selected' | 'off'

const stateText: Record<SeatState, string> = {
  free: 'свободно',
  taken: 'занято',
  selected: 'выбрано',
  off: 'выключено',
}

type Props = {
  carriageNo: number
  rowsCount: number
  layout: string
  seatState?: (label: string) => SeatState // состояние места по подписи '3C'; не передано — все свободны
  onSeatClick?: (label: string) => void // не передано — схема только для просмотра
}

function CarriageMap({ carriageNo, rowsCount, layout, seatState = () => 'free', onSeatClick }: Props) {
  const rows = Array.from({ length: rowsCount }, (_, i) => i + 1)
  const lines = layout.split('')

  return (
    <div className="carriage-map">
      <div className="carriage-map__grid" style={{ gridTemplateColumns: `24px repeat(${rows.length}, 32px)` }}>
        {/* Номера рядов сверху */}
        <span />
        {rows.map((r) => (
          <span key={r} className="carriage-map__row-no">
            {r}
          </span>
        ))}

        {lines.map((letter, lineIndex) =>
          letter === '_' ? (
            <div key={`aisle-${lineIndex}`} className="carriage-map__aisle" style={{ gridColumn: '1 / -1' }}>
              проход
            </div>
          ) : (
            [
              <span key={`letter-${letter}`} className="carriage-map__letter">
                {letter}
              </span>,
              ...rows.map((r) => {
                const label = `${r}${letter}`
                const state = seatState(label)
                // Занятое место нажать нельзя. Остальные — можно, если схема не только для просмотра
                const clickable = !!onSeatClick && state !== 'taken'
                return (
                  <button
                    key={label}
                    type="button"
                    className={`seat seat--${state}`}
                    onClick={clickable ? () => onSeatClick(label) : undefined}
                    disabled={!clickable}
                    aria-pressed={state === 'selected'}
                    aria-label={`Вагон ${carriageNo}, место ${label}, ${stateText[state]}`}
                    title={`${label} — ${stateText[state]}`}
                  >
                    {label}
                  </button>
                )
              }),
            ]
          ),
        )}
      </div>
    </div>
  )
}

export default CarriageMap
