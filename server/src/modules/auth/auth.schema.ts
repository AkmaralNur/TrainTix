import { z } from 'zod'

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Имя — от 2 до 100 символов').max(100, 'Имя — от 2 до 100 символов'),
  email: z.string().trim().toLowerCase().email('Неверный формат email'),
  password: z
    .string()
    .min(8, 'Пароль должен быть не короче 8 символов')
    .regex(/[A-Za-zА-Яа-яЁё]/, 'В пароле должна быть хотя бы одна буква')
    .regex(/\d/, 'В пароле должна быть хотя бы одна цифра'),
})

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Неверный формат email'),
  password: z.string().min(1, 'Введите пароль'),
})

export type RegisterDto = z.infer<typeof registerSchema>
export type LoginDto = z.infer<typeof loginSchema>
