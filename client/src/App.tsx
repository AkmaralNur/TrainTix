import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import RequireAuth from './auth/RequireAuth'
import RequireAdmin from './auth/RequireAdmin'
import AdminLayout from './components/AdminLayout'
import Layout from './components/Layout'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import MyTicketsPage from './pages/MyTicketsPage'
import SearchPage from './pages/SearchPage'
import TripPage from './pages/TripPage'
import BookingReviewPage from './pages/BookingReviewPage'
import TicketPage from './pages/TicketPage'
import AccountPage from './pages/AccountPage'
import NotFoundPage from './pages/NotFoundPage'
import AdminHomePage from './pages/admin/AdminHomePage'
import AdminStationsPage from './pages/admin/AdminStationsPage'
import AdminTrainsPage from './pages/admin/AdminTrainsPage'
import AdminTrainPage from './pages/admin/AdminTrainPage'
import AdminRoutesPage from './pages/admin/AdminRoutesPage'
import AdminRoutePage from './pages/admin/AdminRoutePage'
import AdminTripsPage from './pages/admin/AdminTripsPage'
import AdminBookingsPage from './pages/admin/AdminBookingsPage'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            {/* Поиск и выбор места — для всех, без входа (раздел 4.2) */}
            <Route path="/search" element={<SearchPage />} />
            <Route path="/trips/:id" element={<TripPage />} />
            {/* Подтвердить бронь и смотреть билет — только после входа */}
            <Route
              path="/booking/review"
              element={
                <RequireAuth>
                  <BookingReviewPage />
                </RequireAuth>
              }
            />
            <Route
              path="/tickets/:id"
              element={
                <RequireAuth>
                  <TicketPage />
                </RequireAuth>
              }
            />
            <Route
              path="/tickets"
              element={
                <RequireAuth>
                  <MyTicketsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/account"
              element={
                <RequireAuth>
                  <AccountPage />
                </RequireAuth>
              }
            />

            {/* Админка: все страницы внутри AdminLayout (меню слева), только для роли ADMIN */}
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminLayout />
                </RequireAdmin>
              }
            >
              <Route index element={<AdminHomePage />} />
              <Route path="stations" element={<AdminStationsPage />} />
              <Route path="trains" element={<AdminTrainsPage />} />
              <Route path="trains/:id" element={<AdminTrainPage />} />
              <Route path="routes" element={<AdminRoutesPage />} />
              <Route path="routes/:id" element={<AdminRoutePage />} />
              <Route path="trips" element={<AdminTripsPage />} />
              <Route path="bookings" element={<AdminBookingsPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Layout>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
