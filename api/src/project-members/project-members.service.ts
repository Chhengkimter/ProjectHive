import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { RequestUser } from '../auth/auth.types.js';
import { ProjectAccessService } from '../auth/project-access.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectMemberDto } from './dto/create-project-member.dto.js';
import { UpdateProjectMemberDto } from './dto/update-project-member.dto.js';

@Injectable()
export class ProjectMembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async findAll(user: RequestUser, projectId?: number, userId?: number) {
    if (projectId !== undefined) {
      await this.projectAccess.assertCanViewProject(projectId, user);
      return this.prisma.projectMember.findMany({
        where: { projectId, userId },
        orderBy: { id: 'asc' },
      });
    }

    if (user.isAdmin) {
      return this.prisma.projectMember.findMany({
        where: { userId },
        orderBy: { id: 'asc' },
      });
    }

    const acceptedProjectIds = await this.projectAccess.getAcceptedProjectIds(
      user.id,
    );

    return this.prisma.projectMember.findMany({
      where: {
        AND: [
          userId !== undefined ? { userId } : {},
          {
            OR: [
              { userId: user.id },
              { projectId: { in: acceptedProjectIds } },
            ],
          },
        ],
      },
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number, user: RequestUser) {
    const member = await this.prisma.projectMember.findUnique({
      where: { id },
    });
    if (!member) {
      throw new NotFoundException(`ProjectMember ${id} not found`);
    }

    if (member.userId !== user.id) {
      await this.projectAccess.assertMember(member.projectId, user);
    }

    return member;
  }

  async create(dto: CreateProjectMemberDto, user: RequestUser) {
    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
    });
    if (!project) {
      throw new NotFoundException(`Project ${dto.projectId} not found`);
    }

    await this.projectAccess.assertLeader(dto.projectId, user);

    const targetUser = await this.prisma.user.findUnique({
      where: { id: dto.userId },
    });
    if (!targetUser) {
      throw new NotFoundException(`User ${dto.userId} not found`);
    }

    const existing = await this.prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId: dto.projectId,
          userId: dto.userId,
        },
      },
    });
    if (existing) {
      if (existing.status === 'rejected') {
        return this.prisma.projectMember.update({
          where: { id: existing.id },
          data: {
            role: dto.role ?? 'member',
            status: 'pending',
            joinedAt: null,
          },
        });
      }
      throw new ConflictException(
        `User ${dto.userId} is already in project ${dto.projectId} or has a pending invitation`,
      );
    }

    return this.prisma.projectMember.create({
      data: {
        projectId: dto.projectId,
        userId: dto.userId,
        role: dto.role ?? 'member',
        status: 'pending',
      },
    });
  }

  async update(id: number, dto: UpdateProjectMemberDto, user: RequestUser) {
    const existing = await this.prisma.projectMember.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`ProjectMember ${id} not found`);
    }

    const isSelf = existing.userId === user.id;
    const isLeader = await this.projectAccess.isLeader(existing.projectId, user);

    if (dto.status !== undefined && !isSelf && !user.isAdmin) {
      throw new ForbiddenException(
        'Only the invited user can accept or reject their invitation',
      );
    }

    if (dto.status !== undefined && existing.status !== 'pending' && !user.isAdmin) {
      throw new BadRequestException(
        'Only pending invitations can be accepted or rejected',
      );
    }

    if (dto.role !== undefined && !isLeader) {
      throw new ForbiddenException('Only a project leader can change member roles');
    }

    if (dto.status === undefined && dto.role === undefined && !isLeader && !isSelf) {
      throw new ForbiddenException(
        'You do not have permission to update this membership',
      );
    }

    const joinedAt =
      dto.status === 'accepted' && !existing.joinedAt
        ? new Date()
        : existing.joinedAt;

    return this.prisma.projectMember.update({
      where: { id },
      data: {
        status: dto.status,
        role: dto.role,
        joinedAt,
      },
    });
  }

  async remove(id: number, user: RequestUser) {
    const existing = await this.prisma.projectMember.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`ProjectMember ${id} not found`);
    }

    const isSelf = existing.userId === user.id;
    const isLeader = await this.projectAccess.isLeader(existing.projectId, user);
    if (!isSelf && !isLeader) {
      throw new ForbiddenException(
        'Only a project leader or the member themselves can remove this membership',
      );
    }

    await this.prisma.projectMember.delete({ where: { id } });
  }
}
