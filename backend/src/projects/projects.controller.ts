
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
  UnauthorizedException,
} from '@nestjs/common';

import { ProjectsService } from './projects.service.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AddProjectMemberDto } from './dto/add-project-member.dto.js';

interface AuthenticatedRequest {
  user: {
    userId?: number;
    id?: number;
    sub?: number;
  };
}

type ProjectData = {
  name?: string;
  description?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  priority?: string;
  visibility?: string;
  status?: string;
  leadId?: number | null;
  memberIds?: number[];
};

type CreateProjectData = ProjectData & {
  workspaceId: number;
};

@Controller('projects')
@UseGuards(JwtAuthGuard)
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
  ) {}

  // Get the authenticated user's ID from the JWT request
  private getUserId(request: AuthenticatedRequest): number {
    const userId =
      request.user?.userId ??
      request.user?.id ??
      request.user?.sub;

    const parsedUserId = Number(userId);

    if (!Number.isInteger(parsedUserId) || parsedUserId <= 0) {
      throw new UnauthorizedException(
        'Unable to identify the authenticated user.',
      );
    }

    return parsedUserId;
  }

  // Create a project
  @Post()
  create(
    @Body() projectData: CreateProjectData,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = this.getUserId(request);

    return this.projectsService.create(projectData, userId);
  }

  // Add a member to a project with a specified role
  @Post(':projectId/members')
  addMember(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() memberData: AddProjectMemberDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = this.getUserId(request);

    return this.projectsService.addMember(
      projectId,
      memberData,
      userId,
    );
  }

  // Get all projects belonging to the user's workspaces
  @Get()
  findAll(@Req() request: AuthenticatedRequest) {
    const userId = this.getUserId(request);

    return this.projectsService.findAll(userId);
  }

  // Get one project by ID
  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = this.getUserId(request);

    return this.projectsService.findOne(id, userId);
  }

  // Update a project
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateData: ProjectData,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = this.getUserId(request);

    return this.projectsService.update(id, updateData, userId);
  }

  // Delete a project
  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = this.getUserId(request);

    return this.projectsService.remove(id, userId);
  }
}
