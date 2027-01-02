import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { ListLessonsDto } from './dto/list-lessons.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';

@Injectable()
export class LessonsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateLessonDto, requesterId: number) {
    const courseExists = await this.prisma.course.findUnique({
      where: { id: dto.courseId },
    });

    if (!courseExists) {
      throw new BadRequestException(
        `Course with id ${dto.courseId} does not exist`,
      );
    }

    // Only the course author may add lessons to their course.
    if (courseExists.authorId !== requesterId) {
      throw new ForbiddenException(
        'You do not have permission to add lessons to this course',
      );
    }

    // Without an explicit order, append after the current last lesson
    // instead of piling every new lesson up at order 0. The first
    // lesson of a course still starts at 0.
    let order = dto.order;
    if (order === undefined) {
      const last = await this.prisma.lesson.aggregate({
        where: { courseId: dto.courseId },
        _max: { order: true },
      });
      order = (last._max.order ?? -1) + 1;
    }

    return this.prisma.lesson.create({
      data: {
        title: dto.title,
        content: dto.content,
        order,
        courseId: dto.courseId,
      },
    });
  }

  async findByCourse(
    courseId: number,
    query: ListLessonsDto = new ListLessonsDto(),
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new NotFoundException(`Course with id ${courseId} not found`);
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const search = query.search?.trim();
    const orderBy =
      query.sort === 'newest'
        ? { createdAt: 'desc' as const }
        : query.sort === 'oldest'
          ? { createdAt: 'asc' as const }
          : query.sort === 'title'
            ? { title: 'asc' as const }
            : query.sort === 'title-desc'
              ? { title: 'desc' as const }
              : { order: 'asc' as const };

    return this.prisma.lesson.findMany({
      where: {
        courseId,
        // Search matches the content too, so a lesson is findable by a
        // term it teaches even when the keyword is not in its title.
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' as const } },
                {
                  content: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
              ],
            }
          : {}),
      },
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  /**
   * The lesson after this one in the same course (curriculum order,
   * id as tie-breaker for equal orders), or null when this is the
   * last lesson, so a client can render a "next lesson" button
   * without downloading the whole course outline.
   */
  async findNext(id: number) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id } });

    if (!lesson) throw new NotFoundException('Lesson not found');

    return this.prisma.lesson.findFirst({
      where: {
        courseId: lesson.courseId,
        OR: [
          { order: { gt: lesson.order } },
          { order: lesson.order, id: { gt: id } },
        ],
      },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
  }

  async findOne(id: number) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id } });

    if (!lesson) throw new NotFoundException('Lesson not found');

    return lesson;
  }

  async update(id: number, dto: UpdateLessonDto, requesterId: number) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: { course: { select: { authorId: true } } },
    });

    if (!lesson) throw new NotFoundException('Lesson not found');

    if (lesson.course.authorId !== requesterId) {
      throw new ForbiddenException(
        'You do not have permission to edit this lesson',
      );
    }

    // Same rule as PATCH /courses/:id: an empty update must not look
    // like a saved edit when the client mistyped every field name.
    const data = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    if (Object.keys(data).length === 0) {
      throw new BadRequestException(
        'Provide at least one field to update (title, content, or order)',
      );
    }

    return this.prisma.lesson.update({
      where: { id },
      data,
    });
  }

  async remove(id: number, requesterId: number) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: { course: { select: { authorId: true } } },
    });

    if (!lesson) throw new NotFoundException('Lesson not found');

    if (lesson.course.authorId !== requesterId) {
      throw new ForbiddenException(
        'You do not have permission to delete this lesson',
      );
    }

    await this.prisma.lesson.delete({ where: { id } });
  }
}
