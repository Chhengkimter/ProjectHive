import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectMemberDto } from './dto/create-project-member.dto.js';
import { UpdateProjectMemberDto } from './dto/update-project-member.dto.js';

@Injectable()
export class ProjectMembersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(projectId?: number, userId?: number) {
    return this.prisma.projectMember.findMany({
      where: {
        projectId,
        userId,
      },
      orderBy: { id: 'asc' },
    });
  }

  async create(dto: CreateProjectMemberDto) {
    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
    });
    if (!project) {
      throw new NotFoundException(`Project ${dto.projectId} not found`);
    }

    const user = await this.prisma.user.findUnique({
      where: { id: dto.userId },
    });
    if (!user) {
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
      throw new ConflictException(`User ${dto.userId} is already in project ${dto.projectId}`);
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

  async update(id: number, dto: UpdateProjectMemberDto) {
    const existing = await this.prisma.projectMember.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`ProjectMember ${id} not found`);
    }

    const joinedAt =
      dto.status === 'accepted' && !existing.joinedAt ? new Date() : existing.joinedAt;

    return this.prisma.projectMember.update({
      where: { id },
      data: {
        status: dto.status,
        role: dto.role,
        joinedAt,
      },
    });
  }

  async remove(id: number) {
    const existing = await this.prisma.projectMember.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`ProjectMember ${id} not found`);
    }
    await this.prisma.projectMember.delete({ where: { id } });
  }
}
