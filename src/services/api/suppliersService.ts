import {
  GoodsReceivedNote,
  PurchaseOrder,
  PurchaseRequest,
  Supplier,
  UserRole,
} from '../../types';
import { mockStore } from '../mock/mockStore';
import { API_CONFIG, apiClient } from './client';

export const suppliersService = {
  async listSuppliers(orgId: string): Promise<Supplier[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<Supplier[]>('/suppliers');
    }
    return mockStore.getSuppliers(orgId);
  },

  async createSupplier(
    supplier: Omit<Supplier, 'id'>,
    actorName: string,
    actorRole: UserRole
  ): Promise<Supplier> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<Supplier>('/suppliers', {
        method: 'POST',
        body: JSON.stringify(supplier),
      });
    }
    return mockStore.addSupplier(supplier, actorName, actorRole);
  },

  async listPurchaseRequests(orgId: string): Promise<PurchaseRequest[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<PurchaseRequest[]>('/purchase-requests');
    }
    return mockStore.getPurchaseRequests(orgId);
  },

  async createPurchaseRequest(
    req: Omit<PurchaseRequest, 'id' | 'requestNumber' | 'createdAt'>,
    actorName: string,
    actorRole: UserRole
  ): Promise<PurchaseRequest> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<PurchaseRequest>('/purchase-requests', {
        method: 'POST',
        body: JSON.stringify(req),
      });
    }
    return mockStore.createPurchaseRequest(req, actorName, actorRole);
  },

  async convertRequestToPo(
    orgId: string,
    prId: string,
    supplierId: string,
    actorName: string,
    actorRole: UserRole
  ): Promise<void> {
    if (!API_CONFIG.useMock) {
      await apiClient.request(`/purchase-requests/${prId}/convert`, {
        method: 'POST',
        body: JSON.stringify({ supplierId }),
      });
      return;
    }
    mockStore.convertPurchaseRequestToPo(orgId, prId, supplierId, actorName, actorRole);
  },

  async listPurchaseOrders(orgId: string): Promise<PurchaseOrder[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<PurchaseOrder[]>('/purchase-orders');
    }
    return mockStore.getPurchaseOrders(orgId);
  },

  async createPurchaseOrder(
    input: {
      orgId: string;
      supplierId: string;
      warehouseId: string;
      expectedDate: string;
      productId: string;
      quantity: number;
      notes: string;
    },
    actorName: string,
    actorRole: UserRole
  ): Promise<PurchaseOrder | null> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<PurchaseOrder>('/purchase-orders', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    }
    return mockStore.createPurchaseOrder(input, actorName, actorRole);
  },

  async approvePurchaseOrder(
    orgId: string,
    poId: string,
    actorName: string,
    actorRole: UserRole
  ): Promise<void> {
    if (!API_CONFIG.useMock) {
      await apiClient.request(`/purchase-orders/${poId}/approve`, { method: 'POST' });
      return;
    }
    mockStore.approvePurchaseOrder(orgId, poId, actorName, actorRole);
  },

  async receiveGoods(
    orgId: string,
    poId: string,
    receiveQty: number,
    supplierInvoiceNumber: string,
    actorName: string,
    actorRole: UserRole
  ): Promise<void> {
    if (!API_CONFIG.useMock) {
      await apiClient.request(`/purchase-orders/${poId}/grn`, {
        method: 'POST',
        body: JSON.stringify({ receiveQty, supplierInvoiceNumber }),
      });
      return;
    }
    mockStore.receivePurchaseOrderGoods(
      orgId,
      poId,
      receiveQty,
      supplierInvoiceNumber,
      actorName,
      actorRole
    );
  },

  async listGrns(orgId: string): Promise<GoodsReceivedNote[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<GoodsReceivedNote[]>('/grns');
    }
    return mockStore.getGrns(orgId);
  },
};
