import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequestUser } from '../auth/auth.types.js';
import type { ProjectAccessService } from '../auth/project-access.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TasksService } from './tasks.service.js';

describe('TasksService', () => {
  let service: TasksService;
  let prisma: {
    milestone: { findUnique: ReturnType<typeof vi.fn> };
    user: { findUnique: ReturnType<typeof vi.fn> };
    task: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
  };
  let projectAccess: {
    assertLeader: ReturnType<typeof vi.fn>;
    isLeader: ReturnType<typeof vi.fn>;
    isAcceptedMember: ReturnType<typeof vi.fn>;
    getMembership: ReturnType<typeof vi.fn>;
  };

  const leader: RequestUser = { id: 1, email: 'leader@example.com', isAdmin: false };
  const member: RequestUser = { id: 2, email: 'member@example.com', isAdmin: false };
  const otherMember: RequestUser = { id: 3, email: 'other@example.com', isAdmin: false };

  beforeEach(() => {
    prisma = {
      milestone: { findUnique: vi.fn() },
      user: { findUnique: vi.fn() },
      task: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
    };
    projectAccess = {
      assertLeader: vi.fn().mockResolvedValue(undefined),
      isLeader: vi.fn().mockResolvedValue(false),
      isAcceptedMember: vi.fn().mockResolvedValue(true),
      getMembership: vi.fn(),
    };
    service = new TasksService(
      prisma as unknown as PrismaService,
      projectAccess as unknown as ProjectAccessService,
    );
  });

  it('rejects assigning a task to a user who is not an accepted member', async () => {
    prisma.milestone.findUnique.mockResolvedValue({ id: 5, projectId: 10 });
    prisma.user.findUnique.mockResolvedValue({ id: 99 });
    projectAccess.getMembership.mockResolvedValue({ status: 'pending' });

    await expect(
      service.create(
        {
          milestoneId: 5,
          assignedToId: 99,
          title: 'Build API',
          deadline: '2026-12-30',
        },
        leader,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows assigned member to update status only', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 20,
      assignedToId: member.id,
      status: 'pending',
      milestone: { projectId: 10 },
    });
    prisma.task.update.mockResolvedValue({ id: 20, status: 'in_progress' });

    const result = await service.update(20, { status: 'in_progress' }, member);
    expect(result.status).toBe('in_progress');
  });

  it('forbids member from editing leader-only fields like title or deadline', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 20,
      assignedToId: member.id,
      status: 'pending',
      milestone: { projectId: 10 },
    });

    await expect(
      service.update(20, { title: 'Hacked title' }, member),
    ).rejects.toThrow(ForbiddenException);
  });

  it('forbids a different member from updating someone else task', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 20,
      assignedToId: member.id,
      status: 'pending',
      milestone: { projectId: 10 },
    });

    await expect(
      service.update(20, { status: 'complete' }, otherMember),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents reassigning a task after it is complete', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 20,
      assignedToId: member.id,
      status: 'complete',
      milestone: { projectId: 10 },
    });
    projectAccess.isLeader.mockResolvedValue(true);

    await expect(
      service.update(20, { assignedToId: otherMember.id }, leader),
    ).rejects.toThrow(BadRequestException);
  });
});
