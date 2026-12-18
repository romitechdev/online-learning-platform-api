import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LessonsService } from './lessons.service';

// Avoid loading the generated Prisma client in unit tests.
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class {},
}));

describe('LessonsService', () => {
  const prisma = {
    course: {
      findUnique: jest.fn(),
    },
    lesson: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  const service = new LessonsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a lesson when the course exists, defaulting order to 0', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 3 });
    prisma.lesson.create.mockResolvedValue({ id: 10, title: 'Intro' });

    await expect(
      service.create({ title: 'Intro', content: 'Halo', courseId: 3 }),
    ).resolves.toEqual({ id: 10, title: 'Intro' });
    expect(prisma.lesson.create).toHaveBeenCalledWith({
      data: { title: 'Intro', content: 'Halo', order: 0, courseId: 3 },
    });
  });

  it('rejects creating a lesson for a course that does not exist', async () => {
    prisma.course.findUnique.mockResolvedValue(null);

    await expect(
      service.create({ title: 'Intro', content: 'Halo', courseId: 99 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.lesson.create).not.toHaveBeenCalled();
  });

  it('lists lessons of a course ordered by their order field', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 3 });
    prisma.lesson.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]);

    await expect(service.findByCourse(3)).resolves.toEqual([
      { id: 1 },
      { id: 2 },
    ]);
    expect(prisma.lesson.findMany).toHaveBeenCalledWith({
      where: { courseId: 3 },
      orderBy: { order: 'asc' },
    });
  });

  it('throws NotFoundException when listing lessons of a missing course', async () => {
    prisma.course.findUnique.mockResolvedValue(null);

    await expect(service.findByCourse(99)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.lesson.findMany).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when updating or deleting a missing lesson', async () => {
    prisma.lesson.findUnique.mockResolvedValue(null);

    await expect(service.update(99, { title: 'Baru' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.remove(99)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.lesson.update).not.toHaveBeenCalled();
    expect(prisma.lesson.delete).not.toHaveBeenCalled();
  });
});
