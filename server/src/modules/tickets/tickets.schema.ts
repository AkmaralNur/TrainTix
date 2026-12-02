import { z } from 'zod'

// GET /api/tickets?status=upcoming&q=Prague&page=1&limit=20
export const listTicketsQuerySchema = z.object({
  status: z.enum(['upcoming', 'completed', 'cancelled']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export type ListTicketsQuery = z.infer<typeof listTicketsQuerySchema>
