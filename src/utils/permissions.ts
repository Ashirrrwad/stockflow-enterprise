import { PermissionModule, UserRole } from '../types';

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.SUPER_ADMIN]: 'Super Admin',
  [UserRole.ORG_ADMIN]: 'Organization Admin',
  [UserRole.WAREHOUSE_MANAGER]: 'Warehouse Manager',
  [UserRole.PROCUREMENT_OFFICER]: 'Procurement Officer',
  [UserRole.SALES_MANAGER]: 'Sales Manager',
  [UserRole.FINANCE_CONTROLLER]: 'Finance Controller',
  [UserRole.VIEWER]: 'Read-Only Viewer',
};

const ALL_MODULES: PermissionModule[] = [
  'overview',
  'inventory',
  'products',
  'warehouses',
  'stock_transfers',
  'procurement',
  'purchase_orders',
  'suppliers',
  'sales',
  'orders',
  'customers',
  'invoices',
  'payments',
  'reports',
  'notifications',
  'employees',
  'audit_logs',
  'settings',
];

export const ROLE_PERMISSIONS: Record<UserRole, PermissionModule[]> = {
  [UserRole.SUPER_ADMIN]: ALL_MODULES,
  [UserRole.ORG_ADMIN]: ALL_MODULES,
  [UserRole.WAREHOUSE_MANAGER]: [
    'overview',
    'inventory',
    'products',
    'warehouses',
    'stock_transfers',
    'purchase_orders',
    'orders',
    'reports',
    'notifications',
  ],
  [UserRole.PROCUREMENT_OFFICER]: [
    'overview',
    'inventory',
    'products',
    'procurement',
    'purchase_orders',
    'suppliers',
    'reports',
    'notifications',
  ],
  [UserRole.SALES_MANAGER]: [
    'overview',
    'inventory',
    'products',
    'sales',
    'orders',
    'customers',
    'invoices',
    'reports',
    'notifications',
  ],
  [UserRole.FINANCE_CONTROLLER]: [
    'overview',
    'purchase_orders',
    'orders',
    'customers',
    'invoices',
    'payments',
    'reports',
    'audit_logs',
    'notifications',
  ],
  [UserRole.VIEWER]: [
    'overview',
    'inventory',
    'products',
    'warehouses',
    'reports',
    'notifications',
  ],
};

export function hasModuleAccess(role: UserRole, module: PermissionModule): boolean {
  return ROLE_PERMISSIONS[role]?.includes(module) ?? false;
}

export function canMutateData(role: UserRole): boolean {
  return role !== UserRole.VIEWER;
}
