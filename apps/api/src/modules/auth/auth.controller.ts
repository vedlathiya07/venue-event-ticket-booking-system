import type { NextFunction, Request, Response } from 'express';
import type { EnvConfig } from '../../config/env.js';
import { AuthService } from './auth.service.js';
import { setAuthCookie } from './auth.tokens.js';

export class AuthController {
  constructor(
    private readonly service: AuthService,
    private readonly env: EnvConfig,
  ) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name, email, password } = req.body as {
        name: string;
        email: string;
        password: string;
      };
      const result = await this.service.register({ name, email, password });
      setAuthCookie(res, result.token, this.env);
      res.status(201).json({ user: result.user });
    } catch (err) {
      next(err);
    }
  };
}
