import { ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { RequestUser } from './auth.types.js';
import { ProjectAccessService } from './project-access.service.js';

describe('ProjectAccessService', () => {
  let service: ProjectAccessService;
  let prisma: {
    projectMember: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
  };

  const user: RequestUser = { id: 10, email: 'user@example.com', isAdmin: false };
  const admin: RequestUser = { id: 1, email: 'admin@example.com', isAdmin: true };

  beforeEach(() => {
    prisma = {
      projectMember: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
      },
    };
    service = new ProjectAccessService(prisma as unknown as PrismaService);
  });

  it('recognizes accepted leader', async () => {
    prisma.projectMember.findUnique.mockResolvedValue({
      role: 'leader',
      status: 'accepted',
    });

    await expect(service.isLeader(5, user)).resolves.toBe(true);
    await expect(service.assertLeader(5, user)).resolves.toBeUndefined();
  });

  it('denies leader check for regular member', async () => {
    prisma.projectMember.findUnique.mockResolvedValue({
      role: 'member',
      status: 'accepted',
    });

    await expect(service.isLeader(5, user)).resolves.toBe(false);
    await expect(service.assertLeader(5, user)).rejects.toThrow(ForbiddenException);
  });

  it('denies member check for pending invitation', async () => {
    prisma.projectMember.findUnique.mockResolvedValue({
      role: 'member',
      status: 'pending',
    });

    await expect(service.isAcceptedMember(5, user)).resolves.toBe(false);
    await expect(service.canViewProject(5, user)).resolves.toBe(true);
    await expect(service.assertMember(5, user)).rejects.toThrow(ForbiddenException);
  });

  it('denies outsider access completely', async () => {
    prisma.projectMember.findUnique.mockResolvedValue(null);

    await expect(service.canViewProject(5, user)).resolves.toBe(false);
    await expect(service.assertCanViewProject(5, user)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows admin without hitting database', async () => {
    await expect(service.isLeader(99, admin)).resolves.toBe(true);
    await expect(service.assertMember(99, admin)).resolves.toBeUndefined();
    expect(prisma.projectMember.findUnique).not.toHaveBeenCalled();
  });
});
