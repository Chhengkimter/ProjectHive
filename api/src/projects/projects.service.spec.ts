import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequestUser } from '../auth/auth.types.js';
import type { ProjectAccessService } from '../auth/project-access.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ProjectsService } from './projects.service.js';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let prisma: {
    project: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };
  let projectAccess: {
    assertCanViewProject: ReturnType<typeof vi.fn>;
  };

  const user: RequestUser = { id: 10, email: 'leader@example.com', isAdmin: false };

  beforeEach(() => {
    prisma = {
      project: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    projectAccess = {
      assertCanViewProject: vi.fn(),
    };
    service = new ProjectsService(
      prisma as unknown as PrismaService,
      projectAccess as unknown as ProjectAccessService,
    );
  });

  it('rejects project creation when endDate is before startDate', async () => {
    await expect(
      service.create(
        {
          name: 'Invalid Timeline',
          startDate: '2026-12-20',
          endDate: '2026-12-10',
        },
        user,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.project.create).not.toHaveBeenCalled();
  });

  it('adds creator as accepted leader when creating a project', async () => {
    prisma.project.create.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    await service.create(
      {
        name: 'ProjectHive',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      },
      user,
    );

    const createArg = prisma.project.create.mock.calls[0][0];
    expect(createArg.data.createdById).toBe(user.id);
    expect(createArg.data.members.create).toMatchObject({
      userId: user.id,
      role: 'leader',
      status: 'accepted',
    });
  });

  it('throws NotFoundException when project does not exist', async () => {
    prisma.project.findUnique.mockResolvedValue(null);

    await expect(service.findOne(999, user)).rejects.toThrow(NotFoundException);
    expect(projectAccess.assertCanViewProject).not.toHaveBeenCalled();
  });
});
