import React, { useState } from 'react';
import { MonthlyMetricPoint } from '../../types';
import { formatINR } from '../../utils/formatters';

interface RevenueChartProps {
  data: MonthlyMetricPoint[];
}

export const RevenueChart: React.FC<RevenueChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-slate-500">
        No monthly revenue data available.
      </div>
    );
  }

  const width = 560;
  const height = 220;
  const padLeft = 64;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 28;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxVal = Math.max(...data.map((d) => d.salesRevenue), 100000);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t));

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padLeft + chartW / 2
        : padLeft + (idx / (data.length - 1)) * chartW;
    const y = padTop + chartH - (d.salesRevenue / maxVal) * chartH;
    return { x, y, point: d };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Selected month: <strong className="text-slate-900 font-medium">{activePoint.point.month}</strong></span>
        <span className="font-mono tabular-nums text-slate-900 font-semibold">
          {formatINR(activePoint.point.salesRevenue)} · {activePoint.point.orderCount} orders
        </span>
      </div>
      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-52 overflow-visible"
          role="img"
          aria-label="Monthly sales revenue line chart"
        >
          <defs>
            <linearGradient id="revAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {yTicks.map((tick, i) => {
            const y = padTop + chartH - (tick / maxVal) * chartH;
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={i === 0 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {formatINR(tick, true)}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#revAreaFill)" />
          <path d={linePath} fill="none" stroke="#2563EB" strokeWidth="2.25" strokeLinejoin="round" />

          {points.map((p, idx) => {
            const isActive = hoveredIdx === idx;
            return (
              <g
                key={p.point.month}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isActive ? 5 : 3.5}
                  fill="#FFFFFF"
                  stroke="#2563EB"
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <text
                  x={p.x}
                  y={height - 6}
                  textAnchor="middle"
                  className={`text-[11px] ${isActive ? 'fill-slate-900 font-semibold' : 'fill-slate-500'}`}
                >
                  {p.point.month}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
