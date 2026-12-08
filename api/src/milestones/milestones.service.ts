import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { RequestUser } from '../auth/auth.types.js';
import { ProjectAccessService } from '../auth/project-access.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMilestoneDto } from './dto/create-milestone.dto.js';
import { UpdateMilestoneDto } from './dto/update-milestone.dto.js';

@Injectable()
export class MilestonesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async findAll(user: RequestUser, projectId?: number) {
    if (projectId !== undefined) {
      await this.projectAccess.assertCanViewProject(projectId, user);
      return this.prisma.milestone.findMany({
        where: { projectId },
        orderBy: { id: 'asc' },
      });
    }

    if (user.isAdmin) {
      return this.prisma.milestone.findMany({ orderBy: { id: 'asc' } });
    }

    const projectIds = await this.projectAccess.getAcceptedProjectIds(user.id);
    return this.prisma.milestone.findMany({
      where: { projectId: { in: projectIds } },
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number, user: RequestUser) {
    const milestone = await this.prisma.milestone.findUnique({
      where: { id },
      include: { tasks: { orderBy: { id: 'asc' } } },
    });
    if (!milestone) {
      throw new NotFoundException(`Milestone ${id} not found`);
    }

    await this.projectAccess.assertMember(milestone.projectId, user);
    return milestone;
  }

  async create(dto: CreateMilestoneDto, user: RequestUser) {
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be on or after startDate');
    }

    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
    });
    if (!project) {
      throw new NotFoundException(`Project ${dto.projectId} not found`);
    }

    await this.projectAccess.assertLeader(dto.projectId, user);

    return this.prisma.milestone.create({
      data: {
        projectId: dto.projectId,
        name: dto.name,
        description: dto.description ?? '',
        startDate,
        endDate,
      },
    });
  }

  async update(id: number, dto: UpdateMilestoneDto, user: RequestUser) {
    const existing = await this.prisma.milestone.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Milestone ${id} not found`);
    }

    await this.projectAccess.assertLeader(existing.projectId, user);

    const startDate = dto.startDate ? new Date(dto.startDate) : existing.startDate;
    const endDate = dto.endDate ? new Date(dto.endDate) : existing.endDate;
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be on or after startDate');
    }

    return this.prisma.milestone.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        startDate: dto.startDate ? startDate : undefined,
        endDate: dto.endDate ? endDate : undefined,
      },
    });
  }

  async remove(id: number, user: RequestUser) {
    const existing = await this.prisma.milestone.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Milestone ${id} not found`);
    }

    await this.projectAccess.assertLeader(existing.projectId, user);
    await this.prisma.milestone.delete({ where: { id } });
  }
}
