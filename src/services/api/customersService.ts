import { Customer, Invoice, PaymentRecord, UserRole } from '../../types';
import { mockStore } from '../mock/mockStore';
import { API_CONFIG, apiClient } from './client';

export const customersService = {
  async listCustomers(orgId: string): Promise<Customer[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<Customer[]>('/customers');
    }
    return mockStore.getCustomers(orgId);
  },

  async createCustomer(
    customer: Omit<Customer, 'id'>,
    actorName: string,
    actorRole: UserRole
  ): Promise<Customer> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<Customer>('/customers', {
        method: 'POST',
        body: JSON.stringify(customer),
      });
    }
    return mockStore.addCustomer(customer, actorName, actorRole);
  },

  async listInvoices(orgId: string): Promise<Invoice[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<Invoice[]>('/invoices');
    }
    return mockStore.getInvoices(orgId);
  },

  async listPayments(orgId: string): Promise<PaymentRecord[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<PaymentRecord[]>('/payments');
    }
    return mockStore.getPayments(orgId);
  },

  async recordPayment(params: {
    orgId: string;
    invoiceId: string;
    amount: number;
    method: PaymentRecord['method'];
    referenceNumber: string;
    actorName: string;
    actorRole: UserRole;
  }): Promise<void> {
    if (!API_CONFIG.useMock) {
      await apiClient.request('/payments', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      return;
    }
    mockStore.recordPayment(
      params.orgId,
      params.invoiceId,
      params.amount,
      params.method,
      params.referenceNumber,
      params.actorName,
      params.actorRole
    );
  },
};
