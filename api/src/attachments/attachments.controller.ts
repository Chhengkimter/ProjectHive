import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import type { Response } from 'express';
import { diskStorage } from 'multer';
import type { RequestUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import {
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_TYPES,
  AttachmentsService,
  MAX_FILE_SIZE_BYTES,
  UPLOADS_DIR,
  ensureUploadsDir,
} from './attachments.service.js';

@Controller()
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @Get('projects/:projectId/attachments')
  findAllForProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.attachmentsService.findAllForProject(projectId, user);
  }

  @Post('projects/:projectId/attachments')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          ensureUploadsDir();
          cb(null, UPLOADS_DIR);
        },
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname).toLowerCase();
          cb(null, `${randomUUID()}${ext}`);
        },
      }),
      limits: {
        fileSize: MAX_FILE_SIZE_BYTES,
      },
      fileFilter: (_req, file, cb) => {
        const ext = extname(file.originalname).toLowerCase();
        if (
          !ALLOWED_EXTENSIONS.has(ext) ||
          !ALLOWED_MIME_TYPES.has(file.mimetype)
        ) {
          cb(
            new BadRequestException(
              'File type not allowed. Upload PDF, images, Office docs, TXT, CSV, or ZIP.',
            ),
            false,
          );
          return;
        }
        cb(null, true);
      },
    }),
  )
  upload(
    @Param('projectId', ParseIntPipe) projectId: number,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.attachmentsService.create(projectId, file, user);
  }

  @Get('attachments/:id/download')
  async download(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
    @Res() res: Response,
  ) {
    const { attachment, fullPath } =
      await this.attachmentsService.getForDownload(id, user);
    res.download(fullPath, attachment.fileName);
  }

  @Delete('attachments/:id')
  @HttpCode(204)
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.attachmentsService.remove(id, user);
  }
}
