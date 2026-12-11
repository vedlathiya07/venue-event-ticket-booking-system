import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { ApiError } from '../../lib/api/client';
import type { UserBookingView } from '../../lib/api/types';
import { eventKeys } from '../events/eventsApi';
import { bookingKeys, cancelBooking } from './bookingsApi';

export function CancelBookingDialog({
  booking,
  open,
  onClose,
  onSuccess,
}: {
  booking: UserBookingView | null;
  open: boolean;
  onClose: () => void;
  onSuccess: (bookingReference: string) => void;
}) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: cancelBooking,
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: bookingKeys.me });
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      onSuccess(res.booking.bookingReference);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        void queryClient.invalidateQueries({ queryKey: bookingKeys.me });
      }
    },
  });

  if (!booking) {
    return null;
  }

  const handleClose = () => {
    if (mutation.isPending) {
      return;
    }
    mutation.reset();
    onClose();
  };

  const errorMessage =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.error
        ? 'Unable to cancel this reservation.'
        : null;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Cancel reservation"
      description="This will cancel your reservation and return your tickets to available event seats."
    >
      <div className="space-y-4">
        {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

        <dl className="space-y-2 rounded-lg border border-border bg-canvas p-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Event</dt>
            <dd className="text-right font-medium text-ink">{booking.event.name}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Reference</dt>
            <dd className="font-mono font-medium text-ink">{booking.bookingReference}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Tickets</dt>
            <dd className="font-medium text-ink">{booking.tickets}</dd>
          </div>
        </dl>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={handleClose} disabled={mutation.isPending}>
            Keep booking
          </Button>
          <Button
            variant="danger"
            loading={mutation.isPending}
            onClick={() => mutation.mutate(booking.id)}
          >
            Confirm cancellation
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
