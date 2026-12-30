import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const strategy = new JwtStrategy();

  it('maps the token subject to the request user id', () => {
    expect(strategy.validate({ sub: 7, email: 'romi@example.com' })).toEqual({
      id: 7,
      email: 'romi@example.com',
    });
  });

  it('does not leak extra token claims into the request user', () => {
    const user = strategy.validate({
      sub: 7,
      email: 'romi@example.com',
      // Claims a real token may carry beyond the payload interface.
      ...({ iat: 1, exp: 2 } as object),
    });

    expect(user).toEqual({ id: 7, email: 'romi@example.com' });
    expect(user).not.toHaveProperty('sub');
    expect(user).not.toHaveProperty('exp');
  });

  it('rejects a token whose subject is not a positive integer', () => {
    for (const sub of [0, -1, 1.5, Number.NaN]) {
      expect(() =>
        strategy.validate({ sub, email: 'romi@example.com' }),
      ).toThrow(UnauthorizedException);
    }
  });

  it('rejects a token without a usable email claim', () => {
    for (const email of ['', '   ']) {
      expect(() => strategy.validate({ sub: 7, email })).toThrow(
        UnauthorizedException,
      );
    }
  });
});
