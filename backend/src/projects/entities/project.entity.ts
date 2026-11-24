import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

import { Task } from '../../task/entities/task.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { Workspace } from '../../workspaces/entities/workspace.entity.js';
import { ProjectMember } from './project-member.entity.js';

@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null = null;

  @Column({ type: 'date', nullable: true })
  startDate: string | null = null;

  @Column({ type: 'date', nullable: true })
  dueDate: string | null = null;

  @Column({ type: 'varchar', length: 20, default: 'Medium' })
  priority: string = 'Medium';

  // Existing members column retained temporarily for migration
  @Column({ type: 'json', nullable: true })
  members: string[] | null = null;

  @Column({ type: 'varchar', length: 20, default: 'Workspace' })
  visibility: string = 'Workspace';

  @Column({ type: 'varchar', length: 30, default: 'In Progress' })
  status: string = 'In Progress';

  // Project belongs to a workspace
  @ManyToOne(() => Workspace, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'workspaceId' })
  workspace: Workspace | null;

  @Column({ nullable: true })
  workspaceId: number | null;

  // Project Team Leader
  @ManyToOne(() => User, (user) => user.ledProjects, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'leadId' })
  lead: User | null;

  @Column({ nullable: true })
  leadId: number | null;

  // Project members
  @OneToMany(
    () => ProjectMember,
    (projectMember) => projectMember.project,
  )
  projectMembers: ProjectMember[];

  // Project tasks
  @OneToMany(() => Task, (task) => task.project)
  tasks: Task[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}