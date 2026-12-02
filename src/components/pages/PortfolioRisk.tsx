import React, { useMemo, useState } from 'react';
import { Info, Search } from 'lucide-react';
import { AggregatedPortfolio } from '../../types/portfolio';
import { formatCompactMWK, formatInt, formatMWK, formatPct } from '../../lib/formatters';
import { HorizontalComparisonBars, KpiTile } from '../Charts';

interface PortfolioRiskProps {
  data: AggregatedPortfolio;
}

type RiskFilterMode = 'all' | 'overdue' | 'matched' | 'disbursed_only' | 'demand_only' | 'overpaid';

export const PortfolioRisk: React.FC<PortfolioRiskProps> = ({ data }) => {
  const { totals, products, records } = data;
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<RiskFilterMode>('overdue');

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records
      .filter((r) => {
        if (mode === 'overdue' && r.grossOverdue <= 0) return false;
        if (mode === 'matched' && r.reconciliationStatus !== 'matched') return false;
        if (mode === 'disbursed_only' && r.reconciliationStatus !== 'disbursed_only') return false;
        if (mode === 'demand_only' && r.reconciliationStatus !== 'demand_only') return false;
        if (mode === 'overpaid' && r.creditOverpayment <= 0 && r.advanceCreditOd <= 0) return false;
        if (q) {
          return (
            r.accountNo.toLowerCase().includes(q) ||
            r.ucicDisplay.toLowerCase().includes(q) ||
            r.officer.toLowerCase().includes(q) ||
            r.product.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.grossOverdue - a.grossOverdue || b.debitOsExposure - a.debitOsExposure);
  }, [records, mode, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Portfolio Risk & Cross-Report Reconciliation
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
          Demand-collection exposure, overdue balances, and account-level reconciliation between Disbursement and Demand Collection reports
        </p>
      </div>

      {/* Explicit PAR & Ageing Scope Notice */}
      <div className="rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
        <div className="leading-relaxed">
          <span className="font-semibold">Methodology Notice (PAR & Ageing):</span> The Loan Demand Collection Report is an exposure and demand/overdue schedule without dated DPD ageing buckets or individual repayment timestamps. Accurate PAR-30 / PAR-60 / PAR-90 ageing cannot be computed without an explicit ageing schedule. Negative O/S balances represent active borrower debit exposure; positive O/S balances represent overpayments.
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiTile
          label="Gross Overdue (O/D > 0)"
          value={formatCompactMWK(totals.grossOverdue)}
          subtext={`${formatInt(totals.overdueAccounts)} overdue accounts · Net O/D: ${formatCompactMWK(totals.netOverdueSigned)}`}
          tone="crimson"
        />
        <KpiTile
          label="Active Debit O/S Exposure"
          value={formatCompactMWK(totals.debitOsExposure)}
          subtext={`${formatInt(totals.activeDebitAccounts)} accounts carrying debit balance`}
        />
        <KpiTile
          label="Matched Loan Accounts"
          value={formatInt(totals.matchedAccounts)}
          subtext={`Of ${formatInt(totals.totalAccounts)} total (${formatInt(totals.disbursedOnlyAccounts)} disb-only · ${formatInt(totals.demandOnlyAccounts)} demand-only)`}
          tone="emerald"
        />
        <KpiTile
          label="Arrears vs. Current Overdue"
          value={formatCompactMWK(totals.odArr)}
          subtext={`O/D Arrears: ${formatCompactMWK(totals.odArr)} · O/D Current: ${formatCompactMWK(totals.odCurr)}`}
          tone="amber"
        />
      </div>

      {/* Charts & Reconciliation Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Debit O/S Exposure vs. Gross Overdue by Product
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Comparing active outstanding principal/interest balance against overdue demand
          </p>
          <HorizontalComparisonBars
            primaryLegend="Active Debit O/S"
            secondaryLegend="Gross Overdue (O/D > 0)"
            items={products.map((p) => ({
              label: p.product,
              primaryValue: p.debitOsExposure,
              secondaryValue: p.grossOverdue,
              secondaryColorClass: 'bg-red-600 dark:bg-red-500',
            }))}
          />
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Account Reconciliation by Product
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2.5 px-4">Product</th>
                  <th className="py-2.5 px-3 text-right">Matched</th>
                  <th className="py-2.5 px-3 text-right">Disb-Only</th>
                  <th className="py-2.5 px-3 text-right">Demand-Only</th>
                  <th className="py-2.5 px-3 text-right">Overdue Accts</th>
                  <th className="py-2.5 px-4 text-right">O/D % Demand</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
                {products.map((p) => (
                  <tr key={p.product}>
                    <td className="py-2.5 px-4 font-sans font-medium text-slate-900 dark:text-slate-100">
                      {p.product}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-700 dark:text-emerald-400">
                      {formatInt(p.matchedAccounts)}
                    </td>
                    <td className="py-2.5 px-3 text-right">{formatInt(p.disbursedOnlyAccounts)}</td>
                    <td className="py-2.5 px-3 text-right text-amber-700 dark:text-amber-400">
                      {formatInt(p.demandOnlyAccounts)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-red-700 dark:text-red-400">
                      {formatInt(p.overdueAccounts)}
                    </td>
                    <td className="py-2.5 px-4 text-right">{formatPct(p.overdueRateOfDemandPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Account Reconciliation & Overdue Explorer */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Account Reconciliation & Exposure Explorer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Showing {Math.min(filteredRecords.length, 100)} of {formatInt(filteredRecords.length)} matching accounts (borrower IDs masked as UCIC)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search account, UCIC, officer..."
                className="pl-8 pr-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 w-56"
              />
            </div>

            <div className="inline-flex flex-wrap rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/70 p-0.5">
              {(
                [
                  { id: 'overdue', label: 'Overdue > 0' },
                  { id: 'all', label: 'All' },
                  { id: 'matched', label: 'Matched' },
                  { id: 'disbursed_only', label: 'Disb Only' },
                  { id: 'demand_only', label: 'Demand Only' },
                  { id: 'overpaid', label: 'Advance / Credit' },
                ] as { id: RiskFilterMode; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`px-2 py-1 rounded-xs text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    mode === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-semibold">
                <th className="py-2.5 px-4">Account No</th>
                <th className="py-2.5 px-3">UCIC</th>
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">Officer / Branch</th>
                <th className="py-2.5 px-3">Recon Status</th>
                <th className="py-2.5 px-3 text-right">Disbursed</th>
                <th className="py-2.5 px-3 text-right">Collected</th>
                <th className="py-2.5 px-3 text-right">O/S Balance</th>
                <th className="py-2.5 px-4 text-right">Gross Overdue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
              {filteredRecords.slice(0, 100).map((r) => (
                <tr key={r.accountNo} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-100">
                    {r.accountNo}
                  </td>
                  <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{r.ucicDisplay}</td>
                  <td className="py-2 px-3 font-sans text-slate-800 dark:text-slate-200">{r.product}</td>
                  <td className="py-2 px-3 font-sans text-slate-600 dark:text-slate-400">
                    {r.officer || 'Unassigned'} · {r.branch}
                  </td>
                  <td className="py-2 px-3 font-sans">
                    <span
                      className={
                        r.reconciliationStatus === 'matched'
                          ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                          : r.reconciliationStatus === 'demand_only'
                          ? 'text-amber-700 dark:text-amber-400 font-medium'
                          : 'text-slate-600 dark:text-slate-400'
                      }
                    >
                      {r.reconciliationStatus === 'matched'
                        ? 'Matched'
                        : r.reconciliationStatus === 'disbursed_only'
                        ? 'Disbursed Only'
                        : 'Demand Only'}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right">{formatMWK(r.disbursedAmount)}</td>
                  <td className="py-2 px-3 text-right text-emerald-700 dark:text-emerald-400">
                    {formatMWK(r.totalColl)}
                  </td>
                  <td className="py-2 px-3 text-right">{formatMWK(r.osBalanceSigned)}</td>
                  <td
                    className={`py-2 px-4 text-right ${
                      r.grossOverdue > 0 ? 'text-red-700 dark:text-red-400 font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {formatMWK(r.grossOverdue)}
                  </td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center font-sans text-slate-500 dark:text-slate-400">
                    No accounts match your current search or reconciliation filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
