import { z } from 'zod';
import { EVENT_CATEGORIES } from './events.types.js';

const categorySchema = z
  .string({
    required_error: 'Category is required',
    invalid_type_error: 'Category must be a string',
  })
  .trim()
  .transform((val) => val.toUpperCase())
  .pipe(
    z.enum(EVENT_CATEGORIES, {
      errorMap: () => ({
        message: `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
      }),
    }),
  );

const utcIsoDateSchema = z
  .string({
    required_error: 'Event date is required',
    invalid_type_error: 'Event date must be an ISO-8601 string',
  })
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)) && /\d{4}-\d{2}-\d{2}T/.test(val), {
    message: 'Event date must be a valid ISO-8601 date-time string',
  })
  .transform((val) => new Date(val).toISOString());

const nonNegativeSafeInt = (label: string) =>
  z
    .number({
      required_error: `${label} is required`,
      invalid_type_error: `${label} must be an integer`,
    })
    .int(`${label} must be a whole number`)
    .min(0, `${label} cannot be negative`)
    .max(Number.MAX_SAFE_INTEGER, `${label} exceeds safe integer limit`);

export const createEventSchema = z.object({
  eventCode: z
    .string({
      required_error: 'Event code is required',
      invalid_type_error: 'Event code must be a string',
    })
    .trim()
    .min(1, 'Event code is required')
    .max(64, 'Event code must be at most 64 characters')
    .transform((val) => val.toUpperCase()),
  name: z
    .string({
      required_error: 'Event name is required',
      invalid_type_error: 'Event name must be a string',
    })
    .trim()
    .min(1, 'Event name is required')
    .max(150, 'Event name must be at most 150 characters'),
  venue: z
    .string({
      required_error: 'Venue is required',
      invalid_type_error: 'Venue must be a string',
    })
    .trim()
    .min(1, 'Venue is required')
    .max(200, 'Venue must be at most 200 characters'),
  category: categorySchema,
  description: z
    .string({ invalid_type_error: 'Description must be a string' })
    .trim()
    .max(1000, 'Description must be at most 1000 characters')
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  eventDate: utcIsoDateSchema,
  ticketPrice: nonNegativeSafeInt('Ticket price'),
  availableSeats: nonNegativeSafeInt('Available seats'),
});

const optionalQueryString = z
  .string()
  .trim()
  .transform((val) => (val.length > 0 ? val : undefined))
  .optional();

const optionalQueryInt = (label: string) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? undefined : Number(val)))
    .pipe(
      z
        .number({ invalid_type_error: `${label} must be an integer` })
        .int(`${label} must be a whole number`)
        .min(0, `${label} cannot be negative`)
        .max(Number.MAX_SAFE_INTEGER, `${label} exceeds safe integer limit`)
        .optional(),
    );

export const searchEventsSchema = z
  .object({
    name: optionalQueryString,
    venue: optionalQueryString,
    category: z
      .string()
      .trim()
      .transform((val) => (val.length > 0 ? val.toUpperCase() : undefined))
      .pipe(
        z
          .enum(EVENT_CATEGORIES, {
            errorMap: () => ({
              message: `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
            }),
          })
          .optional(),
      )
      .optional(),
    startDate: utcIsoDateSchema.optional(),
    endDate: utcIsoDateSchema.optional(),
    minPrice: optionalQueryInt('minPrice'),
    maxPrice: optionalQueryInt('maxPrice'),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate cannot be after endDate',
      });
    }
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot be greater than maxPrice',
      });
    }
  });

export type SearchEventsFilters = z.infer<typeof searchEventsSchema>;

export const updateEventSchema = createEventSchema.omit({ availableSeats: true });
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const addSeatsSchema = z.object({
  seats: z
    .number({
      required_error: 'Seats quantity is required',
      invalid_type_error: 'Seats must be an integer',
    })
    .int('Seats must be a whole number')
    .min(1, 'Seats must be at least 1')
    .max(Number.MAX_SAFE_INTEGER, 'Seats exceeds safe integer limit'),
});

export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
