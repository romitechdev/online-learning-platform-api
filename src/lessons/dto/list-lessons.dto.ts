import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

// Query params for GET /lessons/course/:courseId, e.g. ?page=2&limit=10&search=intro
export class ListLessonsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 50;

  // Case-insensitive title/content search within the course, e.g. ?search=intro
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(200)
  search?: string;

  // order (default, curriculum order) | newest | oldest | title (A-Z) | title-desc (Z-A)
  @IsOptional()
  @IsIn(['order', 'newest', 'oldest', 'title', 'title-desc'])
  sort?: 'order' | 'newest' | 'oldest' | 'title' | 'title-desc' = 'order';
}
