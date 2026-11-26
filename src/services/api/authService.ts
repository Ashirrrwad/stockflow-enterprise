import { Organization, UserRole } from '../../types';
import { mockStore } from '../mock/mockStore';
import { API_CONFIG, apiClient } from './client';

export interface SessionActor {
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
}

export const authService = {
  async listOrganizations(): Promise<Organization[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<Organization[]>('/organizations');
    }
    return mockStore.getOrganizations();
  },

  async updateOrganization(
    orgId: string,
    patch: Partial<Organization>,
    actor: SessionActor
  ): Promise<void> {
    if (!API_CONFIG.useMock) {
      await apiClient.request(`/organizations/${orgId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      return;
    }
    mockStore.updateOrganization(orgId, patch, actor.name, actor.role);
  },

  setActiveTenant(orgId: string) {
    apiClient.setTenant(orgId);
  },
};
