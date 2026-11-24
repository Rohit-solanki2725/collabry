
import type {
  ApiTask,
  TaskPriority,
  TaskStatus,
} from '../Api/taskApi';

// Task structure used by the frontend
export interface Task {
  id: number;
  projectId: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: string | null;
  assigneeId: number | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

// Convert backend task response into frontend Task structure
export function mapApiTask(apiTask: ApiTask): Task {
  return {
    id: apiTask.id,
    projectId: apiTask.project?.id ?? 0,
    title: apiTask.title,
    description: apiTask.description ?? '',
    status: apiTask.status,
    priority: apiTask.priority,
    assignee: apiTask.assignee,
    assigneeId: apiTask.assigneeId ?? null,
    dueDate: apiTask.dueDate,
    createdAt: apiTask.createdAt,
    updatedAt: apiTask.updatedAt,
  };
}
