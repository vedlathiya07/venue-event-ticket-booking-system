import { CalendarDays, LogOut, Menu, ShieldCheck, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useLogout, useSession } from '../../features/auth/useSession';
import { Button } from '../ui/Button';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data: user } = useSession();
  const logout = useLogout();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout.mutateAsync();
    } finally {
      setMobileMenuOpen(false);
      navigate('/login', { replace: true });
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-accent text-primary'
        : 'text-muted hover:bg-canvas hover:text-ink'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link
              to="/events"
              className="flex items-center gap-2.5 font-semibold tracking-tight text-ink"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
                <Ticket className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-lg">Venue</span>
            </Link>

            <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
              <NavLink to="/events" className={navLinkClass}>
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Explore
              </NavLink>
              <NavLink to="/my-bookings" className={navLinkClass}>
                <Ticket className="h-4 w-4" aria-hidden="true" />
                My Bookings
              </NavLink>
              {user?.role === 'ADMIN' && (
                <NavLink to="/admin/events" className={navLinkClass}>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Manage Events
                </NavLink>
              )}
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-3">
            {user && (
              <div className="text-right">
                <p className="text-sm font-medium text-ink leading-tight">{user.name}</p>
                <p className="text-xs text-muted leading-tight">{user.email}</p>
              </div>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLogout}
              loading={logout.isPending}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>

          <button
            type="button"
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-ink hover:bg-canvas cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile"
            className="md:hidden border-t border-border bg-surface px-4 py-3 space-y-1"
          >
            <NavLink
              to="/events"
              className={navLinkClass}
              onClick={() => setMobileMenuOpen(false)}
            >
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Explore
            </NavLink>
            <NavLink
              to="/my-bookings"
              className={navLinkClass}
              onClick={() => setMobileMenuOpen(false)}
            >
              <Ticket className="h-4 w-4" aria-hidden="true" />
              My Bookings
            </NavLink>
            {user?.role === 'ADMIN' && (
              <NavLink
                to="/admin/events"
                className={navLinkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Manage Events
              </NavLink>
            )}
            <div className="mt-3 pt-3 border-t border-border flex items-center justify-between gap-2">
              {user && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{user.name}</p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                </div>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={handleLogout}
                loading={logout.isPending}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
