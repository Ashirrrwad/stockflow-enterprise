import React from 'react';

type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_MAP: Record<string, BadgeTone> = {
  // Stock
  'In Stock': 'success',
  'Low Stock': 'warning',
  'Out of Stock': 'danger',
  Overstocked: 'info',
  // Generic / Warehouse / Product
  Active: 'success',
  Operational: 'success',
  Completed: 'success',
  Approved: 'success',
  Received: 'success',
  Delivered: 'success',
  Paid: 'success',
  Settled: 'success',
  Passed: 'success',
  // Warning / Pending
  'Near Capacity': 'warning',
  'In Transit': 'info',
  'Pending Approval': 'warning',
  'Pending Review': 'warning',
  'Partially Received': 'warning',
  'Partially Paid': 'warning',
  'Partial Hold': 'warning',
  Packed: 'info',
  Confirmed: 'info',
  Shipped: 'info',
  'Converted to PO': 'info',
  Invited: 'info',
  'Pending Clearance': 'warning',
  // Danger
  Overdue: 'danger',
  Returned: 'danger',
  Cancelled: 'danger',
  Rejected: 'danger',
  Discontinued: 'danger',
  Suspended: 'danger',
  'Credit Hold': 'danger',
  Critical: 'danger',
  // Neutral / Draft
  Draft: 'neutral',
  Unpaid: 'warning',
  Maintenance: 'warning',
  Standard: 'neutral',
  High: 'warning',
};

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-800 border-red-200',
  info: 'bg-blue-50 text-blue-800 border-blue-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

interface StatusBadgeProps {
  status: string;
  tone?: BadgeTone;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, tone }) => {
  const resolvedTone = tone || TONE_MAP[status] || 'neutral';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap ${TONE_CLASSES[resolvedTone]}`}
    >
      {status}
    </span>
  );
};
