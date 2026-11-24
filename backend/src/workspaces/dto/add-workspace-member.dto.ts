
import {
  IsEmail,
  IsEnum,
} from 'class-validator';

import { WorkspaceRole } from '../entities/workspace-member.entity.js';

export class AddWorkspaceMemberDto {
  @IsEmail()
  email: string;

  @IsEnum(WorkspaceRole)
  role: WorkspaceRole;
}
