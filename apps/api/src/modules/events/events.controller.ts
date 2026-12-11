import type { NextFunction, Request, Response } from 'express';
import { parseWithSchema } from '../../shared/validate.js';
import { createEventSchema } from './events.schema.js';
import { EventsService } from './events.service.js';

export class EventsController {
  constructor(private readonly service: EventsService) {}

  create = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const input = parseWithSchema(createEventSchema, req.body);
      const event = this.service.createEvent(input);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };

  listUpcoming = (_req: Request, res: Response, next: NextFunction): void => {
    try {
      const events = this.service.listUpcomingEvents();
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };
}
