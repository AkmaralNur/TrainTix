// Выбранное место перед подтверждением хранится в sessionStorage (раздел 17.5):
// если пассажиру нужно сначала войти, выбор не потеряется.
// sessionStorage живёт до закрытия вкладки и может быть недоступен (приватный режим) — поэтому try/catch

export type BookingSelection = {
  tripId: number
  from: number // номер остановки посадки
  to: number // номер остановки выхода
  seatId: number
  seatLabel: string
  carriageNo: number
  seatClass: 'ECONOMY' | 'BUSINESS'
  price: { amount: string; currency: string }
}

const KEY = 'traintix.booking'

export function saveSelection(selection: BookingSelection) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(selection))
  } catch {
    /* без sessionStorage выбор просто не сохранится между страницами */
  }
}

export function loadSelection(): BookingSelection | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as BookingSelection) : null
  } catch {
    return null
  }
}

export function clearSelection() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* ничего страшного */
  }
}
