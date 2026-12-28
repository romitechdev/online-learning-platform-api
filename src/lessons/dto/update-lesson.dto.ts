import {
  IsString,
  IsInt,
  IsOptional,
  IsNotEmpty,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class UpdateLessonDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsOptional()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsOptional()
  @IsNotEmpty()
  @MaxLength(10000)
  content?: string;

  @IsInt()
  @IsOptional()
  @Min(0)
  // Curriculum position, not an arbitrary number: cap it so a typo
  // cannot bury a lesson behind thousands of empty slots.
  @Max(10000)
  @Type(() => Number)
  order?: number;
}
