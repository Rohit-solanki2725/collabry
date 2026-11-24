
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  MaxLength,
} from 'class-validator';

import { WorkspaceRole } from '../../workspaces/entities/workspace-member.entity.js';

export class CreateInvitationDto {
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  email: string;

  @IsOptional()
  @IsEnum([WorkspaceRole.MEMBER, WorkspaceRole.VIEWER])
  role?: WorkspaceRole = WorkspaceRole.MEMBER;
}
