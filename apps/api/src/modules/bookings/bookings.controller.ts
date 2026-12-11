import type { NextFunction, Request, Response } from 'express';
import { unauthorized } from '../../shared/errors.js';
import { parseWithSchema } from '../../shared/validate.js';
import { bookTicketsSchema } from './bookings.schema.js';
import { BookingsService } from './bookings.service.js';

export class BookingsController {
  constructor(private readonly service: BookingsService) {}

  book = (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw unauthorized('Authentication required');
      }
      const eventId = String(req.params.id ?? '');
      const { tickets } = parseWithSchema(bookTicketsSchema, req.body);
      const booking = this.service.bookTickets({
        userId: req.user.id,
        eventId,
        tickets,
      });
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  };

  listMine = (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw unauthorized('Authentication required');
      }
      const bookings = this.service.listUserBookings(req.user.id);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  };

  cancel = (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw unauthorized('Authentication required');
      }
      const bookingId = String(req.params.id ?? '');
      const result = this.service.cancelBooking({
        bookingId,
        userId: req.user.id,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
