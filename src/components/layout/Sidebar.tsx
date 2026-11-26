import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Boxes,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import { PermissionModule } from '../../types';
import { useApp } from '../../context/AppContext';

export interface NavItemConfig {
  label: string;
  to: string;
  module: PermissionModule;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { label: 'Overview', to: '/', module: 'overview', icon: LayoutDashboard, group: 'Core' },
  { label: 'Inventory', to: '/inventory', module: 'inventory', icon: Boxes, group: 'Inventory & Logistics' },
  { label: 'Products', to: '/products', module: 'products', icon: Package, group: 'Inventory & Logistics' },
  { label: 'Warehouses', to: '/warehouses', module: 'warehouses', icon: Building2, group: 'Inventory & Logistics' },
  { label: 'Stock Transfers', to: '/stock-transfers', module: 'stock_transfers', icon: ArrowLeftRight, group: 'Inventory & Logistics' },
  { label: 'Procurement', to: '/procurement', module: 'procurement', icon: ClipboardCheck, group: 'Supply & Procurement' },
  { label: 'Purchase Orders', to: '/purchase-orders', module: 'purchase_orders', icon: ShoppingBag, group: 'Supply & Procurement' },
  { label: 'Suppliers', to: '/suppliers', module: 'suppliers', icon: Truck, group: 'Supply & Procurement' },
  { label: 'Sales', to: '/sales', module: 'sales', icon: BarChart3, group: 'Sales & Revenue' },
  { label: 'Orders', to: '/orders', module: 'orders', icon: ShoppingCart, group: 'Sales & Revenue' },
  { label: 'Customers', to: '/customers', module: 'customers', icon: UserCheck, group: 'Sales & Revenue' },
  { label: 'Invoices', to: '/invoices', module: 'invoices', icon: FileText, group: 'Finance' },
  { label: 'Payments', to: '/payments', module: 'payments', icon: CreditCard, group: 'Finance' },
  { label: 'Reports', to: '/reports', module: 'reports', icon: FileSpreadsheet, group: 'Analytics & Governance' },
  { label: 'Notifications', to: '/notifications', module: 'notifications', icon: Bell, group: 'Analytics & Governance' },
  { label: 'Employees & Roles', to: '/employees', module: 'employees', icon: Users, group: 'Administration' },
  { label: 'Audit Logs', to: '/audit-logs', module: 'audit_logs', icon: History, group: 'Administration' },
  { label: 'Settings', to: '/settings', module: 'settings', icon: Settings, group: 'Administration' },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { hasPermission, unreadCount } = useApp();

  const visibleItems = NAV_ITEMS.filter((item) => hasPermission(item.module));
  const groups = Array.from(new Set(visibleItems.map((item) => item.group)));

  const navContent = (
    <div className="flex flex-col h-full bg-[#0B1528] text-slate-300 select-none">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <NavLink
          to="/"
          onClick={onCloseMobile}
          className="flex items-center gap-2.5 text-white font-semibold tracking-tight whitespace-nowrap"
        >
          <span className="w-7 h-7 rounded bg-blue-600 flex items-center justify-center text-white font-bold text-sm">
            SF
          </span>
          <span className="text-[15px] font-semibold">StockFlow Enterprise</span>
        </NavLink>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav
        aria-label="Primary Sidebar Navigation"
        className="flex-1 overflow-y-auto px-3 py-3 space-y-3.5"
      >
        {groups.map((group) => (
          <div key={group}>
            <div className="px-2.5 mb-1 text-[11px] font-medium text-slate-400">
              {group}
            </div>
            <ul className="space-y-0.5">
              {visibleItems
                .filter((item) => item.group === group)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/'}
                        onClick={onCloseMobile}
                        className={({ isActive }) =>
                          `flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                          }`
                        }
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.module === 'notifications' && unreadCount > 0 && (
                          <span className="px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded bg-blue-500/20 text-blue-200">
                            {unreadCount}
                          </span>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="px-4 py-3 border-t border-slate-800/80 text-xs text-slate-400 shrink-0">
        <div className="font-medium text-slate-300">Enterprise Edition</div>
        <div className="text-[11px] text-slate-500 mt-0.5">Multi-Tenant Operations Suite</div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 h-screen sticky top-0">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10 shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
