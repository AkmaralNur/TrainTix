import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { errorText } from './errorText'

// Загрузить данные с сервера при открытии страницы (и при смене адреса).
// reload() — загрузить заново, например после сохранения.
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState(0)

  useEffect(() => {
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
