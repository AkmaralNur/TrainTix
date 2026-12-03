// Все запросы к серверу идут через эту функцию.

// Ошибка от сервера в формате { error: { code, message, details } } (раздел 13)
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details: unknown = null,
  ) {
    super(message)
  }
}

type ErrorBody = {
  error?: { code: string; message: string; details?: { field: string; message: string }[] | null }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: 'include', // отправлять cookie с токеном
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Сервер недоступен. Проверьте, что он запущен')
  }

  if (res.status === 204) return undefined as T // ответ без тела (например, выход)

  const data = await res.json().catch(() => null)

  if (!res.ok) {
    const err = (data as ErrorBody | null)?.error
    // При ошибке проверки показываем первую конкретную причину («Пароль должен быть…»)
    const details = Array.isArray(err?.details) ? err.details : null
    const message = details?.[0]?.message ?? err?.message ?? 'Что-то пошло не так. Попробуйте ещё раз.'
    throw new ApiError(res.status, err?.code ?? 'UNKNOWN', message, err?.details)
  }

  return data as T
}
