import { IsString, IsInt, IsOptional, Min, IsNotEmpty } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateLessonDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  content: string;

  @IsInt()
  @Min(1)
  @Type(() => Number)
  courseId: number;

  @IsInt()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  order?: number;
}
