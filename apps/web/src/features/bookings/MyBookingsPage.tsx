import { useQuery } from '@tanstack/react-query';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import type { UserBookingView } from '../../lib/api/types';
import { formatInr } from '../../lib/currency';
import { formatEventDateTime } from '../../lib/datetime';
import { MOTION_EASE, pageVariants } from '../../lib/motion';
import { getCategoryImage, getCategoryLabel } from '../events/categoryVisuals';
import { bookingKeys, fetchMyBookings } from './bookingsApi';
import { CancelBookingDialog } from './CancelBookingDialog';

type BookingFilter = 'ALL' | 'UPCOMING' | 'CANCELLED' | 'PAST';

export function MyBookingsPage() {
  const [filter, setFilter] = useState<BookingFilter>('ALL');
  const [cancelTarget, setCancelTarget] = useState<UserBookingView | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const bookingsQuery = useQuery({
    queryKey: bookingKeys.me,
    queryFn: ({ signal }) => fetchMyBookings(signal),
  });

  const bookings = bookingsQuery.data?.bookings ?? [];

  const filteredBookings = bookings.filter((b) => {
    const isPast = new Date(b.event.eventDate).getTime() <= nowMs;
    if (filter === 'CANCELLED') return b.status === 'CANCELLED';
    if (filter === 'PAST') return b.status === 'CONFIRMED' && isPast;
    if (filter === 'UPCOMING') return b.status === 'CONFIRMED' && !isPast;
    return true;
  });

  const tabs: Array<{ key: BookingFilter; label: string }> = [
    { key: 'ALL', label: 'All' },
    { key: 'UPCOMING', label: 'Upcoming' },
    { key: 'CANCELLED', label: 'Cancelled' },
    { key: 'PAST', label: 'Past' },
  ];

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" className="space-y-6">
      <div className="space-y-1">
        <h1
          className="text-3xl font-medium tracking-tight text-ink"
          style={{ fontFamily: 'var(--font-serif)' }}
        >
          My Bookings
        </h1>
        <p className="text-sm text-muted">
          View your confirmed reservations, historical totals, and cancellations.
        </p>
      </div>

      {successNotice && <Alert tone="success">{successNotice}</Alert>}

      {bookings.length > 0 && (
        <div
          role="tablist"
          aria-label="Filter bookings"
          className="flex flex-wrap gap-6 border-b border-border"
        >
          {tabs.map((tab) => {
            const isActive = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setFilter(tab.key)}
                className={`relative pb-3 text-sm transition-colors cursor-pointer ${
                  isActive
                    ? 'font-semibold text-primary'
                    : 'font-medium text-muted hover:text-ink'
                }`}
              >
                {tab.label}
                {isActive && (
                  <motion.span
                    layoutId="bookings-filter-underline"
                    transition={{ duration: 0.2, ease: MOTION_EASE }}
                    className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {bookingsQuery.isLoading && (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="rounded-xl border border-border bg-surface p-5 space-y-3">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/4" />
            </div>
          ))}
        </div>
      )}

      {bookingsQuery.isError && (
        <Alert
          tone="error"
          title="Could not load your bookings"
          action={
            <Button size="sm" variant="secondary" onClick={() => void bookingsQuery.refetch()}>
              Retry
            </Button>
          }
        >
          {bookingsQuery.error instanceof Error
            ? bookingsQuery.error.message
            : 'Unable to fetch booking history.'}
        </Alert>
      )}

      {!bookingsQuery.isLoading && !bookingsQuery.isError && bookings.length === 0 && (
        <div className="rounded-xl border border-border bg-surface p-10 text-center space-y-3">
          <Ticket className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-ink">You have no bookings yet</h2>
          <p className="text-sm text-muted max-w-md mx-auto">
            Browse upcoming concerts, conferences, and workshops to reserve your seats.
          </p>
          <Link
            to="/events"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
          >
            Explore events
          </Link>
        </div>
      )}

      {!bookingsQuery.isLoading &&
        !bookingsQuery.isError &&
        bookings.length > 0 &&
        filteredBookings.length === 0 && (
          <div className="rounded-xl border border-border bg-surface p-8 text-center">
            <p className="text-sm text-muted">No bookings in this category.</p>
          </div>
        )}

      {filteredBookings.length > 0 && (
        <div className="space-y-4">
          {filteredBookings.map((booking) => {
            const isPast = new Date(booking.event.eventDate).getTime() <= nowMs;
            const canCancelNow =
              booking.canCancel && booking.status === 'CONFIRMED' && !isPast && !booking.event.deleted;

            return (
              <article
                key={booking.id}
                className="rounded-xl border border-border bg-surface p-5 shadow-[var(--shadow-card)]"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-4">
                    <img
                      src={getCategoryImage(booking.event.category)}
                      alt={`${getCategoryLabel(booking.event.category)}: ${booking.event.name}`}
                      width={96}
                      height={64}
                      loading="lazy"
                      className="hidden sm:block h-16 w-24 shrink-0 rounded-lg object-cover border border-border"
                    />
                    <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-primary bg-accent/60 px-2 py-0.5 rounded">
                        {booking.bookingReference}
                      </span>
                      {booking.status === 'CANCELLED' ? (
                        <Badge tone="danger">Cancelled</Badge>
                      ) : isPast ? (
                        <Badge tone="neutral">Past event</Badge>
                      ) : (
                        <Badge tone="success">Confirmed</Badge>
                      )}
                      {booking.event.deleted && <Badge tone="warning">Event removed</Badge>}
                    </div>

                    <h2 className="text-lg font-semibold text-ink">{booking.event.name}</h2>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
                        {formatEventDateTime(booking.event.eventDate)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                        {booking.event.venue}
                      </span>
                    </div>

                    <p className="text-xs text-muted">
                      Booked on {formatEventDateTime(booking.bookedAt)}
                      {booking.cancelledAt
                        ? ` · Cancelled on ${formatEventDateTime(booking.cancelledAt)}`
                        : ''}
                    </p>
                    </div>
                  </div>

                  <div className="flex flex-row items-center justify-between gap-4 border-t border-border pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                    <div className="sm:text-right">
                      <p className="text-xs text-muted">
                        {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} ×{' '}
                        {formatInr(booking.ticketPriceAtBooking)}
                      </p>
                      <p className="text-lg font-semibold text-ink">
                        {formatInr(booking.totalPrice)}
                      </p>
                    </div>

                    {canCancelNow && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setCancelTarget(booking)}
                      >
                        Cancel booking
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CancelBookingDialog
        booking={cancelTarget}
        open={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        onSuccess={(ref) => {
          setCancelTarget(null);
          setSuccessNotice(`Booking cancelled (${ref}). Your tickets have been returned to inventory.`);
        }}
      />
    </motion.div>
  );
}
