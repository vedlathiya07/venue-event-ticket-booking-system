import { useQuery } from '@tanstack/react-query';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { DateRangePicker } from '../../components/ui/DateRangePicker';
import { Input } from '../../components/ui/Input';
import { CustomSelect, type SelectOption } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';
import { EVENT_CATEGORIES, type EventCategory, type VenueEvent } from '../../lib/api/types';
import { rupeesToPaise } from '../../lib/currency';
import { endOfLocalDayIso, startOfLocalDayIso } from '../../lib/datetime';
import { MOTION_EASE, cardGridVariants } from '../../lib/motion';
import { BookingDialog } from '../bookings/BookingDialog';
import { getCategoryLabel } from './categoryVisuals';
import { EventCard } from './EventCard';
import {
  eventKeys,
  fetchUpcomingEvents,
  hasActiveEventFilters,
  searchEvents,
  type EventSearchParams,
} from './eventsApi';

const categorySet = new Set<string>(EVENT_CATEGORIES);

const CATEGORY_OPTIONS: ReadonlyArray<SelectOption> = [
  { value: '', label: 'All categories' },
  ...EVENT_CATEGORIES.map((cat) => ({ value: cat, label: getCategoryLabel(cat) })),
];

function parseCategoryParam(raw: string | null): EventCategory | '' {
  if (!raw) return '';
  const upper = raw.toUpperCase();
  return categorySet.has(upper) ? (upper as EventCategory) : '';
}

function parsePriceParam(raw: string | null): string {
  if (!raw) return '';
  return rupeesToPaise(raw) !== null ? raw.trim() : '';
}

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<VenueEvent | null>(null);

  const [nameInput, setNameInput] = useState(() => searchParams.get('name') ?? '');
  const [venueInput, setVenueInput] = useState(() => searchParams.get('venue') ?? '');
  const [category, setCategory] = useState<EventCategory | ''>(() =>
    parseCategoryParam(searchParams.get('category')),
  );
  const [startDateInput, setStartDateInput] = useState(() => {
    const raw = searchParams.get('startDate');
    return raw && startOfLocalDayIso(raw) ? raw : '';
  });
  const [endDateInput, setEndDateInput] = useState(() => {
    const raw = searchParams.get('endDate');
    return raw && endOfLocalDayIso(raw) ? raw : '';
  });
  const [minPriceInput, setMinPriceInput] = useState(() =>
    parsePriceParam(searchParams.get('minPrice')),
  );
  const [maxPriceInput, setMaxPriceInput] = useState(() =>
    parsePriceParam(searchParams.get('maxPrice')),
  );

  const [debouncedName, setDebouncedName] = useState(nameInput);
  const [debouncedVenue, setDebouncedVenue] = useState(venueInput);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedName(nameInput), 250);
    return () => window.clearTimeout(timer);
  }, [nameInput]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedVenue(venueInput), 250);
    return () => window.clearTimeout(timer);
  }, [venueInput]);

  const minPricePaise = minPriceInput.trim() ? (rupeesToPaise(minPriceInput) ?? undefined) : undefined;
  const maxPricePaise = maxPriceInput.trim() ? (rupeesToPaise(maxPriceInput) ?? undefined) : undefined;
  const startIso = startDateInput ? (startOfLocalDayIso(startDateInput) ?? undefined) : undefined;
  const endIso = endDateInput ? (endOfLocalDayIso(endDateInput) ?? undefined) : undefined;

  const rangeError =
    startIso && endIso && startIso > endIso
      ? 'Start date must be before end date.'
      : minPricePaise !== undefined && maxPricePaise !== undefined && minPricePaise > maxPricePaise
        ? 'Minimum price cannot exceed maximum price.'
        : null;

  const filters: EventSearchParams = {
    name: debouncedName.trim() || undefined,
    venue: debouncedVenue.trim() || undefined,
    category: category || undefined,
    startDate: startIso,
    endDate: endIso,
    minPrice: minPricePaise,
    maxPrice: maxPricePaise,
  };

  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedName.trim()) next.set('name', debouncedName.trim());
    if (debouncedVenue.trim()) next.set('venue', debouncedVenue.trim());
    if (category) next.set('category', category);
    if (startDateInput) next.set('startDate', startDateInput);
    if (endDateInput) next.set('endDate', endDateInput);
    if (minPriceInput.trim()) next.set('minPrice', minPriceInput.trim());
    if (maxPriceInput.trim()) next.set('maxPrice', maxPriceInput.trim());
    setSearchParams(next, { replace: true });
  }, [
    debouncedName,
    debouncedVenue,
    category,
    startDateInput,
    endDateInput,
    minPriceInput,
    maxPriceInput,
    setSearchParams,
  ]);

  const activeFilters = hasActiveEventFilters(filters);

  const eventsQuery = useQuery({
    queryKey: activeFilters ? eventKeys.search(filters) : eventKeys.upcoming,
    queryFn: ({ signal }) =>
      activeFilters ? searchEvents(filters, signal) : fetchUpcomingEvents(signal),
    enabled: !rangeError,
  });

  const handleClearFilters = () => {
    setNameInput('');
    setVenueInput('');
    setDebouncedName('');
    setDebouncedVenue('');
    setCategory('');
    setStartDateInput('');
    setEndDateInput('');
    setMinPriceInput('');
    setMaxPriceInput('');
  };

  const events = eventsQuery.data?.events ?? [];

  const activeSecondaryCount = [
    venueInput.trim(),
    category,
    startDateInput,
    endDateInput,
    minPriceInput.trim(),
    maxPriceInput.trim(),
  ].filter(Boolean).length;

  return (
    <div className="space-y-6">
      <section className="space-y-1.5">
        <h1
          className="text-3xl font-medium tracking-tight text-ink sm:text-4xl"
          style={{ fontFamily: 'var(--font-serif)' }}
        >
          Good things happen live.
        </h1>
        <p className="text-sm text-muted sm:text-base">
          Discover experiences worth showing up for.
        </p>
      </section>

      <section
        aria-label="Search and filter events"
        className="rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-4 shadow-[var(--shadow-card)]"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-end gap-2">
            <div className="relative flex-1">
              <Input
                label="Search by event name"
                type="search"
                placeholder="e.g. Acoustic, Jazz, Summit"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
              />
            </div>
            <Button
              variant="secondary"
              className="sm:hidden shrink-0"
              aria-expanded={mobileFiltersOpen}
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
            >
              <Filter className="h-4 w-4" aria-hidden="true" />
              {activeSecondaryCount > 0 ? `Filters (${activeSecondaryCount})` : 'Filters'}
            </Button>
          </div>

          <div className={`${mobileFiltersOpen ? 'block' : 'hidden'} sm:block`}>
            <Input
              label="Venue"
              type="search"
              placeholder="e.g. Bengaluru, Mumbai"
              value={venueInput}
              onChange={(e) => setVenueInput(e.target.value)}
            />
          </div>

          <div className={`${mobileFiltersOpen ? 'block' : 'hidden'} sm:block`}>
            <CustomSelect
              label="Category"
              value={category}
              onChange={(next) => setCategory(next as EventCategory | '')}
              options={CATEGORY_OPTIONS}
            />
          </div>

          <div
            className={`${mobileFiltersOpen ? 'flex' : 'hidden'} sm:flex items-end gap-2`}
          >
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setShowAdvanced((prev) => !prev)}
              aria-expanded={showAdvanced}
            >
              <Filter className="h-4 w-4" aria-hidden="true" />
              {showAdvanced ? 'Hide date & price' : 'Date & price'}
            </Button>
            {activeFilters && (
              <Button variant="ghost" onClick={handleClearFilters} aria-label="Clear filters">
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Clear
              </Button>
            )}
          </div>
        </div>

        <AnimatePresence>
          {showAdvanced && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: MOTION_EASE }}
              className="overflow-visible border-t border-border pt-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <DateRangePicker
                  label="Event dates"
                  startDate={startDateInput}
                  endDate={endDateInput}
                  onApply={({ startDate, endDate }) => {
                    setStartDateInput(startDate);
                    setEndDateInput(endDate);
                  }}
                  onClear={() => {
                    setStartDateInput('');
                    setEndDateInput('');
                  }}
                />
                <Input
                  label="Min price (INR)"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  value={minPriceInput}
                  onChange={(e) => setMinPriceInput(e.target.value)}
                />
                <Input
                  label="Max price (INR)"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="5000"
                  value={maxPriceInput}
                  onChange={(e) => setMaxPriceInput(e.target.value)}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {rangeError && <Alert tone="error">{rangeError}</Alert>}
      </section>

      <section aria-label="Upcoming events" className="space-y-4">
        {!eventsQuery.isLoading && !eventsQuery.isError && !rangeError && (
          <div className="flex items-center justify-between text-sm text-muted">
            <p>
              Showing <span className="font-medium text-ink tabular-nums">{events.length}</span>{' '}
              upcoming {events.length === 1 ? 'event' : 'events'}
            </p>
          </div>
        )}

        {eventsQuery.isLoading && (
          <div
            aria-label="Loading events"
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-xl border border-border bg-surface overflow-hidden"
              >
                <Skeleton className="aspect-video w-full rounded-none" />
                <div className="p-5 space-y-3">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-9 w-full" />
                </div>
              </div>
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
            {eventsQuery.error instanceof Error
              ? eventsQuery.error.message
              : 'Unable to load upcoming events.'}
          </Alert>
        )}

        {!eventsQuery.isLoading && !eventsQuery.isError && !rangeError && events.length === 0 && (
          <div className="rounded-xl border border-border bg-surface p-10 text-center space-y-3">
            <Search className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-ink">
              {activeFilters
                ? 'No upcoming events match your filters'
                : 'No upcoming events scheduled'}
            </h2>
            <p className="text-sm text-muted max-w-md mx-auto">
              {activeFilters
                ? 'Try clearing or broadening your search criteria to see more experiences.'
                : 'Check back soon for new concerts, conferences, and workshops.'}
            </p>
            {activeFilters && (
              <Button variant="secondary" onClick={handleClearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        )}

        {!eventsQuery.isLoading && !eventsQuery.isError && events.length > 0 && (
          <motion.div
            variants={cardGridVariants}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onBook={(evt) => setSelectedEvent(evt)}
              />
            ))}
          </motion.div>
        )}
      </section>

      <BookingDialog
        event={selectedEvent}
        open={selectedEvent !== null}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  );
}
