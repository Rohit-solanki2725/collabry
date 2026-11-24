import { IsEnum, IsInt, Min } from 'class-validator';
import { ProjectRole } from '../entities/project-member.entity.js';

export class AddProjectMemberDto {
  @IsInt()
  @Min(1)
  userId: number;

  @IsEnum([ProjectRole.MEMBER, ProjectRole.VIEWER])
  role: ProjectRole;
}