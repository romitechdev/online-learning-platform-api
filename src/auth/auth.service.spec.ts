import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

// Avoid loading the generated Prisma client in unit tests.
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class {},
}));

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

const mockedBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;

describe('AuthService', () => {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };
  const jwtService = { sign: jest.fn() };

  const service = new AuthService(prisma as never, jwtService as never);

  beforeEach(() => {
    jest.clearAllMocks();
    jwtService.sign.mockReturnValue('signed-token');
  });

  it('hashes the password and returns a token on signup', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    mockedBcrypt.hash.mockResolvedValue('hashed-password' as never);
    prisma.user.create.mockResolvedValue({
      id: 3,
      email: 'romi@example.com',
      name: 'Romi',
    });

    await expect(
      service.signup({
        email: 'romi@example.com',
        name: 'Romi',
        password: 'secret123',
      }),
    ).resolves.toEqual({ accessToken: 'signed-token' });

    expect(mockedBcrypt.hash).toHaveBeenCalledWith('secret123', 10);
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        email: 'romi@example.com',
        name: 'Romi',
        password: 'hashed-password',
      },
    });
    expect(jwtService.sign).toHaveBeenCalledWith({
      sub: 3,
      email: 'romi@example.com',
    });
  });

  it('rejects signup when the email is already registered', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1 });

    await expect(
      service.signup({
        email: 'romi@example.com',
        name: 'Romi',
        password: 'secret123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('returns a token when login credentials match', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 3,
      email: 'romi@example.com',
      password: 'hashed-password',
    });
    mockedBcrypt.compare.mockResolvedValue(true as never);

    await expect(
      service.login({ email: 'romi@example.com', password: 'secret123' }),
    ).resolves.toEqual({ accessToken: 'signed-token' });
    expect(mockedBcrypt.compare).toHaveBeenCalledWith(
      'secret123',
      'hashed-password',
    );
  });

  it('rejects login for an unknown email without comparing passwords', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.login({ email: 'nobody@example.com', password: 'secret123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(mockedBcrypt.compare).not.toHaveBeenCalled();
  });

  it('rejects login when the password does not match', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 3,
      email: 'romi@example.com',
      password: 'hashed-password',
    });
    mockedBcrypt.compare.mockResolvedValue(false as never);

    await expect(
      service.login({ email: 'romi@example.com', password: 'wrong-pass' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwtService.sign).not.toHaveBeenCalled();
  });
});
