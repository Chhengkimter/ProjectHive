import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import type { RequestUser } from '../auth/auth.types.js';
import { ProjectAccessService } from '../auth/project-access.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const UPLOADS_DIR = resolve(process.cwd(), 'uploads');
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/x-zip-compressed',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

export const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.txt',
  '.csv',
  '.zip',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
]);

export function ensureUploadsDir(): void {
  if (!existsSync(UPLOADS_DIR)) {
    mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function safeUnlink(filePath: string): void {
  try {
    if (existsSync(filePath)) {
      unlinkSync(filePath);
    }
  } catch {
    // Ignore cleanup errors
  }
}

@Injectable()
export class AttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async findAllForProject(projectId: number, user: RequestUser) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });
    if (!project) {
      throw new NotFoundException(`Project ${projectId} not found`);
    }

    await this.projectAccess.assertMember(projectId, user);

    return this.prisma.attachment.findMany({
      where: { projectId },
      include: {
        uploadedBy: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { uploadedAt: 'desc' },
    });
  }

  async create(
    projectId: number,
    file: Express.Multer.File | undefined,
    user: RequestUser,
  ) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });
    if (!project) {
      if (file?.path) safeUnlink(file.path);
      throw new NotFoundException(`Project ${projectId} not found`);
    }

    try {
      await this.projectAccess.assertMember(projectId, user);
    } catch (err) {
      if (file?.path) safeUnlink(file.path);
      throw err;
    }

    if (!file) {
      throw new BadRequestException('A file is required');
    }

    const ext = extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      safeUnlink(file.path);
      throw new BadRequestException(
        'File type not allowed. Upload PDF, images, Office docs, TXT, CSV, or ZIP.',
      );
    }

    return this.prisma.attachment.create({
      data: {
        projectId,
        uploadedById: user.id,
        fileName: basename(file.originalname).slice(0, 255),
        filePath: file.filename,
        mimeType: file.mimetype,
        size: file.size,
      },
      include: {
        uploadedBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  }

  async getForDownload(id: number, user: RequestUser) {
    const attachment = await this.prisma.attachment.findUnique({
      where: { id },
    });
    if (!attachment) {
      throw new NotFoundException(`Attachment ${id} not found`);
    }

    await this.projectAccess.assertMember(attachment.projectId, user);

    const safeFile = basename(attachment.filePath);
    const fullPath = join(UPLOADS_DIR, safeFile);
    if (!existsSync(fullPath)) {
      throw new NotFoundException('File not found on server');
    }

    return { attachment, fullPath };
  }

  async remove(id: number, user: RequestUser) {
    const attachment = await this.prisma.attachment.findUnique({
      where: { id },
    });
    if (!attachment) {
      throw new NotFoundException(`Attachment ${id} not found`);
    }

    const isLeader = await this.projectAccess.isLeader(
      attachment.projectId,
      user,
    );
    const isUploader = attachment.uploadedById === user.id;

    if (!isLeader && !isUploader) {
      throw new ForbiddenException(
        'Only the uploader or a project leader can delete this file',
      );
    }

    await this.prisma.attachment.delete({ where: { id } });

    const safeFile = basename(attachment.filePath);
    safeUnlink(join(UPLOADS_DIR, safeFile));
  }
}
