import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import {
  initialBookings,
  initialRoutes,
  initialStations,
  initialTrains,
  initialTrips,
  type Booking,
  type Route,
  type Station,
  type Train,
  type Trip,
} from './mockData'

// Общие данные для всех страниц админки, чтобы изменения на одной странице
// были видны на другой (добавили поезд → он есть в списке маршрутов).
// Пока это только память браузера: после обновления страницы всё вернётся.

type Setter<T> = Dispatch<SetStateAction<T>>

type AdminData = {
  stations: Station[]
  setStations: Setter<Station[]>
  trains: Train[]
  setTrains: Setter<Train[]>
  routes: Route[]
  setRoutes: Setter<Route[]>
  trips: Trip[]
  setTrips: Setter<Trip[]>
  bookings: Booking[]
}

const AdminDataContext = createContext<AdminData | null>(null)

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [stations, setStations] = useState(initialStations)
  const [trains, setTrains] = useState(initialTrains)
  const [routes, setRoutes] = useState(initialRoutes)
  const [trips, setTrips] = useState(initialTrips)

  return (
    <AdminDataContext.Provider
      value={{ stations, setStations, trains, setTrains, routes, setRoutes, trips, setTrips, bookings: initialBookings }}
    >
      {children}
    </AdminDataContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAdminData() {
  const ctx = useContext(AdminDataContext)
  if (!ctx) throw new Error('useAdminData нужно использовать внутри AdminDataProvider')
  return ctx
}
