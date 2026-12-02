import React from 'react';
import { AggregatedPortfolio, PRODUCT_ORDER } from '../../types/portfolio';
import { formatInt, formatMWK, formatPct } from '../../lib/formatters';
import { KpiTile } from '../Charts';

interface BorrowerAnalysisProps {
  data: AggregatedPortfolio;
}

export const BorrowerAnalysis: React.FC<BorrowerAnalysisProps> = ({ data }) => {
  const {
    totals,
    borrowersTopByCount,
    borrowersTopByExposure,
    crossProductMatrix,
    genderMix,
    clientTypeMix,
  } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Borrower Analysis & Concentration
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          All borrower identifiers are masked as UCIC references to protect customer privacy while tracking repeat borrowing and exposure concentration.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiTile
          label="Unique Borrowers (UCIC)"
          value={formatInt(totals.uniqueBorrowers)}
          subtext={`${formatInt(totals.realUcicBorrowers)} linked CustomerIds across ${formatInt(totals.totalAccounts)} accounts`}
        />
        <KpiTile
          label="Repeat Borrowers (2+ Loans)"
          value={formatInt(totals.repeatBorrowers2Plus)}
          subtext={`${formatPct(
            totals.uniqueBorrowers > 0 ? (totals.repeatBorrowers2Plus / totals.uniqueBorrowers) * 100 : 0
          )} of borrower base`}
        />
        <KpiTile
          label="High-Frequency (3+ Loans)"
          value={formatInt(totals.repeatBorrowers3Plus)}
          subtext={`${formatPct(
            totals.uniqueBorrowers > 0 ? (totals.repeatBorrowers3Plus / totals.uniqueBorrowers) * 100 : 0
          )} of borrower base`}
        />
        <KpiTile
          label="Multi-Product Borrowers"
          value={formatInt(totals.multiProductBorrowers)}
          subtext="Active across more than one loan product"
          tone="emerald"
        />
      </div>

      {/* Top 10 Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Top 10 Borrowers by Loan Frequency
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2.5 px-4">Masked UCIC</th>
                  <th className="py-2.5 px-3">Branch</th>
                  <th className="py-2.5 px-3 text-right">Loans</th>
                  <th className="py-2.5 px-3 text-right">Disbursed</th>
                  <th className="py-2.5 px-4 text-right">Debit O/S</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
                {borrowersTopByCount.map((b) => (
                  <tr key={b.ucic} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-100">
                      {b.ucicDisplay}
                    </td>
                    <td className="py-2 px-3 font-sans text-slate-600 dark:text-slate-400">
                      {b.primaryBranch}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold">{formatInt(b.loanCount)}</td>
                    <td className="py-2 px-3 text-right">{formatMWK(b.disbursedAmount)}</td>
                    <td className="py-2 px-4 text-right">{formatMWK(b.debitOsExposure)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Top 10 Borrowers by Active O/S Exposure
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2.5 px-4">Masked UCIC</th>
                  <th className="py-2.5 px-3">Products</th>
                  <th className="py-2.5 px-3 text-right">Loans</th>
                  <th className="py-2.5 px-3 text-right">Debit O/S</th>
                  <th className="py-2.5 px-4 text-right">Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
                {borrowersTopByExposure.map((b) => (
                  <tr key={b.ucic} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-100">
                      {b.ucicDisplay}
                    </td>
                    <td className="py-2 px-3 font-sans text-slate-600 dark:text-slate-400 truncate max-w-[160px]">
                      {b.products.join(', ')}
                    </td>
                    <td className="py-2 px-3 text-right">{formatInt(b.loanCount)}</td>
                    <td className="py-2 px-3 text-right font-semibold">{formatMWK(b.debitOsExposure)}</td>
                    <td className="py-2 px-4 text-right text-red-700 dark:text-red-400">
                      {formatMWK(b.grossOverdue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Cross-Product Matrix + Demographics */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Cross-Product Borrowing Matrix (Unique UCIC Overlap)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2.5 px-4">Product</th>
                  {PRODUCT_ORDER.map((p) => (
                    <th key={p} className="py-2.5 px-3 text-right">
                      {p}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
                {PRODUCT_ORDER.map((rowProd) => (
                  <tr key={rowProd}>
                    <td className="py-2.5 px-4 font-sans font-medium text-slate-900 dark:text-slate-100">
                      {rowProd}
                    </td>
                    {PRODUCT_ORDER.map((colProd) => {
                      const val = crossProductMatrix[rowProd]?.[colProd] || 0;
                      const isDiag = rowProd === colProd;
                      return (
                        <td
                          key={colProd}
                          className={`py-2.5 px-3 text-right ${
                            isDiag
                              ? 'font-semibold bg-slate-50 dark:bg-slate-950/40 text-slate-900 dark:text-white'
                              : val > 0
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : 'text-slate-400'
                          }`}
                        >
                          {formatInt(val)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
              Gender Mix (Disbursed Accounts)
            </h2>
            <div className="space-y-2 text-xs tabular-nums">
              {genderMix.map((g) => (
                <div key={g.label} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-b-0">
                  <span className="text-slate-700 dark:text-slate-300">{g.label}</span>
                  <span className="font-mono text-slate-900 dark:text-slate-100">
                    {formatInt(g.accounts)} accts · {formatMWK(g.disbursed)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
              Client Type Mix
            </h2>
            <div className="space-y-2 text-xs tabular-nums">
              {clientTypeMix.map((c) => (
                <div key={c.label} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-b-0">
                  <span className="text-slate-700 dark:text-slate-300">{c.label}</span>
                  <span className="font-mono text-slate-900 dark:text-slate-100">
                    {formatInt(c.accounts)} accts · {formatMWK(c.disbursed)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
