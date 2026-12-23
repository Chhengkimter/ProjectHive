import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequestUser } from '../auth/auth.types.js';
import type { ProjectAccessService } from '../auth/project-access.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AttachmentsService } from './attachments.service.js';

describe('AttachmentsService', () => {
  let service: AttachmentsService;
  let prisma: {
    project: { findUnique: ReturnType<typeof vi.fn> };
    attachment: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };
  let projectAccess: {
    assertMember: ReturnType<typeof vi.fn>;
    isLeader: ReturnType<typeof vi.fn>;
  };

  const leader: RequestUser = { id: 1, email: 'leader@example.com', isAdmin: false };
  const uploader: RequestUser = { id: 2, email: 'uploader@example.com', isAdmin: false };
  const otherMember: RequestUser = { id: 3, email: 'other@example.com', isAdmin: false };

  beforeEach(() => {
    prisma = {
      project: { findUnique: vi.fn() },
      attachment: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
      },
    };
    projectAccess = {
      assertMember: vi.fn().mockResolvedValue(undefined),
      isLeader: vi.fn().mockResolvedValue(false),
    };
    service = new AttachmentsService(
      prisma as unknown as PrismaService,
      projectAccess as unknown as ProjectAccessService,
    );
  });

  it('rejects missing file on upload', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 10 });

    await expect(service.create(10, undefined, uploader)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects disallowed file types', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 10 });
    const badFile = {
      originalname: 'malware.exe',
      mimetype: 'application/x-msdownload',
      filename: 'uuid.exe',
      path: '/nonexistent/uuid.exe',
      size: 100,
    } as Express.Multer.File;

    await expect(service.create(10, badFile, uploader)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.attachment.create).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when deleting unknown attachment', async () => {
    prisma.attachment.findUnique.mockResolvedValue(null);

    await expect(service.remove(999, leader)).rejects.toThrow(NotFoundException);
  });

  it('forbids non-uploader non-leader from deleting an attachment', async () => {
    prisma.attachment.findUnique.mockResolvedValue({
      id: 7,
      projectId: 10,
      uploadedById: uploader.id,
      filePath: 'nonexistent.pdf',
    });
    projectAccess.isLeader.mockResolvedValue(false);

    await expect(service.remove(7, otherMember)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.attachment.delete).not.toHaveBeenCalled();
  });

  it('allows uploader to delete their own attachment', async () => {
    prisma.attachment.findUnique.mockResolvedValue({
      id: 7,
      projectId: 10,
      uploadedById: uploader.id,
      filePath: 'nonexistent.pdf',
    });

    await service.remove(7, uploader);
    expect(prisma.attachment.delete).toHaveBeenCalledWith({ where: { id: 7 } });
  });
});
