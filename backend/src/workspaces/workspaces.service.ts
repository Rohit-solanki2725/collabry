
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';

import { Workspace } from './entities/workspace.entity.js';
import {
  WorkspaceMember,
  WorkspaceRole,
} from './entities/workspace-member.entity.js';

import { User } from '../users/entities/user.entity.js';

import { Project } from '../projects/entities/project.entity.js';
import { ProjectMember } from '../projects/entities/project-member.entity.js';

import {
  Notification,
  NotificationType,
} from '../notifications/entities/notification.entity.js';

@Injectable()
export class WorkspacesService {
  constructor(
    @InjectRepository(WorkspaceMember)
    private readonly workspaceMemberRepository: Repository<WorkspaceMember>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    private readonly dataSource: DataSource,
  ) {}

  // Create a workspace and assign its creator as Admin
  async createWorkspace(
    userId: number,
    name: string,
    description?: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const workspace = manager.create(Workspace, {
        name,
        description: description ?? null,
      });

      const savedWorkspace = await manager.save(
        Workspace,
        workspace,
      );

      const workspaceMember = manager.create(WorkspaceMember, {
        userId,
        workspaceId: savedWorkspace.id,
        role: WorkspaceRole.ADMIN,
      });

      await manager.save(WorkspaceMember, workspaceMember);

      return savedWorkspace;
    });
  }

  // Get all workspaces belonging to a user
  async getUserWorkspaces(userId: number) {
    const memberships = await this.workspaceMemberRepository.find({
      where: { userId },
      relations: {
        workspace: true,
      },
    });

    return memberships.map((membership) => ({
      ...membership.workspace,
      role: membership.role,
    }));
  }

  // Get a particular workspace if the user belongs to it
  async getWorkspaceById(
    workspaceId: number,
    userId: number,
  ) {
    const membership = await this.workspaceMemberRepository.findOne({
      where: {
        workspaceId,
        userId,
      },
      relations: {
        workspace: true,
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Workspace not found or you do not have access to it.',
      );
    }

    return {
      ...membership.workspace,
      role: membership.role,
    };
  }

  // Get all members of a workspace
  async getWorkspaceMembers(
    workspaceId: number,
    userId: number,
  ) {
    const requestingMembership =
      await this.workspaceMemberRepository.findOne({
        where: {
          workspaceId,
          userId,
        },
      });

    if (!requestingMembership) {
      throw new NotFoundException(
        'Workspace not found or you do not have access to it.',
      );
    }

    const members = await this.workspaceMemberRepository.find({
      where: {
        workspaceId,
      },
      relations: {
        user: true,
      },
      select: {
        id: true,
        userId: true,
        workspaceId: true,
        role: true,
        joinedAt: true,
        user: {
          id: true,
          name: true,
          email: true,
        },
      },
      order: {
        joinedAt: 'ASC',
      },
    });

    return {
      workspaceId,
      members: members.map((member) => ({
        userId: member.userId,
        name: member.user.name,
        email: member.user.email,
        role: member.role,
        joinedAt: member.joinedAt,
      })),
    };
  }

  // Add an existing registered user to a workspace using email
  async addWorkspaceMember(
    workspaceId: number,
    requestingUserId: number,
    email: string,
    role: WorkspaceRole,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const memberRepository =
        manager.getRepository(WorkspaceMember);

      const userRepository = manager.getRepository(User);

      // Lock existing workspace memberships during management
      const memberships = await memberRepository.find({
        where: { workspaceId },
        lock: { mode: 'pessimistic_write' },
      });

      // Verify requesting user belongs to workspace
      const requestingMembership = memberships.find(
        (membership) => membership.userId === requestingUserId,
      );

      if (!requestingMembership) {
        throw new NotFoundException(
          'Workspace not found or you do not have access to it.',
        );
      }

      // Only ADMIN can add members
      if (requestingMembership.role !== WorkspaceRole.ADMIN) {
        throw new ForbiddenException(
          'Only workspace admins can add members.',
        );
      }

      // ADMIN cannot be assigned through the Add Member operation
      if (
        role !== WorkspaceRole.MEMBER &&
        role !== WorkspaceRole.VIEWER
      ) {
        throw new BadRequestException(
          'New members can only be assigned MEMBER or VIEWER roles.',
        );
      }

      // Find the registered user using their email
      const normalizedEmail = email.trim().toLowerCase();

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

      // Prevent duplicate membership
      const existingMembership = memberships.find(
        (membership) => membership.userId === targetUser.id,
      );

      if (existingMembership) {
        throw new ConflictException(
          'This user is already a member of the workspace.',
        );
      }

      // Create the new membership
      const newMembership = memberRepository.create({
        workspaceId,
        userId: targetUser.id,
        role,
      });

      const savedMembership =
        await memberRepository.save(newMembership);

      return {
        userId: savedMembership.userId,
        name: targetUser.name,
        email: targetUser.email,
        role: savedMembership.role,
        joinedAt: savedMembership.joinedAt,
      };
    });
  }

  // Update a workspace member's role
  async updateWorkspaceMemberRole(
    workspaceId: number,
    requestingUserId: number,
    targetUserId: number,
    newRole: WorkspaceRole,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const memberRepository =
        manager.getRepository(WorkspaceMember);

      // Lock workspace memberships during role management
      const memberships = await memberRepository.find({
        where: { workspaceId },
        lock: { mode: 'pessimistic_write' },
      });

      // Verify requesting user's membership
      const requestingMembership = memberships.find(
        (membership) => membership.userId === requestingUserId,
      );

      if (!requestingMembership) {
        throw new NotFoundException(
          'Workspace not found or you do not have access to it.',
        );
      }

      // Only ADMIN can change roles
      if (requestingMembership.role !== WorkspaceRole.ADMIN) {
        throw new ForbiddenException(
          'Only workspace admins can change member roles.',
        );
      }

      // Verify target membership
      const targetMembership = memberships.find(
        (membership) => membership.userId === targetUserId,
      );

      if (!targetMembership) {
        throw new NotFoundException(
          'This user is not a member of the workspace.',
        );
      }

      // Prevent an ADMIN from changing their own role
      if (requestingUserId === targetUserId) {
        throw new ForbiddenException(
          'You cannot change your own workspace role.',
        );
      }

      // No operation required if role is unchanged
      if (targetMembership.role === newRole) {
        return {
          message: 'Member already has this role.',
          workspaceId,
          userId: targetUserId,
          role: targetMembership.role,
        };
      }

      // Protect the last remaining Admin
      if (
        targetMembership.role === WorkspaceRole.ADMIN &&
        newRole !== WorkspaceRole.ADMIN
      ) {
        const adminCount = memberships.filter(
          (membership) =>
            membership.role === WorkspaceRole.ADMIN,
        ).length;

        if (adminCount <= 1) {
          throw new ConflictException(
            'The last workspace admin cannot be demoted.',
          );
        }
      }

      // Update role
      targetMembership.role = newRole;

      const updatedMembership =
        await memberRepository.save(targetMembership);

      return {
        message: 'Workspace member role updated successfully.',
        workspaceId,
        userId: targetUserId,
        role: updatedMembership.role,
      };
    });
  }

  // Remove a member from a workspace
  async removeWorkspaceMember(
    workspaceId: number,
    requestingUserId: number,
    targetUserId: number,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const memberRepository =
        manager.getRepository(WorkspaceMember);

      const userRepository = manager.getRepository(User);
      const workspaceRepository = manager.getRepository(Workspace);
      const projectRepository = manager.getRepository(Project);
      const projectMemberRepository =
        manager.getRepository(ProjectMember);
      const notificationRepository =
        manager.getRepository(Notification);

      // Lock workspace memberships during removal
      const memberships = await memberRepository.find({
        where: { workspaceId },
        lock: { mode: 'pessimistic_write' },
      });

      // Verify requesting user's membership
      const requestingMembership = memberships.find(
        (membership) => membership.userId === requestingUserId,
      );

      if (!requestingMembership) {
        throw new NotFoundException(
          'Workspace not found or you do not have access to it.',
        );
      }

      // Only ADMIN can remove members
      if (requestingMembership.role !== WorkspaceRole.ADMIN) {
        throw new ForbiddenException(
          'Only workspace admins can remove members.',
        );
      }

      // Verify target membership
      const targetMembership = memberships.find(
        (membership) => membership.userId === targetUserId,
      );

      if (!targetMembership) {
        throw new NotFoundException(
          'This user is not a member of the workspace.',
        );
      }

      // Prevent an ADMIN from removing themselves
      if (requestingUserId === targetUserId) {
        throw new ForbiddenException(
          'You cannot remove yourself from the workspace. Ask another admin to remove you if necessary.',
        );
      }

      // Protect the last remaining Admin
      if (targetMembership.role === WorkspaceRole.ADMIN) {
        const adminCount = memberships.filter(
          (membership) =>
            membership.role === WorkspaceRole.ADMIN,
        ).length;

        if (adminCount <= 1) {
          throw new ConflictException(
            'The last workspace admin cannot be removed.',
          );
        }
      }

      // Retrieve workspace and user details before removal
      const workspace = await workspaceRepository.findOne({
        where: { id: workspaceId },
      });

      if (!workspace) {
        throw new NotFoundException('Workspace not found.');
      }

      const targetUser = await userRepository.findOne({
        where: { id: targetUserId },
      });

      if (!targetUser) {
        throw new NotFoundException('User account not found.');
      }

      const requestingUser = await userRepository.findOne({
        where: { id: requestingUserId },
      });

      if (!requestingUser) {
        throw new NotFoundException(
          'Requesting user account not found.',
        );
      }

      // Find every project belonging to this workspace
      const projects = await projectRepository.find({
        where: { workspaceId },
      });

      const projectIds = projects.map((project) => project.id);

      // Do not remove a workspace member while they are still
      // a Team Lead of one or more projects.
      const leadProjects = projects.filter(
        (project) => project.leadId === targetUserId,
      );

      if (leadProjects.length > 0) {
        const projectNames = leadProjects
          .map((project) => project.name)
          .join(', ');

        throw new ConflictException(
          `This member is the Team Lead of the following project(s): ${projectNames}. Transfer the Team Lead role before removing this member from the workspace.`,
        );
      }

      // Remove the target user from all project memberships
      // within this workspace.
      if (projectIds.length > 0) {
        await projectMemberRepository.delete({
          projectId: In(projectIds),
          userId: targetUserId,
        });
      }

      // Remove the workspace membership
      await memberRepository.remove(targetMembership);

      // Create a notification for the removed user.
      // Use SYSTEM because workspace membership has been removed.
      await notificationRepository.save(
        notificationRepository.create({
          userId: targetUserId,
          type: NotificationType.SYSTEM,
          title: 'Removed from workspace',
          message: `You have been removed from the workspace "${workspace.name}" by ${requestingUser.name}.`,
          link: '/team',
          metadata: {
            workspaceId,
            workspaceName: workspace.name,
            removedBy: requestingUserId,
            removedByName: requestingUser.name,
            event: 'WORKSPACE_MEMBER_REMOVED',
          },
          isRead: false,
        }),
      );

      return {
        message: 'Workspace member removed successfully.',
        workspaceId,
        userId: targetUserId,
      };
    });
  }
}
