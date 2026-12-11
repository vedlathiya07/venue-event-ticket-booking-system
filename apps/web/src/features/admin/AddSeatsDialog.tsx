import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import { ApiError } from '../../lib/api/client';
import type { VenueEvent } from '../../lib/api/types';
import { eventKeys } from '../events/eventsApi';
import { addAdminEventSeats } from './adminApi';

export function AddSeatsDialog({
  event,
  open,
  onClose,
  onSuccess,
}: {
  event: VenueEvent | null;
  open: boolean;
  onClose: () => void;
  onSuccess: (updated: VenueEvent) => void;
}) {
  const queryClient = useQueryClient();
  const [seatsInput, setSeatsInput] = useState('10');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSeatsInput('10');
      setValidationError(null);
    }
  }, [open, event?.id]);

  const mutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) => addAdminEventSeats(id, seats),
    onSuccess: ({ event: updated }) => {
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      onSuccess(updated);
    },
  });

  if (!event) {
    return null;
  }

  const parsedSeats = Number(seatsInput);
  const isValidSeats = Number.isInteger(parsedSeats) && parsedSeats >= 1;
  const previewTotal = isValidSeats ? event.availableSeats + parsedSeats : event.availableSeats;

  const handleClose = () => {
    if (mutation.isPending) return;
    mutation.reset();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidSeats) {
      setValidationError('Enter a whole number of at least 1 seat.');
      return;
    }
    setValidationError(null);
    mutation.mutate({ id: event.id, seats: parsedSeats });
  };

  const serverError =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.error
        ? 'Unable to add seats.'
        : null;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Add seats"
      description={`Increase available inventory for ${event.name}.`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {serverError && <Alert tone="error">{serverError}</Alert>}

        <div className="rounded-lg border border-border bg-canvas p-4 text-sm space-y-1">
          <p className="font-medium text-ink">{event.name}</p>
          <p className="text-muted">Current available seats: {event.availableSeats}</p>
        </div>

        <Input
          label="Seats to add"
          type="text"
          inputMode="numeric"
          value={seatsInput}
          error={validationError ?? undefined}
          onChange={(e) => setSeatsInput(e.target.value)}
        />

        <p aria-live="polite" className="text-sm font-medium text-primary">
          Resulting inventory: {previewTotal} seats
        </p>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={handleClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Confirm seats
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
