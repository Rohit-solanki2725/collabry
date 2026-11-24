
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';

import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';

import { TaskService } from './task.service.js';
import { CreateTaskDto } from './dto/create-task.dto.js';
import { UpdateTaskDto } from './dto/update-task.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    email: string;
  };
}

@Controller('projects/:projectId/tasks')
@UseGuards(AuthGuard('jwt'))
export class TaskController {
  constructor(
    private readonly taskService: TaskService,
  ) {}

  // Create a task inside a project
  @Post()
  create(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() createTaskDto: CreateTaskDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.taskService.create(
      projectId,
      createTaskDto,
      request.user.userId,
    );
  }

  // Get all tasks belonging to a project
  @Get()
  findAllByProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.taskService.findAllByProject(
      projectId,
      request.user.userId,
    );
  }

  // Get project task progress
  @Get('progress')
  calculateProgress(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.taskService.calculateProgress(
      projectId,
      request.user.userId,
    );
  }

  // Get one task belonging to a project
  @Get(':id')
  findOne(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.taskService.findOne(
      projectId,
      id,
      request.user.userId,
    );
  }

  // Update a task belonging to a project
  @Patch(':id')
  update(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() updateTaskDto: UpdateTaskDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.taskService.update(
      projectId,
      id,
      updateTaskDto,
      request.user.userId,
    );
  }

  // Delete a task belonging to a project
  @Delete(':id')
  remove(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.taskService.remove(
      projectId,
      id,
      request.user.userId,
    );
  }
}
