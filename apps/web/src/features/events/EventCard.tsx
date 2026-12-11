import { Calendar, MapPin, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import type { VenueEvent } from '../../lib/api/types';
import { formatInr } from '../../lib/currency';
import { formatEventDateTime } from '../../lib/datetime';
import { cardItemVariants } from '../../lib/motion';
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
    <motion.article
      variants={cardItemVariants}
      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-[var(--shadow-card-hover)]"
    >
      <Link
        to={`/events/${event.id}`}
        state={{ event }}
        className="flex flex-1 flex-col focus-visible:outline-offset-[-2px]"
      >
        <CategoryVisual category={event.category} eventName={event.name} />

        <div className="flex flex-1 flex-col p-5 pb-4">
          <div className="flex-1 space-y-3">
            <h2 className="text-base font-semibold leading-snug text-ink line-clamp-2 group-hover:text-primary transition-colors">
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
                    <span className="tabular-nums">{event.availableSeats} seats available</span>
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </Link>

      <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3.5 bg-surface">
        <div>
          <p className="text-xs text-muted">Ticket price</p>
          <p className="text-base font-semibold text-ink tabular-nums">
            {formatInr(event.ticketPrice)}
          </p>
        </div>

        <Button
          size="sm"
          disabled={Boolean(unavailableReason)}
          onClick={() => onBook(event)}
        >
          {unavailableReason ?? 'Book'}
        </Button>
      </div>
    </motion.article>
  );
}
