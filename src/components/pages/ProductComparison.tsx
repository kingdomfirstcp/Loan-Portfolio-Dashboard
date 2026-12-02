import React from 'react';
import { AggregatedPortfolio } from '../../types/portfolio';
import { formatInt, formatMWK, formatPct } from '../../lib/formatters';
import { HorizontalComparisonBars } from '../Charts';

interface ProductComparisonProps {
  data: AggregatedPortfolio;
}

export const ProductComparison: React.FC<ProductComparisonProps> = ({ data }) => {
  const { products, totals } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Product Comparison
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Side-by-side economics across Business Loan, Payroll Loan, Individual / Group Loan, and Staff Loan
        </p>
      </div>

      {/* Product Comparison Matrix */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Product Economics & Performance Matrix
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-3 text-right">Accounts</th>
                <th className="py-2.5 px-3 text-right">Disbursed</th>
                <th className="py-2.5 px-3 text-right">Fees Retained</th>
                <th className="py-2.5 px-3 text-right">Avg Ticket</th>
                <th className="py-2.5 px-3 text-right">Avg Rate</th>
                <th className="py-2.5 px-3 text-right">Avg Tenure</th>
                <th className="py-2.5 px-3 text-right">Collected</th>
                <th className="py-2.5 px-3 text-right">Coll % Demand</th>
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
                  <td className="py-2.5 px-3 text-right">{formatInt(p.totalAccounts)}</td>
                  <td className="py-2.5 px-3 text-right font-semibold">{formatMWK(p.disbursedAmount)}</td>
                  <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400">
                    {formatMWK(p.totalFees)}
                  </td>
                  <td className="py-2.5 px-3 text-right">{formatMWK(p.avgLoanSize)}</td>
                  <td className="py-2.5 px-3 text-right">
                    {p.avgInterestRate > 0 ? `${p.avgInterestRate.toFixed(1)}%` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {p.avgTenure > 0 ? p.avgTenure.toFixed(1) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-700 dark:text-emerald-400">
                    {formatMWK(p.totalCollected)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold">{formatPct(p.collectionRatePct)}</td>
                  <td className="py-2.5 px-3 text-right">{formatMWK(p.debitOsExposure)}</td>
                  <td className="py-2.5 px-4 text-right text-red-700 dark:text-red-400">
                    {formatMWK(p.grossOverdue)}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-950/50 font-semibold text-slate-900 dark:text-white border-t border-slate-200 dark:border-slate-800">
                <td className="py-2.5 px-4 font-sans">Total</td>
                <td className="py-2.5 px-3 text-right">{formatInt(totals.totalAccounts)}</td>
                <td className="py-2.5 px-3 text-right">{formatMWK(totals.disbursedAmount)}</td>
                <td className="py-2.5 px-3 text-right">{formatMWK(totals.totalFees)}</td>
                <td className="py-2.5 px-3 text-right">{formatMWK(totals.avgLoanSize)}</td>
                <td className="py-2.5 px-3 text-right">{totals.avgInterestRate.toFixed(1)}%</td>
                <td className="py-2.5 px-3 text-right">{totals.avgTenure.toFixed(1)}</td>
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

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Disbursed vs. Active Debit O/S
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Originated loan volume compared to remaining active exposure
          </p>
          <HorizontalComparisonBars
            primaryLegend="Total Disbursed"
            secondaryLegend="Active Debit O/S"
            items={products.map((p) => ({
              label: p.product,
              primaryValue: p.disbursedAmount,
              secondaryValue: p.debitOsExposure,
              secondaryColorClass: 'bg-amber-600 dark:bg-amber-500',
            }))}
          />
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Collection Efficiency & Overdue Burden
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Demand collected vs. gross overdue demand across products
          </p>
          <HorizontalComparisonBars
            primaryLegend="Total Collected"
            secondaryLegend="Gross Overdue"
            items={products.map((p) => ({
              label: p.product,
              primaryValue: p.totalCollected,
              colorClass: 'bg-emerald-600 dark:bg-emerald-500',
              secondaryValue: p.grossOverdue,
              secondaryColorClass: 'bg-red-600 dark:bg-red-500',
            }))}
          />
        </div>
      </div>
    </div>
  );
};
