import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ListCoursesDto {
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
  limit: number = 20;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(200)
  search?: string;

  // Only courses by this author, e.g. ?authorId=7
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  authorId?: number;

  // Only courses that already have lessons (?hasLessons=true), or only
  // empty ones still being drafted (?hasLessons=false).
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  hasLessons?: boolean;

  // newest (default) | oldest | title (A-Z) | title-desc (Z-A)
  @IsOptional()
  @IsIn(['newest', 'oldest', 'title', 'title-desc'])
  sort?: 'newest' | 'oldest' | 'title' | 'title-desc' = 'newest';
}
