import { Transform } from 'class-transformer';
import { IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';

export class UpdateCourseDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsOptional()
  // A provided title may not be blanked out with spaces.
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string;
}
