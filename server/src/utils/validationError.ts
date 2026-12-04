import { AppError } from './AppError'

// Ошибка проверки, найденная уже в сервисе (например, «такого поезда нет»).
// Формат тот же, что у ошибок zod: details = [{ field, message }]
export function validationError(field: string, message: string) {
  return new AppError(400, 'VALIDATION_ERROR', undefined, [{ field, message }])
}
