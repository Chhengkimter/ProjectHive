import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequestUser } from '../auth/auth.types.js';
import type { ProjectAccessService } from '../auth/project-access.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ProjectMembersService } from './project-members.service.js';

describe('ProjectMembersService', () => {
  let service: ProjectMembersService;
  let prisma: {
    project: { findUnique: ReturnType<typeof vi.fn> };
    user: { findUnique: ReturnType<typeof vi.fn> };
    projectMember: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };
  let projectAccess: {
    assertLeader: ReturnType<typeof vi.fn>;
    isLeader: ReturnType<typeof vi.fn>;
  };

  const leader: RequestUser = { id: 1, email: 'leader@example.com', isAdmin: false };
  const invitee: RequestUser = { id: 2, email: 'member@example.com', isAdmin: false };

  beforeEach(() => {
    prisma = {
      project: { findUnique: vi.fn() },
      user: { findUnique: vi.fn() },
      projectMember: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    projectAccess = {
      assertLeader: vi.fn().mockResolvedValue(undefined),
      isLeader: vi.fn().mockResolvedValue(false),
    };
    service = new ProjectMembersService(
      prisma as unknown as PrismaService,
      projectAccess as unknown as ProjectAccessService,
    );
  });

  it('prevents duplicate active or pending invitation', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 10 });
    prisma.user.findUnique.mockResolvedValue({ id: 2 });
    prisma.projectMember.findUnique.mockResolvedValue({
      id: 50,
      status: 'pending',
    });

    await expect(
      service.create({ projectId: 10, userId: 2 }, leader),
    ).rejects.toThrow(ConflictException);
    expect(prisma.projectMember.create).not.toHaveBeenCalled();
  });

  it('re-invites a previously rejected user by resetting status to pending', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 10 });
    prisma.user.findUnique.mockResolvedValue({ id: 2 });
    prisma.projectMember.findUnique.mockResolvedValue({
      id: 50,
      status: 'rejected',
    });
    prisma.projectMember.update.mockResolvedValue({
      id: 50,
      status: 'pending',
      role: 'member',
    });

    const result = await service.create({ projectId: 10, userId: 2 }, leader);
    expect(prisma.projectMember.update).toHaveBeenCalledWith({
      where: { id: 50 },
      data: { role: 'member', status: 'pending', joinedAt: null },
    });
    expect(result.status).toBe('pending');
  });

  it('forbids leader from accepting an invitation on behalf of the invited user', async () => {
    prisma.projectMember.findUnique.mockResolvedValue({
      id: 50,
      projectId: 10,
      userId: invitee.id,
      status: 'pending',
      role: 'member',
    });
    projectAccess.isLeader.mockResolvedValue(true);

    await expect(
      service.update(50, { status: 'accepted' }, leader),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects accepting an invitation that is not pending', async () => {
    prisma.projectMember.findUnique.mockResolvedValue({
      id: 50,
      projectId: 10,
      userId: invitee.id,
      status: 'accepted',
      role: 'member',
    });

    await expect(
      service.update(50, { status: 'rejected' }, invitee),
    ).rejects.toThrow(BadRequestException);
  });
});
