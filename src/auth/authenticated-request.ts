import type { Request } from 'express';

/** Request after JwtAuthGuard has attached the validated user. */
export interface AuthenticatedRequest extends Request {
  user: {
    id: number;
    email: string;
  };
}
