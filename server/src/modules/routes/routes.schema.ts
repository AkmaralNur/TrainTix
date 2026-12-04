import { z } from 'zod'

const seatClass = z.enum(['ECONOMY', 'BUSINESS'])
const minutes = z.number().int().min(0).max(7 * 24 * 60).nullable()

const timezone = z.string().refine(
  (tz) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: tz })
      return true
    } catch {
      return false
    }
  },
  { message: 'Неизвестный часовой пояс, пример: Europe/Prague' },
)

// Остановки маршрута. Порядок в массиве = stop_order (0, 1, 2…).
// Время — минуты от отправления с первой станции.
export const stopsSchema = z
  .array(
    z.object({
      stationId: z.number().int().positive(),
      arrivalOffsetMin: minutes,
      departureOffsetMin: minutes,
    }),
  )
  .min(2, 'Нужно минимум 2 остановки')
  .max(50)
  .superRefine((stops, ctx) => {
    const issue = (index: number, message: string) => ctx.addIssue({ code: 'custom', path: [index], message })

    if (new Set(stops.map((s) => s.stationId)).size !== stops.length) {
      ctx.addIssue({ code: 'custom', message: 'Станция не может повторяться в маршруте' })
    }

    stops.forEach((s, i) => {
      const n = i + 1
      const isFirst = i === 0
      const isLast = i === stops.length - 1

      if (isFirst && (s.arrivalOffsetMin !== null || s.departureOffsetMin !== 0))
        issue(i, 'У первой остановки: прибытие пустое, отправление 0')
      if (isLast && s.departureOffsetMin !== null) issue(i, 'У последней остановки отправление должно быть пустым')
      if (!isFirst && s.arrivalOffsetMin === null) issue(i, `Остановка ${n}: укажите прибытие`)
      if (!isLast && s.departureOffsetMin === null) issue(i, `Остановка ${n}: укажите отправление`)
      if (s.arrivalOffsetMin !== null && s.departureOffsetMin !== null && s.departureOffsetMin < s.arrivalOffsetMin)
        issue(i, `Остановка ${n}: отправление раньше прибытия`)

      // Время каждой следующей остановки больше предыдущей
      const prev = stops[i - 1]
      if (prev?.departureOffsetMin != null && s.arrivalOffsetMin !== null && s.arrivalOffsetMin <= prev.departureOffsetMin)
        issue(i, `Остановка ${n}: прибытие должно быть позже отправления с предыдущей`)
    })
  })

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Время в формате 07:00')

// POST /api/admin/routes
export const createRouteSchema = z.object({
  trainId: z.number().int().positive(),
  name: z.string().trim().min(1, 'Введите название').max(150),
  departureTime: time,
  timezone: timezone.optional(), // не указан — берём пояс первой станции
  stops: stopsSchema,
})

// PATCH /api/admin/routes/:id
export const updateRouteSchema = z
  .object({
    trainId: z.number().int().positive().optional(),
    name: z.string().trim().min(1).max(150).optional(),
    departureTime: time.optional(),
    timezone: timezone.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Нечего изменять' })

// PUT /api/admin/routes/:id/stops
export const updateStopsSchema = z.object({ stops: stopsSchema })

// PUT /api/admin/routes/:id/fares
export const setFaresSchema = z.object({
  currency: z.string().length(3).toUpperCase().default('EUR'),
  fares: z
    .array(
      z.object({
        from: z.number().int().min(0),
        to: z.number().int().min(1),
        seatClass,
        price: z
          .string()
          .regex(/^\d{1,8}(\.\d{1,2})?$/, 'Цена — число, например 19.00')
          .transform((p) => Number(p).toFixed(2)), // '19' → '19.00'
      }),
    )
    .max(2000)
    .superRefine((fares, ctx) => {
      const seen = new Set<string>()
      fares.forEach((f, i) => {
        if (f.from >= f.to) ctx.addIssue({ code: 'custom', path: [i], message: 'from должен быть меньше to' })
        const key = `${f.from}-${f.to}-${f.seatClass}`
        if (seen.has(key)) ctx.addIssue({ code: 'custom', path: [i], message: 'Цена для этого участка указана дважды' })
        seen.add(key)
      })
    }),
})

export type RouteStopDto = z.infer<typeof stopsSchema>[number]
export type CreateRouteDto = z.infer<typeof createRouteSchema>
export type UpdateRouteDto = z.infer<typeof updateRouteSchema>
export type SetFaresDto = z.infer<typeof setFaresSchema>
