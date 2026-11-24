
import {
  Controller,
  Get,
  Patch,
  Body,
  Req,
  UseGuards,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';

import type { Request } from 'express';

import { UsersService } from './users.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId?: number;
    sub?: number;
    id?: number;
  };
}

interface UpdateProfileDto {
  name?: string;
  email?: string;
}

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
  ) {}

  // Get the currently logged-in user's profile
  @Get('me')
  async getMyProfile(
    @Req() request: AuthenticatedRequest,
  ) {
    const userId =
      request.user?.userId ??
      request.user?.sub ??
      request.user?.id;

    if (!userId) {
      throw new UnauthorizedException(
        'User authentication information is missing',
      );
    }

    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  // Update the currently logged-in user's profile
  @Patch('me')
  async updateMyProfile(
    @Req() request: AuthenticatedRequest,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    const userId =
      request.user?.userId ??
      request.user?.sub ??
      request.user?.id;

    if (!userId) {
      throw new UnauthorizedException(
        'User authentication information is missing',
      );
    }

    const user = await this.usersService.updateProfile(
      userId,
      updateProfileDto,
    );

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
