
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Task } from './entities/task.entity.js';
import { Project } from '../projects/entities/project.entity.js';

import {
  ProjectMember,
  ProjectRole,
} from '../projects/entities/project-member.entity.js';

import { User } from '../users/entities/user.entity.js';

import {
  WorkspaceMember,
  WorkspaceRole,
} from '../workspaces/entities/workspace-member.entity.js';

import { CreateTaskDto } from './dto/create-task.dto.js';
import { UpdateTaskDto } from './dto/update-task.dto.js';

import {
  NotificationsService,
} from '../notifications/notifications.service.js';

import {
  NotificationType,
} from '../notifications/entities/notification.entity.js';

@Injectable()
export class TaskService {
  constructor(
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,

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

  private async notifyAssignee(
    task: Task,
    project: Project,
    assigneeId: number,
    assignedBy: number,
    isReassignment = false,
  ) {
    // Do not notify someone about assigning a task to themselves.
    if (assigneeId === assignedBy) {
      return;
    }

    await this.notificationsService.create({
      userId: assigneeId,
      type: NotificationType.TASK,
      title: isReassignment
        ? 'Task assigned to you'
        : 'New task assigned to you',
      message: isReassignment
        ? `The task "${task.title}" in ${project.name} has been assigned to you.`
        : `You have been assigned the task "${task.title}" in ${project.name}.`,
      link: `/projects/${project.id}?taskId=${task.id}`,
      metadata: {
        taskId: task.id,
        projectId: project.id,
        projectName: project.name,
        assignedBy,
        assigneeId,
      },
    });
  }

  // Verify project existence and authorize either
  // explicit project members or workspace ADMINs.
  private async getProjectAndMembership(
    projectId: number,
    userId: number,
  ) {
    const project = await this.projectRepository.findOneBy({
      id: projectId,
    });

    if (!project) {
      throw new NotFoundException(
        `Project with ID ${projectId} not found`,
      );
    }

    const membership = await this.projectMemberRepository.findOne({
      where: {
        projectId,
        userId,
      },
    });

    const workspaceMembership = project.workspaceId
      ? await this.workspaceMemberRepository.findOne({
          where: {
            workspaceId: project.workspaceId,
            userId,
          },
        })
      : null;

    const isWorkspaceAdmin =
      workspaceMembership?.role === WorkspaceRole.ADMIN;

    // A workspace ADMIN does not need a separate project membership.
    if (!membership && !isWorkspaceAdmin) {
      throw new ForbiddenException(
        'You do not have access to this project',
      );
    }

    return {
      project,
      membership,
      isWorkspaceAdmin,
    };
  }

  // Find a task and verify its project ownership.
  private async findTaskInProject(
    projectId: number,
    taskId: number,
  ) {
    const task = await this.taskRepository.findOne({
      where: {
        id: taskId,
        project: { id: projectId },
      },
      relations: {
        project: true,
      },
    });

    if (!task) {
      throw new NotFoundException(
        `Task with ID ${taskId} not found in project ${projectId}`,
      );
    }

    return task;
  }

  // Validate that the assigned user is an explicit project member.
  private async resolveAssignee(
    projectId: number,
    assigneeId: number,
  ) {
    const membership = await this.projectMemberRepository.findOne({
      where: {
        projectId,
        userId: assigneeId,
      },
    });

    if (!membership) {
      throw new BadRequestException(
        'Assigned user does not belong to this project',
      );
    }

    const user = await this.userRepository.findOne({
      where: {
        id: assigneeId,
      },
    });

    if (!user) {
      throw new NotFoundException(
        `User with ID ${assigneeId} not found`,
      );
    }

    return user;
  }

  // Create a task.
  // Workspace ADMIN and Project TEAM_LEAD can create tasks.
  async create(
    projectId: number,
    createTaskDto: CreateTaskDto,
    userId: number,
  ) {
    const {
      project,
      membership,
      isWorkspaceAdmin,
    } = await this.getProjectAndMembership(projectId, userId);

    const canCreateTask =
      isWorkspaceAdmin ||
      membership?.role === ProjectRole.TEAM_LEAD;

    if (!canCreateTask) {
      throw new ForbiddenException(
        'Only Workspace ADMINs or the Project Team Lead can create tasks',
      );
    }

    let assignee = createTaskDto.assignee ?? null;
    let assigneeId = createTaskDto.assigneeId ?? null;

    if (assigneeId !== null) {
      const user = await this.resolveAssignee(
        projectId,
        assigneeId,
      );

      assignee = user.name;
    }

    const task = this.taskRepository.create({
      ...createTaskDto,
      assignee,
      assigneeId,
      project,
    });

    const savedTask = await this.taskRepository.save(task);

    // Notify the assigned user after the task is saved.
    if (assigneeId !== null) {
      await this.notifyAssignee(
        savedTask,
        project,
        assigneeId,
        userId,
      );
    }

    return savedTask;
  }

  // Retrieve all tasks belonging to a project.
  async findAllByProject(
    projectId: number,
    userId: number,
  ) {
    await this.getProjectAndMembership(projectId, userId);

    return this.taskRepository.find({
      where: {
        project: { id: projectId },
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  // Retrieve one task belonging to a project.
  async findOne(
    projectId: number,
    taskId: number,
    userId: number,
  ) {
    await this.getProjectAndMembership(projectId, userId);

    return this.findTaskInProject(projectId, taskId);
  }

  // Update a task.
  // Workspace ADMIN and Project TEAM_LEAD can update any task.
  // Project MEMBER can update only their own assigned task.
  async update(
    projectId: number,
    taskId: number,
    updateTaskDto: UpdateTaskDto,
    userId: number,
  ) {
    const task = await this.findTaskInProject(
      projectId,
      taskId,
    );

    const {
      project,
      membership,
      isWorkspaceAdmin,
    } = await this.getProjectAndMembership(projectId, userId);

    const isTeamLead =
      membership?.role === ProjectRole.TEAM_LEAD;

    const isMember =
      membership?.role === ProjectRole.MEMBER;

    const canManageAnyTask =
      isWorkspaceAdmin || isTeamLead;

    const hasAssigneeId = Object.prototype.hasOwnProperty.call(
      updateTaskDto,
      'assigneeId',
    );

    const hasLegacyAssignee = Object.prototype.hasOwnProperty.call(
      updateTaskDto,
      'assignee',
    );

    // Workspace ADMIN and TEAM_LEAD can update any task
    // and manage task assignments.
    if (canManageAnyTask) {
      const previousAssigneeId = task.assigneeId;

      if (hasAssigneeId) {
        if (updateTaskDto.assigneeId === null) {
          task.assigneeId = null;
          task.assignee = null;
        } else {
          const user = await this.resolveAssignee(
            projectId,
            updateTaskDto.assigneeId!,
          );

          task.assigneeId = user.id;
          task.assignee = user.name;
        }
      } else if (hasLegacyAssignee) {
        task.assignee = updateTaskDto.assignee ?? null;
      }

      const {
        assignee: _assignee,
        assigneeId: _assigneeId,
        ...otherUpdates
      } = updateTaskDto;

      Object.assign(task, otherUpdates);

      const savedTask = await this.taskRepository.save(task);

      // Notify only when a new or different assignee is assigned.
      if (
        task.assigneeId !== null &&
        task.assigneeId !== previousAssigneeId
      ) {
        await this.notifyAssignee(
          savedTask,
          project,
          task.assigneeId,
          userId,
          previousAssigneeId !== null,
        );
      }

      return savedTask;
    }

    // VIEWER cannot modify tasks.
    if (membership?.role === ProjectRole.VIEWER) {
      throw new ForbiddenException(
        'Viewers cannot modify tasks',
      );
    }

    // MEMBER can only update tasks assigned to their own user ID.
    if (isMember) {
      if (task.assigneeId !== userId) {
        throw new ForbiddenException(
          'You can only modify tasks assigned to you',
        );
      }

      // MEMBER cannot change task assignment.
      if (hasAssigneeId || hasLegacyAssignee) {
        throw new ForbiddenException(
          'Members cannot reassign tasks',
        );
      }

      Object.assign(task, updateTaskDto);

      return this.taskRepository.save(task);
    }

    throw new ForbiddenException(
      'You do not have permission to modify this task',
    );
  }

  // Delete a task.
  // Workspace ADMIN and Project TEAM_LEAD can delete tasks.
  async remove(
    projectId: number,
    taskId: number,
    userId: number,
  ) {
    const task = await this.findTaskInProject(
      projectId,
      taskId,
    );

    const {
      membership,
      isWorkspaceAdmin,
    } = await this.getProjectAndMembership(projectId, userId);

    const canDeleteTask =
      isWorkspaceAdmin ||
      membership?.role === ProjectRole.TEAM_LEAD;

    if (!canDeleteTask) {
      throw new ForbiddenException(
        'Only Workspace ADMINs or the Project Team Lead can delete tasks',
      );
    }

    await this.taskRepository.remove(task);

    return {
      message: `Task with ID ${taskId} deleted successfully`,
    };
  }

  // Calculate project progress.
  async calculateProgress(
    projectId: number,
    userId: number,
  ) {
    await this.getProjectAndMembership(projectId, userId);

    const totalTasks = await this.taskRepository.count({
      where: {
        project: { id: projectId },
      },
    });

    const completedTasks = await this.taskRepository.count({
      where: {
        project: { id: projectId },
        status: 'Completed',
      },
    });

    const progress =
      totalTasks === 0
        ? 0
        : Math.round((completedTasks / totalTasks) * 100);

    return {
      projectId,
      totalTasks,
      completedTasks,
      progress,
    };
  }
}
