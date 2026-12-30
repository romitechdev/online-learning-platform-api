import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

interface JwtPayload {
  sub: number;
  email: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        process.env.JWT_SECRET ?? 'fallback-secret-set-JWT_SECRET-in-env',
    });
  }

  validate(payload: JwtPayload) {
    // A correctly signed token can still carry a malformed payload
    // (e.g. issued by another service sharing the secret). Reject it
    // here instead of letting a bogus user id reach the services.
    if (
      !Number.isInteger(payload.sub) ||
      payload.sub < 1 ||
      typeof payload.email !== 'string' ||
      payload.email.trim() === ''
    ) {
      throw new UnauthorizedException('Invalid token payload');
    }

    return { id: payload.sub, email: payload.email };
  }
}
