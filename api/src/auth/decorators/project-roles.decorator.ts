import { SetMetadata } from '@nestjs/common';
import type { MemberRole } from '../../generated/prisma/enums.js';

export const PROJECT_ROLES_KEY = 'projectRoles';
export const ProjectRoles = (...roles: MemberRole[]) =>
  SetMetadata(PROJECT_ROLES_KEY, roles);
