import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { errorText } from '../utils/errorText'

// Загрузить данные с сервера при открытии страницы (и при смене адреса).
// path = null — ничего не загружать (например, ещё нечего спрашивать).
// reload() — загрузить заново, например после сохранения.
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(path !== null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (path === null) {
      setLoading(false)
      return
    }
    let cancelled = false // ответ на старый запрос не должен затереть новый
    setLoading(true)
    api<T>(path)
      .then((result) => {
        if (!cancelled) {
          setData(result)
          setError('')
        }
      })
      .catch((err) => !cancelled && setError(errorText(err)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { data, setData, error, loading, reload }
}
