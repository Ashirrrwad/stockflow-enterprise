import React from 'react';
import { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  label: string;
  value: string | number;
  contextText?: string;
  trendLabel?: string;
  trendDirection?: 'up' | 'down' | 'neutral';
  icon?: LucideIcon;
  accent?: 'default' | 'warning' | 'danger';
  onClick?: () => void;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  contextText,
  trendLabel,
  trendDirection = 'neutral',
  icon: Icon,
  accent = 'default',
  onClick,
}) => {
  const trendColor =
    trendDirection === 'up'
      ? 'text-emerald-700'
      : trendDirection === 'down'
        ? 'text-red-700'
        : 'text-slate-600';

  const valueColor =
    accent === 'danger'
      ? 'text-red-700'
      : accent === 'warning'
        ? 'text-amber-700'
        : 'text-slate-900';

  const content = (
    <div className="flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 leading-snug">{label}</span>
        {Icon && (
          <span className="p-1.5 rounded-md bg-slate-50 border border-slate-200 text-slate-600 shrink-0">
            <Icon className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
      <div className="mt-2.5">
        <div className={`text-xl sm:text-2xl font-semibold tracking-tight tabular-nums font-mono ${valueColor}`}>
          {value}
        </div>
        {(trendLabel || contextText) && (
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
            {trendLabel && <span className={`font-medium tabular-nums ${trendColor}`}>{trendLabel}</span>}
            {trendLabel && contextText && <span aria-hidden="true">·</span>}
            {contextText && <span className="truncate">{contextText}</span>}
          </div>
        )}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-blue-300 hover:shadow-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      {content}
    </div>
  );
};
