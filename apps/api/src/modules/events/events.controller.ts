import type { NextFunction, Request, Response } from 'express';
import { EventsService, type CreateEventInput } from './events.service.js';

export class EventsController {
  constructor(private readonly service: EventsService) {}

  create = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const event = this.service.createEvent(req.body as CreateEventInput);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };
}
