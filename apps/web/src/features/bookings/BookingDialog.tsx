import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Minus, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { ApiError } from '../../lib/api/client';
import type { BookingRecord, VenueEvent } from '../../lib/api/types';
import { formatInr } from '../../lib/currency';
import { formatEventDateTime } from '../../lib/datetime';
import { eventKeys } from '../events/eventsApi';
import { bookEventTickets, bookingKeys } from './bookingsApi';

export function BookingDialog({
  event,
  open,
  onClose,
}: {
  event: VenueEvent | null;
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [tickets, setTickets] = useState(1);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  useEffect(() => {
    if (open) {
      setTickets(1);
      setConfirmedBooking(null);
    }
  }, [open, event?.id]);

  const mutation = useMutation({
    mutationFn: bookEventTickets,
    onSuccess: ({ booking }) => {
      setConfirmedBooking(booking);
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      void queryClient.invalidateQueries({ queryKey: bookingKeys.me });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      }
    },
  });

  if (!event) {
    return null;
  }

  const maxSelectable = Math.max(1, event.availableSeats);
  const clampedTickets = Math.min(Math.max(1, tickets), maxSelectable);
  const estimatedTotal = event.ticketPrice * clampedTickets;

  const handleClose = () => {
    if (mutation.isPending) {
      return;
    }
    mutation.reset();
    onClose();
  };

  const handleConfirm = () => {
    if (mutation.isPending) {
      return;
    }
    mutation.mutate({ eventId: event.id, tickets: clampedTickets });
  };

  const errorMessage =
    mutation.error instanceof ApiError
      ? mutation.error.isNetworkError
        ? 'The network connection was interrupted. Your reservation may have been processed — please check My Bookings before trying again.'
        : mutation.error.message
      : mutation.error
        ? 'Unable to complete reservation.'
        : null;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={confirmedBooking ? 'Reservation confirmed' : 'Reserve tickets'}
      description={
        confirmedBooking
          ? 'Your seats have been reserved.'
          : 'This is a ticket reservation platform. No online payment is collected.'
      }
    >
      {confirmedBooking ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-lg border border-[#BFE3CC] bg-success-bg p-4 text-success-ink">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold">Booking confirmed</p>
              <p>
                Reference:{' '}
                <span className="font-mono font-semibold">{confirmedBooking.bookingReference}</span>
              </p>
            </div>
          </div>

          <dl className="space-y-2 rounded-lg border border-border bg-canvas p-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Event</dt>
              <dd className="text-right font-medium text-ink">{event.name}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Date &amp; time</dt>
              <dd className="text-right text-ink">{formatEventDateTime(event.eventDate)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Venue</dt>
              <dd className="text-right text-ink">{event.venue}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Tickets</dt>
              <dd className="text-right font-medium text-ink">{confirmedBooking.tickets}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-border pt-2">
              <dt className="font-medium text-ink">Confirmed total</dt>
              <dd className="font-semibold text-ink">{formatInr(confirmedBooking.totalPrice)}</dd>
            </div>
          </dl>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={handleClose}>
              Continue exploring
            </Button>
            <Link
              to="/my-bookings"
              onClick={handleClose}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
            >
              View My Bookings
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-lg border border-border bg-canvas p-4 space-y-1.5">
            <h3 className="font-semibold text-ink">{event.name}</h3>
            <p className="text-sm text-muted">{formatEventDateTime(event.eventDate)}</p>
            <p className="text-sm text-muted">{event.venue}</p>
            <p className="text-xs font-medium text-primary pt-1">
              {event.availableSeats} seats currently available
            </p>
          </div>

          {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

          <div className="space-y-2">
            <label htmlFor="booking-tickets-input" className="block text-sm font-medium text-ink">
              Number of tickets
            </label>
            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                aria-label="Decrease tickets"
                disabled={clampedTickets <= 1 || mutation.isPending}
                onClick={() => setTickets((prev) => Math.max(1, prev - 1))}
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </Button>
              <input
                id="booking-tickets-input"
                type="number"
                min={1}
                max={maxSelectable}
                value={clampedTickets}
                disabled={mutation.isPending}
                onChange={(e) => {
                  const parsed = Number.parseInt(e.target.value, 10);
                  if (Number.isNaN(parsed)) {
                    setTickets(1);
                  } else {
                    setTickets(Math.min(Math.max(1, parsed), maxSelectable));
                  }
                }}
                className="h-9 w-20 rounded-lg border border-border bg-surface text-center text-sm font-medium text-ink"
              />
              <Button
                variant="secondary"
                size="sm"
                aria-label="Increase tickets"
                disabled={clampedTickets >= maxSelectable || mutation.isPending}
                onClick={() => setTickets((prev) => Math.min(maxSelectable, prev + 1))}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div
            aria-live="polite"
            className="rounded-lg border border-border bg-surface p-4 space-y-2 text-sm"
          >
            <div className="flex justify-between">
              <span className="text-muted">Price per ticket</span>
              <span className="text-ink">{formatInr(event.ticketPrice)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
              <span className="text-ink">Total</span>
              <span className="text-ink">{formatInr(estimatedTotal)}</span>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={handleClose} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button onClick={handleConfirm} loading={mutation.isPending}>
              Confirm reservation
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
