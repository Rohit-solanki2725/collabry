
import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Req,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';

import { Request } from 'express';

import { InvitationsService } from './invitations.service.js';

import { CreateInvitationDto } from './dto/create-invitation.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    email: string;
  };
}

@Controller()
@UseGuards(JwtAuthGuard)
export class InvitationsController {
  constructor(
    private readonly invitationsService: InvitationsService,
  ) {}

  // Send a workspace invitation
  @Post('workspaces/:workspaceId/invitations')
  createInvitation(
    @Param('workspaceId', ParseIntPipe) workspaceId: number,
    @Body() dto: CreateInvitationDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.invitationsService.createInvitation(
      workspaceId,
      req.user.userId,
      dto,
    );
  }

  // Get invitations sent for a workspace
  @Get('workspaces/:workspaceId/invitations')
  getWorkspaceInvitations(
    @Param('workspaceId', ParseIntPipe) workspaceId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.invitationsService.getWorkspaceInvitations(
      workspaceId,
      req.user.userId,
    );
  }

  // Get invitations received by the logged-in user
  @Get('invitations/received')
  getReceivedInvitations(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.invitationsService.getReceivedInvitations(
      req.user.userId,
    );
  }

  // Accept a received invitation
  @Post('invitations/:invitationId/accept')
  acceptInvitation(
    @Param('invitationId', ParseIntPipe) invitationId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.invitationsService.acceptInvitation(
      invitationId,
      req.user.userId,
    );
  }

  // Reject a received invitation
  @Post('invitations/:invitationId/reject')
  rejectInvitation(
    @Param('invitationId', ParseIntPipe) invitationId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.invitationsService.rejectInvitation(
      invitationId,
      req.user.userId,
    );
  }

  // Cancel a pending workspace invitation
  @Delete(
    'workspaces/:workspaceId/invitations/:invitationId',
  )
  cancelInvitation(
    @Param('workspaceId', ParseIntPipe) workspaceId: number,
    @Param('invitationId', ParseIntPipe) invitationId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.invitationsService.cancelInvitation(
      invitationId,
      workspaceId,
      req.user.userId,
    );
  }
}
