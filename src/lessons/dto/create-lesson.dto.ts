import {
  IsString,
  IsInt,
  IsOptional,
  Min,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateLessonDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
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
