import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { MemberRole } from '../../generated/prisma/enums.js';

export class CreateProjectMemberDto {
  @IsInt()
  @Min(1)
  projectId: number;

  @IsInt()
  @Min(1)
  userId: number;

  @IsOptional()
  @IsEnum(MemberRole)
  role?: MemberRole;
}
