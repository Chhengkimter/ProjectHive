import { ForbiddenException, Injectable } from '@nestjs/common';
import type { MemberRole } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RequestUser } from './auth.types.js';

@Injectable()
export class ProjectAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async getMembership(projectId: number, userId: number) {
    return this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
    });
  }

  async isLeader(projectId: number, user: RequestUser): Promise<boolean> {
    if (user.isAdmin) return true;
    const membership = await this.getMembership(projectId, user.id);
    return membership?.status === 'accepted' && membership.role === 'leader';
  }

  async isAcceptedMember(projectId: number, user: RequestUser): Promise<boolean> {
    if (user.isAdmin) return true;
    const membership = await this.getMembership(projectId, user.id);
    return membership?.status === 'accepted';
  }

  async canViewProject(projectId: number, user: RequestUser): Promise<boolean> {
    if (user.isAdmin) return true;
    const membership = await this.getMembership(projectId, user.id);
    return membership?.status === 'accepted' || membership?.status === 'pending';
  }

  async assertRole(
    projectId: number,
    user: RequestUser,
    allowedRoles: MemberRole[],
  ): Promise<void> {
    if (user.isAdmin) return;
    const membership = await this.getMembership(projectId, user.id);
    if (
      !membership ||
      membership.status !== 'accepted' ||
      !allowedRoles.includes(membership.role)
    ) {
      throw new ForbiddenException(
        'You do not have permission to perform this action on this project',
      );
    }
  }

  async assertLeader(projectId: number, user: RequestUser): Promise<void> {
    await this.assertRole(projectId, user, ['leader']);
  }

  async assertMember(projectId: number, user: RequestUser): Promise<void> {
    await this.assertRole(projectId, user, ['leader', 'member']);
  }

  async assertCanViewProject(projectId: number, user: RequestUser): Promise<void> {
    const allowed = await this.canViewProject(projectId, user);
    if (!allowed) {
      throw new ForbiddenException('You do not have access to this project');
    }
  }

  async getAcceptedProjectIds(userId: number): Promise<number[]> {
    const memberships = await this.prisma.projectMember.findMany({
      where: { userId, status: 'accepted' },
      select: { projectId: true },
    });
    return memberships.map((m) => m.projectId);
  }
}
