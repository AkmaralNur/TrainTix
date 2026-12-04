import { z } from 'zod'

// Дата 'YYYY-MM-DD', и такая дата должна существовать (не 2026-02-31)
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Дата в формате 2026-12-05')
  .refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d), {
    message: 'Такой даты нет',
  })

// GET /api/admin/trips?routeId=1&status=SCHEDULED&dateFrom=2026-12-01&dateTo=2026-12-31
export const listTripsQuerySchema = z
  .object({
    routeId: z.coerce.number().int().positive().optional(),
    status: z.enum(['SCHEDULED', 'CANCELLED']).optional(),
    dateFrom: isoDate.optional(),
    dateTo: isoDate.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .refine((q) => !q.dateFrom || !q.dateTo || q.dateFrom <= q.dateTo, {
    message: 'Дата «по» раньше даты «с»',
    path: ['dateTo'],
  })

// POST /api/admin/trips
// weekdays: 1 — понедельник … 7 — воскресенье (как в дизайне, раздел 9.6)
export const createTripsSchema = z
  .object({
    routeId: z.number().int().positive(),
    dateFrom: isoDate,
    dateTo: isoDate,
    weekdays: z.array(z.number().int().min(1).max(7)).min(1, 'Выберите хотя бы один день').default([1, 2, 3, 4, 5, 6, 7]),
  })
  .refine((d) => d.dateFrom <= d.dateTo, { message: 'Дата «по» раньше даты «с»', path: ['dateTo'] })
  .refine((d) => Date.parse(d.dateTo) - Date.parse(d.dateFrom) <= 366 * 24 * 60 * 60 * 1000, {
    message: 'Не больше года за один раз',
    path: ['dateTo'],
  })

// PATCH /api/admin/trips/:id/schedule
// Время — точное, с часовым поясом: '2026-12-05T08:40:00Z'. null — стереть (у первой/последней остановки)
const dateTime = z.string().datetime({ offset: true, message: 'Время в формате 2026-12-05T08:40:00Z' }).nullable()
export const updateScheduleSchema = z.object({
  stops: z
    .array(
      z.object({
        stopOrder: z.number().int().min(0),
        arrivalAt: dateTime.optional(),
        departureAt: dateTime.optional(),
      }),
    )
    .min(1),
  confirm: z.boolean().default(false),
})

// POST /api/admin/trips/:id/cancel
export const cancelTripSchema = z.object({
  reason: z.string().trim().min(1, 'Укажите причину — её увидят пассажиры').max(255),
  confirm: z.boolean().default(false),
})

export type ListTripsQuery = z.infer<typeof listTripsQuerySchema>
export type CreateTripsDto = z.infer<typeof createTripsSchema>
export type UpdateScheduleDto = z.infer<typeof updateScheduleSchema>
export type CancelTripDto = z.infer<typeof cancelTripSchema>

// ===== Для пассажира (раздел 9.4) =====

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Время в формате 08:00')

// GET /api/trips/search?from=1&to=2&date=2026-12-05&…фильтры (раздел 10.13)
export const searchQuerySchema = z.object({
  from: z.coerce.number().int().positive({ message: 'Выберите станцию отправления' }),
  to: z.coerce.number().int().positive({ message: 'Выберите станцию прибытия' }),
  date: isoDate,
  departAfter: time.optional(),
  departBefore: time.optional(),
  seatClass: z.enum(['ECONOMY', 'BUSINESS']).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  onlyAvailable: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'), // в адресе это строка 'true'
  sort: z.enum(['departure', 'price', 'duration']).default('departure'),
})

// GET /api/trips/:id?from=0&to=1 — участок необязателен
export const tripQuerySchema = z.object({
  from: z.coerce.number().int().min(0).optional(),
  to: z.coerce.number().int().min(0).optional(),
})

// GET /api/trips/:id/seats?from=0&to=1 — участок обязателен
export const seatsQuerySchema = z.object({
  from: z.coerce.number().int().min(0),
  to: z.coerce.number().int().min(0),
})

export type SearchQuery = z.infer<typeof searchQuerySchema>
