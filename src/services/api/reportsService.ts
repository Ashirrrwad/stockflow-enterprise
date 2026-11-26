import {
  AppNotification,
  AuditLogEntry,
  Employee,
  MonthlyMetricPoint,
  UserRole,
} from '../../types';
import { mockStore } from '../mock/mockStore';
import { API_CONFIG, apiClient } from './client';

export const reportsService = {
  async getMonthlySeries(orgId: string): Promise<MonthlyMetricPoint[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<MonthlyMetricPoint[]>('/reports/monthly-series');
    }
    return mockStore.getMonthlySeries(orgId);
  },

  async listNotifications(orgId: string): Promise<AppNotification[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<AppNotification[]>('/notifications');
    }
    return mockStore.getNotifications(orgId);
  },

  async markNotificationRead(orgId: string, id: string): Promise<void> {
    if (!API_CONFIG.useMock) {
      await apiClient.request(`/notifications/${id}/read`, { method: 'PATCH' });
      return;
    }
    mockStore.markNotificationRead(orgId, id);
  },

  async markAllNotificationsRead(orgId: string): Promise<void> {
    if (!API_CONFIG.useMock) {
      await apiClient.request(`/notifications/read-all`, { method: 'PATCH' });
      return;
    }
    mockStore.markAllNotificationsRead(orgId);
  },

  async listEmployees(orgId: string): Promise<Employee[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<Employee[]>('/employees');
    }
    return mockStore.getEmployees(orgId);
  },

  async addEmployee(
    employee: Omit<Employee, 'id' | 'lastActive'>,
    actorName: string,
    actorRole: UserRole
  ): Promise<Employee> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<Employee>('/employees', {
        method: 'POST',
        body: JSON.stringify(employee),
      });
    }
    return mockStore.addEmployee(employee, actorName, actorRole);
  },

  async updateEmployeeRole(
    orgId: string,
    employeeId: string,
    role: UserRole,
    actorName: string,
    actorRole: UserRole
  ): Promise<void> {
    if (!API_CONFIG.useMock) {
      await apiClient.request(`/employees/${employeeId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      return;
    }
    mockStore.updateEmployeeRole(orgId, employeeId, role, actorName, actorRole);
  },

  async listAuditLogs(orgId: string): Promise<AuditLogEntry[]> {
    if (!API_CONFIG.useMock) {
      return apiClient.request<AuditLogEntry[]>('/audit-logs');
    }
    return mockStore.getAuditLogs(orgId);
  },
};
