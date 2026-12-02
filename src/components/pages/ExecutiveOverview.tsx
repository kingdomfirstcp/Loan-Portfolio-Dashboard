import React from 'react';
import { AggregatedPortfolio, PageId } from '../../types/portfolio';
import { formatCompactMWK, formatInt, formatMWK, formatPct } from '../../lib/formatters';
import { HorizontalComparisonBars, InteractivePeriodChart, KpiTile } from '../Charts';

interface ExecutiveOverviewProps {
  data: AggregatedPortfolio;
  onSelectPeriod: (key: string) => void;
  onNavigate: (page: PageId) => void;
}

export const ExecutiveOverview: React.FC<ExecutiveOverviewProps> = ({
  data,
  onSelectPeriod,
  onNavigate,
}) => {
  const { totals, products, periods, selectedPeriod } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Executive Overview
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {formatInt(totals.totalAccounts)} total loan accounts · {formatInt(totals.matchedAccounts)} matched across Disbursement & Demand reports · {formatInt(totals.disbursedOnlyAccounts)} disbursed-only · {formatInt(totals.demandOnlyAccounts)} demand-only
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('risk')}
          className="text-xs font-medium text-[#521878] dark:text-[#E0AA3E] hover:underline self-start sm:self-auto whitespace-nowrap"
        >
          Inspect account reconciliation →
        </button>
      </div>

      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <KpiTile
          label="Total Disbursed"
          value={formatCompactMWK(totals.disbursedAmount)}
          subtext={`${formatInt(totals.disbursedAccounts)} loans · Avg ${formatCompactMWK(totals.avgLoanSize)}`}
        />
        <KpiTile
          label="Net Disbursed & Fees"
          value={formatCompactMWK(totals.netDisbursedAmount)}
          subtext={`Fees retained: ${formatCompactMWK(totals.totalFees)} (${formatPct(totals.feeYieldPct, 2)})`}
        />
        <KpiTile
          label="Total Collections"
          value={formatCompactMWK(totals.totalCollected)}
          subtext={`${formatPct(totals.collectionRatePct)} of ${formatCompactMWK(totals.totalDemand)} demand`}
          tone="emerald"
        />
        <KpiTile
          label="Net O/S Balance"
          value={formatCompactMWK(totals.netOsDisplay)}
          subtext={`Active debit: ${formatCompactMWK(totals.debitOsExposure)} (${formatInt(totals.activeDebitAccounts)} accts)`}
        />
        <KpiTile
          label="Unique Borrowers"
          value={formatInt(totals.uniqueBorrowers)}
          subtext={`${formatInt(totals.repeatBorrowers2Plus)} repeat (2+) · ${formatInt(totals.multiProductBorrowers)} multi-product`}
        />
        <KpiTile
          label="Gross Overdue (O/D > 0)"
          value={formatCompactMWK(totals.grossOverdue)}
          subtext={`${formatInt(totals.overdueAccounts)} accounts overdue · Net O/D ${formatCompactMWK(totals.netOverdueSigned)}`}
          tone={totals.grossOverdue > 0 ? 'crimson' : 'default'}
        />
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Disbursement Trajectory
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any bar to inspect that period across Officer Performance
              </p>
            </div>
            {selectedPeriod && (
              <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                Selected: <span className="font-semibold text-[#A67410] dark:text-[#E0AA3E]">{selectedPeriod.label}</span> ({formatMWK(selectedPeriod.disbursed)})
              </div>
            )}
          </div>
          <InteractivePeriodChart
            periods={periods}
            selectedKey={selectedPeriod?.key || ''}
            onSelectPeriod={onSelectPeriod}
          />
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Product Mix: Demand vs. Collections
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Total billed demand compared with collections recovered
            </p>
            <HorizontalComparisonBars
              primaryLegend="Total Demand"
              secondaryLegend="Total Collected"
              items={products.map((p) => ({
                label: p.product,
                primaryValue: p.totalDemand,
                secondaryValue: p.totalCollected,
              }))}
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            <div className="flex justify-between">
              <span>Collection / Disbursed Ratio</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {formatPct(totals.recoveryToDisbursedPct)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Advance Recovery (Component)</span>
              <span className="font-mono text-slate-800 dark:text-slate-200">
                {formatMWK(totals.advRecovery)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Credit / Overpaid Balances</span>
              <span className="font-mono text-slate-800 dark:text-slate-200">
                {formatMWK(totals.creditOverpayment)} ({formatInt(totals.overpaidCreditAccounts)} accts)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Product & Branch Quick Snapshot Table */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Portfolio Summary by Product
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="text-xs font-medium text-[#521878] dark:text-[#E0AA3E] hover:underline whitespace-nowrap"
          >
            Full product matrix →
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-3 text-right">Accounts</th>
                <th className="py-2.5 px-3 text-right">Disbursed</th>
                <th className="py-2.5 px-3 text-right">Total Demand</th>
                <th className="py-2.5 px-3 text-right">Collected</th>
                <th className="py-2.5 px-3 text-right">Collection %</th>
                <th className="py-2.5 px-3 text-right">Debit O/S</th>
                <th className="py-2.5 px-4 text-right">Gross Overdue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
              {products.map((p) => (
                <tr key={p.product} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-sans font-medium text-slate-900 dark:text-slate-100">
                    {p.product}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300">
                    {formatInt(p.totalAccounts)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-900 dark:text-slate-100">
                    {formatMWK(p.disbursedAmount)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300">
                    {formatMWK(p.totalDemand)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-700 dark:text-emerald-400">
                    {formatMWK(p.totalCollected)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-800 dark:text-slate-200">
                    {formatPct(p.collectionRatePct)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-900 dark:text-slate-100">
                    {formatMWK(p.debitOsExposure)}
                  </td>
                  <td className="py-2.5 px-4 text-right text-red-700 dark:text-red-400">
                    {formatMWK(p.grossOverdue)}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-950/50 font-semibold text-slate-900 dark:text-white border-t border-slate-200 dark:border-slate-800">
                <td className="py-2.5 px-4 font-sans">Portfolio Total</td>
                <td className="py-2.5 px-3 text-right">{formatInt(totals.totalAccounts)}</td>
                <td className="py-2.5 px-3 text-right">{formatMWK(totals.disbursedAmount)}</td>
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
