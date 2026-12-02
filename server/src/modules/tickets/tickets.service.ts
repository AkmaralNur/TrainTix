import type { Ticket } from '../../db/store'
import { findById } from '../auth/auth.repository'
import * as repo from './tickets.repository'
import type { ListTicketsQuery } from './tickets.schema'

type DisplayStatus = 'UPCOMING' | 'COMPLETED' | 'CANCELLED'

// Статус для пассажира: отменён / поезд уже ушёл / ещё впереди
function getDisplayStatus(t: Ticket, now: Date): DisplayStatus {
  if (t.status === 'CANCELLED') return 'CANCELLED'
  return t.departureAt <= now ? 'COMPLETED' : 'UPCOMING'
}

function toTicketDto(t: Ticket, passengerName: string, now: Date) {
  const displayStatus = getDisplayStatus(t, now)
  return {
    id: t.id,
    ticketNumber: t.ticketNumber,
    status: t.status,
    passengerName,
    trainNumber: t.trainNumber,
    date: t.date,
    from: { name: t.fromName, departureAt: t.departureAt.toISOString() },
    to: { name: t.toName, arrivalAt: t.arrivalAt.toISOString() },
    seat: { carriageNo: t.carriageNo, label: t.seatLabel, seatClass: t.seatClass },
    price: { amount: t.priceAmount, currency: t.currency },
    displayStatus,
    canCancel: displayStatus === 'UPCOMING',
    createdAt: t.createdAt.toISOString(),
    cancelledAt: t.cancelledAt?.toISOString() ?? null,
  }
}

export function listMyTickets(userId: number, query: ListTicketsQuery) {
  const now = new Date()
  const passengerName = findById(userId)?.name ?? ''
  const q = query.q?.toLowerCase()

  let tickets = repo.findByUser(userId)

  if (query.status) {
    const wanted = query.status.toUpperCase() as DisplayStatus
    tickets = tickets.filter((t) => getDisplayStatus(t, now) === wanted)
  }

  if (q) {
    tickets = tickets.filter(
      (t) =>
        t.ticketNumber.toLowerCase().includes(q) ||
        t.fromName.toLowerCase().includes(q) ||
        t.toName.toLowerCase().includes(q),
    )
  }

  // Предстоящие — сначала ближайшие, остальные — сначала новые
  tickets.sort((a, b) =>
    query.status === 'upcoming'
      ? a.departureAt.getTime() - b.departureAt.getTime()
      : b.departureAt.getTime() - a.departureAt.getTime(),
  )

  const start = (query.page - 1) * query.limit
  return {
    items: tickets.slice(start, start + query.limit).map((t) => toTicketDto(t, passengerName, now)),
    page: query.page,
    total: tickets.length,
  }
}
