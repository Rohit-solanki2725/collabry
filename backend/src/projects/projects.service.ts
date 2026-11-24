
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  In,
  Repository,
} from 'typeorm';

import { Project } from './entities/project.entity.js';
import {
  ProjectMember,
  ProjectRole,
} from './entities/project-member.entity.js';
import { User } from '../users/entities/user.entity.js';
import { AddProjectMemberDto } from './dto/add-project-member.dto.js';

import {
  WorkspaceMember,
  WorkspaceRole,
} from '../workspaces/entities/workspace-member.entity.js';

import {
  NotificationsService,
} from '../notifications/notifications.service.js';

import {
  NotificationType,
} from '../notifications/entities/notification.entity.js';

type ProjectData = Partial<
  Pick<
    Project,
    | 'name'
    | 'description'
    | 'startDate'
    | 'dueDate'
    | 'priority'
    | 'members'
    | 'visibility'
    | 'status'
  >
> & {
  leadId?: number | null;
  memberIds?: number[];
};

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,

    @InjectRepository(ProjectMember)
    private readonly projectMemberRepository: Repository<ProjectMember>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(WorkspaceMember)
    private readonly workspaceMemberRepository: Repository<WorkspaceMember>,

    private readonly notificationsService: NotificationsService,
  ) {}

  // Create a project notification.
  private async notifyProjectMember(
    userId: number,
    project: Project,
    title: string,
    message: string,
    metadata: Record<string, unknown> = {},
    link?: string,
  ) {
    await this.notificationsService.create({
      userId,
      type: NotificationType.PROJECT,
      title,
      message,
      link: link ?? `/projects/${project.id}`,
      metadata: {
        projectId: project.id,
        projectName: project.name,
        workspaceId: project.workspaceId,
        ...metadata,
      },
    });
  }

  // Find the requesting user's membership in a workspace.
  private async findMembership(
    workspaceId: number,
    userId: number,
  ) {
    const membership = await this.workspaceMemberRepository.findOne({
      where: {
        workspaceId,
        userId,
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Workspace not found or you do not have access to it.',
      );
    }

    return membership;
  }

  // Validate that selected users belong to the workspace
  // and are eligible for project MEMBER or TEAM_LEAD roles.
  private async validateProjectMemberIds(
    memberIds: number[],
    workspaceId: number,
  ) {
    const uniqueMemberIds = [...new Set(memberIds)];

    if (
      uniqueMemberIds.some(
        (id) => !Number.isInteger(id) || id <= 0,
      )
    ) {
      throw new BadRequestException(
        'All project member IDs must be valid positive numbers.',
      );
    }

    if (uniqueMemberIds.length === 0) {
      return [];
    }

    const memberships = await this.workspaceMemberRepository.find({
      where: {
        workspaceId,
        userId: In(uniqueMemberIds),
      },
    });

    if (memberships.length !== uniqueMemberIds.length) {
      throw new BadRequestException(
        'All selected project members must belong to this workspace.',
      );
    }

    const hasViewer = memberships.some(
      (membership) => membership.role === WorkspaceRole.VIEWER,
    );

    if (hasViewer) {
      throw new BadRequestException(
        'Workspace VIEWER users cannot be assigned as project members or Team Leads.',
      );
    }

    return uniqueMemberIds;
  }

  // Find and validate a Project Team Lead.
  private async findLead(
    leadId: number,
    workspaceId: number,
  ) {
    if (!Number.isInteger(leadId) || leadId <= 0) {
      throw new BadRequestException(
        'Project Team Lead ID must be a valid positive number.',
      );
    }

    const user = await this.userRepository.findOneBy({
      id: leadId,
    });

    if (!user) {
      throw new NotFoundException(
        `User with ID ${leadId} not found.`,
      );
    }

    const membership = await this.workspaceMemberRepository.findOne({
      where: {
        workspaceId,
        userId: leadId,
      },
    });

    if (!membership) {
      throw new BadRequestException(
        'The Project Team Lead must be a member of this workspace.',
      );
    }

    if (membership.role === WorkspaceRole.VIEWER) {
      throw new BadRequestException(
        'Workspace VIEWER users cannot be selected as Project Team Leads.',
      );
    }

    return user;
  }

  // Synchronize project membership without deleting and recreating
  // existing membership records.
  // An optional transaction manager keeps role changes atomic.
  private async syncProjectMembers(
    projectId: number,
    workspaceId: number,
    memberIds: number[],
    leadId: number,
    manager?: EntityManager,
  ) {
    const memberRepository = manager
      ? manager.getRepository(ProjectMember)
      : this.projectMemberRepository;

    const selectedMemberIds = [
      ...new Set([...memberIds, leadId]),
    ];

    const validMemberIds = await this.validateProjectMemberIds(
      selectedMemberIds,
      workspaceId,
    );

    const existingMembers = await memberRepository.find({
      where: { projectId },
    });

    const existingMemberMap = new Map(
      existingMembers.map((member) => [
        member.userId,
        member,
      ]),
    );

    const membersToSave = validMemberIds.map((userId) => {
      const existingMember = existingMemberMap.get(userId);

      if (existingMember) {
        existingMember.role =
          userId === leadId
            ? ProjectRole.TEAM_LEAD
            : existingMember.role === ProjectRole.VIEWER
              ? ProjectRole.VIEWER
              : ProjectRole.MEMBER;

        return existingMember;
      }

      return memberRepository.create({
        projectId,
        userId,
        role:
          userId === leadId
            ? ProjectRole.TEAM_LEAD
            : ProjectRole.MEMBER,
      });
    });

    if (membersToSave.length > 0) {
      await memberRepository.save(membersToSave);
    }

    const removedMemberIds = existingMembers
      .filter(
        (member) => !validMemberIds.includes(member.userId),
      )
      .map((member) => member.id);

    if (removedMemberIds.length > 0) {
      await memberRepository.delete({
        id: In(removedMemberIds),
      });
    }
  }

  // Add a workspace member to a project with a MEMBER or VIEWER role.
  // Workspace ADMIN and Project TEAM_LEAD can add project members.
  async addMember(
    projectId: number,
    memberData: AddProjectMemberDto,
    requestingUserId: number,
  ) {
    const project = await this.projectRepository.findOne({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundException(
        `Project with ID ${projectId} not found.`,
      );
    }

    const requestingMembership =
      await this.projectMemberRepository.findOne({
        where: {
          projectId,
          userId: requestingUserId,
        },
      });

    const workspaceMembership =
      project.workspaceId
        ? await this.workspaceMemberRepository.findOne({
            where: {
              workspaceId: project.workspaceId,
              userId: requestingUserId,
            },
          })
        : null;

    const isWorkspaceAdmin =
      workspaceMembership?.role === WorkspaceRole.ADMIN;

    const isTeamLead =
      requestingMembership?.role === ProjectRole.TEAM_LEAD;

    if (!isWorkspaceAdmin && !isTeamLead) {
      throw new ForbiddenException(
        'Only Workspace ADMINs or the Project Team Lead can add project members.',
      );
    }

    if (!Number.isInteger(memberData.userId) || memberData.userId <= 0) {
      throw new BadRequestException(
        'A valid positive user ID is required.',
      );
    }

    if (
      memberData.role !== ProjectRole.MEMBER &&
      memberData.role !== ProjectRole.VIEWER
    ) {
      throw new BadRequestException(
        'Project role must be MEMBER or VIEWER.',
      );
    }

    if (!project.workspaceId) {
      throw new BadRequestException(
        'This project is not associated with a workspace.',
      );
    }

    const workspaceMembershipForUser =
      await this.workspaceMemberRepository.findOne({
        where: {
          workspaceId: project.workspaceId,
          userId: memberData.userId,
        },
      });

    if (!workspaceMembershipForUser) {
      throw new BadRequestException(
        'The selected user must belong to this project workspace.',
      );
    }

    if (workspaceMembershipForUser.role === WorkspaceRole.VIEWER) {
      throw new BadRequestException(
        'Workspace VIEWER users cannot be assigned to projects.',
      );
    }

    const user = await this.userRepository.findOneBy({
      id: memberData.userId,
    });

    if (!user) {
      throw new NotFoundException(
        `User with ID ${memberData.userId} not found.`,
      );
    }

    const existingProjectMembership =
      await this.projectMemberRepository.findOne({
        where: {
          projectId,
          userId: memberData.userId,
        },
      });

    if (existingProjectMembership) {
      throw new ConflictException(
        'This user is already a member of the project.',
      );
    }

    const newMembership = this.projectMemberRepository.create({
      projectId,
      userId: memberData.userId,
      role: memberData.role,
    });

    await this.projectMemberRepository.save(newMembership);

    const createdMembership =
      await this.projectMemberRepository.findOne({
        where: {
          projectId,
          userId: memberData.userId,
        },
        relations: {
          user: true,
        },
      });

    if (!createdMembership) {
      throw new NotFoundException(
        'The project member was added but could not be retrieved.',
      );
    }

    await this.notifyProjectMember(
      memberData.userId,
      project,
      'Added to a project',
      `You have been added to the project ${project.name}.`,
      {
        role: memberData.role,
        addedBy: requestingUserId,
      },
    );

    return createdMembership;
  }

  // Retrieve a project if the user is an explicit project member
  // OR an ADMIN of the workspace containing that project.
  async findOne(id: number, userId: number) {
    const project = await this.projectRepository.findOne({
      where: { id },
      relations: {
        lead: true,
        projectMembers: {
          user: true,
        },
      },
    });

    if (!project) {
      throw new NotFoundException(
        `Project with ID ${id} not found.`,
      );
    }

    const projectMembership =
      await this.projectMemberRepository.findOne({
        where: {
          projectId: id,
          userId,
        },
      });

    const workspaceMembership =
      project.workspaceId
        ? await this.workspaceMemberRepository.findOne({
            where: {
              workspaceId: project.workspaceId,
              userId,
            },
          })
        : null;

    const isWorkspaceAdmin =
      workspaceMembership?.role === WorkspaceRole.ADMIN;

    if (!projectMembership && !isWorkspaceAdmin) {
      throw new NotFoundException(
        'Project not found or you do not have access to it.',
      );
    }

    return project;
  }

  // Create a new project.
  async create(
    projectData: ProjectData & { workspaceId: number },
    requestingUserId: number,
  ) {
    const {
      workspaceId,
      leadId,
      memberIds,
      ...projectDetails
    } = projectData;

    if (!workspaceId || !Number.isInteger(workspaceId)) {
      throw new BadRequestException(
        'A valid Workspace ID is required to create a project.',
      );
    }

    // Only Workspace ADMINs can create projects.
    const workspaceMembership = await this.findMembership(
      workspaceId,
      requestingUserId,
    );

    if (workspaceMembership.role !== WorkspaceRole.ADMIN) {
      throw new ForbiddenException(
        'Only workspace admins can create projects.',
      );
    }

    // If no lead is selected, the creator becomes the Team Lead.
    const selectedLeadId =
      leadId !== undefined && leadId !== null
        ? leadId
        : requestingUserId;

    const projectLead = await this.findLead(
      selectedLeadId,
      workspaceId,
    );

    const selectedMemberIds = new Set(memberIds ?? []);
    selectedMemberIds.add(projectLead.id);

    const validMemberIds = await this.validateProjectMemberIds(
      [...selectedMemberIds],
      workspaceId,
    );

    const project = this.projectRepository.create({
      ...projectDetails,
      workspaceId,
      lead: projectLead,
      leadId: projectLead.id,
    });

    const savedProject = await this.projectRepository.save(project);

    await this.syncProjectMembers(
      savedProject.id,
      workspaceId,
      validMemberIds,
      projectLead.id,
    );

    // Notify initially selected members and the Team Lead.
    // Do not notify the user who created the project.
    const initialRecipients = validMemberIds.filter(
      (memberId) => memberId !== requestingUserId,
    );

    for (const recipientId of initialRecipients) {
      const isLead = recipientId === projectLead.id;

      await this.notifyProjectMember(
        recipientId,
        savedProject,
        isLead
          ? 'Assigned as Project Team Lead'
          : 'Added to a new project',
        isLead
          ? `You have been assigned as the Team Lead of ${savedProject.name}.`
          : `You have been added to the project ${savedProject.name}.`,
        {
          role: isLead
            ? ProjectRole.TEAM_LEAD
            : ProjectRole.MEMBER,
          createdBy: requestingUserId,
        },
      );
    }

    const createdProject = await this.projectRepository.findOne({
      where: { id: savedProject.id },
      relations: {
        lead: true,
        projectMembers: {
          user: true,
        },
      },
    });

    if (!createdProject) {
      throw new NotFoundException(
        'The project was created but could not be retrieved.',
      );
    }

    return createdProject;
  }

  // Retrieve projects where the user is an explicit project member
  // OR where the user is an ADMIN of the project's workspace.
  async findAll(userId: number) {
    const projectMemberships =
      await this.projectMemberRepository.find({
        where: { userId },
      });

    const projectIds = projectMemberships.map(
      (membership) => membership.projectId,
    );

    const adminWorkspaceMemberships =
      await this.workspaceMemberRepository.find({
        where: {
          userId,
          role: WorkspaceRole.ADMIN,
        },
      });

    const adminWorkspaceIds = adminWorkspaceMemberships.map(
      (membership) => membership.workspaceId,
    );

    let adminProjectIds: number[] = [];

    if (adminWorkspaceIds.length > 0) {
      const adminProjects = await this.projectRepository.find({
        where: {
          workspaceId: In(adminWorkspaceIds),
        },
        select: {
          id: true,
        },
      });

      adminProjectIds = adminProjects.map(
        (project) => project.id,
      );
    }

    const accessibleProjectIds = [
      ...new Set([
        ...projectIds,
        ...adminProjectIds,
      ]),
    ];

    if (accessibleProjectIds.length === 0) {
      return [];
    }

    return this.projectRepository.find({
      where: {
        id: In(accessibleProjectIds),
      },
      relations: {
        lead: true,
        projectMembers: {
          user: true,
        },
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  // Update an existing project.
  // Workspace ADMIN and Project TEAM_LEAD can manage project details.
  // Only these same roles can transfer Team Lead responsibility.
  async update(
    id: number,
    updateData: ProjectData,
    userId: number,
  ) {
    const project = await this.projectRepository.findOne({
      where: { id },
      relations: {
        lead: true,
        projectMembers: {
          user: true,
        },
      },
    });

    if (!project) {
      throw new NotFoundException(
        `Project with ID ${id} not found.`,
      );
    }

    const projectMembership =
      await this.projectMemberRepository.findOne({
        where: {
          projectId: id,
          userId,
        },
      });

    const workspaceMembership =
      project.workspaceId
        ? await this.workspaceMemberRepository.findOne({
            where: {
              workspaceId: project.workspaceId,
              userId,
            },
          })
        : null;

    const isWorkspaceAdmin =
      workspaceMembership?.role === WorkspaceRole.ADMIN;

    const isTeamLead =
      projectMembership?.role === ProjectRole.TEAM_LEAD;

    if (!isWorkspaceAdmin && !isTeamLead) {
      throw new ForbiddenException(
        'Only Workspace ADMINs or the Project Team Lead can update project details and manage project members.',
      );
    }

    if (!project.workspaceId) {
      throw new BadRequestException(
        'This project is not associated with a workspace.',
      );
    }

    const {
      leadId,
      memberIds,
      ...projectDetails
    } = updateData;

    const previousMemberIds = project.projectMembers.map(
      (member) => member.userId,
    );

    const previousLeadId = project.leadId;

    const changingLead =
      leadId !== undefined &&
      (leadId ?? null) !== (project.leadId ?? null);

    if (changingLead && leadId === null) {
      throw new BadRequestException(
        'A project must always have an assigned Team Lead. Assign another user instead of clearing the Team Lead.',
      );
    }

    const currentMemberIds = project.projectMembers.map(
      (member) => member.userId,
    );

    const requestedMemberIds =
      memberIds !== undefined
        ? [...new Set(memberIds)]
        : currentMemberIds;

    const selectedLeadId = changingLead
      ? leadId!
      : project.leadId;

    if (selectedLeadId === null || selectedLeadId === undefined) {
      throw new BadRequestException(
        'This project does not have an assigned Team Lead.',
      );
    }

    // A replacement Team Lead must already be an explicit member
    // of this project. Workspace membership alone is not sufficient.
    if (changingLead) {
      const replacementIsProjectMember =
        project.projectMembers.some(
          (member) => member.userId === selectedLeadId,
        );

      if (!replacementIsProjectMember) {
        throw new BadRequestException(
          'The new Team Lead must already be a member of this project. Add them to the project before transferring leadership.',
        );
      }
    }

    const selectedLead = changingLead
      ? await this.findLead(
          selectedLeadId,
          project.workspaceId,
        )
      : project.lead;

    const finalMemberIds = new Set(requestedMemberIds);

    // The new Team Lead must remain in the project.
    finalMemberIds.add(selectedLeadId);

    // The previous Team Lead must remain in the project as MEMBER.
    // This also prevents an omitted memberIds array entry from
    // accidentally removing the previous Team Lead during transfer.
    if (changingLead && previousLeadId !== null) {
      finalMemberIds.add(previousLeadId);
    }

    await this.validateProjectMemberIds(
      [...finalMemberIds],
      project.workspaceId,
    );

    const removedMemberIds = previousMemberIds.filter(
      (memberId) => !finalMemberIds.has(memberId),
    );

    Object.assign(project, projectDetails);

    if (changingLead) {
      project.lead = selectedLead ?? null;
      project.leadId = selectedLeadId;
    }

    // Save the project and synchronize its member roles in one
    // database transaction. If either operation fails, both roll back.
    const updatedProject = await this.projectRepository.manager.transaction(
      async (manager) => {
        const transactionProjectRepository =
          manager.getRepository(Project);

        await transactionProjectRepository.save(project);

        if (memberIds !== undefined || changingLead) {
          await this.syncProjectMembers(
            project.id,
            project.workspaceId!,
            [...finalMemberIds],
            selectedLeadId,
            manager,
          );
        }

        const result = await transactionProjectRepository.findOne({
          where: { id },
          relations: {
            lead: true,
            projectMembers: {
              user: true,
            },
          },
        });

        if (!result) {
          throw new NotFoundException(
            `Project with ID ${id} not found after updating.`,
          );
        }

        return result;
      },
    );

    // Notify newly added members.
    const newlyAddedMemberIds = [...finalMemberIds].filter(
      (memberId) => !previousMemberIds.includes(memberId),
    );

    for (const recipientId of newlyAddedMemberIds) {
      if (changingLead && recipientId === selectedLeadId) {
        continue;
      }

      await this.notifyProjectMember(
        recipientId,
        updatedProject,
        'Added to a project',
        `You have been added to the project ${updatedProject.name}.`,
        {
          role:
            recipientId === selectedLeadId
              ? ProjectRole.TEAM_LEAD
              : ProjectRole.MEMBER,
          addedBy: userId,
        },
      );
    }

    // Notify the new Team Lead when leadership changes.
    if (changingLead && selectedLeadId !== previousLeadId) {
      await this.notifyProjectMember(
        selectedLeadId,
        updatedProject,
        'Assigned as Project Team Lead',
        `You have been assigned as the Team Lead of ${updatedProject.name}.`,
        {
          previousLeadId,
          newLeadId: selectedLeadId,
          assignedBy: userId,
        },
      );

      // Notify the previous Team Lead about the role change.
      if (previousLeadId !== null) {
        await this.notifyProjectMember(
          previousLeadId,
          updatedProject,
          'Project Team Lead role transferred',
          `You are now a MEMBER of ${updatedProject.name}.`,
          {
            previousLeadId,
            newLeadId: selectedLeadId,
            newRole: ProjectRole.MEMBER,
            transferredBy: userId,
          },
        );
      }
    }

    // Notify every member removed from this project.
    for (const recipientId of removedMemberIds) {
      await this.notifyProjectMember(
        recipientId,
        updatedProject,
        'Removed from a project',
        `You have been removed from the project ${updatedProject.name}.`,
        {
          removedFromProject: true,
          removedBy: userId,
          previousLeadId,
        },
        '/dashboard',
      );
    }

    return updatedProject;
  }

  // Delete a project.
  // ONLY Workspace ADMIN can delete projects.
  // Project TEAM_LEAD cannot delete the project.
  async remove(id: number, userId: number) {
    const project = await this.projectRepository.findOne({
      where: { id },
    });

    if (!project) {
      throw new NotFoundException(
        `Project with ID ${id} not found.`,
      );
    }

    const workspaceMembership =
      project.workspaceId
        ? await this.workspaceMemberRepository.findOne({
            where: {
              workspaceId: project.workspaceId,
              userId,
            },
          })
        : null;

    const isWorkspaceAdmin =
      workspaceMembership?.role === WorkspaceRole.ADMIN;

    if (!isWorkspaceAdmin) {
      throw new ForbiddenException(
        'Only a Workspace ADMIN can delete this project. Project Team Leads do not have permission to delete projects.',
      );
    }

    await this.projectRepository.remove(project);

    return {
      message: `Project with ID ${id} deleted successfully.`,
    };
  }
}
