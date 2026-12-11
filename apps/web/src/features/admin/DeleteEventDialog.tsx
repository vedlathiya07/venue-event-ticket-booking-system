import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { ApiError } from '../../lib/api/client';
import type { VenueEvent } from '../../lib/api/types';
import { eventKeys } from '../events/eventsApi';
import { deleteAdminEvent } from './adminApi';

export function DeleteEventDialog({
  event,
  open,
  onClose,
  onSuccess,
}: {
  event: VenueEvent | null;
  open: boolean;
  onClose: () => void;
  onSuccess: (eventName: string) => void;
}) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: deleteAdminEvent,
    onSuccess: () => {
      if (event) {
        void queryClient.invalidateQueries({ queryKey: eventKeys.all });
        onSuccess(event.name);
      }
    },
  });

  if (!event) {
    return null;
  }

  const handleClose = () => {
    if (mutation.isPending) return;
    mutation.reset();
    onClose();
  };

  const errorMessage =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.error
        ? 'Unable to delete event.'
        : null;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Delete event"
      description="Soft-deleted events are removed from discovery while preserving historical booking records. Events with confirmed future bookings cannot be deleted."
    >
      <div className="space-y-4">
        {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

        <div className="rounded-lg border border-border bg-canvas p-4 text-sm space-y-1">
          <p className="font-semibold text-ink">{event.name}</p>
          <p className="font-mono text-xs text-muted">{event.eventCode}</p>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={handleClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={mutation.isPending}
            onClick={() => mutation.mutate(event.id)}
          >
            Confirm delete
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
