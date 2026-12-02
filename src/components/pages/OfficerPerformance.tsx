import React from 'react';
import { AggregatedPortfolio, PRODUCT_ORDER } from '../../types/portfolio';
import { formatCompactMWK, formatInt, formatMWK, formatPct } from '../../lib/formatters';
import { HorizontalComparisonBars, KpiTile } from '../Charts';

interface OfficerPerformanceProps {
  data: AggregatedPortfolio;
  onOpenSettings: () => void;
}

export const OfficerPerformance: React.FC<OfficerPerformanceProps> = ({ data, onOpenSettings }) => {
  const { officers, selectedPeriod, officerTrends } = data;
  const topOfficer = officers[0];
  const periodLeader = [...officers].sort((a, b) => b.selectedPeriodDisbursed - a.selectedPeriodDisbursed)[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Officer Performance
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Selected-period disbursements follow the global period controls; collections and O/S balances represent cumulative portfolio snapshot totals.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="text-xs font-medium text-[#521878] dark:text-[#E0AA3E] hover:underline self-start sm:self-auto whitespace-nowrap"
        >
          Edit branch assignments →
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiTile
          label="Active Officers"
          value={formatInt(officers.length)}
          subtext="Attributed Relationship Managers in filtered portfolio"
        />
        <KpiTile
          label="Top Snapshot Volume"
          value={topOfficer ? topOfficer.officer : '—'}
          subtext={
            topOfficer
              ? `${formatCompactMWK(topOfficer.disbursedAmount)} · ${topOfficer.branch} (#1 overall)`
              : 'No data'
          }
        />
        <KpiTile
          label={selectedPeriod ? `Period Leader (${selectedPeriod.label})` : 'Period Leader'}
          value={periodLeader && periodLeader.selectedPeriodDisbursed > 0 ? periodLeader.officer : '—'}
          subtext={
            periodLeader && periodLeader.selectedPeriodDisbursed > 0
              ? `${formatMWK(periodLeader.selectedPeriodDisbursed)} (${formatInt(
                  periodLeader.selectedPeriodAccounts
                )} loans)`
              : 'No disbursements in selected period'
          }
          tone="emerald"
        />
        <KpiTile
          label="Highest Collection Efficiency"
          value={
            officers.length
              ? [...officers].sort((a, b) => b.collectionRatePct - a.collectionRatePct)[0].officer
              : '—'
          }
          subtext={
            officers.length
              ? formatPct([...officers].sort((a, b) => b.collectionRatePct - a.collectionRatePct)[0].collectionRatePct) +
                ' of billed demand collected'
              : 'No data'
          }
        />
      </div>

      {/* Chart */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
          Officer Snapshot Disbursement vs. Collections
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Cumulative loan origination and recovery by Relationship Manager
        </p>
        <HorizontalComparisonBars
          primaryLegend="Snapshot Disbursed"
          secondaryLegend="Snapshot Collected"
          items={officers.map((o) => ({
            label: `${o.officer} (${o.branch})`,
            primaryValue: o.disbursedAmount,
            secondaryValue: o.totalCollected,
          }))}
        />
      </div>

      {/* Officer Ranking Table */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Officer Ranking & Product Mix
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                <th className="py-2.5 px-4">Rank</th>
                <th className="py-2.5 px-3">Officer</th>
                <th className="py-2.5 px-3">Branch</th>
                <th className="py-2.5 px-3 text-right">Accts</th>
                <th className="py-2.5 px-3 text-right">
                  {selectedPeriod ? `Disb (${selectedPeriod.label})` : 'Period Disb'}
                </th>
                <th className="py-2.5 px-3 text-right">Snapshot Disb</th>
                <th className="py-2.5 px-3 text-right">Avg Ticket</th>
                <th className="py-2.5 px-3 text-right">Collected</th>
                <th className="py-2.5 px-3 text-right">Coll %</th>
                <th className="py-2.5 px-3 text-right">Debit O/S</th>
                <th className="py-2.5 px-4">Product Mix</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
              {officers.map((o) => {
                const mixText = PRODUCT_ORDER.filter((p) => o.productMix[p] > 0)
                  .map((p) => `${p.replace(' Loan', '').replace('Individual / ', '')}:${o.productMix[p]}`)
                  .join(' · ');

                return (
                  <tr key={o.officer} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                      #{o.overallRank}
                      {o.branchRank !== null ? ` (${o.branch.slice(0, 3)} #${o.branchRank})` : ''}
                    </td>
                    <td className="py-2.5 px-3 font-sans font-medium text-slate-900 dark:text-slate-100">
                      {o.officer}
                    </td>
                    <td className="py-2.5 px-3 font-sans text-slate-600 dark:text-slate-400">
                      {o.branch}
                    </td>
                    <td className="py-2.5 px-3 text-right">{formatInt(o.totalAccounts)}</td>
                    <td className="py-2.5 px-3 text-right text-emerald-700 dark:text-emerald-400 font-semibold">
                      {formatMWK(o.selectedPeriodDisbursed)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold">{formatMWK(o.disbursedAmount)}</td>
                    <td className="py-2.5 px-3 text-right">{formatMWK(o.avgLoanSize)}</td>
                    <td className="py-2.5 px-3 text-right">{formatMWK(o.totalCollected)}</td>
                    <td className="py-2.5 px-3 text-right">{formatPct(o.collectionRatePct)}</td>
                    <td className="py-2.5 px-3 text-right">{formatMWK(o.debitOsExposure)}</td>
                    <td className="py-2.5 px-4 font-sans text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {mixText || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Officer Disbursement Trend */}
      {officerTrends.periods.length > 0 && officerTrends.officers.length > 0 && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Officer Disbursement Trend (Recent {officerTrends.periods.length} Periods)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2.5 px-4">Period</th>
                  {officerTrends.officers.map((off) => (
                    <th key={off} className="py-2.5 px-3 text-right whitespace-nowrap">
                      {off}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
                {[...officerTrends.periods].reverse().map((p) => (
                  <tr key={p.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-4 font-sans font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {p.label}
                    </td>
                    {officerTrends.officers.map((off) => {
                      const val = officerTrends.matrix[p.key]?.[off] || 0;
                      return (
                        <td
                          key={off}
                          className={`py-2 px-3 text-right ${
                            val > 0 ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'
                          }`}
                        >
                          {val > 0 ? formatMWK(val) : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
