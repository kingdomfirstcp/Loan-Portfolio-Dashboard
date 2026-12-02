import React, { useState } from 'react';
import { CheckSquare, FileDown, Square, X } from 'lucide-react';
import {
  AggregatedPortfolio,
  BranchName,
  Granularity,
  ProductCategory,
} from '../types/portfolio';
import type { PdfReportSections } from '../lib/pdfReportGenerator';
import { formatDateShort, formatInt, formatMWK } from '../lib/formatters';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  data: AggregatedPortfolio;
  productFilter: 'All' | ProductCategory;
  branchFilter: 'All' | BranchName;
  granularity: Granularity;
  reportFromDate: string;
  reportToDate: string;
  sourceLabel: string;
  onGenerated: (fileName: string) => void;
}

const SECTION_OPTIONS: { key: keyof PdfReportSections; label: string; desc: string }[] = [
  {
    key: 'executiveSummary',
    label: 'Executive Summary & Fee Economics',
    desc: '6 portfolio KPI cards, optional management notes, and upfront fee deduction breakdown.',
  },
  {
    key: 'productPerformance',
    label: 'Product Performance & Mix',
    desc: 'Demand vs. Collected comparison chart and full product economics table.',
  },
  {
    key: 'disbursementTrend',
    label: 'Disbursement Trajectory',
    desc: 'Recent period disbursement ledger matching your selected granularity.',
  },
  {
    key: 'recoveryIntegrity',
    label: 'Recovery & Collection Position',
    desc: 'Billed demand, collections, non-additive advance recovery, and debit/credit O/S split.',
  },
  {
    key: 'branchAndOfficer',
    label: 'Branch & Officer Performance',
    desc: 'Blantyre/Lilongwe/Unassigned branch rollup and Relationship Manager ranking.',
  },
  {
    key: 'borrowerConcentration',
    label: 'Borrower Concentration (Masked UCIC)',
    desc: 'Top 10 UCIC exposure table and cross-product borrowing overlap matrix.',
  },
  {
    key: 'riskAndReconciliation',
    label: 'Portfolio Risk, Reconciliation & Audit Notes',
    desc: 'PAR scope notice, matched/disbursed-only/demand-only reconciliation, and data-quality findings.',
  },
];

const DEFAULT_SECTIONS: PdfReportSections = {
  executiveSummary: true,
  productPerformance: true,
  disbursementTrend: true,
  recoveryIntegrity: true,
  branchAndOfficer: true,
  borrowerConcentration: true,
  riskAndReconciliation: true,
};

export const ReportModal: React.FC<ReportModalProps> = ({
  open,
  onClose,
  data,
  productFilter,
  branchFilter,
  granularity,
  reportFromDate,
  reportToDate,
  sourceLabel,
  onGenerated,
}) => {
  const [title, setTitle] = useState('Loan Portfolio Management Report');
  const [preparedBy, setPreparedBy] = useState('');
  const [executiveNotes, setExecutiveNotes] = useState('');
  const [sections, setSections] = useState<PdfReportSections>(DEFAULT_SECTIONS);
  const [generating, setGenerating] = useState(false);

  if (!open) return null;

  const selectedCount = Object.values(sections).filter(Boolean).length;

  const toggleSection = (key: keyof PdfReportSections) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const applyPreset = (preset: 'full' | 'brief') => {
    if (preset === 'full') {
      setSections(DEFAULT_SECTIONS);
    } else {
      setSections({
        executiveSummary: true,
        productPerformance: true,
        disbursementTrend: false,
        recoveryIntegrity: true,
        branchAndOfficer: false,
        borrowerConcentration: false,
        riskAndReconciliation: true,
      });
    }
  };

  const handleGenerate = async () => {
    if (selectedCount === 0) return;
    setGenerating(true);
    try {
      const { generatePortfolioPdfReport } = await import('../lib/pdfReportGenerator');
      const fileName = generatePortfolioPdfReport(data, {
        title: title.trim() || 'Loan Portfolio Management Report',
        preparedBy: preparedBy.trim(),
        executiveNotes,
        sections,
        productFilter,
        branchFilter,
        granularity,
        reportFromDate,
        reportToDate,
        sourceLabel,
      });
      onGenerated(fileName);
      onClose();
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
      <div className="w-full max-w-2xl rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#1C0F30] text-white">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#E0AA3E]">
              Kingdom First Capital Ltd
            </div>
            <h2 className="text-base font-bold tracking-tight mt-0.5">
              Generate Styled PDF Management Report
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-purple-200 hover:text-white hover:bg-[#2F1B52]"
            aria-label="Close report generator"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Active Scope Summary */}
          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <div className="text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-white">Active Scope:</span>{' '}
              {productFilter} Products · {branchFilter} Branches · {granularity}
            </div>
            <div className="font-mono text-slate-700 dark:text-slate-300">
              {formatInt(data.totals.totalAccounts)} accts · {formatMWK(data.totals.disbursedAmount)}
            </div>
            {reportFromDate && reportToDate && (
              <div className="w-full text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Period: {formatDateShort(reportFromDate)} – {formatDateShort(reportToDate)}
              </div>
            )}
          </div>

          {/* Metadata Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Report Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Prepared By / Recipient (Optional)
              </span>
              <input
                type="text"
                value={preparedBy}
                onChange={(e) => setPreparedBy(e.target.value)}
                placeholder="e.g. Credit Risk Committee"
                className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Executive Commentary / Management Notes (Optional)
            </span>
            <textarea
              rows={2}
              value={executiveNotes}
              onChange={(e) => setExecutiveNotes(e.target.value)}
              placeholder="Add commentary on recovery priorities, branch targets, or provisioning context to display in the Executive Summary..."
              className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </label>

          {/* Sections Checklist */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Included Report Sections ({selectedCount} / {SECTION_OPTIONS.length})
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => applyPreset('full')}
                  className="text-[#521878] dark:text-[#E0AA3E] font-medium hover:underline"
                >
                  Full Board Pack
                </button>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <button
                  type="button"
                  onClick={() => applyPreset('brief')}
                  className="text-[#521878] dark:text-[#E0AA3E] font-medium hover:underline"
                >
                  Executive Brief
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
              {SECTION_OPTIONS.map((opt) => {
                const checked = sections[opt.key];
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleSection(opt.key)}
                    className="w-full flex items-start gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-[#521878] dark:text-[#E0AA3E] shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {opt.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {opt.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Generates a styled A4 PDF locally in your browser with UCIC masking enforced.
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedCount === 0 || generating}
              onClick={handleGenerate}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#521878] hover:bg-[#642091] disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5 shrink-0" />
              {generating ? 'Generating PDF…' : 'Download PDF Report'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
