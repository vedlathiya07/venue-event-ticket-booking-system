import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { DateTimePicker } from '../../components/ui/DateTimePicker';
import { Input } from '../../components/ui/Input';
import { CustomSelect, type SelectOption } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';
import { ApiError } from '../../lib/api/client';
import { EVENT_CATEGORIES, type EventCategory, type VenueEvent } from '../../lib/api/types';
import { paiseToRupeesInput, rupeesToPaise } from '../../lib/currency';
import { toLocalInputFromUtc, toUtcIsoFromLocal } from '../../lib/datetime';
import { pageVariants } from '../../lib/motion';
import { getCategoryImage, getCategoryLabel } from '../events/categoryVisuals';
import { eventKeys, fetchUpcomingEvents } from '../events/eventsApi';
import { createAdminEvent, updateAdminEvent } from './adminApi';

const CATEGORY_OPTIONS: ReadonlyArray<SelectOption> = EVENT_CATEGORIES.map((cat) => ({
  value: cat,
  label: getCategoryLabel(cat),
}));

const eventFormSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required').max(64),
  name: z.string().trim().min(1, 'Event name is required').max(150),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  category: z.enum(EVENT_CATEGORIES),
  description: z.string().max(1000).optional(),
  eventDateLocal: z
    .string()
    .min(1, 'Date & time is required')
    .refine((val) => toUtcIsoFromLocal(val) !== null, 'Enter a valid date and time'),
  ticketPriceInr: z
    .string()
    .refine((val) => rupeesToPaise(val) !== null, 'Enter a valid INR amount (up to 2 decimals)'),
  availableSeats: z
    .string()
    .optional()
    .refine(
      (val) =>
        val === undefined ||
        (/^\d+$/.test(val.trim()) && Number.isSafeInteger(Number(val.trim()))),
      'Seats must be a whole number >= 0',
    ),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

export function AdminEventFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const stateEvent = (location.state as { event?: VenueEvent } | null)?.event;

  const eventsQuery = useQuery({
    queryKey: eventKeys.upcoming,
    queryFn: ({ signal }) => fetchUpcomingEvents(signal),
    enabled: mode === 'edit' && !stateEvent,
  });

  const existingEvent =
    mode === 'edit'
      ? (stateEvent ?? eventsQuery.data?.events.find((e) => e.id === id))
      : undefined;

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      eventCode: '',
      name: '',
      venue: '',
      category: 'CONCERT',
      description: '',
      eventDateLocal: '',
      ticketPriceInr: '0.00',
      availableSeats: '50',
    },
  });

  useEffect(() => {
    if (mode === 'edit' && existingEvent) {
      reset({
        eventCode: existingEvent.eventCode,
        name: existingEvent.name,
        venue: existingEvent.venue,
        category: existingEvent.category,
        description: existingEvent.description ?? '',
        eventDateLocal: toLocalInputFromUtc(existingEvent.eventDate),
        ticketPriceInr: paiseToRupeesInput(existingEvent.ticketPrice),
      });
    }
  }, [mode, existingEvent, reset]);

  const createMutation = useMutation({
    mutationFn: createAdminEvent,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      navigate('/admin/events', { replace: true });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ eventId, payload }: { eventId: string; payload: Parameters<typeof updateAdminEvent>[1] }) =>
      updateAdminEvent(eventId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      navigate('/admin/events', { replace: true });
    },
  });

  const activeMutation = mode === 'create' ? createMutation : updateMutation;
  const selectedCategory = watch('category');

  const onSubmit = (values: EventFormValues) => {
    const ticketPrice = rupeesToPaise(values.ticketPriceInr);
    const eventDate = toUtcIsoFromLocal(values.eventDateLocal);
    if (ticketPrice === null || !eventDate) {
      return;
    }

    const common = {
      eventCode: values.eventCode.trim().toUpperCase(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      category: values.category as EventCategory,
      description: values.description?.trim() || null,
      eventDate,
      ticketPrice,
    };

    if (mode === 'create') {
      createMutation.mutate({
        ...common,
        availableSeats: Number(values.availableSeats ?? '0'),
      });
    } else if (id) {
      updateMutation.mutate({ eventId: id, payload: common });
    }
  };

  if (mode === 'edit' && eventsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="rounded-xl border border-border bg-surface p-6 space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    );
  }

  if (mode === 'edit' && !eventsQuery.isLoading && !existingEvent) {
    return (
      <div className="space-y-4">
        <Alert tone="error">Event not found in upcoming catalog.</Alert>
        <Link to="/admin/events" className="text-sm font-medium text-primary hover:underline">
          Back to Manage Events
        </Link>
      </div>
    );
  }

  const serverError =
    activeMutation.error instanceof ApiError
      ? activeMutation.error.message
      : activeMutation.error
        ? 'Unable to save event.'
        : null;

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      className="mx-auto max-w-2xl space-y-6"
    >
      <div className="space-y-2">
        <Link
          to="/admin/events"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Manage Events
        </Link>
        <h1
          className="text-3xl font-medium tracking-tight text-ink"
          style={{ fontFamily: 'var(--font-serif)' }}
        >
          {mode === 'create' ? 'Create event' : 'Edit event'}
        </h1>
      </div>

      <div className="rounded-xl border border-border bg-surface p-6 shadow-[var(--shadow-card)] space-y-5">
        {serverError && <Alert tone="error">{serverError}</Alert>}

        {mode === 'edit' && (
          <Alert tone="info">
            Available seat inventory ({existingEvent?.availableSeats} seats) is not edited here.
            Use the Add Seats action on the Manage Events page to increase capacity.
          </Alert>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
          <section className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted border-b border-border pb-2">
              Event information
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Event code"
                placeholder="CON-2026-INDIE"
                error={errors.eventCode?.message}
                {...register('eventCode')}
              />
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <CustomSelect
                    label="Category"
                    value={field.value}
                    onChange={field.onChange}
                    options={CATEGORY_OPTIONS}
                    error={errors.category?.message}
                  />
                )}
              />
            </div>

            <div className="flex items-center gap-3 rounded-lg border border-border bg-canvas p-3">
              <img
                src={getCategoryImage(selectedCategory)}
                alt={`${getCategoryLabel(selectedCategory)} cover preview`}
                width={72}
                height={44}
                className="h-11 w-18 rounded-md object-cover border border-border"
              />
              <div className="text-xs text-muted">
                <p className="font-medium text-ink">Category cover photography</p>
                <p>Automatically matched to {getCategoryLabel(selectedCategory)}.</p>
              </div>
            </div>

            <Input
              label="Event name"
              placeholder="Greenhouse Sessions"
              error={errors.name?.message}
              {...register('name')}
            />

            <div className="space-y-1.5">
              <label htmlFor="event-description" className="block text-sm font-medium text-ink">
                Description (optional)
              </label>
              <textarea
                id="event-description"
                rows={3}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary"
                placeholder="Brief overview for attendees..."
                {...register('description')}
              />
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted border-b border-border pb-2">
              Venue &amp; Schedule
            </h2>
            <Input
              label="Venue"
              placeholder="Botanical Amphitheatre, Bengaluru"
              error={errors.venue?.message}
              {...register('venue')}
            />
            <Controller
              control={control}
              name="eventDateLocal"
              render={({ field }) => (
                <DateTimePicker
                  label="Date & time"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.eventDateLocal?.message}
                />
              )}
            />
          </section>

          <section className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted border-b border-border pb-2">
              Pricing &amp; Inventory
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Ticket price (INR)"
                type="text"
                inputMode="decimal"
                placeholder="450.00"
                error={errors.ticketPriceInr?.message}
                {...register('ticketPriceInr')}
              />

              {mode === 'create' && (
                <Input
                  label="Available seats"
                  type="number"
                  min={0}
                  step={1}
                  error={errors.availableSeats?.message}
                  {...register('availableSeats')}
                />
              )}
            </div>
          </section>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Link
              to="/admin/events"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-canvas"
            >
              Cancel
            </Link>
            <Button type="submit" loading={activeMutation.isPending}>
              {mode === 'create' ? 'Create event' : 'Save changes'}
            </Button>
          </div>
        </form>
      </div>
    </motion.div>
  );
}
