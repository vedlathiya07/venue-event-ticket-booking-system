import { Calendar, MapPin, Users } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import type { VenueEvent } from '../../lib/api/types';
import { formatInr } from '../../lib/currency';
import { formatEventDateTime } from '../../lib/datetime';
import { CategoryVisual } from './categoryVisuals';

export function EventCard({
  event,
  onBook,
}: {
  event: VenueEvent;
  onBook: (event: VenueEvent) => void;
}) {
  const hasStarted = new Date(event.eventDate).getTime() <= Date.now();
  const isSoldOut = event.availableSeats <= 0;
  const unavailableReason = hasStarted
    ? 'Event started'
    : isSoldOut
      ? 'Sold out'
      : null;

  return (
    <article className="flex flex-col rounded-xl border border-border bg-surface shadow-xs transition-shadow hover:shadow-sm">
      <CategoryVisual category={event.category} eventName={event.name} />

      <div className="flex flex-1 flex-col p-5">
        <div className="flex-1 space-y-3">
          <h2 className="text-base font-semibold leading-snug text-ink line-clamp-2">
            {event.name}
          </h2>

          <dl className="space-y-1.5 text-sm text-muted">
            <div className="flex items-start gap-2">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <dd>{formatEventDateTime(event.eventDate)}</dd>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <dd className="line-clamp-2">{event.venue}</dd>
            </div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <dd>
                {isSoldOut ? (
                  <span className="font-medium text-danger-ink">0 seats available</span>
                ) : (
                  <span>{event.availableSeats} seats available</span>
                )}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
          <div>
            <p className="text-xs text-muted">Ticket price</p>
            <p className="text-base font-semibold text-ink">{formatInr(event.ticketPrice)}</p>
          </div>

          <Button
            size="sm"
            disabled={Boolean(unavailableReason)}
            onClick={() => onBook(event)}
          >
            {unavailableReason ?? 'Book'}
          </Button>
        </div>
      </div>
    </article>
  );
}
