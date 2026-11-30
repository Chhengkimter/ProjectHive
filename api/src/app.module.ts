import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { MilestonesModule } from './milestones/milestones.module.js';
import { TasksModule } from './tasks/tasks.module.js';
import { UsersModule } from './users/users.module.js';
import { ProjectMembersModule } from './project-members/project-members.module.js';

@Module({
  imports: [
    PrismaModule,
    ProjectsModule,
    MilestonesModule,
    TasksModule,
    UsersModule,
    ProjectMembersModule,
  ],
})
export class AppModule {}
