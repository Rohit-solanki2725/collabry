
import {
  Injectable,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { User } from './entities/user.entity.js';

interface UpdateProfileData {
  name?: string;
  email?: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  // Create a new user
  async create(
    name: string,
    email: string,
    passwordHash: string,
  ): Promise<User> {
    const newUser = this.usersRepository.create({
      name,
      email,
      password: passwordHash,
    });

    return this.usersRepository.save(newUser);
  }

  // Find a user by email
  async findByEmail(
    email: string,
    includePassword = false,
  ): Promise<User | null> {
    const query = this.usersRepository
      .createQueryBuilder('user')
      .where('user.email = :email', { email });

    if (includePassword) {
      query.addSelect('user.password');
    }

    return query.getOne();
  }

  // Find a user by ID
  async findById(
    id: number,
    includeRefreshToken = false,
  ): Promise<User | null> {
    const query = this.usersRepository
      .createQueryBuilder('user')
      .where('user.id = :id', { id });

    if (includeRefreshToken) {
      query.addSelect('user.refreshToken');
    }

    return query.getOne();
  }

  // Find a user by ID and explicitly include the password hash
  async findByIdWithPassword(id: number): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.id = :id', { id })
      .getOne();
  }

  // Update the currently logged-in user's profile
  async updateProfile(
    userId: number,
    updateData: UpdateProfileData,
  ): Promise<User | null> {
    const user = await this.findById(userId);

    if (!user) {
      return null;
    }

    const hasName = updateData.name !== undefined;
    const hasEmail = updateData.email !== undefined;

    if (!hasName && !hasEmail) {
      throw new BadRequestException(
        'Please provide at least one field to update',
      );
    }

    if (hasName) {
      if (
        typeof updateData.name !== 'string' ||
        !updateData.name.trim()
      ) {
        throw new BadRequestException(
          'Name cannot be empty',
        );
      }

      user.name = updateData.name.trim();
    }

    if (hasEmail) {
      if (
        typeof updateData.email !== 'string' ||
        !updateData.email.trim()
      ) {
        throw new BadRequestException(
          'Email cannot be empty',
        );
      }

      const email = updateData.email.trim();

      const existingUser = await this.findByEmail(email);

      if (existingUser && existingUser.id !== userId) {
        throw new ConflictException(
          'This email is already registered',
        );
      }

      user.email = email;
    }

    return this.usersRepository.save(user);
  }

  // Update password and invalidate the existing refresh token
  async updatePassword(
    userId: number,
    passwordHash: string,
  ): Promise<void> {
    await this.usersRepository.update(userId, {
      password: passwordHash,
      refreshToken: null,
    });
  }

  // Save or update a user's hashed refresh token
  async updateRefreshToken(
    userId: number,
    refreshTokenHash: string | null,
  ): Promise<void> {
    await this.usersRepository.update(
      userId,
      { refreshToken: refreshTokenHash },
    );
  }

  // Check whether an email is already registered
  async emailExists(email: string): Promise<boolean> {
    const count = await this.usersRepository.count({
      where: { email },
    });

    return count > 0;
  }
}
