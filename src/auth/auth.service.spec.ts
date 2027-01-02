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
      update: jest.fn(),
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

  it('maps a unique-constraint race on signup to ConflictException', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    mockedBcrypt.hash.mockResolvedValue('hashed-password' as never);
    prisma.user.create.mockRejectedValue(
      Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }),
    );

    await expect(
      service.signup({
        email: 'romi@example.com',
        name: 'Romi',
        password: 'secret123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(jwtService.sign).not.toHaveBeenCalled();
  });

  it('rethrows unexpected signup errors instead of masking them', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    mockedBcrypt.hash.mockResolvedValue('hashed-password' as never);
    prisma.user.create.mockRejectedValue(new Error('database unavailable'));

    await expect(
      service.signup({
        email: 'romi@example.com',
        name: 'Romi',
        password: 'secret123',
      }),
    ).rejects.toThrow('database unavailable');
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

  it('rejects login for an unknown email after a dummy password compare', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    // Even a compare that somehow matched must not log anyone in.
    mockedBcrypt.compare.mockResolvedValue(true as never);

    await expect(
      service.login({ email: 'nobody@example.com', password: 'secret123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    // Timing parity with a wrong-password attempt: bcrypt still runs,
    // against a dummy hash instead of a real account's.
    expect(mockedBcrypt.compare).toHaveBeenCalledWith(
      'secret123',
      expect.stringMatching(/^\$2b\$10\$/),
    );
    expect(jwtService.sign).not.toHaveBeenCalled();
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
  it('returns the profile without the password hash', async () => {
    const profile = {
      id: 3,
      email: 'romi@example.com',
      name: 'Romi',
      createdAt: new Date('2026-12-01T00:00:00.000Z'),
    };
    prisma.user.findUnique.mockResolvedValue(profile);

    await expect(service.getProfile(3)).resolves.toEqual(profile);
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 3 },
      select: { id: true, email: true, name: true, createdAt: true },
    });
  });

  it('updates the display name and returns the profile without password', async () => {
    const profile = {
      id: 3,
      email: 'romi@example.com',
      name: 'Romi Baru',
      createdAt: new Date('2026-12-01T00:00:00.000Z'),
    };
    prisma.user.update.mockResolvedValue(profile);

    await expect(
      service.updateProfile(3, { name: 'Romi Baru' }),
    ).resolves.toEqual(profile);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 3 },
      data: { name: 'Romi Baru' },
      select: { id: true, email: true, name: true, createdAt: true },
    });
  });

  it('rejects a profile update when the account no longer exists', async () => {
    prisma.user.update.mockRejectedValue(
      Object.assign(new Error('Record not found'), { code: 'P2025' }),
    );

    await expect(
      service.updateProfile(99, { name: 'Baru' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a profile request when the account no longer exists', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.getProfile(99)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
