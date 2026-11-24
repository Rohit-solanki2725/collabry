
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { UsersService } from '../users/users.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';

interface RefreshTokenPayload {
  sub: number;
  email: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  // Get the separate secret used for refresh tokens
  private getRefreshTokenSecret(): string {
    const secret = this.configService.get<string>(
      'REFRESH_TOKEN_SECRET',
    );

    if (!secret) {
      throw new Error(
        'REFRESH_TOKEN_SECRET is not configured in .env',
      );
    }

    return secret;
  }

  // Generate a new access token and refresh token
  private async generateTokens(userId: number, email: string) {
    const payload = {
      sub: userId,
      email,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    const refreshToken = await this.jwtService.signAsync(
      payload,
      {
        secret: this.getRefreshTokenSecret(),
        expiresIn: '7d',
      },
    );

    return {
      accessToken,
      refreshToken,
    };
  }

  // Register a new user
  async register(registerDto: RegisterDto) {
    const { name, email, password, confirmPassword } = registerDto;

    if (password !== confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException(
        'Password must not exceed 72 bytes',
      );
    }

    const existingUser = await this.usersService.findByEmail(email);

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const newUser = await this.usersService.create(
      name,
      email,
      passwordHash,
    );

    return {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      createdAt: newUser.createdAt,
    };
  }

  // Log in an existing user
  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    const user = await this.usersService.findByEmail(email, true);

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.generateTokens(user.id, user.email);

    // Store only the hashed refresh token in the database.
    const refreshTokenHash = await bcrypt.hash(
      tokens.refreshToken,
      12,
    );

    await this.usersService.updateRefreshToken(
      user.id,
      refreshTokenHash,
    );

    return {
      ...tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    };
  }

  // Change the password of an existing user
  async changePassword(
    userId: number,
    changePasswordDto: ChangePasswordDto,
  ) {
    const {
      currentPassword,
      newPassword,
      confirmNewPassword,
    } = changePasswordDto;

    if (newPassword !== confirmNewPassword) {
      throw new BadRequestException(
        'New password and confirmation do not match',
      );
    }

    if (Buffer.byteLength(currentPassword, 'utf8') > 72) {
      throw new UnauthorizedException(
        'Current password is incorrect',
      );
    }

    if (Buffer.byteLength(newPassword, 'utf8') > 72) {
      throw new BadRequestException(
        'New password must not exceed 72 bytes',
      );
    }

    if (currentPassword === newPassword) {
      throw new BadRequestException(
        'New password must be different from your current password',
      );
    }

    const user = await this.usersService.findByIdWithPassword(userId);

    if (!user) {
      throw new UnauthorizedException('User account not found');
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password,
    );

    if (!isCurrentPasswordValid) {
      throw new UnauthorizedException(
        'Current password is incorrect',
      );
    }

    const newPasswordHash = await bcrypt.hash(
      newPassword,
      12,
    );

    await this.usersService.updatePassword(
      userId,
      newPasswordHash,
    );

    return {
      message: 'Password changed successfully. Please log in again.',
    };
  }

  // Refresh an expired access token
  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is missing');
    }

    let payload: RefreshTokenPayload;

    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        refreshToken,
        {
          secret: this.getRefreshTokenSecret(),
        },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.usersService.findById(
      payload.sub,
      true,
    );

    if (!user || !user.refreshToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const isRefreshTokenValid = await bcrypt.compare(
      refreshToken,
      user.refreshToken,
    );

    if (!isRefreshTokenValid) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Generate new tokens and rotate the refresh token.
    const tokens = await this.generateTokens(
      user.id,
      user.email,
    );

    const newRefreshTokenHash = await bcrypt.hash(
      tokens.refreshToken,
      12,
    );

    await this.usersService.updateRefreshToken(
      user.id,
      newRefreshTokenHash,
    );

    return tokens;
  }

  // Invalidate the refresh token during logout
  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }

    try {
      const payload =
        await this.jwtService.verifyAsync<RefreshTokenPayload>(
          refreshToken,
          {
            secret: this.getRefreshTokenSecret(),
          },
        );

      const user = await this.usersService.findById(
        payload.sub,
        true,
      );

      if (!user || !user.refreshToken) {
        return;
      }

      const isRefreshTokenValid = await bcrypt.compare(
        refreshToken,
        user.refreshToken,
      );

      if (isRefreshTokenValid) {
        await this.usersService.updateRefreshToken(
          user.id,
          null,
        );
      }
    } catch {
      // An invalid or expired refresh token needs no database update.
    }
  }
}
