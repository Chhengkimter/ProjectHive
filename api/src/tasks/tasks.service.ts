import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { RequestUser } from '../auth/auth.types.js';
import { ProjectAccessService } from '../auth/project-access.service.js';
import { TaskStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTaskDto } from './dto/create-task.dto.js';
import { UpdateTaskDto } from './dto/update-task.dto.js';

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async findAll(
    user: RequestUser,
    filters: { milestoneId?: number; assignedToId?: number; status?: TaskStatus },
  ) {
    if (filters.milestoneId !== undefined) {
      const milestone = await this.prisma.milestone.findUnique({
        where: { id: filters.milestoneId },
      });
      if (!milestone) {
        throw new NotFoundException(`Milestone ${filters.milestoneId} not found`);
      }
      await this.projectAccess.assertMember(milestone.projectId, user);
      return this.prisma.task.findMany({
        where: {
          milestoneId: filters.milestoneId,
          assignedToId: filters.assignedToId,
          status: filters.status,
        },
        orderBy: { id: 'asc' },
      });
    }

    if (user.isAdmin) {
      return this.prisma.task.findMany({
        where: {
          assignedToId: filters.assignedToId,
          status: filters.status,
        },
        orderBy: { id: 'asc' },
      });
    }

    const projectIds = await this.projectAccess.getAcceptedProjectIds(user.id);
    return this.prisma.task.findMany({
      where: {
        milestone: { projectId: { in: projectIds } },
        assignedToId: filters.assignedToId,
        status: filters.status,
      },
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number, user: RequestUser) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: { milestone: { select: { projectId: true } } },
    });
    if (!task) {
      throw new NotFoundException(`Task ${id} not found`);
    }

    await this.projectAccess.assertMember(task.milestone.projectId, user);

    const { milestone: _milestone, ...taskData } = task;
    return taskData;
  }

  async create(dto: CreateTaskDto, user: RequestUser) {
    const milestone = await this.prisma.milestone.findUnique({
      where: { id: dto.milestoneId },
    });
    if (!milestone) {
      throw new NotFoundException(`Milestone ${dto.milestoneId} not found`);
    }

    await this.projectAccess.assertLeader(milestone.projectId, user);

    if (dto.assignedToId !== undefined) {
      const assignee = await this.prisma.user.findUnique({
        where: { id: dto.assignedToId },
      });
      if (!assignee) {
        throw new NotFoundException(`User ${dto.assignedToId} not found`);
      }
      const assigneeMembership = await this.projectAccess.getMembership(
        milestone.projectId,
        dto.assignedToId,
      );
      if (!assigneeMembership || assigneeMembership.status !== 'accepted') {
        throw new BadRequestException(
          `User ${dto.assignedToId} is not an accepted member of this project`,
        );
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

  async update(id: number, dto: UpdateTaskDto, user: RequestUser) {
    const existing = await this.prisma.task.findUnique({
      where: { id },
      include: { milestone: { select: { projectId: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`Task ${id} not found`);
    }

    const projectId = existing.milestone.projectId;
    const isLeader = await this.projectAccess.isLeader(projectId, user);

    if (!isLeader) {
      const isMember = await this.projectAccess.isAcceptedMember(projectId, user);
      const isAssignee = existing.assignedToId === user.id;

      if (!isMember || !isAssignee) {
        throw new ForbiddenException(
          'Only the project leader or the assigned member can update this task',
        );
      }

      const editingLeaderFields =
        dto.title !== undefined ||
        dto.description !== undefined ||
        dto.deadline !== undefined ||
        dto.assignedToId !== undefined;

      if (editingLeaderFields) {
        throw new ForbiddenException(
          'Members can only update the status of their own assigned tasks',
        );
      }
    }

    if (dto.assignedToId !== undefined) {
      if (
        existing.status === 'complete' &&
        dto.assignedToId !== existing.assignedToId
      ) {
        throw new BadRequestException(
          'Cannot reassign a task after it is complete',
        );
      }
      const assignee = await this.prisma.user.findUnique({
        where: { id: dto.assignedToId },
      });
      if (!assignee) {
        throw new NotFoundException(`User ${dto.assignedToId} not found`);
      }
      const assigneeMembership = await this.projectAccess.getMembership(
        projectId,
        dto.assignedToId,
      );
      if (!assigneeMembership || assigneeMembership.status !== 'accepted') {
        throw new BadRequestException(
          `User ${dto.assignedToId} is not an accepted member of this project`,
        );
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

  async remove(id: number, user: RequestUser) {
    const existing = await this.prisma.task.findUnique({
      where: { id },
      include: { milestone: { select: { projectId: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`Task ${id} not found`);
    }

    await this.projectAccess.assertLeader(existing.milestone.projectId, user);
    await this.prisma.task.delete({ where: { id } });
  }
}
