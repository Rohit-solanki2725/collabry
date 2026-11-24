
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
  CreateDateColumn,
} from 'typeorm';

import type { Relation } from 'typeorm';

import { Project } from './project.entity.js';
import { User } from '../../users/entities/user.entity.js';

export enum ProjectRole {
  TEAM_LEAD = 'TEAM_LEAD',
  MEMBER = 'MEMBER',
  VIEWER = 'VIEWER',
}

@Entity('project_members')
@Index(
  'UQ_project_member_user_project',
  ['userId', 'projectId'],
  { unique: true },
)
export class ProjectMember {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  projectId: number;

  @Column()
  userId: number;

  @Column({
    type: 'enum',
    enum: ProjectRole,
    default: ProjectRole.MEMBER,
  })
  role: ProjectRole;

  @ManyToOne(() => Project, (project) => project.projectMembers, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'projectId' })
  project: Relation<Project>;

  @ManyToOne(() => User, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId' })
  user: Relation<User>;

  @CreateDateColumn()
  joinedAt: Date;
}
