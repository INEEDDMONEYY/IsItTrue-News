import {
  settingsApi,
  type ChangeEmailPayload,
  type ChangePasswordPayload,
  type ChangeEmailResponse,
  type UpdateNamePayload,
} from '../api/settings.api'

export const settingsService = {
  async updateName(payload: UpdateNamePayload) {
    const response = await settingsApi.updateName(payload)
    return response.data.user
  },

  async changeEmail(payload: ChangeEmailPayload): Promise<ChangeEmailResponse> {
    const response = await settingsApi.changeEmail(payload)
    return response.data
  },

  async changePassword(payload: ChangePasswordPayload) {
    await settingsApi.changePassword(payload)
  },

  async deleteOwnAccount() {
    await settingsApi.deleteOwnAccount()
  },
}
