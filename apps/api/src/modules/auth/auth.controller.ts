import type { NextFunction, Request, Response } from 'express';
import type { EnvConfig } from '../../config/env.js';
import { parseWithSchema } from '../../shared/validate.js';
import { loginSchema, registerSchema } from './auth.schema.js';
import { AuthService } from './auth.service.js';
import { clearAuthCookie, setAuthCookie } from './auth.tokens.js';

export class AuthController {
  constructor(
    private readonly service: AuthService,
    private readonly env: EnvConfig,
  ) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = parseWithSchema(registerSchema, req.body);
      const result = await this.service.register(input);
      setAuthCookie(res, result.token, this.env);
      res.status(201).json({ user: result.user, token: result.token });
    } catch (err) {
      next(err);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = parseWithSchema(loginSchema, req.body);
      const result = await this.service.login(input);
      setAuthCookie(res, result.token, this.env);
      res.status(200).json({ user: result.user, token: result.token });
    } catch (err) {
      next(err);
    }
  };

  me = (req: Request, res: Response): void => {
    res.status(200).json({ user: req.user });
  };

  logout = (_req: Request, res: Response): void => {
    clearAuthCookie(res, this.env);
    res.status(200).json({ message: 'Logged out successfully' });
  };
}
