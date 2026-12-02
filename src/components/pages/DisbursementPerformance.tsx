import React from 'react';
import { AggregatedPortfolio } from '../../types/portfolio';
import { formatCompactMWK, formatInt, formatMWK, formatPct } from '../../lib/formatters';
import { HorizontalComparisonBars, InteractivePeriodChart, KpiTile } from '../Charts';

interface DisbursementPerformanceProps {
  data: AggregatedPortfolio;
  onSelectPeriod: (key: string) => void;
}

export const DisbursementPerformance: React.FC<DisbursementPerformanceProps> = ({
  data,
  onSelectPeriod,
}) => {
  const { totals, products, periods, selectedPeriod, previousPeriod, periodDeltaAmount, periodDeltaPct } = data;

  const deltaLabel =
    periodDeltaAmount !== null
      ? `${periodDeltaAmount >= 0 ? '+' : ''}${formatCompactMWK(periodDeltaAmount)}${
          periodDeltaPct !== null ? ` (${periodDeltaPct >= 0 ? '+' : ''}${periodDeltaPct.toFixed(1)}%)` : ''
        }`
      : '—';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Disbursement Performance & Fee Economics
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
          Gross vs. net disbursement yields, fee components, interest rates, and period-over-period lending velocity
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiTile
          label="Total Disbursed (Gross)"
          value={formatCompactMWK(totals.disbursedAmount)}
          subtext={`${formatInt(totals.disbursedAccounts)} disbursed loans · Avg ${formatMWK(totals.avgLoanSize)}`}
        />
        <KpiTile
          label="Net Disbursed to Borrowers"
          value={formatCompactMWK(totals.netDisbursedAmount)}
          subtext={`Deductions & fees: ${formatMWK(totals.totalFees)} (${formatPct(totals.feeYieldPct, 2)})`}
          tone="emerald"
        />
        <KpiTile
          label="Highest-Volume Product"
          value={totals.topProductByDisbursement || '—'}
          subtext={`Avg rate ${totals.avgInterestRate.toFixed(1)}% · Avg tenure ${totals.avgTenure.toFixed(1)} installments`}
        />
        <KpiTile
          label={selectedPeriod ? `Selected Period (${selectedPeriod.label})` : 'Selected Period'}
          value={selectedPeriod ? formatCompactMWK(selectedPeriod.disbursed) : '—'}
          subtext={
            previousPeriod
              ? `vs ${previousPeriod.label}: ${deltaLabel}`
              : 'Select a period with a prior baseline to compare'
          }
          tone={
            periodDeltaAmount === null ? 'default' : periodDeltaAmount >= 0 ? 'emerald' : 'amber'
          }
        />
      </div>

      {/* Period Trend Chart */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Disbursement Trend Over Time
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch Daily / Weekly / Monthly / Quarterly / Yearly in the top bar
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {periods.length} active periods
          </div>
        </div>
        <InteractivePeriodChart
          periods={periods}
          selectedKey={selectedPeriod?.key || ''}
          onSelectPeriod={onSelectPeriod}
          height={260}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Product Disbursement Bars */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Gross vs. Net Disbursement by Product
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Comparing sanctioned/actual disbursement with net payout after upfront fee deductions
          </p>
          <HorizontalComparisonBars
            primaryLegend="Gross Disbursed"
            secondaryLegend="Net Disbursed"
            items={products.map((p) => ({
              label: p.product,
              primaryValue: p.disbursedAmount,
              secondaryValue: p.netDisbursedAmount,
            }))}
          />
        </div>

        {/* Fee & Deduction Economics */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Upfront Fee & Deduction Breakdown
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Fee components extracted from Disbursement Report deductions
          </p>
          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Administration Fees', amount: totals.adminFees },
              { label: 'Processing Fees', amount: totals.processingFees },
              { label: 'Insurance Fees', amount: totals.insuranceFees },
              { label: 'CRB Fees', amount: totals.crbFees },
              { label: 'GST / Tax Amount', amount: totals.gstAmount },
            ].map((fee) => {
              const share = totals.totalFees > 0 ? (fee.amount / totals.totalFees) * 100 : 0;
              return (
                <div key={fee.label} className="space-y-1">
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="font-sans text-slate-700 dark:text-slate-300">{fee.label}</span>
                    <span className="text-slate-900 dark:text-slate-100">
                      {formatMWK(fee.amount)} ({share.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-xs bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#C99322] dark:bg-[#D49B27] rounded-xs"
                      style={{ width: `${Math.min(100, share)}%` }}
                    />
                  </div>
                </div>
              );
            })}
            <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex justify-between font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
              <span className="font-sans">Total Deductions Retained</span>
              <span>{formatMWK(totals.totalFees)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Period Ledger Table */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Recent Period Disbursement Ledger
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                <th className="py-2.5 px-4">Period</th>
                <th className="py-2.5 px-3 text-right">Loans</th>
                <th className="py-2.5 px-3 text-right">Gross Disbursed</th>
                <th className="py-2.5 px-3 text-right">Net Disbursed</th>
                <th className="py-2.5 px-3 text-right">Fees Retained</th>
                <th className="py-2.5 px-4 text-right">Avg Ticket</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
              {[...periods]
                .reverse()
                .slice(0, 18)
                .map((p) => (
                  <tr
                    key={p.key}
                    onClick={() => onSelectPeriod(p.key)}
                    className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                      selectedPeriod?.key === p.key ? 'bg-purple-50/70 dark:bg-purple-950/30' : ''
                    }`}
                  >
                    <td className="py-2 px-4 font-sans font-medium text-slate-900 dark:text-slate-100">
                      {p.label}
                    </td>
                    <td className="py-2 px-3 text-right">{formatInt(p.accounts)}</td>
                    <td className="py-2 px-3 text-right text-slate-900 dark:text-slate-100">
                      {formatMWK(p.disbursed)}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">
                      {formatMWK(p.netDisbursed)}
                    </td>
                    <td className="py-2 px-3 text-right text-emerald-700 dark:text-emerald-400">
                      {formatMWK(p.fees)}
                    </td>
                    <td className="py-2 px-4 text-right text-slate-600 dark:text-slate-400">
                      {formatMWK(p.accounts > 0 ? p.disbursed / p.accounts : 0)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
