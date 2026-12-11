import { z } from 'zod';
import { EVENT_CATEGORIES, type EventCategory } from './events.types.js';

const categorySet = new Set<string>(EVENT_CATEGORIES);

const categorySchema = z
  .string({
    required_error: 'Category is required',
    invalid_type_error: 'Category must be a string',
  })
  .trim()
  .transform((val) => val.toUpperCase())
  .refine((val): val is EventCategory => categorySet.has(val), {
    message: `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
  });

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
