
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';

import {
  DataSource,
  LessThanOrEqual,
  Repository,
} from 'typeorm';

import { randomBytes } from 'crypto';

import {
  Invitation,
  InvitationStatus,
} from './entities/invitation.entity.js';

import { CreateInvitationDto } from './dto/create-invitation.dto.js';

import { Workspace } from '../workspaces/entities/workspace.entity.js';

import {
  WorkspaceMember,
  WorkspaceRole,
} from '../workspaces/entities/workspace-member.entity.js';

import { User } from '../users/entities/user.entity.js';

import {
  Notification,
  NotificationType,
} from '../notifications/entities/notification.entity.js';

const INVITATION_VALIDITY_DAYS = 7;

@Injectable()
export class InvitationsService {
  constructor(
    @InjectRepository(Invitation)
    private readonly invitationRepository: Repository<Invitation>,

    @InjectRepository(WorkspaceMember)
    private readonly workspaceMemberRepository: Repository<WorkspaceMember>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    private readonly dataSource: DataSource,
  ) {}

  // Generate a secure random invitation token
  private generateToken(): string {
    return randomBytes(32).toString('hex');
  }

  // Calculate invitation expiration date
  private getExpirationDate(): Date {
    const expirationDate = new Date();

    expirationDate.setDate(
      expirationDate.getDate() + INVITATION_VALIDITY_DAYS,
    );

    return expirationDate;
  }

  // Return invitation data without exposing its token
  private formatInvitation(invitation: Invitation) {
    return {
      id: invitation.id,
      workspaceId: invitation.workspaceId,
      invitedUserId: invitation.invitedUserId,
      invitedBy: invitation.invitedBy,
      role: invitation.role,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      createdAt: invitation.createdAt,
      updatedAt: invitation.updatedAt,

      workspace: invitation.workspace
        ? {
            id: invitation.workspace.id,
            name: invitation.workspace.name,
          }
        : undefined,

      invitedUser: invitation.invitedUser
        ? {
            id: invitation.invitedUser.id,
            name: invitation.invitedUser.name,
            email: invitation.invitedUser.email,
          }
        : undefined,

      inviter: invitation.inviter
        ? {
            id: invitation.inviter.id,
            name: invitation.inviter.name,
            email: invitation.inviter.email,
          }
        : undefined,
    };
  }

  // Send a workspace invitation
  async createInvitation(
    workspaceId: number,
    requestingUserId: number,
    dto: CreateInvitationDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const workspaceRepository =
        manager.getRepository(Workspace);

      const memberRepository =
        manager.getRepository(WorkspaceMember);

      const userRepository =
        manager.getRepository(User);

      const invitationRepository =
        manager.getRepository(Invitation);

      const notificationRepository =
        manager.getRepository(Notification);

      // Lock the workspace while managing invitations
      const workspace = await workspaceRepository.findOne({
        where: { id: workspaceId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!workspace) {
        throw new NotFoundException('Workspace not found.');
      }

      // Verify requesting user's workspace membership
      const requestingMembership =
        await memberRepository.findOne({
          where: {
            workspaceId,
            userId: requestingUserId,
          },
        });

      if (!requestingMembership) {
        throw new NotFoundException(
          'Workspace not found or you do not have access to it.',
        );
      }

      // Only workspace ADMINs can send invitations
      if (requestingMembership.role !== WorkspaceRole.ADMIN) {
        throw new ForbiddenException(
          'Only workspace admins can send invitations.',
        );
      }

      // Only MEMBER and VIEWER roles are allowed
      const role = dto.role ?? WorkspaceRole.MEMBER;

      if (
        role !== WorkspaceRole.MEMBER &&
        role !== WorkspaceRole.VIEWER
      ) {
        throw new BadRequestException(
          'Invitations can only assign MEMBER or VIEWER roles.',
        );
      }

      // Find the registered user by email
      const normalizedEmail = dto.email.trim().toLowerCase();

      const targetUser = await userRepository.findOne({
        where: {
          email: normalizedEmail,
        },
      });

      if (!targetUser) {
        throw new NotFoundException(
          'No registered user found with this email address.',
        );
      }

      // Prevent inviting yourself
      if (targetUser.id === requestingUserId) {
        throw new BadRequestException(
          'You cannot invite yourself to this workspace.',
        );
      }

      // Prevent inviting an existing workspace member
      const existingMembership =
        await memberRepository.findOne({
          where: {
            workspaceId,
            userId: targetUser.id,
          },
        });

      if (existingMembership) {
        throw new ConflictException(
          'This user is already a member of the workspace.',
        );
      }

      // Check for an existing pending invitation
      const existingInvitation =
        await invitationRepository.findOne({
          where: {
            workspaceId,
            invitedUserId: targetUser.id,
            status: InvitationStatus.PENDING,
          },
        });

      if (existingInvitation) {
        if (existingInvitation.expiresAt > new Date()) {
          throw new ConflictException(
            'A pending invitation already exists for this user.',
          );
        }

        // Expire an old pending invitation
        existingInvitation.status = InvitationStatus.EXPIRED;

        await invitationRepository.save(existingInvitation);
      }

      // Create the invitation
      const invitation = invitationRepository.create({
        workspaceId,
        invitedUserId: targetUser.id,
        invitedBy: requestingUserId,
        role,
        status: InvitationStatus.PENDING,
        token: this.generateToken(),
        expiresAt: this.getExpirationDate(),
      });

      const savedInvitation =
        await invitationRepository.save(invitation);

      // Notify the invited user
      await notificationRepository.save(
        notificationRepository.create({
          userId: targetUser.id,
          type: NotificationType.INVITATION,
          title: 'New workspace invitation',
          message: `You have been invited to join ${workspace.name}.`,
          link: '/team',
          metadata: {
            invitationId: savedInvitation.id,
            workspaceId: workspace.id,
            workspaceName: workspace.name,
          },
        }),
      );

      return {
        message: 'Workspace invitation sent successfully.',
        invitation: {
          id: savedInvitation.id,
          workspaceId: savedInvitation.workspaceId,
          invitedUserId: savedInvitation.invitedUserId,
          email: targetUser.email,
          name: targetUser.name,
          role: savedInvitation.role,
          status: savedInvitation.status,
          expiresAt: savedInvitation.expiresAt,
          createdAt: savedInvitation.createdAt,
        },
      };
    });
  }

  // Get invitations sent for a particular workspace
  async getWorkspaceInvitations(
    workspaceId: number,
    requestingUserId: number,
  ) {
    const membership = await this.workspaceMemberRepository.findOne({
      where: {
        workspaceId,
        userId: requestingUserId,
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Workspace not found or you do not have access to it.',
      );
    }

    if (membership.role !== WorkspaceRole.ADMIN) {
      throw new ForbiddenException(
        'Only workspace admins can view sent invitations.',
      );
    }

    // Automatically expire overdue pending invitations
    await this.invitationRepository.update(
      {
        workspaceId,
        status: InvitationStatus.PENDING,
        expiresAt: LessThanOrEqual(new Date()),
      },
      {
        status: InvitationStatus.EXPIRED,
      },
    );

    const invitations = await this.invitationRepository.find({
      where: { workspaceId },
      relations: {
        invitedUser: true,
        inviter: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });

    return invitations.map((invitation) =>
      this.formatInvitation(invitation),
    );
  }

  // Get invitations received by the logged-in user
  async getReceivedInvitations(userId: number) {
    // Automatically expire overdue pending invitations
    await this.invitationRepository.update(
      {
        invitedUserId: userId,
        status: InvitationStatus.PENDING,
        expiresAt: LessThanOrEqual(new Date()),
      },
      {
        status: InvitationStatus.EXPIRED,
      },
    );

    const invitations = await this.invitationRepository.find({
      where: {
        invitedUserId: userId,
      },
      relations: {
        workspace: true,
        inviter: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });

    return invitations.map((invitation) =>
      this.formatInvitation(invitation),
    );
  }

  // Accept a workspace invitation
  async acceptInvitation(
    invitationId: number,
    requestingUserId: number,
  ) {
    const result = await this.dataSource.transaction(
      async (manager) => {
        const invitationRepository =
          manager.getRepository(Invitation);

        const memberRepository =
          manager.getRepository(WorkspaceMember);

        const notificationRepository =
          manager.getRepository(Notification);

        const workspaceRepository =
          manager.getRepository(Workspace);

        // Lock invitation while processing the response
        const invitation = await invitationRepository.findOne({
          where: {
            id: invitationId,
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!invitation) {
          throw new NotFoundException(
            'Invitation not found.',
          );
        }

        // Only the invited user can accept
        if (invitation.invitedUserId !== requestingUserId) {
          throw new ForbiddenException(
            'You are not authorized to accept this invitation.',
          );
        }

        if (invitation.status !== InvitationStatus.PENDING) {
          throw new ConflictException(
            'This invitation is no longer pending.',
          );
        }

        // Check expiration
        if (invitation.expiresAt <= new Date()) {
          invitation.status = InvitationStatus.EXPIRED;

          await invitationRepository.save(invitation);

          return { expired: true as const };
        }

        // Check whether the user is already a workspace member
        const existingMembership =
          await memberRepository.findOne({
            where: {
              workspaceId: invitation.workspaceId,
              userId: requestingUserId,
            },
          });

        if (existingMembership) {
          invitation.status = InvitationStatus.CANCELLED;

          await invitationRepository.save(invitation);

          return { alreadyMember: true as const };
        }

        // Create workspace membership
        const newMembership = memberRepository.create({
          workspaceId: invitation.workspaceId,
          userId: requestingUserId,
          role: invitation.role,
        });

        await memberRepository.save(newMembership);

        // Mark invitation as accepted
        invitation.status = InvitationStatus.ACCEPTED;

        await invitationRepository.save(invitation);

        // Get workspace details for the notification
        const workspace = await workspaceRepository.findOne({
          where: { id: invitation.workspaceId },
        });

        // Notify the admin who sent the invitation
        await notificationRepository.save(
          notificationRepository.create({
            userId: invitation.invitedBy,
            type: NotificationType.INVITATION,
            title: 'Workspace invitation accepted',
            message: `${workspace?.name ?? 'Your workspace'} invitation was accepted.`,
            link: '/team',
            metadata: {
              invitationId: invitation.id,
              workspaceId: invitation.workspaceId,
              workspaceName: workspace?.name ?? null,
              acceptedBy: requestingUserId,
            },
          }),
        );

        return {
          accepted: true as const,
          workspaceId: invitation.workspaceId,
          role: invitation.role,
        };
      },
    );

    if ('expired' in result) {
      throw new ConflictException(
        'This invitation has expired.',
      );
    }

    if ('alreadyMember' in result) {
      throw new ConflictException(
        'You are already a member of this workspace.',
      );
    }

    return {
      message: 'Workspace invitation accepted successfully.',
      workspaceId: result.workspaceId,
      role: result.role,
    };
  }

  // Reject a workspace invitation
  async rejectInvitation(
    invitationId: number,
    requestingUserId: number,
  ) {
    const result = await this.dataSource.transaction(
      async (manager) => {
        const invitationRepository =
          manager.getRepository(Invitation);

        const notificationRepository =
          manager.getRepository(Notification);

        const workspaceRepository =
          manager.getRepository(Workspace);

        const invitation = await invitationRepository.findOne({
          where: {
            id: invitationId,
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!invitation) {
          throw new NotFoundException(
            'Invitation not found.',
          );
        }

        if (invitation.invitedUserId !== requestingUserId) {
          throw new ForbiddenException(
            'You are not authorized to reject this invitation.',
          );
        }

        if (invitation.status !== InvitationStatus.PENDING) {
          throw new ConflictException(
            'This invitation is no longer pending.',
          );
        }

        if (invitation.expiresAt <= new Date()) {
          invitation.status = InvitationStatus.EXPIRED;

          await invitationRepository.save(invitation);

          return { expired: true as const };
        }

        invitation.status = InvitationStatus.REJECTED;

        await invitationRepository.save(invitation);

        // Get workspace details for the notification
        const workspace = await workspaceRepository.findOne({
          where: { id: invitation.workspaceId },
        });

        // Notify the admin who sent the invitation
        await notificationRepository.save(
          notificationRepository.create({
            userId: invitation.invitedBy,
            type: NotificationType.INVITATION,
            title: 'Workspace invitation declined',
            message: `${workspace?.name ?? 'Your workspace'} invitation was declined.`,
            link: '/team',
            metadata: {
              invitationId: invitation.id,
              workspaceId: invitation.workspaceId,
              workspaceName: workspace?.name ?? null,
              rejectedBy: requestingUserId,
            },
          }),
        );

        return { rejected: true as const };
      },
    );

    if ('expired' in result) {
      throw new ConflictException(
        'This invitation has expired.',
      );
    }

    return {
      message: 'Workspace invitation rejected successfully.',
    };
  }

  // Cancel a pending workspace invitation
  async cancelInvitation(
    invitationId: number,
    workspaceId: number,
    requestingUserId: number,
  ) {
    const result = await this.dataSource.transaction(
      async (manager) => {
        const memberRepository =
          manager.getRepository(WorkspaceMember);

        const invitationRepository =
          manager.getRepository(Invitation);

        const notificationRepository =
          manager.getRepository(Notification);

        const workspaceRepository =
          manager.getRepository(Workspace);

        const requestingMembership =
          await memberRepository.findOne({
            where: {
              workspaceId,
              userId: requestingUserId,
            },
          });

        if (!requestingMembership) {
          throw new NotFoundException(
            'Workspace not found or you do not have access to it.',
          );
        }

        if (requestingMembership.role !== WorkspaceRole.ADMIN) {
          throw new ForbiddenException(
            'Only workspace admins can cancel invitations.',
          );
        }

        const invitation = await invitationRepository.findOne({
          where: {
            id: invitationId,
            workspaceId,
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!invitation) {
          throw new NotFoundException(
            'Invitation not found.',
          );
        }

        if (invitation.status !== InvitationStatus.PENDING) {
          throw new ConflictException(
            'Only pending invitations can be cancelled.',
          );
        }

        if (invitation.expiresAt <= new Date()) {
          invitation.status = InvitationStatus.EXPIRED;

          await invitationRepository.save(invitation);

          return { expired: true as const };
        }

        invitation.status = InvitationStatus.CANCELLED;

        await invitationRepository.save(invitation);

        // Get workspace details for the notification
        const workspace = await workspaceRepository.findOne({
          where: { id: invitation.workspaceId },
        });

        // Notify the invited user
        await notificationRepository.save(
          notificationRepository.create({
            userId: invitation.invitedUserId,
            type: NotificationType.INVITATION,
            title: 'Workspace invitation cancelled',
            message: `Your invitation to join ${workspace?.name ?? 'the workspace'} has been cancelled.`,
            link: '/team',
            metadata: {
              invitationId: invitation.id,
              workspaceId: invitation.workspaceId,
              workspaceName: workspace?.name ?? null,
            },
          }),
        );

        return { cancelled: true as const };
      },
    );

    if ('expired' in result) {
      throw new ConflictException(
        'This invitation has already expired.',
      );
    }

    return {
      message: 'Workspace invitation cancelled successfully.',
    };
  }
}
