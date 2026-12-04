import { z } from 'zod'

// Часовой пояс должен быть настоящим (Europe/Prague), иначе база не сможет посчитать время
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

// POST /api/admin/stations
export const createStationSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,10}$/, 'Код — от 2 до 10 латинских букв, например PRG'),
  name: z.string().trim().min(1, 'Введите название').max(100),
  city: z.string().trim().max(100).optional(),
  timezone: timezone.default('Europe/Prague'),
})

// PATCH /api/admin/stations/:id — любые поля + isActive
export const updateStationSchema = createStationSchema
  .partial()
  .extend({ isActive: z.boolean().optional(), timezone: timezone.optional() })
  .refine((data) => Object.keys(data).length > 0, { message: 'Нечего изменять' })

export type CreateStationDto = z.infer<typeof createStationSchema>
export type UpdateStationDto = z.infer<typeof updateStationSchema>
