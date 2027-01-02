import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CoursesService } from './courses.service';

// Avoid loading the generated Prisma client in unit tests.
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class {},
}));

describe('CoursesService', () => {
  const prisma = {
    course: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  const service = new CoursesService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a course owned by the author', async () => {
    prisma.course.create.mockResolvedValue({ id: 1, title: 'NestJS' });

    await expect(service.create({ title: 'NestJS' }, 7)).resolves.toEqual({
      id: 1,
      title: 'NestJS',
    });
    expect(prisma.course.create).toHaveBeenCalledWith({
      data: { title: 'NestJS', description: undefined, authorId: 7 },
    });
  });

  it('paginates and searches courses by title, description, or author name', async () => {
    prisma.course.findMany.mockResolvedValue([{ id: 5 }]);

    await expect(
      service.findAll({ page: 2, limit: 10, search: ' nest ' }),
    ).resolves.toEqual([{ id: 5 }]);
    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { title: { contains: 'nest', mode: 'insensitive' } },
            { description: { contains: 'nest', mode: 'insensitive' } },
            {
              author: {
                name: { contains: 'nest', mode: 'insensitive' },
              },
            },
          ],
        },
        skip: 10,
        take: 10,
      }),
    );
  });

  it('sorts courses by title when sort=title', async () => {
    prisma.course.findMany.mockResolvedValue([]);

    await service.findAll({ page: 1, limit: 20, sort: 'title' });

    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { title: 'asc' } }),
    );
  });

  it('sorts courses by title Z-A when sort=title-desc', async () => {
    prisma.course.findMany.mockResolvedValue([]);

    await service.findAll({ page: 1, limit: 20, sort: 'title-desc' });

    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { title: 'desc' } }),
    );
  });

  it('defaults to newest first when no sort is given', async () => {
    prisma.course.findMany.mockResolvedValue([]);

    await service.findAll({ page: 1, limit: 20 });

    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { createdAt: 'desc' } }),
    );
  });

  it('filters courses by authorId combined with search', async () => {
    prisma.course.findMany.mockResolvedValue([]);

    await service.findAll({ page: 1, limit: 20, authorId: 7, search: 'nest' });

    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { title: { contains: 'nest', mode: 'insensitive' } },
            { description: { contains: 'nest', mode: 'insensitive' } },
            {
              author: {
                name: { contains: 'nest', mode: 'insensitive' },
              },
            },
          ],
          authorId: 7,
        },
      }),
    );
  });

  it.each([
    [true, { some: {} }],
    [false, { none: {} }],
  ])('filters courses by hasLessons=%s', async (hasLessons, lessons) => {
    prisma.course.findMany.mockResolvedValue([]);

    await service.findAll({ page: 1, limit: 20, hasLessons });

    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { lessons } }),
    );
  });

  it('includes the lesson count when listing courses', async () => {
    prisma.course.findMany.mockResolvedValue([
      { id: 5, _count: { lessons: 3 } },
    ]);

    await expect(service.findAll({ page: 1, limit: 20 })).resolves.toEqual([
      { id: 5, _count: { lessons: 3 } },
    ]);
    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          author: { select: { id: true, name: true, email: true } },
          _count: { select: { lessons: true } },
        },
      }),
    );
  });

  it('findOne returns author without password, ordered lessons, and lesson count', async () => {
    const course = {
      id: 5,
      author: { id: 7, name: 'Romi', email: 'romi@example.com' },
      lessons: [{ id: 1, order: 0 }],
      _count: { lessons: 1 },
    };
    prisma.course.findUnique.mockResolvedValue(course);

    await expect(service.findOne(5)).resolves.toEqual(course);
    expect(prisma.course.findUnique).toHaveBeenCalledWith({
      where: { id: 5 },
      include: {
        author: { select: { id: true, name: true, email: true } },
        lessons: { orderBy: { order: 'asc' } },
        _count: { select: { lessons: true } },
      },
    });
  });

  it('throws NotFoundException when the course does not exist', async () => {
    prisma.course.findUnique.mockResolvedValue(null);

    await expect(service.findOne(99)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects updates from someone who is not the author', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 1, authorId: 7 });

    await expect(
      service.update(1, { title: 'Baru' }, 8),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.course.update).not.toHaveBeenCalled();
  });

  it('rejects an empty course update instead of silently succeeding', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 1, authorId: 7 });

    await expect(service.update(1, {}, 7)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      service.update(1, { title: undefined }, 7),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.course.update).not.toHaveBeenCalled();
  });

  it('rejects deletes from someone who is not the author', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 1, authorId: 7 });

    await expect(service.remove(1, 8)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.course.delete).not.toHaveBeenCalled();
  });

  it('findMine only returns courses owned by the author, newest first', async () => {
    prisma.course.findMany.mockResolvedValue([{ id: 3, authorId: 7 }]);

    await expect(service.findMine(7)).resolves.toEqual([
      { id: 3, authorId: 7 },
    ]);
    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { authorId: 7 },
        orderBy: { createdAt: 'desc' },
      }),
    );
  });
  it('findMine paginates/searches but ignores a query authorId', async () => {
    prisma.course.findMany.mockResolvedValue([]);

    await service.findMine(7, {
      page: 2,
      limit: 5,
      search: 'nest',
      authorId: 999,
      sort: 'title',
    });

    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { title: { contains: 'nest', mode: 'insensitive' } },
            { description: { contains: 'nest', mode: 'insensitive' } },
            {
              author: {
                name: { contains: 'nest', mode: 'insensitive' },
              },
            },
          ],
          authorId: 7,
        },
        orderBy: { title: 'asc' },
        skip: 5,
        take: 5,
      }),
    );
  });

});
