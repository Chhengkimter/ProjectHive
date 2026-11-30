import { Injectable, NotFoundException } from '@nestjs/common';
import { TaskStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTaskDto } from './dto/create-task.dto.js';
import { UpdateTaskDto } from './dto/update-task.dto.js';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(filters: { milestoneId?: number; assignedToId?: number; status?: TaskStatus }) {
    return this.prisma.task.findMany({
      where: {
        milestoneId: filters.milestoneId,
        assignedToId: filters.assignedToId,
        status: filters.status,
      },
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number) {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) {
      throw new NotFoundException(`Task ${id} not found`);
    }
    return task;
  }

  async create(dto: CreateTaskDto) {
    const milestone = await this.prisma.milestone.findUnique({
      where: { id: dto.milestoneId },
    });
    if (!milestone) {
      throw new NotFoundException(`Milestone ${dto.milestoneId} not found`);
    }

    if (dto.assignedToId !== undefined) {
      const user = await this.prisma.user.findUnique({
        where: { id: dto.assignedToId },
      });
      if (!user) {
        throw new NotFoundException(`User ${dto.assignedToId} not found`);
      }
    }

    return this.prisma.task.create({
      data: {
        milestoneId: dto.milestoneId,
        assignedToId: dto.assignedToId,
        title: dto.title,
        description: dto.description ?? '',
        deadline: new Date(dto.deadline),
        status: dto.status ?? 'pending',
      },
    });
  }

  async update(id: number, dto: UpdateTaskDto) {
    const existing = await this.prisma.task.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Task ${id} not found`);
    }

    if (dto.assignedToId !== undefined) {
      const user = await this.prisma.user.findUnique({
        where: { id: dto.assignedToId },
      });
      if (!user) {
        throw new NotFoundException(`User ${dto.assignedToId} not found`);
      }
    }

    return this.prisma.task.update({
      where: { id },
      data: {
        assignedToId: dto.assignedToId,
        title: dto.title,
        description: dto.description,
        deadline: dto.deadline ? new Date(dto.deadline) : undefined,
        status: dto.status,
      },
    });
  }

  async remove(id: number) {
    const existing = await this.prisma.task.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Task ${id} not found`);
    }
    await this.prisma.task.delete({ where: { id } });
  }
}
