import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTime } from '../../utils/formatters';
import { StatusBadge } from '../../components/ui/StatusBadge';

export const NotificationsPage: React.FC = () => {
  const { notifications, markNotificationRead, markAllNotificationsRead, unreadCount, notifyToast } =
    useApp();
  const navigate = useNavigate();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Notifications</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time low-stock alerts, approval requests, and overdue invoice reminders ({unreadCount} unread)
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => {
              markAllNotificationsRead();
              notifyToast('Marked all notifications as read');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap self-start"
          >
            <CheckCheck className="w-4 h-4" />
            Mark All Read
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              n.read ? 'bg-white' : 'bg-blue-50/30'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                <StatusBadge
                  status={n.category}
                  tone={
                    n.severity === 'critical'
                      ? 'danger'
                      : n.severity === 'warning'
                        ? 'warning'
                        : 'info'
                  }
                />
                {!n.read && (
                  <span className="text-[11px] font-medium text-blue-700">Unread</span>
                )}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
              <div className="text-[11px] font-mono text-slate-400">
                {formatDateTime(n.timestamp)}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!n.read && (
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.id)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap"
                >
                  Mark Read
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  markNotificationRead(n.id);
                  navigate(n.linkTo);
                }}
                className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 whitespace-nowrap"
              >
                Open Module
              </button>
            </div>
          </div>
        ))}

        {notifications.length === 0 && (
          <div className="p-10 text-center text-sm text-slate-500">
            No notifications for this organization.
          </div>
        )}
      </div>
    </div>
  );
};
