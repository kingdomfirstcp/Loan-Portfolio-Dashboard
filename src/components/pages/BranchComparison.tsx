import React from 'react';
import { AggregatedPortfolio } from '../../types/portfolio';
import { formatCompactMWK, formatInt, formatMWK, formatPct } from '../../lib/formatters';
import { HorizontalComparisonBars, KpiTile } from '../Charts';

interface BranchComparisonProps {
  data: AggregatedPortfolio;
  onOpenSettings: () => void;
}

export const BranchComparison: React.FC<BranchComparisonProps> = ({ data, onOpenSettings }) => {
  const { branches, totals } = data;
  const unassigned = branches.find((b) => b.branch === 'Unassigned');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Branch Comparison
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Branch totals derived from Relationship Manager attribution (Blantyre, Lilongwe, and Unassigned)
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="text-xs font-medium text-[#521878] dark:text-[#E0AA3E] hover:underline self-start sm:self-auto whitespace-nowrap"
        >
          Configure officer branch mapping →
        </button>
      </div>

      {/* Branch KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {branches.map((b) => (
          <KpiTile
            key={b.branch}
            label={`${b.branch} Branch`}
            value={formatCompactMWK(b.disbursedAmount)}
            subtext={`${formatInt(b.totalAccounts)} accts · Coll ${formatPct(b.collectionRatePct)} · O/S ${formatCompactMWK(
              b.debitOsExposure
            )}`}
            tone={b.branch === 'Unassigned' && b.totalAccounts > 0 ? 'amber' : 'default'}
          />
        ))}
      </div>

      {unassigned && unassigned.totalAccounts > 0 && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          {formatInt(unassigned.totalAccounts)} accounts ({formatMWK(unassigned.debitOsExposure)} active debit O/S) are currently attributed to Unassigned officers or missing Relationship Manager values.
        </div>
      )}

      {/* Comparison Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Disbursed vs. Collected by Branch
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Comparing branch origination volume against cumulative collections
          </p>
          <HorizontalComparisonBars
            primaryLegend="Disbursed"
            secondaryLegend="Collected"
            items={branches.map((b) => ({
              label: b.branch,
              primaryValue: b.disbursedAmount,
              secondaryValue: b.totalCollected,
            }))}
          />
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Active O/S Exposure vs. Gross Overdue by Branch
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Comparing outstanding debit balances with overdue demand
          </p>
          <HorizontalComparisonBars
            primaryLegend="Debit O/S Exposure"
            secondaryLegend="Gross Overdue"
            items={branches.map((b) => ({
              label: b.branch,
              primaryValue: b.debitOsExposure,
              secondaryValue: b.grossOverdue,
              secondaryColorClass: 'bg-red-600 dark:bg-red-500',
            }))}
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Branch Performance Ledger
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                <th className="py-2.5 px-4">Branch</th>
                <th className="py-2.5 px-3 text-right">Accounts</th>
                <th className="py-2.5 px-3 text-right">Disbursed</th>
                <th className="py-2.5 px-3 text-right">Avg Ticket</th>
                <th className="py-2.5 px-3 text-right">Total Demand</th>
                <th className="py-2.5 px-3 text-right">Collected</th>
                <th className="py-2.5 px-3 text-right">Coll %</th>
                <th className="py-2.5 px-3 text-right">Debit O/S</th>
                <th className="py-2.5 px-4 text-right">Gross Overdue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
              {branches.map((b) => (
                <tr key={b.branch} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-sans font-medium text-slate-900 dark:text-slate-100">
                    {b.branch}
                  </td>
                  <td className="py-2.5 px-3 text-right">{formatInt(b.totalAccounts)}</td>
                  <td className="py-2.5 px-3 text-right font-semibold">{formatMWK(b.disbursedAmount)}</td>
                  <td className="py-2.5 px-3 text-right">{formatMWK(b.avgLoanSize)}</td>
                  <td className="py-2.5 px-3 text-right">{formatMWK(b.totalDemand)}</td>
                  <td className="py-2.5 px-3 text-right text-emerald-700 dark:text-emerald-400">
                    {formatMWK(b.totalCollected)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold">{formatPct(b.collectionRatePct)}</td>
                  <td className="py-2.5 px-3 text-right">{formatMWK(b.debitOsExposure)}</td>
                  <td className="py-2.5 px-4 text-right text-red-700 dark:text-red-400">
                    {formatMWK(b.grossOverdue)}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-950/50 font-semibold text-slate-900 dark:text-white border-t border-slate-200 dark:border-slate-800">
                <td className="py-2.5 px-4 font-sans">Filtered Total</td>
                <td className="py-2.5 px-3 text-right">{formatInt(totals.totalAccounts)}</td>
                <td className="py-2.5 px-3 text-right">{formatMWK(totals.disbursedAmount)}</td>
                <td className="py-2.5 px-3 text-right">{formatMWK(totals.avgLoanSize)}</td>
                <td className="py-2.5 px-3 text-right">{formatMWK(totals.totalDemand)}</td>
                <td className="py-2.5 px-3 text-right text-emerald-700 dark:text-emerald-400">
                  {formatMWK(totals.totalCollected)}
                </td>
                <td className="py-2.5 px-3 text-right">{formatPct(totals.collectionRatePct)}</td>
                <td className="py-2.5 px-3 text-right">{formatMWK(totals.debitOsExposure)}</td>
                <td className="py-2.5 px-4 text-right text-red-700 dark:text-red-400">
                  {formatMWK(totals.grossOverdue)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
