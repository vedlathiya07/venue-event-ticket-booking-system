import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { useSession } from '../../features/auth/useSession';

function SessionLoadingScreen() {
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-4 rounded-xl border border-border bg-surface p-6">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

function SessionErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-4 rounded-xl border border-border bg-surface p-6">
        <h1 className="text-lg font-semibold text-ink">Connection issue</h1>
        <Alert tone="error">{message}</Alert>
        <Button onClick={onRetry}>Retry</Button>
      </div>
    </div>
  );
}

export function RequireAuth() {
  const { data: user, isLoading, isError, error, refetch } = useSession();
  const location = useLocation();

  if (isLoading) {
    return <SessionLoadingScreen />;
  }

  if (isError) {
    return (
      <SessionErrorScreen
        message={error?.message ?? 'Unable to verify your session.'}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

export function RequireGuest() {
  const { data: user, isLoading } = useSession();

  if (isLoading) {
    return <SessionLoadingScreen />;
  }

  if (user) {
    return <Navigate to="/events" replace />;
  }

  return <Outlet />;
}

export function RequireAdmin() {
  const { data: user } = useSession();

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-lg py-12 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-ink">Access denied</h1>
        <p className="text-sm text-muted">
          You do not have administrator permissions to view this page.
        </p>
        <Link
          to="/events"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
        >
          Back to Explore
        </Link>
      </div>
    );
  }

  return <Outlet />;
}

export function RootRedirect() {
  const { data: user, isLoading, isError, error, refetch } = useSession();

  if (isLoading) {
    return <SessionLoadingScreen />;
  }

  if (isError) {
    return (
      <SessionErrorScreen
        message={error?.message ?? 'Unable to reach the server.'}
        onRetry={() => void refetch()}
      />
    );
  }

  return <Navigate to={user ? '/events' : '/login'} replace />;
}

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-xl border border-border bg-surface p-8 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-ink">Page not found</h1>
        <p className="text-sm text-muted">
          The page you are looking for does not exist or may have moved.
        </p>
        <Link
          to="/"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
        >
          Go to Venue
        </Link>
      </div>
    </div>
  );
}
