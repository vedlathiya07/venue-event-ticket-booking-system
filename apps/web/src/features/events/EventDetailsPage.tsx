import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, MapPin, Tag, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { ApiError } from '../../lib/api/client';
import type { VenueEvent } from '../../lib/api/types';
import { formatInr } from '../../lib/currency';
import { formatEventDateTime } from '../../lib/datetime';
import { pageVariants } from '../../lib/motion';
import { BookingDialog } from '../bookings/BookingDialog';
import { getCategoryImage, getCategoryLabel } from './categoryVisuals';
import { eventKeys, fetchEventById } from './eventsApi';

export function EventDetailsPage() {
  const { id = '' } = useParams<{ id: string }>();
  const location = useLocation();
  const initialEvent = (location.state as { event?: VenueEvent } | null)?.event;
  const [bookingOpen, setBookingOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  const eventQuery = useQuery({
    queryKey: eventKeys.detail(id),
    queryFn: ({ signal }) => fetchEventById(id, signal),
    enabled: Boolean(id),
    initialData: initialEvent ? { event: initialEvent } : undefined,
  });

  if (eventQuery.isLoading) {
    return (
      <div className="space-y-6" aria-label="Loading event details">
        <Skeleton className="h-5 w-32" />
        <div className="grid gap-8 lg:grid-cols-[1.45fr_1fr]">
          <div className="space-y-4">
            <Skeleton className="aspect-video w-full rounded-2xl" />
            <Skeleton className="h-9 w-3/4" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (eventQuery.isError) {
    const isNotFound = eventQuery.error instanceof ApiError && eventQuery.error.status === 404;
    return (
      <div className="mx-auto max-w-lg py-12 text-center space-y-4">
        <h1
          className="text-2xl font-medium text-ink"
          style={{ fontFamily: 'var(--font-serif)' }}
        >
          {isNotFound ? 'Event not found' : 'Could not load event'}
        </h1>
        <p className="text-sm text-muted">
          {isNotFound
            ? 'This event may have been removed or the link is no longer valid.'
            : eventQuery.error instanceof Error
              ? eventQuery.error.message
              : 'Unable to fetch event details right now.'}
        </p>
        <div className="flex items-center justify-center gap-3">
          {!isNotFound && (
            <Button variant="secondary" onClick={() => void eventQuery.refetch()}>
              Retry
            </Button>
          )}
          <Link
            to="/events"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            Back to Explore
          </Link>
        </div>
      </div>
    );
  }

  const event = eventQuery.data?.event;
  if (!event) {
    return null;
  }

  const hasStarted = new Date(event.eventDate).getTime() <= Date.now();
  const isSoldOut = event.availableSeats <= 0;
  const unavailableReason = hasStarted
    ? 'Event started'
    : isSoldOut
      ? 'Sold out'
      : null;

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      className="space-y-6 pb-20 lg:pb-0"
    >
      <Link
        to="/events"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink transition-colors"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Explore
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1.45fr_1fr] lg:items-start">
        <div className="space-y-6">
          <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-card)]">
            <img
              src={getCategoryImage(event.category)}
              alt={`${getCategoryLabel(event.category)}: ${event.name}`}
              width={960}
              height={540}
              className="aspect-video w-full object-cover"
            />
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral">{getCategoryLabel(event.category)}</Badge>
              <span className="inline-flex items-center gap-1 text-xs font-mono text-muted">
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                {event.eventCode}
              </span>
            </div>

            <h1
              className="text-3xl font-medium tracking-tight text-ink sm:text-4xl"
              style={{ fontFamily: 'var(--font-serif)' }}
            >
              {event.name}
            </h1>

            <dl className="grid gap-3 rounded-xl border border-border bg-surface p-5 sm:grid-cols-2">
              <div className="space-y-1">
                <dt className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted">
                  <Calendar className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  Date &amp; time
                </dt>
                <dd className="pl-6 text-sm font-medium text-ink">
                  {formatEventDateTime(event.eventDate)}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted">
                  <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  Venue
                </dt>
                <dd className="pl-6 text-sm font-medium text-ink">{event.venue}</dd>
              </div>
            </dl>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-ink">About this event</h2>
              <p className="text-sm sm:text-base leading-relaxed text-muted">
                {event.description?.trim()
                  ? event.description
                  : `Join us at ${event.venue} for ${event.name}.`}
              </p>
            </section>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)] space-y-5">
          <div className="flex items-baseline justify-between gap-2 border-b border-border pb-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                Ticket price
              </p>
              <p className="text-2xl font-semibold text-ink tabular-nums">
                {formatInr(event.ticketPrice)}
              </p>
            </div>
            <Badge tone={isSoldOut ? 'danger' : hasStarted ? 'warning' : 'success'}>
              {hasStarted ? 'Started' : isSoldOut ? 'Sold out' : 'Available'}
            </Badge>
          </div>

          <div className="flex items-center gap-2.5 text-sm text-ink">
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="tabular-nums">
              {isSoldOut
                ? '0 seats available'
                : `${event.availableSeats} ${event.availableSeats === 1 ? 'seat' : 'seats'} available`}
            </span>
          </div>

          {unavailableReason && (
            <Alert tone={hasStarted ? 'warning' : 'error'}>
              {hasStarted
                ? 'This event has already started and is no longer accepting bookings.'
                : 'All seats for this event are currently reserved.'}
            </Alert>
          )}

          <Button
            className="w-full"
            size="lg"
            disabled={Boolean(unavailableReason)}
            onClick={() => setBookingOpen(true)}
          >
            {unavailableReason ?? 'Book tickets'}
          </Button>

          <p className="text-xs text-muted leading-relaxed">
            Instant seat reservation with no online payment required. You can cancel anytime before
            the event starts.
          </p>
        </aside>
      </div>

      <BookingDialog
        event={event}
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
      />
    </motion.div>
  );
}
