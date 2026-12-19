import { Transform } from 'class-transformer';
import { IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';

export class CreateCourseDto {
  // Trim first so a whitespace-only title fails @IsNotEmpty instead of
  // being stored as-is.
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
  @IsOptional()
  @MaxLength(2000)
  description?: string;
}
