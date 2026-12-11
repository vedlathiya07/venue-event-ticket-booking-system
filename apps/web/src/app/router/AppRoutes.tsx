import { Route, Routes } from 'react-router-dom';
import { LoginPage } from '../../features/auth/LoginPage';
import { RegisterPage } from '../../features/auth/RegisterPage';
import { MyBookingsPage } from '../../features/bookings/MyBookingsPage';
import { EventsPage } from '../../features/events/EventsPage';
import {
  NotFoundPage,
  RequireAdmin,
  RequireAuth,
  RequireGuest,
  RootRedirect,
} from './RouteGuards';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />

      <Route element={<RequireGuest />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/events" element={<EventsPage />} />
        <Route path="/my-bookings" element={<MyBookingsPage />} />

        <Route element={<RequireAdmin />}>
          <Route path="/admin/events" element={<div>Admin Events</div>} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
