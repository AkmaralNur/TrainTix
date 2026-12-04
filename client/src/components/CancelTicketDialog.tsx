import { useState } from 'react'
import { api } from '../api'
import { errorText } from '../utils/errorText'
import { formatDate, formatTime } from '../utils/format'
import ConfirmDialog from './ConfirmDialog'

export type CancellableTicket = {
  id: number
  ticketNumber: string
  date: string
  from: { name: string; departureAt: string; timezone?: string }
  to: { name: string }
  seat: { label: string }
}

type Props = {
  ticket: CancellableTicket
  onClose: () => void
  onCancelled: () => void
}

// Окно «Отменить билет?» — используется в «Моих билетах» и на странице билета.
// POST /api/tickets/:id/cancel — билет не удаляется, а получает статус «Отменён» (раздел 10.5)
function CancelTicketDialog({ ticket, onClose, onCancelled }: Props) {
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function confirm() {
    setError('')
    setSending(true)
    try {
      await api(`/tickets/${ticket.id}/cancel`, { method: 'POST' })
      onCancelled()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <ConfirmDialog
      title={`Отменить билет ${ticket.ticketNumber}?`}
      confirmText="Отменить билет"
      danger
      confirmDisabled={sending}
      onConfirm={confirm}
      onCancel={onClose}
    >
      <p>
        {ticket.from.name} → {ticket.to.name}, {formatDate(ticket.date)}, отправление{' '}
        {formatTime(ticket.from.departureAt, ticket.from.timezone)}. Место {ticket.seat.label} снова станет свободным.
      </p>
      {error && <p className="alert alert--error">{error}</p>}
    </ConfirmDialog>
  )
}

export default CancelTicketDialog
