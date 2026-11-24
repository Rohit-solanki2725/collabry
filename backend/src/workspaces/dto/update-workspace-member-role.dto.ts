
import {
  IsEnum,
} from 'class-validator';

import { WorkspaceRole } from '../entities/workspace-member.entity.js';

export class UpdateWorkspaceMemberRoleDto {
  @IsEnum(WorkspaceRole)
  role: WorkspaceRole;
}
