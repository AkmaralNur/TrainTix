import { z } from 'zod'
import { isoDate } from '../trips/trips.schema'

// GET /api/admin/tickets и /api/admin/tickets/export — фильтры (раздел 9.6, п. 31)
export const listAllTicketsQuerySchema = z
  .object({
    status: z.enum(['CONFIRMED', 'CANCELLED']).optional(),
    tripId: z.coerce.number().int().positive().optional(),
    trainNumber: z.string().trim().toUpperCase().max(20).optional(),
    dateFrom: isoDate.optional(),
    dateTo: isoDate.optional(),
    stationId: z.coerce.number().int().positive().optional(),
    email: z.string().trim().max(255).optional(),
    ticketNumber: z.string().trim().max(20).optional(),
    sort: z.enum(['created_desc', 'departure_asc']).default('created_desc'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((q) => !q.dateFrom || !q.dateTo || q.dateFrom <= q.dateTo, {
    message: 'Дата «по» раньше даты «с»',
    path: ['dateTo'],
  })

export type ListAllTicketsQuery = z.infer<typeof listAllTicketsQuerySchema>
