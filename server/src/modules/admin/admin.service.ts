import * as repo from './admin.repository'
import type { AdminTicketRow } from './admin.repository'
import type { ListAllTicketsQuery } from './admin.schema'

// Билет в ответе API — как у пассажира (раздел 9.5) + email и кто отменил
function toAdminTicketDto(t: AdminTicketRow) {
  return {
    id: t.id,
    ticketNumber: t.ticketNumber,
    status: t.status,
    passengerName: t.passengerName,
    userEmail: t.userEmail,
    tripId: t.tripId,
    trainNumber: t.trainNumber,
    date: t.serviceDate,
    from: { name: t.fromStationName, departureAt: t.departureAt.toISOString() },
    to: { name: t.toStationName, arrivalAt: t.arrivalAt.toISOString() },
    seat: { carriageNo: t.carriageNo, label: t.seatLabel, seatClass: t.seatClass },
    price: { amount: t.price, currency: t.currency },
    createdAt: t.createdAt.toISOString(),
    cancelledAt: t.cancelledAt?.toISOString() ?? null,
    cancelledBy: t.cancelledBy,
  }
}

// GET /api/admin/tickets
export async function listAllTickets(q: ListAllTicketsQuery) {
  const { rows, total } = await repo.findAllTickets(q, true)
  return { items: rows.map(toAdminTicketDto), page: q.page, total }
}

// Одна ячейка CSV.
// 1) Значение в кавычках, кавычки внутри удваиваются — так требует формат CSV.
// 2) Защита от «CSV-инъекции»: если имя пассажира начинается с = + - @,
//    Excel принял бы его за формулу. Ставим перед ним апостроф — Excel покажет просто текст.
function csvCell(value: unknown): string {
  let text = value == null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

const CSV_HEADER = ['Номер билета', 'Статус', 'Пассажир', 'Email', 'Поезд', 'Дата', 'Откуда', 'Куда', 'Вагон', 'Место', 'Класс', 'Цена', 'Валюта', 'Дата покупки']

// GET /api/admin/tickets/export — те же фильтры, ответ — текст CSV
export async function exportTicketsCsv(q: ListAllTicketsQuery) {
  const { rows } = await repo.findAllTickets(q, false)
  const lines = rows.map((t) => [
    t.ticketNumber,
    t.status === 'CONFIRMED' ? 'Подтверждён' : 'Отменён',
    t.passengerName,
    t.userEmail,
    t.trainNumber,
    t.serviceDate,
    t.fromStationName,
    t.toStationName,
    t.carriageNo,
    t.seatLabel,
    t.seatClass === 'BUSINESS' ? 'Бизнес' : 'Эконом',
    t.price,
    t.currency,
    t.createdAt.toISOString(),
  ])
  // Разделитель ; — так русский Excel сразу разложит по колонкам.
  // \uFEFF (BOM) в начале — чтобы Excel правильно показал русские буквы
  return '\uFEFF' + [CSV_HEADER, ...lines].map((line) => line.map(csvCell).join(';')).join('\r\n')
}
