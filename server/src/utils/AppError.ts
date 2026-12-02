export const MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: 'Проверьте введённые данные',
  UNAUTHENTICATED: 'Войдите в аккаунт, чтобы продолжить',
  INVALID_CREDENTIALS: 'Неверный email или пароль',
  NOT_FOUND: 'Не найдено',
  EMAIL_TAKEN: 'Этот email уже зарегистрирован',
  INTERNAL_ERROR: 'Что-то пошло не так. Попробуйте ещё раз.',
}

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
    public details?: unknown,
  ) {
    super(message ?? MESSAGES[code] ?? 'Ошибка')
  }
}
