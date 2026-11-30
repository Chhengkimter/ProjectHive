import { IsDateString, IsEnum, IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { TaskStatus } from '../../generated/prisma/enums.js';

export class CreateTaskDto {
  @IsInt()
  @Min(1)
  milestoneId: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  assignedToId?: number;

  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsDateString()
  deadline: string;

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;
}
