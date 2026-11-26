import React from 'react';
import { formatINR, formatNumber } from '../../utils/formatters';

export interface TopProductRow {
  productId: string;
  name: string;
  sku: string;
  unitsSold: number;
  revenue: number;
}

interface TopProductsChartProps {
  rows: TopProductRow[];
}

export const TopProductsChart: React.FC<TopProductsChartProps> = ({ rows }) => {
  const maxRevenue = Math.max(...rows.map((r) => r.revenue), 1);

  if (rows.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-slate-500">
        No product sales recorded in selected period.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      {rows.map((item, idx) => {
        const pct = Math.max(6, Math.round((item.revenue / maxRevenue) * 100));
        return (
          <div key={item.productId} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-slate-400 tabular-nums w-4">0{idx + 1}</span>
                <span className="font-medium text-slate-900 truncate">{item.name}</span>
                <span className="font-mono text-[11px] text-slate-500 hidden sm:inline shrink-0">
                  {item.sku}
                </span>
              </div>
              <div className="font-mono tabular-nums text-slate-900 font-semibold shrink-0">
                {formatINR(item.revenue, true)}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-2 bg-slate-100 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-slate-800 rounded-xs"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-[11px] text-slate-500 tabular-nums w-16 text-right">
                {formatNumber(item.unitsSold)} units
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
