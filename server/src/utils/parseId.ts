import { AppError } from './AppError'

// id из адреса (/stations/:id) — строка. Если это не целое положительное число,
// такой записи точно нет → 404
export function parseId(value: string | undefined): number {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) throw new AppError(404, 'NOT_FOUND')
  return id
}
