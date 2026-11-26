import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { PermissionModule } from '../types';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { InventoryPage } from '../features/inventory/InventoryPage';
import { ProductsPage } from '../features/products/ProductsPage';
import { WarehousesPage } from '../features/warehouses/WarehousesPage';
import { StockTransfersPage } from '../features/warehouses/StockTransfersPage';
import { ProcurementPage } from '../features/procurement/ProcurementPage';
import { PurchaseOrdersPage } from '../features/procurement/PurchaseOrdersPage';
import { SuppliersPage } from '../features/procurement/SuppliersPage';
import { SalesPage } from '../features/sales/SalesPage';
import { OrdersPage } from '../features/sales/OrdersPage';
import { CustomersPage } from '../features/customers/CustomersPage';
import { InvoicesPage } from '../features/finance/InvoicesPage';
import { PaymentsPage } from '../features/finance/PaymentsPage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { NotificationsPage } from '../features/settings/NotificationsPage';
import { EmployeesRolesPage } from '../features/settings/EmployeesRolesPage';
import { AuditLogsPage } from '../features/settings/AuditLogsPage';
import { SettingsPage } from '../features/settings/SettingsPage';

const GuardedRoute: React.FC<{ module: PermissionModule; element: React.ReactNode }> = ({
  module,
  element,
}) => {
  const { hasPermission } = useApp();
  if (!hasPermission(module)) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center max-w-lg mx-auto mt-10">
        <h2 className="text-base font-semibold text-slate-900">Access Restricted</h2>
        <p className="text-xs text-slate-500 mt-1.5">
          Your current active role does not have permission to access this module. Switch roles in
          the top-right user menu or contact your Organization Admin.
        </p>
      </div>
    );
  }
  return <>{element}</>;
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<GuardedRoute module="overview" element={<DashboardPage />} />} />
      <Route path="/inventory" element={<GuardedRoute module="inventory" element={<InventoryPage />} />} />
      <Route path="/products" element={<GuardedRoute module="products" element={<ProductsPage />} />} />
      <Route path="/warehouses" element={<GuardedRoute module="warehouses" element={<WarehousesPage />} />} />
      <Route path="/stock-transfers" element={<GuardedRoute module="stock_transfers" element={<StockTransfersPage />} />} />
      <Route path="/procurement" element={<GuardedRoute module="procurement" element={<ProcurementPage />} />} />
      <Route path="/purchase-orders" element={<GuardedRoute module="purchase_orders" element={<PurchaseOrdersPage />} />} />
      <Route path="/suppliers" element={<GuardedRoute module="suppliers" element={<SuppliersPage />} />} />
      <Route path="/sales" element={<GuardedRoute module="sales" element={<SalesPage />} />} />
      <Route path="/orders" element={<GuardedRoute module="orders" element={<OrdersPage />} />} />
      <Route path="/customers" element={<GuardedRoute module="customers" element={<CustomersPage />} />} />
      <Route path="/invoices" element={<GuardedRoute module="invoices" element={<InvoicesPage />} />} />
      <Route path="/payments" element={<GuardedRoute module="payments" element={<PaymentsPage />} />} />
      <Route path="/reports" element={<GuardedRoute module="reports" element={<ReportsPage />} />} />
      <Route path="/notifications" element={<GuardedRoute module="notifications" element={<NotificationsPage />} />} />
      <Route path="/employees" element={<GuardedRoute module="employees" element={<EmployeesRolesPage />} />} />
      <Route path="/audit-logs" element={<GuardedRoute module="audit_logs" element={<AuditLogsPage />} />} />
      <Route path="/settings" element={<GuardedRoute module="settings" element={<SettingsPage />} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
