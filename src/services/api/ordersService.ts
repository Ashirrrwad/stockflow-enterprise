import { SalesOrder, SalesOrderLine, SalesOrderStatus, UserRole } from '../../types';
import { mockStore } from '../mock/mockStore';
import { API_CONFIG, apiClient } from './client';

export const ordersService = {
  async list(orgId: string): Promise<SalesOrder[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<SalesOrder[]>('/orders');
    }
    return mockStore.getSalesOrders(orgId);
  },

  async create(
    input: {
      orgId: string;
      customerId: string;
      warehouseId: string;
      expectedDeliveryDate: string;
      lines: SalesOrderLine[];
    },
    actorName: string,
    actorRole: UserRole
  ): Promise<SalesOrder> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<SalesOrder>('/orders', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    }
    return mockStore.createSalesOrder(input, actorName, actorRole);
  },

  async updateStatus(
    orgId: string,
    orderId: string,
    status: SalesOrderStatus,
    extra: { carrier?: string; trackingNumber?: string; returnReason?: string },
    actorName: string,
    actorRole: UserRole
  ): Promise<void> {
    if (!API_CONFIG.useMock) {
      await apiClient.request(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...extra }),
      });
      return;
    }
    mockStore.updateSalesOrderStatus(orgId, orderId, status, extra, actorName, actorRole);
  },
};
