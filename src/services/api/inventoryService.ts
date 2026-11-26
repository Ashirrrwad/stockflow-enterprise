import { InventoryItem, InventoryMovement, MovementType, UserRole } from '../../types';
import { mockStore } from '../mock/mockStore';
import { API_CONFIG, apiClient } from './client';

export const inventoryService = {
  async list(orgId: string): Promise<InventoryItem[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<InventoryItem[]>('/inventory');
    }
    return mockStore.getInventory(orgId);
  },

  async listMovements(orgId: string): Promise<InventoryMovement[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<InventoryMovement[]>('/inventory/movements');
    }
    return mockStore.getMovements(orgId);
  },

  async adjustStock(params: {
    orgId: string;
    inventoryId: string;
    quantityDelta: number;
    type: MovementType;
    reason: string;
    performedBy: string;
    actorRole: UserRole;
  }): Promise<void> {
    if (!API_CONFIG.useMock) {
      await apiClient.request(`/inventory/${params.inventoryId}/adjust`, {
        method: 'POST',
        body: JSON.stringify(params),
      });
      return;
    }
    mockStore.adjustInventory(
      params.orgId,
      params.inventoryId,
      params.quantityDelta,
      params.type,
      params.reason,
      params.performedBy,
      params.actorRole
    );
  },
};
