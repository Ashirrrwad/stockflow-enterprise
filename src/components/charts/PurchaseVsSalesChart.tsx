import React, { useState } from 'react';
import { MonthlyMetricPoint } from '../../types';
import { formatINR } from '../../utils/formatters';

interface PurchaseVsSalesChartProps {
  data: MonthlyMetricPoint[];
}

export const PurchaseVsSalesChart: React.FC<PurchaseVsSalesChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-slate-500">
        No comparison data available.
      </div>
    );
  }

  const maxVal = Math.max(
    ...data.flatMap((d) => [d.salesRevenue, d.purchaseSpend]),
    100000
  );

  const active = hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4 text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
            Sales
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-800 inline-block" />
            Procurement
          </span>
        </div>
        <div className="font-mono tabular-nums text-slate-700">
          {active.month}: <span className="text-blue-700 font-semibold">{formatINR(active.salesRevenue, true)}</span> vs{' '}
          <span className="text-slate-900 font-semibold">{formatINR(active.purchaseSpend, true)}</span>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-3 items-end h-48 pt-4 border-b border-slate-200 pb-1">
        {data.map((d, idx) => {
          const salesH = Math.max(8, Math.round((d.salesRevenue / maxVal) * 100));
          const purchaseH = Math.max(8, Math.round((d.purchaseSpend / maxVal) * 100));
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={d.month}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`flex flex-col items-center h-full justify-end gap-1.5 rounded px-1 transition-colors ${
                isHovered ? 'bg-slate-50' : ''
              }`}
            >
              <div className="flex items-end gap-1.5 w-full justify-center flex-1">
                <div
                  style={{ height: `${salesH}%` }}
                  className="w-3.5 sm:w-4 bg-blue-600 rounded-t-xs transition-all"
                  title={`Sales (${d.month}): ${formatINR(d.salesRevenue)}`}
                />
                <div
                  style={{ height: `${purchaseH}%` }}
                  className="w-3.5 sm:w-4 bg-slate-800 rounded-t-xs transition-all"
                  title={`Purchases (${d.month}): ${formatINR(d.purchaseSpend)}`}
                />
              </div>
              <span className={`text-[11px] ${isHovered ? 'font-semibold text-slate-900' : 'text-slate-500'}`}>
                {d.month}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
