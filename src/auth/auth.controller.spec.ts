import { AuthController } from './auth.controller';
import type { AuthenticatedRequest } from './authenticated-request';

// The controller only delegates; mock the service so no database is needed.
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class {},
}));

describe('AuthController', () => {
  const service = {
    signup: jest.fn(),
    login: jest.fn(),
    getProfile: jest.fn(),
    updateProfile: jest.fn(),
  };
  const controller = new AuthController(service as never);
  const req = {
    user: { id: 7, email: 'romi@example.com' },
  } as AuthenticatedRequest;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('forwards the signup dto unchanged', async () => {
    const dto = {
      email: 'romi@example.com',
      name: 'Romi',
      password: 'Password123',
    };
    service.signup.mockResolvedValue({ accessToken: 'token-signup' });

    await expect(controller.signup(dto)).resolves.toEqual({
      accessToken: 'token-signup',
    });
    expect(service.signup).toHaveBeenCalledWith(dto);
  });

  it('forwards the login dto unchanged', async () => {
    const dto = { email: 'romi@example.com', password: 'Password123' };
    service.login.mockResolvedValue({ accessToken: 'token-login' });

    await expect(controller.login(dto)).resolves.toEqual({
      accessToken: 'token-login',
    });
    expect(service.login).toHaveBeenCalledWith(dto);
  });

  it('updateProfile uses the signed-in user id from the token', async () => {
    service.updateProfile.mockResolvedValue({ id: 7, name: 'Baru' });

    await expect(controller.updateProfile({ name: 'Baru' }, req)).resolves.toEqual({
      id: 7,
      name: 'Baru',
    });
    expect(service.updateProfile).toHaveBeenCalledWith(7, { name: 'Baru' });
  });

  it('getProfile uses the signed-in user id from the token', async () => {
    service.getProfile.mockResolvedValue({ id: 7, email: 'romi@example.com' });

    await expect(controller.getProfile(req)).resolves.toEqual({
      id: 7,
      email: 'romi@example.com',
    });
    expect(service.getProfile).toHaveBeenCalledWith(7);
  });
});
