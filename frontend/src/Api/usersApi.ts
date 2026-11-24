
import { apiRequest } from './apiClient';

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateProfileData {
  name?: string;
  email?: string;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export async function getMyProfile(): Promise<UserProfile> {
  return apiRequest<UserProfile>('/users/me', {
    method: 'GET',
  });
}

export async function updateMyProfile(
  data: UpdateProfileData,
): Promise<UserProfile> {
  return apiRequest<UserProfile>('/users/me', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function changeMyPassword(
  data: ChangePasswordData,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/change-password', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}
