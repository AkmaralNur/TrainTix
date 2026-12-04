import { z } from 'zod'

// POST /api/admin/trains
export const createTrainSchema = z.object({
  number: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,20}$/, 'Номер — латинские буквы и цифры, например T101'),
  name: z.string().trim().max(100).optional(),
})

// PATCH /api/admin/trains/:id
export const updateTrainSchema = createTrainSchema
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((data) => Object.keys(data).length > 0, { message: 'Нечего изменять' })

// Схема ряда (раздел 10.10): буквы мест и _ для прохода, например AB_CD
const layout = z
  .string()
  .trim()
  .toUpperCase()
  .max(10, 'Схема — не длиннее 10 символов')
  .regex(/^[A-Z_]+$/, 'Схема — заглавные латинские буквы и _ для прохода, например AB_CD')
  .refine((l) => !l.startsWith('_') && !l.endsWith('_') && !l.includes('__'), 'Проход должен быть между местами')
  .refine((l) => {
    const letters = l.replace(/_/g, '')
    return new Set(letters).size === letters.length
  }, 'Буквы в схеме не должны повторяться')

const seatClass = z.enum(['ECONOMY', 'BUSINESS'])

// POST /api/admin/trains/:id/carriages
export const createCarriageSchema = z.object({
  carriageNo: z.number().int().min(1).max(99),
  seatClass: seatClass.default('ECONOMY'),
  rowsCount: z.number().int().min(1, 'Рядов — от 1 до 50').max(50, 'Рядов — от 1 до 50'),
  layout,
})

// PATCH /api/admin/carriages/:id
export const updateCarriageSchema = z
  .object({ seatClass: seatClass.optional(), isActive: z.boolean().optional() })
  .refine((data) => Object.keys(data).length > 0, { message: 'Нечего изменять' })

// PATCH /api/admin/seats/:id
export const updateSeatSchema = z.object({ isActive: z.boolean() })

export type CreateTrainDto = z.infer<typeof createTrainSchema>
export type UpdateTrainDto = z.infer<typeof updateTrainSchema>
export type CreateCarriageDto = z.infer<typeof createCarriageSchema>
export type UpdateCarriageDto = z.infer<typeof updateCarriageSchema>
