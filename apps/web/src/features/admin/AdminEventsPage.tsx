import { useQuery } from '@tanstack/react-query';
import { MoreVertical, Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { CustomSelect, type SelectOption } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';
import { EVENT_CATEGORIES, type EventCategory, type VenueEvent } from '../../lib/api/types';
import { formatInr } from '../../lib/currency';
import { formatEventDateTime } from '../../lib/datetime';
import { pageVariants, popoverVariants } from '../../lib/motion';
import { getCategoryImage, getCategoryLabel } from '../events/categoryVisuals';
import { eventKeys, fetchUpcomingEvents, searchEvents } from '../events/eventsApi';
import { AddSeatsDialog } from './AddSeatsDialog';
import { DeleteEventDialog } from './DeleteEventDialog';

const ADMIN_CATEGORY_OPTIONS: ReadonlyArray<SelectOption> = [
  { value: '', label: 'All categories' },
  ...EVENT_CATEGORIES.map((cat) => ({ value: cat, label: getCategoryLabel(cat) })),
];

function AdminRowActionMenu({
  event,
  onAddSeats,
  onDelete,
}: {
  event: VenueEvent;
  onAddSeats: (event: VenueEvent) => void;
  onDelete: (event: VenueEvent) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`More actions for ${event.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-muted hover:bg-canvas hover:text-ink transition-colors cursor-pointer"
      >
        <MoreVertical className="h-4 w-4" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label={`Actions for ${event.name}`}
            variants={popoverVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="absolute right-0 top-9 z-40 w-44 rounded-xl border border-border bg-surface p-1 shadow-[var(--shadow-popover)]"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onAddSeats(event);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-ink hover:bg-canvas transition-colors cursor-pointer"
            >
              <PlusCircle className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Add seats</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onDelete(event);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-danger-ink hover:bg-danger-bg/70 transition-colors cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete event</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AdminEventsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState<EventCategory | ''>('');
  const [seatsTarget, setSeatsTarget] = useState<VenueEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VenueEvent | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const hasFilters = Boolean(debouncedSearch || category);

  const eventsQuery = useQuery({
    queryKey: hasFilters
      ? eventKeys.search({ name: debouncedSearch || undefined, category: category || undefined })
      : eventKeys.upcoming,
    queryFn: ({ signal }) =>
      hasFilters
        ? searchEvents(
            { name: debouncedSearch || undefined, category: category || undefined },
            signal,
          )
        : fetchUpcomingEvents(signal),
  });

  const events = eventsQuery.data?.events ?? [];

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1
              className="text-3xl font-medium tracking-tight text-ink"
              style={{ fontFamily: 'var(--font-serif)' }}
            >
              Manage Events
            </h1>
            {!eventsQuery.isLoading && !eventsQuery.isError && (
              <Badge tone="neutral">{events.length} upcoming</Badge>
            )}
          </div>
          <p className="text-sm text-muted">
            Create upcoming events, update details, add seat inventory, or safely remove events.
          </p>
        </div>

        <Link
          to="/admin/events/new"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover shrink-0 transition-colors"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create event
        </Link>
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-2xl">
        <Input
          label="Search events"
          type="search"
          placeholder="Filter by event name"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <CustomSelect
          label="Category"
          value={category}
          onChange={(next) => setCategory(next as EventCategory | '')}
          options={ADMIN_CATEGORY_OPTIONS}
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
          <div className="hidden lg:block overflow-visible rounded-xl border border-border bg-surface shadow-[var(--shadow-card)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-canvas text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Event</th>
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Date &amp; Time</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Seats</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-canvas/50 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={getCategoryImage(event.category)}
                          alt=""
                          aria-hidden="true"
                          width={56}
                          height={36}
                          loading="lazy"
                          className="h-9 w-14 shrink-0 rounded-md object-cover border border-border"
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-ink truncate max-w-[240px]">
                            {event.name}
                          </p>
                          <p className="text-xs text-muted truncate max-w-[240px]">
                            {event.venue}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs font-medium text-primary">
                      {event.eventCode}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <Badge tone="accent">{getCategoryLabel(event.category)}</Badge>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-muted">
                      {formatEventDateTime(event.eventDate)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-medium text-ink tabular-nums">
                      {formatInr(event.ticketPrice)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap tabular-nums">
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
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-ink hover:bg-canvas transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Link>
                        <AdminRowActionMenu
                          event={event}
                          onAddSeats={(evt) => setSeatsTarget(evt)}
                          onDelete={(evt) => setDeleteTarget(evt)}
                        />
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
                className="rounded-xl border border-border bg-surface p-4 space-y-3 shadow-[var(--shadow-card)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <img
                      src={getCategoryImage(event.category)}
                      alt=""
                      aria-hidden="true"
                      width={64}
                      height={42}
                      loading="lazy"
                      className="h-11 w-16 shrink-0 rounded-md object-cover border border-border"
                    />
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium text-primary">{event.eventCode}</p>
                      <h2 className="font-semibold text-ink">{event.name}</h2>
                      <p className="text-xs text-muted">{event.venue}</p>
                    </div>
                  </div>
                  <Badge tone="accent">{getCategoryLabel(event.category)}</Badge>
                </div>

                <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
                  <span>{formatEventDateTime(event.eventDate)}</span>
                  <span className="font-medium text-ink tabular-nums">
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
                  <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(event)}>
                    <span className="text-danger-ink">Delete</span>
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
    </motion.div>
  );
}
