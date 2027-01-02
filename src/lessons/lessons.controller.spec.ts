import { LessonsController } from './lessons.controller';
import type { AuthenticatedRequest } from '../auth/authenticated-request';

// The controller only delegates; mock the service so no database is needed.
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class {},
}));

describe('LessonsController', () => {
  const service = {
    create: jest.fn(),
    findByCourse: jest.fn(),
    findOne: jest.fn(),
    findNext: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  const controller = new LessonsController(service as never);
  const req = {
    user: { id: 7, email: 'romi@example.com' },
  } as AuthenticatedRequest;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('passes the signed-in user id when creating a lesson', async () => {
    service.create.mockResolvedValue({ id: 1 });

    await expect(
      controller.create({ title: 'Intro', courseId: 2 }, req),
    ).resolves.toEqual({ id: 1 });
    expect(service.create).toHaveBeenCalledWith(
      { title: 'Intro', courseId: 2 },
      7,
    );
  });

  it('forwards courseId and pagination query on findByCourse', async () => {
    service.findByCourse.mockResolvedValue([]);

    await controller.findByCourse(2, { page: 1, limit: 50 });

    expect(service.findByCourse).toHaveBeenCalledWith(2, {
      page: 1,
      limit: 50,
    });
  });

  it('forwards the lesson id on findNext', async () => {
    service.findNext.mockResolvedValue({ id: 2 });

    await expect(controller.findNext(1)).resolves.toEqual({ id: 2 });
    expect(service.findNext).toHaveBeenCalledWith(1);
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
