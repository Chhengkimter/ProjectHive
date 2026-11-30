import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.project.findMany({
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number) {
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
    return project;
  }

  async create(dto: CreateProjectDto) {
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be on or after startDate');
    }

    const creator = await this.prisma.user.findUnique({
      where: { id: dto.createdById },
    });
    if (!creator) {
      throw new NotFoundException(`User ${dto.createdById} not found`);
    }

    return this.prisma.project.create({
      data: {
        name: dto.name,
        description: dto.description ?? '',
        scope: dto.scope ?? '',
        startDate,
        endDate,
        createdById: dto.createdById,
        members: {
          create: {
            userId: dto.createdById,
            role: 'leader',
            status: 'accepted',
            joinedAt: new Date(),
          },
        },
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
