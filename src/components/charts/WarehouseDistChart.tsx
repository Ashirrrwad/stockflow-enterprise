import React from 'react';
import { formatINR, formatNumber } from '../../utils/formatters';

export interface WarehouseDistRow {
  warehouseId: string;
  warehouseName: string;
  city: string;
  stockValue: number;
  units: number;
  capacityPercent: number;
}

interface WarehouseDistChartProps {
  rows: WarehouseDistRow[];
}

export const WarehouseDistChart: React.FC<WarehouseDistChartProps> = ({ rows }) => {
  const totalValue = rows.reduce((sum, r) => sum + r.stockValue, 0) || 1;

  if (rows.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-slate-500">
        No warehouse inventory distribution available.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {rows.map((row) => {
        const share = Math.round((row.stockValue / totalValue) * 100);
        return (
          <div key={row.warehouseId} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <span className="font-medium text-slate-900 truncate">{row.warehouseName}</span>
                <span className="text-slate-400 mx-1.5" aria-hidden="true">·</span>
                <span className="text-slate-500">{row.city}</span>
              </div>
              <div className="font-mono tabular-nums text-slate-900 font-semibold shrink-0">
                {formatINR(row.stockValue, true)} <span className="text-slate-400 font-normal">({share}%)</span>
              </div>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-xs overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-xs transition-all"
                style={{ width: `${Math.max(4, share)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
              <span>{formatNumber(row.units)} total units on floor</span>
              <span>Capacity utilized: {row.capacityPercent}%</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
