import type { Carriage } from './types'

type Props = {
  // disabledSeats — подписи выключенных мест, например ['3C']
  carriage: Pick<Carriage, 'carriageNo' | 'rowsCount' | 'layout'> & { disabledSeats: string[] }
  onSeatClick?: (label: string) => void // если передано — места можно включать/выключать
}

// Схема вагона «сверху»: столбцы — ряды 1..N, строки — буквы мест, _ — проход.
// Пример для 'AB_CD':   A ▢▢▢
//                       B ▢▢▢
//                         проход
//                       C ▢▢▢
//                       D ▢▢▢
function CarriageMap({ carriage, onSeatClick }: Props) {
  const rows = Array.from({ length: carriage.rowsCount }, (_, i) => i + 1)
  const lines = carriage.layout.split('')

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
                const disabled = carriage.disabledSeats.includes(label)
                return (
                  <button
                    key={label}
                    type="button"
                    className={`seat ${disabled ? 'seat--disabled' : ''}`}
                    onClick={onSeatClick ? () => onSeatClick(label) : undefined}
                    disabled={!onSeatClick}
                    aria-label={`Вагон ${carriage.carriageNo}, место ${label}, ${disabled ? 'выключено' : 'включено'}`}
                    title={label}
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
