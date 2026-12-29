import { CoursesController } from './courses.controller';
import type { AuthenticatedRequest } from '../auth/authenticated-request';

// The controller only delegates; mock the service so no database is needed.
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class {},
}));

describe('CoursesController', () => {
  const service = {
    create: jest.fn(),
    findAll: jest.fn(),
    findMine: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  const controller = new CoursesController(service as never);
  const req = {
    user: { id: 7, email: 'romi@example.com' },
  } as AuthenticatedRequest;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('passes the signed-in user id as author when creating a course', async () => {
    service.create.mockResolvedValue({ id: 1 });

    await expect(controller.create({ title: 'NestJS' }, req)).resolves.toEqual({
      id: 1,
    });
    expect(service.create).toHaveBeenCalledWith({ title: 'NestJS' }, 7);
  });

  it('forwards the list query unchanged', async () => {
    service.findAll.mockResolvedValue([]);

    await controller.findAll({ page: 2, limit: 10, search: 'nest' });

    expect(service.findAll).toHaveBeenCalledWith({
      page: 2,
      limit: 10,
      search: 'nest',
    });
  });

  it('findMine uses the signed-in user id and forwards pagination query', async () => {
    service.findMine.mockResolvedValue([{ id: 3 }]);

    await expect(
      controller.findMine({ page: 2, limit: 10, search: 'nest' }, req),
    ).resolves.toEqual([{ id: 3 }]);
    expect(service.findMine).toHaveBeenCalledWith(7, {
      page: 2,
      limit: 10,
      search: 'nest',
    });
  });

  it('passes id, dto, and requester id on update', async () => {
    service.update.mockResolvedValue({ id: 1, title: 'Baru' });

    await controller.update(1, { title: 'Baru' }, req);

    expect(service.update).toHaveBeenCalledWith(1, { title: 'Baru' }, 7);
  });

  it('passes id and requester id on remove', async () => {
    service.remove.mockResolvedValue(undefined);

    await controller.remove(1, req);

    expect(service.remove).toHaveBeenCalledWith(1, 7);
  });
});
