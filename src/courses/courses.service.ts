import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { ListCoursesDto } from './dto/list-courses.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

@Injectable()
export class CoursesService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateCourseDto, authorId: number) {
    const newCourse = await this.prisma.course.create({
      data: {
        title: dto.title,
        description: dto.description,
        authorId,
      },
    });

    return newCourse;
  }

  findAll(query: ListCoursesDto = new ListCoursesDto()) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const orderBy =
      query.sort === 'oldest'
        ? { createdAt: 'asc' as const }
        : query.sort === 'title'
          ? { title: 'asc' as const }
          : query.sort === 'title-desc'
            ? { title: 'desc' as const }
            : { createdAt: 'desc' as const };

    const where = {
      // Search matches the description and the author's name too, so a
      // course is findable by what it covers or who teaches it, even
      // when the keyword is not in its title.
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' as const } },
              {
                description: {
                  contains: search,
                  mode: 'insensitive' as const,
                },
              },
              {
                author: {
                  name: { contains: search, mode: 'insensitive' as const },
                },
              },
            ],
          }
        : {}),
      ...(query.authorId ? { authorId: query.authorId } : {}),
      ...(query.hasLessons !== undefined
        ? {
            lessons: query.hasLessons
              ? { some: {} }
              : { none: {} },
          }
        : {}),
    };

    return this.prisma.course.findMany({
      where: Object.keys(where).length ? where : undefined,
      include: {
        author: { select: { id: true, name: true, email: true } },
        // Lesson count for course cards, without loading every lesson.
        _count: { select: { lessons: true } },
      },
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  /**
   * Courses owned by the signed-in author. Pagination, search, and sort
   * work like GET /courses, but authorId always comes from the token:
   * a query authorId can never widen the result to someone else's.
   */
  findMine(authorId: number, query: ListCoursesDto = new ListCoursesDto()) {
    return this.findAll(
      Object.assign(new ListCoursesDto(), query, { authorId }),
    );
  }

  async findOne(id: number) {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, name: true, email: true } },
        lessons: { orderBy: { order: 'asc' } },
        // Same lesson count shape as the list endpoint, so clients can
        // render a detail header without counting the lessons array.
        _count: { select: { lessons: true } },
      },
    });

    if (!course) throw new NotFoundException('Course not found');

    return course;
  }

  async update(id: number, dto: UpdateCourseDto, requesterId: number) {
    const course = await this.prisma.course.findUnique({ where: { id } });

    if (!course) throw new NotFoundException('Course not found');

    // only the author can edit their own course
    if (course.authorId !== requesterId) {
      throw new ForbiddenException(
        'You do not have permission to edit this course',
      );
    }

    // An empty PATCH would silently succeed without changing anything;
    // tell the client instead so a mistyped field name is not mistaken
    // for a saved edit.
    const data = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    if (Object.keys(data).length === 0) {
      throw new BadRequestException(
        'Provide at least one field to update (title or description)',
      );
    }

    return this.prisma.course.update({
      where: { id },
      data,
    });
  }

  async remove(id: number, requesterId: number) {
    const course = await this.prisma.course.findUnique({ where: { id } });

    if (!course) throw new NotFoundException('Course not found');

    if (course.authorId !== requesterId) {
      throw new ForbiddenException(
        'You do not have permission to delete this course',
      );
    }

    await this.prisma.course.delete({ where: { id } });
  }
}
