import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { RequestUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { ProjectMembersService } from './project-members.service.js';
import { CreateProjectMemberDto } from './dto/create-project-member.dto.js';
import { UpdateProjectMemberDto } from './dto/update-project-member.dto.js';

@Controller('project-members')
export class ProjectMembersController {
  constructor(private readonly projectMembersService: ProjectMembersService) {}

  @Get()
  findAll(
    @CurrentUser() user: RequestUser,
    @Query('projectId', new ParseIntPipe({ optional: true })) projectId?: number,
    @Query('userId', new ParseIntPipe({ optional: true })) userId?: number,
  ) {
    return this.projectMembersService.findAll(user, projectId, userId);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.projectMembersService.findOne(id, user);
  }

  @Post()
  create(@Body() dto: CreateProjectMemberDto, @CurrentUser() user: RequestUser) {
    return this.projectMembersService.create(dto, user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProjectMemberDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.projectMembersService.update(id, dto, user);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.projectMembersService.remove(id, user);
  }
}
