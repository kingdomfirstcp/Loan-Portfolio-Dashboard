import React, { useState } from 'react';
import { PeriodPoint } from '../types/portfolio';
import { formatCompactMWK, formatInt, formatMWK } from '../lib/formatters';

interface KpiTileProps {
  label: string;
  value: string;
  subtext: string;
  tone?: 'default' | 'brand' | 'gold' | 'emerald' | 'amber' | 'crimson';
}

export const KpiTile: React.FC<KpiTileProps> = ({ label, value, subtext, tone = 'default' }) => {
  const valueTone =
    tone === 'brand'
      ? 'text-[#521878] dark:text-purple-300'
      : tone === 'gold'
      ? 'text-[#A67410] dark:text-amber-400'
      : tone === 'emerald'
      ? 'text-emerald-700 dark:text-emerald-400'
      : tone === 'amber'
      ? 'text-amber-700 dark:text-amber-400'
      : tone === 'crimson'
      ? 'text-red-700 dark:text-red-400'
      : 'text-slate-900 dark:text-slate-100';

  return (
    <div className="rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3.5 flex flex-col justify-between gap-1.5">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </div>
      <div className={`text-xl font-bold tracking-tight tabular-nums font-mono ${valueTone}`}>
        {value}
      </div>
      <div className="text-xs text-slate-500 dark:text-slate-400 leading-snug tabular-nums">
        {subtext}
      </div>
    </div>
  );
};

interface InteractivePeriodChartProps {
  periods: PeriodPoint[];
  selectedKey: string;
  onSelectPeriod: (key: string) => void;
  height?: number;
}

export const InteractivePeriodChart: React.FC<InteractivePeriodChartProps> = ({
  periods,
  selectedKey,
  onSelectPeriod,
  height = 240,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!periods.length) {
    return (
      <div className="flex items-center justify-center h-52 text-sm text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-md">
        No dated disbursement records match the current filters.
      </div>
    );
  }

  const visible = periods.length > 36 ? periods.slice(-36) : periods;
  const maxVal = Math.max(...visible.map((p) => p.disbursed), 1);

  const svgWidth = 820;
  const padLeft = 74;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const step = plotW / visible.length;
  const barW = Math.max(4, Math.min(28, step * 0.68));

  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const labelStride = visible.length > 24 ? 4 : visible.length > 12 ? 2 : 1;

  const activeHover = hoveredIdx !== null ? visible[hoveredIdx] : null;

  return (
    <div className="relative select-none">
      {periods.length > 36 && (
        <div className="text-xs text-slate-500 dark:text-slate-400 mb-2 tabular-nums">
          Showing most recent {visible.length} of {periods.length} periods (use Period Selector for earlier dates).
        </div>
      )}

      {activeHover && (
        <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300 font-mono tabular-nums">
          <span className="font-semibold text-[#521878] dark:text-purple-300">{activeHover.label}</span>
          <span>Disbursed: {formatMWK(activeHover.disbursed)}</span>
          <span>Net: {formatMWK(activeHover.netDisbursed)}</span>
          <span>Fees: {formatMWK(activeHover.fees)}</span>
          <span>Accounts: {formatInt(activeHover.accounts)}</span>
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${height}`}
          className="w-full min-w-[540px] h-auto"
          role="img"
          aria-label="Disbursement trend chart"
        >
          {ticks.map((t) => {
            const y = padTop + plotH * (1 - t);
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {formatCompactMWK(maxVal * t).replace('MWK ', '')}
                </text>
              </g>
            );
          })}

          {visible.map((p, idx) => {
            const h = (p.disbursed / maxVal) * plotH;
            const x = padLeft + idx * step + (step - barW) / 2;
            const y = padTop + plotH - h;
            const isSelected = p.key === selectedKey;
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={p.key}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onSelectPeriod(p.key)}
              >
                <rect
                  x={padLeft + idx * step}
                  y={padTop}
                  width={step}
                  height={plotH}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(h, 2)}
                  rx={2}
                  className={
                    isSelected
                      ? 'fill-[#C99322] dark:fill-[#D49B27]'
                      : isHovered
                      ? 'fill-[#521878] dark:fill-purple-400'
                      : 'fill-[#521878]/70 dark:fill-purple-500/55'
                  }
                />
                {idx % labelStride === 0 && (
                  <text
                    x={x + barW / 2}
                    y={height - 10}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                  >
                    {p.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export interface HorizontalBarItem {
  label: string;
  primaryValue: number;
  primaryLabel?: string;
  secondaryValue?: number;
  secondaryLabel?: string;
  colorClass?: string;
  secondaryColorClass?: string;
}

interface HorizontalComparisonBarsProps {
  items: HorizontalBarItem[];
  primaryLegend: string;
  secondaryLegend?: string;
  primaryLegendClass?: string;
  secondaryLegendClass?: string;
}

export const HorizontalComparisonBars: React.FC<HorizontalComparisonBarsProps> = ({
  items,
  primaryLegend,
  secondaryLegend,
  primaryLegendClass = 'bg-[#521878] dark:bg-purple-400',
  secondaryLegendClass = 'bg-[#C99322] dark:bg-amber-500',
}) => {
  const maxVal = Math.max(
    ...items.flatMap((i) => [i.primaryValue, i.secondaryValue ?? 0]),
    1
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className={`w-2.5 h-2.5 rounded-xs inline-block ${primaryLegendClass}`} />
          {primaryLegend}
        </span>
        {secondaryLegend && (
          <span className="inline-flex items-center gap-1.5">
            <span className={`w-2.5 h-2.5 rounded-xs inline-block ${secondaryLegendClass}`} />
            {secondaryLegend}
          </span>
        )}
      </div>

      <div className="space-y-3">
        {items.map((item) => {
          const pWidth = Math.max(0, Math.min(100, (item.primaryValue / maxVal) * 100));
          const sWidth =
            item.secondaryValue !== undefined
              ? Math.max(0, Math.min(100, (item.secondaryValue / maxVal) * 100))
              : 0;

          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {item.label}
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                  {item.primaryLabel ?? formatCompactMWK(item.primaryValue)}
                  {item.secondaryValue !== undefined &&
                    ` / ${item.secondaryLabel ?? formatCompactMWK(item.secondaryValue)}`}
                </span>
              </div>
              <div className="space-y-1">
                <div className="h-2 w-full rounded-xs bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-xs ${item.colorClass || primaryLegendClass}`}
                    style={{ width: `${pWidth}%` }}
                  />
                </div>
                {item.secondaryValue !== undefined && (
                  <div className="h-2 w-full rounded-xs bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-xs ${item.secondaryColorClass || secondaryLegendClass}`}
                      style={{ width: `${sWidth}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
