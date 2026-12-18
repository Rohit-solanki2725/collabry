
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

// Retrieve all tasks belonging to a project
export function getTasks(
  projectId: number | string,
): Promise<ApiTask[]> {
  return apiRequest<ApiTask[]>(
    `/tasks/project/${encodeURIComponent(projectId)}`,
  );
}

// Retrieve one task
export function getTask(
  projectId: number | string,
  taskId: number | string,
): Promise<ApiTask> {
  return apiRequest<ApiTask>(
    `/tasks/${encodeURIComponent(taskId)}`,
  );
}

// Create a task
export function createTask(
  projectId: number | string,
  taskData: TaskPayload,
): Promise<ApiTask> {
  return apiRequest<ApiTask>('/tasks/', {
    method: 'POST',
    body: JSON.stringify({
      ...taskData,
      projectId: Number(projectId),
    }),
  });
}

// Update a task
export function updateTask(
  projectId: number | string,
  taskId: number | string,
  taskData: Partial<TaskPayload>,
): Promise<ApiTask> {
  return apiRequest<ApiTask>(
    `/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PUT',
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
    `/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'DELETE',
    },
  );
}

// Calculate task progress from the project's task list
export async function getTaskProgress(
  projectId: number | string,
): Promise<TaskProgress> {
  const tasks = await getTasks(projectId);

  const totalTasks = tasks.length;

  const completedTasks = tasks.filter(
    (task) => task.status === 'Completed',
  ).length;

  const progress =
    totalTasks > 0
      ? Math.round((completedTasks / totalTasks) * 100)
      : 0;

  return {
    projectId: Number(projectId),
    totalTasks,
    completedTasks,
    progress,
  };
}
