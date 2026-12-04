export const MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: 'Проверьте введённые данные',
  UNAUTHENTICATED: 'Войдите в аккаунт, чтобы продолжить',
  INVALID_CREDENTIALS: 'Неверный email или пароль',
  NOT_FOUND: 'Не найдено',
  STATION_NOT_FOUND: 'Станция не найдена',
  SAME_STATIONS: 'Станции отправления и прибытия должны быть разными',
  EMAIL_TAKEN: 'Этот email уже зарегистрирован',
  INVALID_JOURNEY: 'Этот поезд не едет между выбранными станциями в этом направлении',
  SEAT_UNAVAILABLE: 'Это место уже занято на выбранном участке. Выберите другое место',
  PRICE_CHANGED: 'Цена изменилась. Проверьте новую цену и подтвердите ещё раз',
  ALREADY_DEPARTED: 'Поезд уже отправился',
  ALREADY_CANCELLED: 'Билет уже отменён',
  TRIP_CANCELLED: 'Этот рейс отменён',
  FORBIDDEN: 'У вас нет доступа к этой странице',
  DUPLICATE: 'Такая запись уже существует',
  HAS_CONFIRMED_TICKETS: 'На это уже проданы билеты. Изменение невозможно или требует подтверждения',
  FARES_MISSING: 'Заполните цены для всех участков маршрута',
  TOO_MANY_REQUESTS: 'Слишком много попыток. Подождите несколько минут',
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
