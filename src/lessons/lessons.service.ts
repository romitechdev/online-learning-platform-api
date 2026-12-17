import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';

@Injectable()
export class LessonsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateLessonDto) {
    const courseExists = await this.prisma.course.findUnique({
      where: { id: dto.courseId },
    });

    if (!courseExists) {
      throw new BadRequestException(
        `Course with id ${dto.courseId} does not exist`,
      );
    }

    return this.prisma.lesson.create({
      data: {
        title: dto.title,
        content: dto.content,
        order: dto.order ?? 0,
        courseId: dto.courseId,
      },
    });
  }

  async findByCourse(courseId: number) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new NotFoundException(`Course with id ${courseId} not found`);
    }

    return this.prisma.lesson.findMany({
      where: { courseId },
      orderBy: { order: 'asc' },
    });
  }

  async findOne(id: number) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id } });

    if (!lesson) throw new NotFoundException('Lesson not found');

    return lesson;
  }

  async update(id: number, dto: UpdateLessonDto) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id } });

    if (!lesson) throw new NotFoundException('Lesson not found');

    return this.prisma.lesson.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: number) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id } });

    if (!lesson) throw new NotFoundException('Lesson not found');

    await this.prisma.lesson.delete({ where: { id } });
  }
}
