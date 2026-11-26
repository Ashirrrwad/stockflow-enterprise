import { Product, UserRole } from '../../types';
import { mockStore } from '../mock/mockStore';
import { API_CONFIG, apiClient } from './client';

export const productsService = {
  async list(orgId: string): Promise<Product[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<Product[]>(`/products`);
    }
    return mockStore.getProducts(orgId);
  },

  async save(
    product: Omit<Product, 'id' | 'updatedAt'> & { id?: string },
    actorName: string,
    actorRole: UserRole
  ): Promise<Product> {
    if (!API_CONFIG.useMock) {
      const method = product.id ? 'PATCH' : 'POST';
      const path = product.id ? `/products/${product.id}` : `/products`;
      return apiClient.request<Product>(path, {
        method,
        body: JSON.stringify(product),
      });
    }
    return mockStore.upsertProduct(product, actorName, actorRole);
  },
};
