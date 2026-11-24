
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Invitation } from './entities/invitation.entity.js';
import { WorkspaceMember } from '../workspaces/entities/workspace-member.entity.js';
import { User } from '../users/entities/user.entity.js';

import { InvitationsController } from './invitations.controller.js';
import { InvitationsService } from './invitations.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Invitation,
      WorkspaceMember,
      User,
    ]),
    AuthModule,
    NotificationsModule,
  ],
  controllers: [InvitationsController],
  providers: [InvitationsService],
  exports: [InvitationsService],
})
export class InvitationsModule {}
