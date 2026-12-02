import React from 'react';
import { AggregatedPortfolio } from '../../types/portfolio';
import { formatCompactMWK, formatInt, formatMWK, formatPct } from '../../lib/formatters';
import { HorizontalComparisonBars, KpiTile } from '../Charts';

interface RecoveryPerformanceProps {
  data: AggregatedPortfolio;
}

export const RecoveryPerformance: React.FC<RecoveryPerformanceProps> = ({ data }) => {
  const { totals, products } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Recovery & Collection Performance
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
          Demand vs. actual collections, outstanding balances, and non-additive advance recovery breakdown
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiTile
          label="Total Demand Billed"
          value={formatCompactMWK(totals.totalDemand)}
          subtext={`Arrears: ${formatCompactMWK(totals.demArr)} · Current: ${formatCompactMWK(totals.demCurr)}`}
        />
        <KpiTile
          label="Total Collected (Recovered)"
          value={formatCompactMWK(totals.totalCollected)}
          subtext={`Collection efficiency: ${formatPct(totals.collectionRatePct)} · Recovery/Disb: ${formatPct(totals.recoveryToDisbursedPct)}`}
          tone="emerald"
        />
        <KpiTile
          label="Net O/S Balance"
          value={formatCompactMWK(totals.netOsDisplay)}
          subtext={`${formatInt(totals.activeDebitAccounts)} debit · ${formatInt(totals.settledZeroAccounts)} settled · ${formatInt(totals.overpaidCreditAccounts)} credit`}
        />
        <KpiTile
          label="Advance Recovery (Component)"
          value={formatCompactMWK(totals.advRecovery)}
          subtext="Included within Total Collected; never double-counted"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Total Demand vs. Collections by Product
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Comparing cumulative billed demand against verified collections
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

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Collection Efficiency & Balance Position
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Accounting integrity: Advance Recovery and Arrears/Current collections are reported strictly as sub-components of Total Coll
          </p>

          <div className="space-y-3 text-xs tabular-nums">
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">Collection Arrears (Coll Arr)</span>
              <span className="font-mono text-slate-900 dark:text-slate-100">{formatMWK(totals.collArr)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">Current Collections (Coll Cur)</span>
              <span className="font-mono text-slate-900 dark:text-slate-100">{formatMWK(totals.collCur)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">Advance / Prepayment Recovery (Non-Additive)</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400">{formatMWK(totals.advRecovery)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">Active Debit O/S Exposure</span>
              <span className="font-mono text-slate-900 dark:text-slate-100">{formatMWK(totals.debitOsExposure)}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-600 dark:text-slate-400">Credit / Overpaid Account Balances</span>
              <span className="font-mono text-slate-900 dark:text-slate-100">{formatMWK(totals.creditOverpayment)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Product Recovery Matrix */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Recovery Performance by Product
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-3 text-right">Demand Accts</th>
                <th className="py-2.5 px-3 text-right">Total Demand</th>
                <th className="py-2.5 px-3 text-right">Total Collected</th>
                <th className="py-2.5 px-3 text-right">Adv. Recovery</th>
                <th className="py-2.5 px-3 text-right">Coll / Demand</th>
                <th className="py-2.5 px-3 text-right">Coll / Disbursed</th>
                <th className="py-2.5 px-4 text-right">Debit O/S Exposure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
              {products.map((p) => (
                <tr key={p.product} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-sans font-medium text-slate-900 dark:text-slate-100">
                    {p.product}
                  </td>
                  <td className="py-2.5 px-3 text-right">{formatInt(p.demandAccounts)}</td>
                  <td className="py-2.5 px-3 text-right">{formatMWK(p.totalDemand)}</td>
                  <td className="py-2.5 px-3 text-right text-emerald-700 dark:text-emerald-400">
                    {formatMWK(p.totalCollected)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400">
                    {formatMWK(p.advRecovery)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold">{formatPct(p.collectionRatePct)}</td>
                  <td className="py-2.5 px-3 text-right">{formatPct(p.recoveryToDisbursedPct)}</td>
                  <td className="py-2.5 px-4 text-right">{formatMWK(p.debitOsExposure)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
