// Проверка «у маршрута есть цены на все участки» — без неё рейсы не создаются (алгоритм 10.1)
import { describe, expect, it } from 'vitest'
import { findMissingFares } from '../src/modules/routes/routes.service'
import { generateTicketNumber } from '../src/utils/ticketNumber'

describe('findMissingFares', () => {
  it('все цены есть — ничего не хватает', () => {
    const fares = [
      { from: 0, to: 1, seatClass: 'ECONOMY' as const },
      { from: 0, to: 2, seatClass: 'ECONOMY' as const },
      { from: 1, to: 2, seatClass: 'ECONOMY' as const },
    ]
    expect(findMissingFares(3, fares, ['ECONOMY'])).toEqual([])
  })

  it('находит пропущенные участки для каждого класса', () => {
    const fares = [{ from: 0, to: 1, seatClass: 'ECONOMY' as const }]
    expect(findMissingFares(3, fares, ['ECONOMY', 'BUSINESS'])).toEqual([
      { from: 0, to: 2, seatClass: 'ECONOMY' },
      { from: 1, to: 2, seatClass: 'ECONOMY' },
      { from: 0, to: 1, seatClass: 'BUSINESS' },
      { from: 0, to: 2, seatClass: 'BUSINESS' },
      { from: 1, to: 2, seatClass: 'BUSINESS' },
    ])
  })

  it('для N остановок нужно N·(N−1)/2 цен на класс', () => {
    expect(findMissingFares(6, [], ['ECONOMY'])).toHaveLength(15)
  })
})

describe('generateTicketNumber', () => {
  it('формат TTX- и 8 символов без похожих 0/O и 1/I', () => {
    for (let i = 0; i < 200; i++) {
      expect(generateTicketNumber()).toMatch(/^TTX-[A-HJ-NP-Z2-9]{8}$/)
    }
  })
})
