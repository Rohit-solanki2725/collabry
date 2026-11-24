
import { apiRequest } from './apiClient';
import type { WorkspaceRole } from './workspacesApi';

// Invitation status values supported by the backend
export type InvitationStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'CANCELLED';

// Invitation roles supported by the backend
export type InvitationRole = Extract<
  WorkspaceRole,
  'MEMBER' | 'VIEWER'
>;

// User information associated with an invitation
export interface InvitationUser {
  id: number;
  name: string;
  email: string;
}

// Workspace information associated with an invitation
export interface InvitationWorkspace {
  id: number;
  name: string;
}

// Common invitation information
export interface WorkspaceInvitation {
  id: number;
  workspaceId: number;
  invitedUserId: number;
  invitedBy: number;
  role: InvitationRole;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;

  // Available in sent or received invitation responses
  workspace?: InvitationWorkspace;
  invitedUser?: InvitationUser;
  inviter?: InvitationUser;
}

// Response after successfully creating an invitation
export interface CreateInvitationResponse {
  message: string;
  invitation: {
    id: number;
    workspaceId: number;
    invitedUserId: number;
    email: string;
    name: string;
    role: InvitationRole;
    status: InvitationStatus;
    expiresAt: string;
    createdAt: string;
  };
}

// Response after accepting an invitation
export interface AcceptInvitationResponse {
  message: string;
  workspaceId: number;
  role: WorkspaceRole;
}

// Response after rejecting or cancelling an invitation
export interface InvitationActionResponse {
  message: string;
}

// Send a workspace invitation
export function createWorkspaceInvitation(
  workspaceId: number | string,
  email: string,
  role: InvitationRole = 'MEMBER',
): Promise<CreateInvitationResponse> {
  return apiRequest<CreateInvitationResponse>(
    `/workspaces/${encodeURIComponent(workspaceId)}/invitations`,
    {
      method: 'POST',
      body: JSON.stringify({
        email: email.trim(),
        role,
      }),
    },
  );
}

// Get all invitations sent for a workspace
export function getWorkspaceInvitations(
  workspaceId: number | string,
): Promise<WorkspaceInvitation[]> {
  return apiRequest<WorkspaceInvitation[]>(
    `/workspaces/${encodeURIComponent(workspaceId)}/invitations`,
  );
}

// Get invitations received by the logged-in user
export function getReceivedInvitations(): Promise<
  WorkspaceInvitation[]
> {
  return apiRequest<WorkspaceInvitation[]>(
    '/invitations/received',
  );
}

// Accept a received workspace invitation
export function acceptWorkspaceInvitation(
  invitationId: number,
): Promise<AcceptInvitationResponse> {
  return apiRequest<AcceptInvitationResponse>(
    `/invitations/${encodeURIComponent(invitationId)}/accept`,
    {
      method: 'POST',
    },
  );
}

// Reject a received workspace invitation
export function rejectWorkspaceInvitation(
  invitationId: number,
): Promise<InvitationActionResponse> {
  return apiRequest<InvitationActionResponse>(
    `/invitations/${encodeURIComponent(invitationId)}/reject`,
    {
      method: 'POST',
    },
  );
}

// Cancel a pending workspace invitation
export function cancelWorkspaceInvitation(
  workspaceId: number | string,
  invitationId: number,
): Promise<InvitationActionResponse> {
  return apiRequest<InvitationActionResponse>(
    `/workspaces/${encodeURIComponent(workspaceId)}/invitations/${encodeURIComponent(invitationId)}`,
    {
      method: 'DELETE',
    },
  );
}
