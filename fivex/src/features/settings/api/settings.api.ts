import { apiClient } from '@/api/client'
import type { AuthUser } from '@/features/auth/types/auth.types'

export interface UpdateNamePayload {
  name: string
}

export interface ChangeEmailPayload {
  newEmail: string
  currentPassword: string
}

export interface ChangeEmailResponse {
  message: string
  verificationEmailSent: boolean
  user: AuthUser
}

export interface ChangePasswordPayload {
  currentPassword: string
  newPassword: string
}

export const settingsApi = {
  updateName: (payload: UpdateNamePayload) =>
    apiClient.patch<{ message: string; user: AuthUser }>('/api/users/me', payload),

  changeEmail: (payload: ChangeEmailPayload) =>
    apiClient.patch<ChangeEmailResponse>('/api/users/me/email', payload),

  changePassword: (payload: ChangePasswordPayload) =>
    apiClient.patch<{ message: string }>('/api/users/me/password', payload),

  deleteOwnAccount: () => apiClient.delete<{ message: string }>('/api/users/me'),
}
