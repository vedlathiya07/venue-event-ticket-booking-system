import type { NextFunction, Request, Response } from 'express';
import { parseWithSchema } from '../../shared/validate.js';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
} from './events.schema.js';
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

  search = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const filters = parseWithSchema(searchEventsSchema, req.query);
      const events = this.service.searchUpcomingEvents(filters);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  getById = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = String(req.params.id ?? '');
      const event = this.service.getEventById(id);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  update = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = String(req.params.id ?? '');
      const input = parseWithSchema(updateEventSchema, req.body);
      const event = this.service.updateEvent(id, input);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  remove = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = String(req.params.id ?? '');
      this.service.deleteEvent(id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  addSeats = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = String(req.params.id ?? '');
      const { seats } = parseWithSchema(addSeatsSchema, req.body);
      const event = this.service.addSeats(id, seats);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };
}
