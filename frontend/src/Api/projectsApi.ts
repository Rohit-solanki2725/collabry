
import { apiRequest } from './apiClient';

export type ProjectRole = 'TEAM_LEAD' | 'MEMBER' | 'VIEWER';

export interface ProjectMember {
  id: number;
  userId: number;
  projectId: number;
  role: ProjectRole;
  joinedAt: string;
  user: {
    id: number;
    name: string;
    email: string;
  };
}

export interface ApiProject {
  id: number;
  name: string;
  description: string | null;
  workspaceId: number | null;
  leadId: number | null;
  lead: {
    id: number;
    name: string;
    email: string;
  } | null;
  startDate: string | null;
  dueDate: string | null;
  priority: 'Low' | 'Medium' | 'High';
  members: string[] | null;
  projectMembers: ProjectMember[];
  visibility: 'Private' | 'Workspace';
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectPayload {
  name: string;
  workspaceId: number;
  leadId?: number | null;
  memberIds?: number[];
  description?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  priority?: 'Low' | 'Medium' | 'High';
  visibility?: 'Private' | 'Workspace';
  status?: string;
}

function mapProjectPayload(projectData: Partial<ProjectPayload>) {
  const { memberIds, ...rest } = projectData;

  return {
    ...rest,
    ...(memberIds !== undefined ? { members: memberIds } : {}),
  };
}

// Retrieve projects belonging to a workspace.
export function getProjects(
  workspaceId: number,
): Promise<ApiProject[]> {
  return apiRequest<ApiProject[]>(
    `/projects/?workspaceId=${encodeURIComponent(workspaceId)}`,
  );
}

// Retrieve one project.
export function getProject(id: number | string): Promise<ApiProject> {
  return apiRequest<ApiProject>(
    `/projects/${encodeURIComponent(id)}`,
  );
}

// Create a project.
export function createProject(
  projectData: ProjectPayload,
): Promise<ApiProject> {
  return apiRequest<ApiProject>('/projects/', {
    method: 'POST',
    body: JSON.stringify(mapProjectPayload(projectData)),
  });
}

// Update a project.
export function updateProject(
  id: number | string,
  projectData: Partial<ProjectPayload>,
): Promise<ApiProject> {
  return apiRequest<ApiProject>(
    `/projects/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(mapProjectPayload(projectData)),
    },
  );
}

// Delete a project.
export function deleteProject(
  id: number | string,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(
    `/projects/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
  );
}
