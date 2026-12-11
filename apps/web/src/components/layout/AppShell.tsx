import { LogOut, Menu, ShieldCheck, Ticket, CalendarDays, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useLogout, useSession } from '../../features/auth/useSession';
import { MOTION_EASE, popoverVariants } from '../../lib/motion';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { VenueLogo } from '../ui/VenueLogo';

function getInitials(name: string | undefined): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]!}${parts[parts.length - 1]![0]!}`.toUpperCase();
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data: user } = useSession();
  const logout = useLogout();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const profileContainerRef = useRef<HTMLDivElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!profileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setProfileOpen(false);
        profileButtonRef.current?.focus();
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (
        profileContainerRef.current &&
        !profileContainerRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [profileOpen]);

  const handleLogout = async () => {
    try {
      await logout.mutateAsync();
    } finally {
      setProfileOpen(false);
      setMobileMenuOpen(false);
      navigate('/login', { replace: true });
    }
  };

  const navItems = [
    { to: '/events', label: 'Explore', icon: CalendarDays },
    { to: '/my-bookings', label: 'My Bookings', icon: Ticket },
    ...(user?.role === 'ADMIN'
      ? [{ to: '/admin/events', label: 'Manage Events', icon: ShieldCheck }]
      : []),
  ];

  const initials = getInitials(user?.name);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link to="/events" className="shrink-0 focus-visible:rounded-lg">
              <VenueLogo variant="full" tone="light" size="md" />
            </Link>

            <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `relative inline-flex h-16 items-center gap-2 text-sm transition-colors ${
                      isActive
                        ? 'font-semibold text-primary'
                        : 'font-medium text-muted hover:text-ink'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{label}</span>
                      {isActive && (
                        <motion.span
                          layoutId="desktop-nav-underline"
                          transition={{ duration: 0.2, ease: MOTION_EASE }}
                          className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          <div ref={profileContainerRef} className="relative hidden md:flex items-center">
            <button
              ref={profileButtonRef}
              type="button"
              aria-label={`${initials} account menu`}
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-accent/60 text-sm font-semibold text-primary transition-all duration-150 hover:border-primary/40 hover:bg-accent cursor-pointer"
            >
              <span aria-hidden="true">{initials}</span>
            </button>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  role="menu"
                  aria-label="Account options"
                  variants={popoverVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="absolute right-0 top-12 z-40 w-72 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-popover)]"
                >
                  {user && (
                    <div className="flex items-start gap-3 pb-3 border-b border-border">
                      <div
                        aria-hidden="true"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white"
                      >
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                          <Badge tone={user.role === 'ADMIN' ? 'success' : 'neutral'}>
                            {user.role}
                          </Badge>
                        </div>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>
                    </div>
                  )}

                  <div className="pt-2">
                    <button
                      type="button"
                      role="menuitem"
                      disabled={logout.isPending}
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-canvas disabled:opacity-50 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4 text-muted" aria-hidden="true" />
                      <span>{logout.isPending ? 'Signing out…' : 'Sign out'}</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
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

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.nav
              aria-label="Mobile"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: MOTION_EASE }}
              className="md:hidden overflow-hidden border-t border-border bg-surface px-4 py-3 space-y-1"
            >
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 border-l-2 px-3 py-2.5 text-sm transition-colors ${
                      isActive
                        ? 'border-primary font-semibold text-primary bg-accent/35 rounded-r-lg'
                        : 'border-transparent font-medium text-muted hover:text-ink'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
              <div className="mt-3 pt-3 border-t border-border flex items-center justify-between gap-2">
                {user && (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-primary"
                    >
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{user.name}</p>
                      <p className="truncate text-xs text-muted">{user.email}</p>
                    </div>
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
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
