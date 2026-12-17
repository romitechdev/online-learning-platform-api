import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CoursesModule } from './courses/courses.module';
import { LessonsModule } from './lessons/lessons.module';
import { HealthController } from './health.controller';

@Module({
  imports: [PrismaModule, AuthModule, CoursesModule, LessonsModule],
  controllers: [HealthController],
})
export class AppModule {}
