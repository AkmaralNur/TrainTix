import { z } from 'zod'

// GET /api/tickets?status=upcoming&q=Bishkek&page=1&limit=20
export const listTicketsQuerySchema = z.object({
  status: z.enum(['upcoming', 'completed', 'cancelled']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// POST /api/tickets
// { "tripId": 2, "seatId": 112, "fromStopOrder": 0, "toStopOrder": 1, "expectedPrice": "19.00" }
export const bookTicketSchema = z.object({
  tripId: z.number().int().positive(),
  seatId: z.number().int().positive(),
  fromStopOrder: z.number().int().min(0),
  toStopOrder: z.number().int().min(0),
  // Цена, которую видел пассажир. Если она изменилась — бронь не делается
  expectedPrice: z
    .string()
    .regex(/^\d+\.\d{2}$/, 'Цена в формате 19.00')
    .optional(),
})

export type ListTicketsQuery = z.infer<typeof listTicketsQuerySchema>
export type BookTicketDto = z.infer<typeof bookTicketSchema>
