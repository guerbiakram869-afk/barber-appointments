import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OwnerProtectedRoute } from './components/OwnerProtectedRoute';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { OwnerAuthProvider } from './context/OwnerAuthContext';
import { BarberLayout } from './layouts/BarberLayout';
import { OwnerLayout } from './layouts/OwnerLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { CalendarDayPage } from './pages/barber/CalendarDayPage';
import { DashboardPage } from './pages/barber/DashboardPage';
import { LoginPage } from './pages/barber/LoginPage';
import { RegisterPage } from './pages/barber/RegisterPage';
import { SettingsPage } from './pages/barber/SettingsPage';
import { HomePage } from './pages/HomePage';
import { OwnerBarberCalendarPage } from './pages/owner/OwnerBarberCalendarPage';
import { OwnerDashboardPage } from './pages/owner/OwnerDashboardPage';
import { OwnerLoginPage } from './pages/owner/OwnerLoginPage';
import { OwnerRegisterPage } from './pages/owner/OwnerRegisterPage';
import { BookBarberPage } from './pages/public/BookBarberPage';
import { BookingStatusPage } from './pages/public/BookingStatusPage';
import { ShopBookingPage } from './pages/public/ShopBookingPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <OwnerAuthProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/shop/:shopSlug" element={<ShopBookingPage />} />
                  <Route path="/book/:slug" element={<BookBarberPage />} />
                  <Route path="/booking/:id" element={<BookingStatusPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/owner/login" element={<OwnerLoginPage />} />
                  <Route path="/owner/register" element={<OwnerRegisterPage />} />
                </Route>

                <Route
                  element={
                    <ProtectedRoute>
                      <BarberLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/calendar" element={<CalendarDayPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>

                <Route
                  element={
                    <OwnerProtectedRoute>
                      <OwnerLayout />
                    </OwnerProtectedRoute>
                  }
                >
                  <Route path="/owner/dashboard" element={<OwnerDashboardPage />} />
                  <Route
                    path="/owner/barbers/:barberId/calendar"
                    element={<OwnerBarberCalendarPage />}
                  />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </OwnerAuthProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
