
import { apiRequest } from './apiClient';

export type TaskStatus = 'To Do' | 'In Progress' | 'Completed';
export type TaskPriority = 'Low' | 'Medium' | 'High';

export interface ApiTask {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: string | null;
  assigneeId: number | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  project?: {
    id: number;
    name: string;
  };
}

export interface TaskPayload {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee?: string | null;
  assigneeId?: number | null;
  dueDate?: string | null;
}

export interface TaskProgress {
  projectId: number;
  totalTasks: number;
  completedTasks: number;
  progress: number;
}

// Retrieve all tasks for a project
export function getTasks(
  projectId: number | string,
): Promise<ApiTask[]> {
  return apiRequest<ApiTask[]>(
    `/projects/${encodeURIComponent(projectId)}/tasks`,
  );
}

// Retrieve one task
export function getTask(
  projectId: number | string,
  taskId: number | string,
): Promise<ApiTask> {
  return apiRequest<ApiTask>(
    `/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`,
  );
}

// Create a task
export function createTask(
  projectId: number | string,
  taskData: TaskPayload,
): Promise<ApiTask> {
  return apiRequest<ApiTask>(
    `/projects/${encodeURIComponent(projectId)}/tasks`,
    {
      method: 'POST',
      body: JSON.stringify(taskData),
    },
  );
}

// Update a task
export function updateTask(
  projectId: number | string,
  taskId: number | string,
  taskData: Partial<TaskPayload>,
): Promise<ApiTask> {
  return apiRequest<ApiTask>(
    `/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(taskData),
    },
  );
}

// Delete a task
export function deleteTask(
  projectId: number | string,
  taskId: number | string,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(
    `/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'DELETE',
    },
  );
}

// Retrieve task progress for a project
export function getTaskProgress(
  projectId: number | string,
): Promise<TaskProgress> {
  return apiRequest<TaskProgress>(
    `/projects/${encodeURIComponent(projectId)}/tasks/progress`,
  );
}
