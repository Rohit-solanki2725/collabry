
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsIn,
  MaxLength,
  IsDateString,
  IsInt,
  Min,
} from 'class-validator';

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsIn(['To Do', 'In Progress', 'Completed'])
  status?: string;

  @IsOptional()
  @IsIn(['Low', 'Medium', 'High'])
  priority?: string;

  // Legacy display field; ownership will use assigneeId.
  @IsOptional()
  @IsString()
  @MaxLength(100)
  assignee?: string | null;

  // ID of the project member assigned to this task.
  @IsOptional()
  @IsInt()
  @Min(1)
  assigneeId?: number | null;

  @IsOptional()
  @IsDateString({ strict: true, strictSeparator: true })
  dueDate?: string | null;
}
