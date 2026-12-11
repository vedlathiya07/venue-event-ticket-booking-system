import { useQuery } from '@tanstack/react-query';
import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Skeleton } from '../../components/ui/Skeleton';
import type { VenueEvent } from '../../lib/api/types';
import { formatInr } from '../../lib/currency';
import { formatEventDateTime } from '../../lib/datetime';
import { getCategoryLabel } from '../events/categoryVisuals';
import { eventKeys, fetchUpcomingEvents, searchEvents } from '../events/eventsApi';
import { AddSeatsDialog } from './AddSeatsDialog';
import { DeleteEventDialog } from './DeleteEventDialog';

export function AdminEventsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [seatsTarget, setSeatsTarget] = useState<VenueEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VenueEvent | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const eventsQuery = useQuery({
    queryKey: debouncedSearch
      ? eventKeys.search({ name: debouncedSearch })
      : eventKeys.upcoming,
    queryFn: ({ signal }) =>
      debouncedSearch
        ? searchEvents({ name: debouncedSearch }, signal)
        : fetchUpcomingEvents(signal),
  });

  const events = eventsQuery.data?.events ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1
            className="text-3xl font-medium tracking-tight text-ink"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            Manage Events
          </h1>
          <p className="text-sm text-muted">
            Create upcoming events, update details, add seat inventory, or safely remove events.
          </p>
        </div>

        <Link
          to="/admin/events/new"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create event
        </Link>
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="max-w-sm">
        <Input
          label="Search events"
          type="search"
          placeholder="Filter by event name"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
      </div>

      {eventsQuery.isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-14 w-full" />
          ))}
        </div>
      )}

      {eventsQuery.isError && (
        <Alert
          tone="error"
          title="Could not load events"
          action={
            <Button size="sm" variant="secondary" onClick={() => void eventsQuery.refetch()}>
              Retry
            </Button>
          }
        >
          {eventsQuery.error instanceof Error ? eventsQuery.error.message : 'Request failed.'}
        </Alert>
      )}

      {!eventsQuery.isLoading && !eventsQuery.isError && events.length === 0 && (
        <div className="rounded-xl border border-border bg-surface p-8 text-center space-y-2">
          <p className="text-base font-medium text-ink">No upcoming events found</p>
          <p className="text-sm text-muted">Create an event to publish it to the catalog.</p>
        </div>
      )}

      {events.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="hidden lg:block overflow-x-auto rounded-xl border border-border bg-surface shadow-xs">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-canvas text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Event</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Date &amp; Time</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Seats</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-canvas/50">
                    <td className="px-4 py-3.5 font-mono text-xs font-medium text-primary">
                      {event.eventCode}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ink">{event.name}</p>
                      <p className="text-xs text-muted">{event.venue}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone="accent">{getCategoryLabel(event.category)}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-muted">
                      {formatEventDateTime(event.eventDate)}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-ink">
                      {formatInr(event.ticketPrice)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={
                          event.availableSeats === 0 ? 'font-medium text-danger-ink' : 'text-ink'
                        }
                      >
                        {event.availableSeats}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/admin/events/${event.id}/edit`}
                          state={{ event }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-ink hover:bg-canvas"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Link>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setSeatsTarget(event)}
                        >
                          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Add seats
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setDeleteTarget(event)}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile / Tablet stacked cards */}
          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {events.map((event) => (
              <article
                key={event.id}
                className="rounded-xl border border-border bg-surface p-4 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-medium text-primary">{event.eventCode}</p>
                    <h2 className="font-semibold text-ink">{event.name}</h2>
                    <p className="text-xs text-muted">{event.venue}</p>
                  </div>
                  <Badge tone="accent">{getCategoryLabel(event.category)}</Badge>
                </div>

                <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
                  <span>{formatEventDateTime(event.eventDate)}</span>
                  <span className="font-medium text-ink">
                    {formatInr(event.ticketPrice)} · {event.availableSeats} seats
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                  <Link
                    to={`/admin/events/${event.id}/edit`}
                    state={{ event }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-ink hover:bg-canvas"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Link>
                  <Button size="sm" variant="secondary" onClick={() => setSeatsTarget(event)}>
                    Add seats
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => setDeleteTarget(event)}>
                    Delete
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <AddSeatsDialog
        event={seatsTarget}
        open={seatsTarget !== null}
        onClose={() => setSeatsTarget(null)}
        onSuccess={(updated) => {
          setSeatsTarget(null);
          setNotice(
            `Added seats to ${updated.name}. Available inventory is now ${updated.availableSeats}.`,
          );
        }}
      />

      <DeleteEventDialog
        event={deleteTarget}
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onSuccess={(name) => {
          setDeleteTarget(null);
          setNotice(`Deleted event "${name}".`);
        }}
      />
    </div>
  );
}
