import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'Ticket quantity is required',
      invalid_type_error: 'Tickets must be an integer',
    })
    .int('Tickets must be a whole number')
    .min(1, 'Tickets must be at least 1')
    .max(Number.MAX_SAFE_INTEGER, 'Tickets exceeds safe integer limit'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
