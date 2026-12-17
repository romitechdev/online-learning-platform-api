import { IsString, IsInt, IsOptional, Min, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateLessonDto {
  @IsString()
  @IsOptional()
  @MaxLength(200)
  title?: string;

  @IsString()
  @IsOptional()
  @MaxLength(10000)
  content?: string;

  @IsInt()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  order?: number;
}
