import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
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
      aggregate: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  const service = new LessonsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a lesson when the course exists, first lesson at order 0', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 3, authorId: 7 });
    prisma.lesson.aggregate.mockResolvedValue({ _max: { order: null } });
    prisma.lesson.create.mockResolvedValue({ id: 10, title: 'Intro' });

    await expect(
      service.create({ title: 'Intro', content: 'Halo', courseId: 3 }, 7),
    ).resolves.toEqual({ id: 10, title: 'Intro' });
    expect(prisma.lesson.create).toHaveBeenCalledWith({
      data: { title: 'Intro', content: 'Halo', order: 0, courseId: 3 },
    });
  });

  it('appends a new lesson after the last one when order is omitted', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 3, authorId: 7 });
    prisma.lesson.aggregate.mockResolvedValue({ _max: { order: 3 } });
    prisma.lesson.create.mockResolvedValue({ id: 11, title: 'Lanjutan' });

    await service.create(
      { title: 'Lanjutan', content: 'Isi', courseId: 3 },
      7,
    );

    expect(prisma.lesson.aggregate).toHaveBeenCalledWith({
      where: { courseId: 3 },
      _max: { order: true },
    });
    expect(prisma.lesson.create).toHaveBeenCalledWith({
      data: { title: 'Lanjutan', content: 'Isi', order: 4, courseId: 3 },
    });
  });

  it('keeps an explicit order without looking up the last lesson', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 3, authorId: 7 });
    prisma.lesson.create.mockResolvedValue({ id: 12, title: 'Sisipan' });

    await service.create(
      { title: 'Sisipan', content: 'Isi', courseId: 3, order: 1 },
      7,
    );

    expect(prisma.lesson.aggregate).not.toHaveBeenCalled();
    expect(prisma.lesson.create).toHaveBeenCalledWith({
      data: { title: 'Sisipan', content: 'Isi', order: 1, courseId: 3 },
    });
  });

  it('rejects creating a lesson for a course that does not exist', async () => {
    prisma.course.findUnique.mockResolvedValue(null);

    await expect(
      service.create({ title: 'Intro', content: 'Halo', courseId: 99 }, 7),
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
      skip: 0,
      take: 50,
    });
  });

  it('paginates lessons of a course', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 3 });
    prisma.lesson.findMany.mockResolvedValue([{ id: 11 }]);

    await expect(
      service.findByCourse(3, { page: 2, limit: 10 }),
    ).resolves.toEqual([{ id: 11 }]);
    expect(prisma.lesson.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10 }),
    );
  });

  it('searches lessons by title or content within the course', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 3 });
    prisma.lesson.findMany.mockResolvedValue([{ id: 1, title: 'Intro' }]);

    await expect(
      service.findByCourse(3, { page: 1, limit: 50, search: ' intro ' }),
    ).resolves.toEqual([{ id: 1, title: 'Intro' }]);
    expect(prisma.lesson.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          courseId: 3,
          OR: [
            { title: { contains: 'intro', mode: 'insensitive' } },
            { content: { contains: 'intro', mode: 'insensitive' } },
          ],
        },
      }),
    );
  });

  it.each([
    ['newest', { createdAt: 'desc' }],
    ['oldest', { createdAt: 'asc' }],
    ['title', { title: 'asc' }],
    ['title-desc', { title: 'desc' }],
    ['order', { order: 'asc' }],
  ] as const)('sorts lessons by %s when requested', async (sort, orderBy) => {
    prisma.course.findUnique.mockResolvedValue({ id: 3 });
    prisma.lesson.findMany.mockResolvedValue([]);

    await service.findByCourse(3, { page: 1, limit: 50, sort });

    expect(prisma.lesson.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy }),
    );
  });

  it('findNext returns the following lesson in the same course', async () => {
    prisma.lesson.findUnique.mockResolvedValue({
      id: 10,
      courseId: 3,
      order: 1,
    });
    prisma.lesson.findFirst.mockResolvedValue({ id: 11, order: 2 });

    await expect(service.findNext(10)).resolves.toEqual({ id: 11, order: 2 });
    expect(prisma.lesson.findFirst).toHaveBeenCalledWith({
      where: {
        courseId: 3,
        OR: [{ order: { gt: 1 } }, { order: 1, id: { gt: 10 } }],
      },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
  });

  it('findNext returns null for the last lesson of a course', async () => {
    prisma.lesson.findUnique.mockResolvedValue({
      id: 11,
      courseId: 3,
      order: 2,
    });
    prisma.lesson.findFirst.mockResolvedValue(null);

    await expect(service.findNext(11)).resolves.toBeNull();
  });

  it('findNext throws NotFoundException for a missing lesson', async () => {
    prisma.lesson.findUnique.mockResolvedValue(null);

    await expect(service.findNext(99)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.lesson.findFirst).not.toHaveBeenCalled();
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

    await expect(
      service.update(99, { title: 'Baru' }, 7),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(99, 7)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.lesson.update).not.toHaveBeenCalled();
    expect(prisma.lesson.delete).not.toHaveBeenCalled();
  });

  it('rejects an empty lesson update instead of silently succeeding', async () => {
    prisma.lesson.findUnique.mockResolvedValue({
      id: 10,
      course: { authorId: 7 },
    });

    await expect(service.update(10, {}, 7)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      service.update(10, { title: undefined }, 7),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.lesson.update).not.toHaveBeenCalled();
  });

  it('rejects lesson changes from someone who is not the course author', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 3, authorId: 7 });
    prisma.lesson.findUnique.mockResolvedValue({
      id: 10,
      course: { authorId: 7 },
    });

    await expect(
      service.create({ title: 'Intro', content: 'Halo', courseId: 3 }, 8),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.update(10, { title: 'Baru' }, 8),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.remove(10, 8)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.lesson.create).not.toHaveBeenCalled();
    expect(prisma.lesson.update).not.toHaveBeenCalled();
    expect(prisma.lesson.delete).not.toHaveBeenCalled();
  });
});
