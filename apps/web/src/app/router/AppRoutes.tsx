import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { LoginPage } from '../../features/auth/LoginPage';
import { RegisterPage } from '../../features/auth/RegisterPage';
import { MyBookingsPage } from '../../features/bookings/MyBookingsPage';
import { EventDetailsPage } from '../../features/events/EventDetailsPage';
import { EventsPage } from '../../features/events/EventsPage';
import {
  NotFoundPage,
  RequireAdmin,
  RequireAuth,
  RequireGuest,
  RootRedirect,
} from './RouteGuards';

const AdminEventsPage = lazy(() =>
  import('../../features/admin/AdminEventsPage').then((m) => ({ default: m.AdminEventsPage })),
);
const AdminEventFormPage = lazy(() =>
  import('../../features/admin/AdminEventFormPage').then((m) => ({
    default: m.AdminEventFormPage,
  })),
);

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
        <Route path="/events/:id" element={<EventDetailsPage />} />
        <Route path="/my-bookings" element={<MyBookingsPage />} />

        <Route element={<RequireAdmin />}>
          <Route
            path="/admin/events"
            element={
              <Suspense fallback={<p className="text-sm text-muted">Loading admin tools...</p>}>
                <AdminEventsPage />
              </Suspense>
            }
          />
          <Route
            path="/admin/events/new"
            element={
              <Suspense fallback={<p className="text-sm text-muted">Loading form...</p>}>
                <AdminEventFormPage mode="create" />
              </Suspense>
            }
          />
          <Route
            path="/admin/events/:id/edit"
            element={
              <Suspense fallback={<p className="text-sm text-muted">Loading form...</p>}>
                <AdminEventFormPage mode="edit" />
              </Suspense>
            }
          />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
