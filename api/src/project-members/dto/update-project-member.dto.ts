import { IsEnum, IsOptional } from 'class-validator';
import { InvitationStatus, MemberRole } from '../../generated/prisma/enums.js';

export class UpdateProjectMemberDto {
  @IsOptional()
  @IsEnum(InvitationStatus)
  status?: InvitationStatus;

  @IsOptional()
  @IsEnum(MemberRole)
  role?: MemberRole;
}
