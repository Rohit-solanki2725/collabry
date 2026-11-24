
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';

import { WorkspacesService } from './workspaces.service.js';
import { CreateWorkspaceDto } from './dto/create-workspace.dto.js';
import { AddWorkspaceMemberDto } from './dto/add-workspace-member.dto.js';
import { UpdateWorkspaceMemberRoleDto } from './dto/update-workspace-member-role.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('workspaces')
@UseGuards(JwtAuthGuard)
export class WorkspacesController {
  constructor(
    private readonly workspacesService: WorkspacesService,
  ) {}

  // Create a new workspace
  @Post()
  createWorkspace(
    @Request() req: { user: { userId: number } },
    @Body() createWorkspaceDto: CreateWorkspaceDto,
  ) {
    return this.workspacesService.createWorkspace(
      req.user.userId,
      createWorkspaceDto.name,
      createWorkspaceDto.description,
    );
  }

  // Get all workspaces of the logged-in user
  @Get()
  getUserWorkspaces(
    @Request() req: { user: { userId: number } },
  ) {
    return this.workspacesService.getUserWorkspaces(
      req.user.userId,
    );
  }

  // Get a particular workspace
  @Get(':id')
  getWorkspaceById(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { userId: number } },
  ) {
    return this.workspacesService.getWorkspaceById(
      id,
      req.user.userId,
    );
  }

  // Get all members of a workspace
  @Get(':id/members')
  getWorkspaceMembers(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { userId: number } },
  ) {
    return this.workspacesService.getWorkspaceMembers(
      id,
      req.user.userId,
    );
  }

  // Add an existing registered user by email
  @Post(':id/members')
  addWorkspaceMember(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { userId: number } },
    @Body() addWorkspaceMemberDto: AddWorkspaceMemberDto,
  ) {
    return this.workspacesService.addWorkspaceMember(
      id,
      req.user.userId,
      addWorkspaceMemberDto.email,
      addWorkspaceMemberDto.role,
    );
  }

  // Update a workspace member's role
  @Patch(':id/members/:userId/role')
  updateWorkspaceMemberRole(
    @Param('id', ParseIntPipe) id: number,
    @Param('userId', ParseIntPipe) userId: number,
    @Request() req: { user: { userId: number } },
    @Body() updateRoleDto: UpdateWorkspaceMemberRoleDto,
  ) {
    return this.workspacesService.updateWorkspaceMemberRole(
      id,
      req.user.userId,
      userId,
      updateRoleDto.role,
    );
  }

  // Remove a member from a workspace
  @Delete(':id/members/:userId')
  removeWorkspaceMember(
    @Param('id', ParseIntPipe) id: number,
    @Param('userId', ParseIntPipe) userId: number,
    @Request() req: { user: { userId: number } },
  ) {
    return this.workspacesService.removeWorkspaceMember(
      id,
      req.user.userId,
      userId,
    );
  }
}
