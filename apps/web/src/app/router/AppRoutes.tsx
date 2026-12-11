import { Route, Routes } from 'react-router-dom';
import { LoginPage } from '../../features/auth/LoginPage';
import { RegisterPage } from '../../features/auth/RegisterPage';
import {
  NotFoundPage,
  RequireAdmin,
  RequireAuth,
  RequireGuest,
  RootRedirect,
} from './RouteGuards';

function EventsPlaceholder() {
  return (
    <div>
      <h1
        className="text-3xl font-medium tracking-tight text-ink"
        style={{ fontFamily: 'var(--font-serif)' }}
      >
        Good things happen live.
      </h1>
      <p className="mt-1 text-sm text-muted">Discover experiences worth showing up for.</p>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />

      <Route element={<RequireGuest />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/events" element={<EventsPlaceholder />} />
        <Route path="/my-bookings" element={<div>My Bookings</div>} />

        <Route element={<RequireAdmin />}>
          <Route path="/admin/events" element={<div>Admin Events</div>} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
