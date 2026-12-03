import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, ApiError } from '../api'

export type User = {
  id: number
  name: string
  email: string
  role: 'PASSENGER' | 'ADMIN'
  createdAt: string
}

type AuthContextValue = {
  user: User | null // null — не вошёл
  loading: boolean // true, пока узнаём у сервера, вошёл ли пользователь
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

// Хранит текущего пользователя для всего сайта.
// Сам токен лежит в httpOnly cookie — JS его не видит, мы храним только данные пользователя.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // При открытии сайта спрашиваем сервер: «кто я?». 401 — значит, не вошёл.
  useEffect(() => {
    api<User>('/auth/me')
      .then(setUser)
      .catch((err) => {
        if (!(err instanceof ApiError && err.status === 401)) console.error(err)
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  async function login(email: string, password: string) {
    setUser(await api<User>('/auth/login', { method: 'POST', body: { email, password } }))
  }

  async function register(name: string, email: string, password: string) {
    setUser(await api<User>('/auth/register', { method: 'POST', body: { name, email, password } }))
  }

  async function logout() {
    await api('/auth/logout', { method: 'POST' })
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth нужно использовать внутри AuthProvider')
  return ctx
}
