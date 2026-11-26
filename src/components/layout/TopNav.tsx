import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  Menu,
  Search,
  Shield,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NAV_ITEMS } from './Sidebar';
import { Modal } from '../ui/Modal';
import { ROLE_LABELS } from '../../utils/permissions';
import { UserRole } from '../../types';
import { productsService } from '../../services/api/productsService';
import { ordersService } from '../../services/api/ordersService';
import { customersService } from '../../services/api/customersService';
import { warehousesService } from '../../services/api/warehousesService';
import { API_CONFIG } from '../../services/api/client';

interface TopNavProps {
  onOpenMobileMenu: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ onOpenMobileMenu }) => {
  const {
    organizations,
    activeOrg,
    setActiveOrgId,
    actor,
    setActorRole,
    notifications,
    unreadCount,
    markNotificationRead,
    notifyToast,
  } = useApp();

  const location = useLocation();
  const navigate = useNavigate();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<
    Array<{ id: string; title: string; subtitle: string; type: string; to: string }>
  >([]);

  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    let active = true;
    const q = searchQuery.trim().toLowerCase();

    Promise.all([
      productsService.list(activeOrg.id),
      ordersService.list(activeOrg.id),
      customersService.listCustomers(activeOrg.id),
      warehousesService.list(activeOrg.id),
    ]).then(([products, orders, customers, warehouses]) => {
      if (!active) return;
      const items: Array<{ id: string; title: string; subtitle: string; type: string; to: string }> = [];

      products
        .filter((p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((p) =>
          items.push({
            id: p.id,
            title: p.name,
            subtitle: `${p.sku} · ${p.category}`,
            type: 'Product',
            to: '/products',
          })
        );

      orders
        .filter((o) => !q || o.orderNumber.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((o) =>
          items.push({
            id: o.id,
            title: o.orderNumber,
            subtitle: `Status: ${o.status} · ${o.orderDate}`,
            type: 'Order',
            to: '/orders',
          })
        );

      customers
        .filter((c) => !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((c) =>
          items.push({
            id: c.id,
            title: c.name,
            subtitle: `${c.code} · ${c.city}`,
            type: 'Customer',
            to: '/customers',
          })
        );

      warehouses
        .filter((w) => !q || w.name.toLowerCase().includes(q) || w.code.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((w) =>
          items.push({
            id: w.id,
            title: w.name,
            subtitle: `${w.code} · ${w.city}`,
            type: 'Warehouse',
            to: '/warehouses',
          })
        );

      setSearchResults(items);
    });

    return () => {
      active = false;
    };
  }, [searchOpen, searchQuery, activeOrg.id]);

  const currentNav = useMemo(
    () => NAV_ITEMS.find((item) => item.to === location.pathname) || NAV_ITEMS[0],
    [location.pathname]
  );

  return (
    <>
      <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
        {/* Left: Mobile toggle + Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-md text-slate-600 hover:bg-slate-100"
          >
            <Menu className="w-4 h-4" />
          </button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
            <span className="text-slate-500 hidden sm:inline truncate max-w-[160px]">
              {activeOrg.code}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 hidden sm:inline shrink-0" />
            <span className="text-slate-500 hidden md:inline whitespace-nowrap">
              {currentNav.group}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 hidden md:inline shrink-0" />
            <span className="font-semibold text-slate-900 truncate">{currentNav.label}</span>
          </nav>
        </div>

        {/* Right: Org selector, Search, Notifications, Help, Profile */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-md px-2 py-1">
            <Building className="w-3.5 h-3.5 text-slate-500 shrink-0 hidden sm:block" />
            <label htmlFor="org-selector" className="sr-only">
              Select Organization
            </label>
            <select
              id="org-selector"
              aria-label="Select Organization"
              value={activeOrg.id}
              onChange={(e) => {
                const next = organizations.find((o) => o.id === e.target.value);
                setActiveOrgId(e.target.value);
                if (next) {
                  notifyToast(`Switched organization to ${next.name}`, 'info');
                }
              }}
              className="bg-transparent text-xs sm:text-sm font-medium text-slate-800 focus:outline-none max-w-[140px] sm:max-w-[220px] truncate cursor-pointer"
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Global Search"
            className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Search</span>
            <kbd className="hidden lg:inline px-1.5 py-0.5 text-[10px] font-mono bg-white border border-slate-200 rounded text-slate-500">
              ⌘K
            </kbd>
          </button>

          {/* Notifications Dropdown */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Notifications"
              aria-expanded={notifOpen}
              className="relative p-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded bg-blue-600 text-white text-[10px] font-mono flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-lg shadow-lg z-40">
                <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">Notifications</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate('/notifications');
                    }}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    View all
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {notifications.slice(0, 4).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        setNotifOpen(false);
                        navigate(n.linkTo);
                      }}
                      className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                        n.read ? 'opacity-70' : 'bg-blue-50/30'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">{n.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.message}</div>
                    </button>
                  ))}
                  {notifications.length === 0 && (
                    <div className="px-4 py-6 text-center text-xs text-slate-500">
                      All caught up.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label="Help and API Documentation"
            className="p-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {/* Profile & Role Switcher */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((prev) => !prev)}
              aria-label="User Profile Menu"
              aria-expanded={profileOpen}
              className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-md hover:bg-slate-100 transition-colors"
            >
              <img
                src={actor.avatarUrl}
                alt={actor.name}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-md object-cover border border-slate-200"
              />
              <div className="hidden xl:flex flex-col items-start text-left">
                <span className="text-xs font-semibold text-slate-900 leading-tight whitespace-nowrap">
                  {actor.name}
                </span>
                <span className="text-[11px] text-slate-500 leading-tight whitespace-nowrap">
                  {ROLE_LABELS[actor.role]}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-lg shadow-lg z-40 py-2">
                <div className="px-4 py-2 border-b border-slate-100">
                  <div className="text-xs font-semibold text-slate-900">{actor.name}</div>
                  <div className="text-xs text-slate-500 truncate">{actor.email}</div>
                </div>
                <div className="px-4 py-2.5 border-b border-slate-100">
                  <label
                    htmlFor="role-switcher"
                    className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 mb-1.5"
                  >
                    <Shield className="w-3 h-3" />
                    Preview RBAC Role
                  </label>
                  <select
                    id="role-switcher"
                    value={actor.role}
                    onChange={(e) => {
                      const nextRole = e.target.value as UserRole;
                      setActorRole(nextRole);
                      notifyToast(`Active permission role: ${ROLE_LABELS[nextRole]}`, 'info');
                    }}
                    className="w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded text-slate-800"
                  >
                    {Object.values(UserRole).map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    Organization Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/audit-logs');
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    View Audit Trail
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Global Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Global Enterprise Search"
        subtitle={`Searching within ${activeOrg.name}`}
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, SKUs, sales orders, customers, or warehouses..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-md max-h-80 overflow-y-auto">
            {searchResults.map((res) => (
              <button
                key={`${res.type}_${res.id}`}
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  navigate(res.to);
                }}
                className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/50 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">{res.title}</div>
                  <div className="text-xs text-slate-500 truncate">{res.subtitle}</div>
                </div>
                <span className="text-[11px] font-medium text-slate-500 shrink-0">
                  {res.type}
                </span>
              </button>
            ))}
            {searchResults.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                No matching records found in {activeOrg.name}.
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Help & Architecture Modal */}
      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="StockFlow Enterprise Operations Guide"
        subtitle="Multi-Tenant ERP Workspace & Backend Integration Info"
      >
        <div className="space-y-4 text-sm text-slate-600">
          <div>
            <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
              Keyboard Shortcuts & Navigation
            </h3>
            <p className="mt-1 text-xs leading-relaxed">
              Press <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono">⌘K</kbd> or{' '}
              <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono">Ctrl+K</kbd> anywhere to open Global Search across SKUs, orders, customers, and warehouses.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
              Multi-Tenant & Role-Based Access
            </h3>
            <p className="mt-1 text-xs leading-relaxed">
              Use the Organization Selector in the top navigation bar to switch tenant workspaces. Use the User Profile menu to preview permission-based navigation across Enterprise Roles. Production authorization is enforced server-side in NestJS.
            </p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs font-semibold text-slate-900">REST API Configuration</div>
            <div className="text-xs font-mono text-slate-600 mt-1">
              VITE_API_BASE_URL={API_CONFIG.baseUrl}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Data Service Mode: {API_CONFIG.useMock ? 'Structured Mock Services' : 'Live NestJS REST API'}
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
};
