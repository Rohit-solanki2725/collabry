
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Task } from './entities/task.entity.js';
import { Project } from '../projects/entities/project.entity.js';
import { ProjectMember } from '../projects/entities/project-member.entity.js';
import { User } from '../users/entities/user.entity.js';
import { WorkspaceMember } from '../workspaces/entities/workspace-member.entity.js';

import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

import { TaskController } from './task.controller.js';
import { TaskService } from './task.service.js';

@Module({
  imports: [
    AuthModule,
    NotificationsModule,
    TypeOrmModule.forFeature([
      Task,
      Project,
      ProjectMember,
      User,
      WorkspaceMember,
    ]),
  ],
  controllers: [TaskController],
  providers: [TaskService],
})
export class TaskModule {}
