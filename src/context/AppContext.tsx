import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService, SessionActor } from '../services/api/authService';
import { reportsService } from '../services/api/reportsService';
import { AppNotification, Organization, PermissionModule, UserRole } from '../types';
import { canMutateData, hasModuleAccess } from '../utils/permissions';
import { useStoreVersion } from '../hooks/useMockStoreSync';

interface ToastMessage {
  id: string;
  message: string;
  variant: 'success' | 'error' | 'info';
}

interface AppContextValue {
  organizations: Organization[];
  activeOrg: Organization;
  setActiveOrgId: (orgId: string) => void;
  actor: SessionActor;
  setActorRole: (role: UserRole) => void;
  hasPermission: (module: PermissionModule) => boolean;
  canWrite: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  notifyToast: (message: string, variant?: ToastMessage['variant']) => void;
  storeVersion: number;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const storeVersion = useStoreVersion();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [activeOrgId, setActiveOrgIdState] = useState<string>('org_bpc');
  const [actorRole, setActorRole] = useState<UserRole>(UserRole.ORG_ADMIN);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    let active = true;
    authService.listOrganizations().then((orgs) => {
      if (active && orgs.length > 0) {
        setOrganizations(orgs);
      }
    });
    return () => {
      active = false;
    };
  }, [storeVersion]);

  const activeOrg = useMemo(() => {
    return (
      organizations.find((o) => o.id === activeOrgId) ||
      organizations[0] || {
        id: 'org_bpc',
        name: 'Bharat Precision Components Pvt. Ltd.',
        code: 'BPC-IND',
        gstin: '27AABCB4821M1Z5',
        industry: 'Industrial Automation',
        headquarters: 'Pune, Maharashtra',
        currency: 'INR' as const,
        fiscalYearStart: 'April',
        contactEmail: 'ops@bharatprecision.in',
        contactPhone: '+91 20 6712 4400',
        plan: 'Enterprise' as const,
      }
    );
  }, [organizations, activeOrgId]);

  useEffect(() => {
    authService.setActiveTenant(activeOrg.id);
    reportsService.listNotifications(activeOrg.id).then(setNotifications);
  }, [activeOrg.id, storeVersion]);

  const setActiveOrgId = useCallback((orgId: string) => {
    setActiveOrgIdState(orgId);
  }, []);

  const actor: SessionActor = useMemo(
    () => ({
      name: activeOrg.id === 'org_dpc' ? 'Dr. Ramesh Rao' : 'Aarav Kulkarni',
      email:
        activeOrg.id === 'org_dpc'
          ? 'ramesh.rao@deccanpharma.in'
          : 'aarav.kulkarni@bharatprecision.in',
      role: actorRole,
      avatarUrl: '/src/assets/images/avatar_ops_director_1795711392792.jpg',
    }),
    [activeOrg.id, actorRole]
  );

  const hasPermission = useCallback(
    (module: PermissionModule) => hasModuleAccess(actorRole, module),
    [actorRole]
  );

  const canWrite = useMemo(() => canMutateData(actorRole), [actorRole]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      reportsService.markNotificationRead(activeOrg.id, id);
    },
    [activeOrg.id]
  );

  const markAllNotificationsRead = useCallback(() => {
    reportsService.markAllNotificationsRead(activeOrg.id);
  }, [activeOrg.id]);

  const notifyToast = useCallback(
    (message: string, variant: ToastMessage['variant'] = 'success') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
    },
    []
  );

  const value: AppContextValue = {
    organizations,
    activeOrg,
    setActiveOrgId,
    actor,
    setActorRole,
    hasPermission,
    canWrite,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    notifyToast,
    storeVersion,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`px-4 py-3 rounded-lg border text-sm font-medium shadow-lg transition-all ${
                toast.variant === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : toast.variant === 'info'
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              {toast.message}
            </div>
          ))}
        </div>
      )}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
