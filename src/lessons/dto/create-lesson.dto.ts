import {
  IsString,
  IsInt,
  IsOptional,
  Min,
  Max,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class CreateLessonDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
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
  // Curriculum position, not an arbitrary number: cap it so a typo
  // cannot bury a lesson behind thousands of empty slots.
  @Max(10000)
  @Type(() => Number)
  order?: number;
}
