import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMilestoneDto } from './dto/create-milestone.dto.js';
import { UpdateMilestoneDto } from './dto/update-milestone.dto.js';

@Injectable()
export class MilestonesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(projectId?: number) {
    return this.prisma.milestone.findMany({
      where: projectId !== undefined ? { projectId } : undefined,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number) {
    const milestone = await this.prisma.milestone.findUnique({
      where: { id },
      include: { tasks: { orderBy: { id: 'asc' } } },
    });
    if (!milestone) {
      throw new NotFoundException(`Milestone ${id} not found`);
    }
    return milestone;
  }

  async create(dto: CreateMilestoneDto) {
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

  async update(id: number, dto: UpdateMilestoneDto) {
    const existing = await this.prisma.milestone.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Milestone ${id} not found`);
    }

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

  async remove(id: number) {
    const existing = await this.prisma.milestone.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Milestone ${id} not found`);
    }
    await this.prisma.milestone.delete({ where: { id } });
  }
}
