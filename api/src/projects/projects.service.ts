import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { RequestUser } from '../auth/auth.types.js';
import { ProjectAccessService } from '../auth/project-access.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async findAll(user: RequestUser) {
    if (user.isAdmin) {
      return this.prisma.project.findMany({ orderBy: { id: 'asc' } });
    }

    return this.prisma.project.findMany({
      where: {
        members: {
          some: {
            userId: user.id,
            status: 'accepted',
          },
        },
      },
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number, user: RequestUser) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        milestones: { orderBy: { id: 'asc' } },
        members: { orderBy: { id: 'asc' } },
      },
    });
    if (!project) {
      throw new NotFoundException(`Project ${id} not found`);
    }

    await this.projectAccess.assertCanViewProject(id, user);
    return project;
  }

  async create(dto: CreateProjectDto, user: RequestUser) {
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be on or after startDate');
    }

    return this.prisma.project.create({
      data: {
        name: dto.name,
        description: dto.description ?? '',
        scope: dto.scope ?? '',
        startDate,
        endDate,
        createdById: user.id,
        members: {
          create: {
            userId: user.id,
            role: 'leader',
            status: 'accepted',
            joinedAt: new Date(),
          },
        },
      },
      include: {
        members: true,
      },
    });
  }

  async update(id: number, dto: UpdateProjectDto) {
    const existing = await this.prisma.project.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Project ${id} not found`);
    }

    const startDate = dto.startDate ? new Date(dto.startDate) : existing.startDate;
    const endDate = dto.endDate ? new Date(dto.endDate) : existing.endDate;
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be on or after startDate');
    }

    return this.prisma.project.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        scope: dto.scope,
        startDate: dto.startDate ? startDate : undefined,
        endDate: dto.endDate ? endDate : undefined,
      },
    });
  }

  async remove(id: number) {
    const existing = await this.prisma.project.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Project ${id} not found`);
    }
    await this.prisma.project.delete({ where: { id } });
  }
}
