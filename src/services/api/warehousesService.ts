import { StockTransfer, TransferStatus, UserRole, Warehouse } from '../../types';
import { mockStore } from '../mock/mockStore';
import { API_CONFIG, apiClient } from './client';

export const warehousesService = {
  async list(orgId: string): Promise<Warehouse[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<Warehouse[]>('/warehouses');
    }
    return mockStore.getWarehouses(orgId);
  },

  async create(
    warehouse: Omit<Warehouse, 'id'>,
    actorName: string,
    actorRole: UserRole
  ): Promise<Warehouse> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<Warehouse>('/warehouses', {
        method: 'POST',
        body: JSON.stringify(warehouse),
      });
    }
    return mockStore.addWarehouse(warehouse, actorName, actorRole);
  },

  async listTransfers(orgId: string): Promise<StockTransfer[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<StockTransfer[]>('/stock-transfers');
    }
    return mockStore.getStockTransfers(orgId);
  },

  async createTransfer(
    transfer: Omit<StockTransfer, 'id' | 'transferNumber'>,
    actorName: string,
    actorRole: UserRole
  ): Promise<StockTransfer> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<StockTransfer>('/stock-transfers', {
        method: 'POST',
        body: JSON.stringify(transfer),
      });
    }
    return mockStore.createStockTransfer(transfer, actorName, actorRole);
  },

  async updateTransferStatus(
    orgId: string,
    transferId: string,
    status: TransferStatus,
    actorName: string,
    actorRole: UserRole
  ): Promise<void> {
    if (!API_CONFIG.useMock) {
      await apiClient.request(`/stock-transfers/${transferId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      return;
    }
    mockStore.updateTransferStatus(orgId, transferId, status, actorName, actorRole);
  },
};
