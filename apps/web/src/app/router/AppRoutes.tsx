import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  NotFoundPage,
  RequireAdmin,
  RequireAuth,
  RequireGuest,
  RootRedirect,
} from './RouteGuards';

const LoginPage = lazy(() =>
  import('../../features/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('../../features/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const EventsPage = lazy(() =>
  import('../../features/events/EventsPage').then((m) => ({ default: m.EventsPage })),
);
const EventDetailsPage = lazy(() =>
  import('../../features/events/EventDetailsPage').then((m) => ({ default: m.EventDetailsPage })),
);
const MyBookingsPage = lazy(() =>
  import('../../features/bookings/MyBookingsPage').then((m) => ({ default: m.MyBookingsPage })),
);
const AdminEventsPage = lazy(() =>
  import('../../features/admin/AdminEventsPage').then((m) => ({ default: m.AdminEventsPage })),
);
const AdminEventFormPage = lazy(() =>
  import('../../features/admin/AdminEventFormPage').then((m) => ({
    default: m.AdminEventFormPage,
  })),
);

const SuspenseFallback = () => (
  <div className="flex h-[300px] items-center justify-center">
    <p className="text-sm text-muted">Loading...</p>
  </div>
);

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />

      <Route element={<RequireGuest />}>
        <Route
          path="/login"
          element={
            <Suspense fallback={<SuspenseFallback />}>
              <LoginPage />
            </Suspense>
          }
        />
        <Route
          path="/register"
          element={
            <Suspense fallback={<SuspenseFallback />}>
              <RegisterPage />
            </Suspense>
          }
        />
      </Route>

      <Route element={<RequireAuth />}>
        <Route
          path="/events"
          element={
            <Suspense fallback={<SuspenseFallback />}>
              <EventsPage />
            </Suspense>
          }
        />
        <Route
          path="/events/:id"
          element={
            <Suspense fallback={<SuspenseFallback />}>
              <EventDetailsPage />
            </Suspense>
          }
        />
        <Route
          path="/my-bookings"
          element={
            <Suspense fallback={<SuspenseFallback />}>
              <MyBookingsPage />
            </Suspense>
          }
        />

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
