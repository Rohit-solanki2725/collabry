import { apiRequest } from './apiClient';

// Workspace member roles
export type WorkspaceRole = 'ADMIN' | 'MEMBER' | 'VIEWER';

// Workspace information
export interface ApiWorkspace {
  id: number;
  name: string;
  description: string | null;
  role: WorkspaceRole;
}

// Data required to create a workspace
export interface CreateWorkspacePayload {
  name: string;
  description?: string;
}

// Response returned after creating a workspace
// The backend returns the saved workspace entity.
export interface CreateWorkspaceResponse {
  id: number;
  name: string;
  description: string | null;
}

// Individual workspace member
export interface WorkspaceMember {
  userId: number;
  name: string;
  email: string;
  role: WorkspaceRole;
  joinedAt: string;
}

// Response containing all workspace members
export interface WorkspaceMembersResponse {
  workspaceId: number;
  members: WorkspaceMember[];
}

// Response after adding a member
export interface AddWorkspaceMemberResponse {
  userId: number;
  name: string;
  email: string;
  role: WorkspaceRole;
  joinedAt: string;
}

// Response after updating a member's role
export interface UpdateWorkspaceMemberRoleResponse {
  message: string;
  workspaceId: number;
  userId: number;
  role: WorkspaceRole;
}

// Response after removing a member
export interface RemoveWorkspaceMemberResponse {
  message: string;
  workspaceId: number;
  userId: number;
}

// Create a new workspace
export function createWorkspace(
  data: CreateWorkspacePayload,
): Promise<CreateWorkspaceResponse> {
  return apiRequest<CreateWorkspaceResponse>('/workspaces', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// Get all workspaces of the logged-in user
export function getWorkspaces(): Promise<ApiWorkspace[]> {
  return apiRequest<ApiWorkspace[]>('/workspaces');
}

// Get all members of a workspace
export function getWorkspaceMembers(
  workspaceId: number | string,
): Promise<WorkspaceMembersResponse> {
  return apiRequest<WorkspaceMembersResponse>(
    `/workspaces/${encodeURIComponent(workspaceId)}/members`,
  );
}

// Add an existing registered user to a workspace
export function addWorkspaceMember(
  workspaceId: number | string,
  email: string,
  role: WorkspaceRole = 'MEMBER',
): Promise<AddWorkspaceMemberResponse> {
  return apiRequest<AddWorkspaceMemberResponse>(
    `/workspaces/${encodeURIComponent(workspaceId)}/members`,
    {
      method: 'POST',
      body: JSON.stringify({
        email,
        role,
      }),
    },
  );
}

// Update a workspace member's role
export function updateWorkspaceMemberRole(
  workspaceId: number | string,
  userId: number,
  role: WorkspaceRole,
): Promise<UpdateWorkspaceMemberRoleResponse> {
  return apiRequest<UpdateWorkspaceMemberRoleResponse>(
    `/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(userId)}/role`,
    {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    },
  );
}

// Remove a member from a workspace
export function removeWorkspaceMember(
  workspaceId: number | string,
  userId: number,
): Promise<RemoveWorkspaceMemberResponse> {
  return apiRequest<RemoveWorkspaceMemberResponse>(
    `/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(userId)}`,
    {
      method: 'DELETE',
    },
  );
}