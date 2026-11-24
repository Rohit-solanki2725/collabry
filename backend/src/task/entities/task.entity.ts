
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

import type { Relation } from 'typeorm';

import { Project } from '../../projects/entities/project.entity.js';
import { User } from '../../users/entities/user.entity.js';

@Entity('tasks')
export class Task {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 150 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null = null;

  @Column({ type: 'varchar', length: 30, default: 'To Do' })
  status: string = 'To Do';

  @Column({ type: 'varchar', length: 20, default: 'Medium' })
  priority: string = 'Medium';

  // Existing assignment name (preserved for backward compatibility).
  @Column({ type: 'varchar', length: 100, nullable: true })
  assignee: string | null = null;

  // Actual assigned user's ID.
  @Column({ type: 'int', nullable: true })
  assigneeId: number | null = null;

  // Relation to the assigned user.
  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'assigneeId' })
  assigneeUser: Relation<User> | null;

  @Column({ type: 'date', nullable: true })
  dueDate: string | null = null;

  @ManyToOne(() => Project, (project) => project.tasks, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'projectId' })
  project: Relation<Project>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
