import React, { useRef } from 'react';
import {
  AlertCircle,
  BarChart3,
  Building2,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldAlert,
  Sun,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  BranchName,
  Granularity,
  PageId,
  PeriodPoint,
  PRODUCT_ORDER,
  ProductCategory,
} from '../types/portfolio';
import { formatDateShort } from '../lib/formatters';

export const PAGE_META: { id: PageId; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Executive Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'disbursement', label: 'Disbursement Performance', shortLabel: 'Disbursements', icon: TrendingUp },
  { id: 'recovery', label: 'Recovery & Collections', shortLabel: 'Recovery', icon: BarChart3 },
  { id: 'borrowers', label: 'Borrower Analysis', shortLabel: 'Borrowers', icon: Users },
  { id: 'risk', label: 'Portfolio Risk & Reconciliation', shortLabel: 'Portfolio Risk', icon: ShieldAlert },
  { id: 'products', label: 'Product Comparison', shortLabel: 'Products', icon: Layers },
  { id: 'branches', label: 'Branch Comparison', shortLabel: 'Branches', icon: Building2 },
  { id: 'officers', label: 'Officer Performance', shortLabel: 'Officers', icon: UserCheck },
];

const GRANULARITIES: Granularity[] = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly'];

interface LayoutProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  productFilter: 'All' | ProductCategory;
  onProductFilterChange: (v: 'All' | ProductCategory) => void;
  branchFilter: 'All' | BranchName;
  onBranchFilterChange: (v: 'All' | BranchName) => void;
  granularity: Granularity;
  onGranularityChange: (g: Granularity) => void;
  periods: PeriodPoint[];
  selectedPeriodKey: string;
  onSelectedPeriodChange: (k: string) => void;
  sourceLabel: string;
  reportFromDate: string;
  reportToDate: string;
  hasDataset: boolean;
  isEmbeddedBaseline: boolean;
  filesLoaded: string[];
  cachedAt: string | null;
  warningCount: number;
  onOpenWarnings: () => void;
  onOpenSettings: () => void;
  onUploadFiles: (files: File[]) => void;
  onResetBaseline: () => void;
  onRemoveFile: (fileName: string) => void;
  onClearAndRefresh: () => void;
  onExportActivePage: () => void;
  onOpenReportModal: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
  mobileMenuOpen: boolean;
  onSetMobileMenuOpen: (open: boolean) => void;
  statusBanner: { text: string; isError: boolean } | null;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activePage,
  onSelectPage,
  productFilter,
  onProductFilterChange,
  branchFilter,
  onBranchFilterChange,
  granularity,
  onGranularityChange,
  periods,
  selectedPeriodKey,
  onSelectedPeriodChange,
  sourceLabel,
  reportFromDate,
  reportToDate,
  hasDataset,
  isEmbeddedBaseline,
  filesLoaded,
  cachedAt,
  warningCount,
  onOpenWarnings,
  onOpenSettings,
  onUploadFiles,
  onResetBaseline,
  onRemoveFile,
  onClearAndRefresh,
  onExportActivePage,
  onOpenReportModal,
  darkMode,
  onToggleDark,
  mobileMenuOpen,
  onSetMobileMenuOpen,
  statusBanner,
  children,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeMeta = PAGE_META.find((p) => p.id === activePage) || PAGE_META[0];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#1C0F30] text-slate-200 border-r border-[#2E1B4D]">
      <div className="px-5 py-5 border-b border-[#2E1B4D]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-base font-bold text-white tracking-tight leading-snug">
              Kingdom First Capital
            </div>
            <div className="text-[11px] font-semibold tracking-wider uppercase text-[#E0AA3E] mt-1">
              Loan Portfolio
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSetMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-purple-200 hover:text-white hover:bg-[#2B1848] shrink-0"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-2.5 text-[11px] font-mono tabular-nums text-purple-200/75">
          {reportFromDate && reportToDate
            ? `${formatDateShort(reportFromDate)} – ${formatDateShort(reportToDate)}`
            : sourceLabel}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Portfolio sections">
        {PAGE_META.map((item) => {
          const Icon = item.icon;
          const active = item.id === activePage;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectPage(item.id);
                onSetMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-left text-[13px] font-medium transition-colors ${
                active
                  ? 'bg-[#2F1B52] text-white'
                  : 'text-purple-100/70 hover:text-white hover:bg-[#261542]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E0AA3E]' : 'text-purple-300/60'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#2E1B4D] space-y-2.5 bg-[#170C28]">
        <div className="text-[11px] text-purple-200/75 leading-relaxed">
          <div className="flex items-center gap-1.5 text-purple-50 font-medium">
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#E0AA3E] shrink-0" />
            <span className="truncate">
              {!hasDataset
                ? 'Cache Cleared (No Data)'
                : isEmbeddedBaseline
                  ? 'Baseline CBS Snapshot'
                  : 'Cached Upload Active'}
            </span>
          </div>
          <div className="mt-0.5 text-purple-300/60">
            {!hasDataset
              ? 'Upload .csv / .xlsx reports or load baseline'
              : !isEmbeddedBaseline && cachedAt
                ? `Saved in browser cache · ${new Date(cachedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                : 'Local browser processing only'}
          </div>
        </div>

        {filesLoaded.length > 0 && (
          <div className="space-y-1 max-h-24 overflow-y-auto pr-0.5" aria-label="Rendered source files">
            {filesLoaded.map((fileName) => (
              <div
                key={fileName}
                className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-sm bg-[#24133E] border border-[#351F59] text-[11px] text-purple-100"
              >
                <span className="truncate font-mono" title={fileName}>
                  {fileName}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveFile(fileName)}
                  className="p-0.5 rounded-xs text-purple-300/70 hover:text-rose-300 hover:bg-rose-950/50 transition-colors shrink-0"
                  title={`Delete ${fileName} from rendered view`}
                  aria-label={`Delete ${fileName}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = '';
            if (files.length) onUploadFiles(files);
          }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-[#C99322] hover:bg-[#D9A22B] text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" />
          Upload Reports (.csv / .xlsx)
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#351F59] bg-[#24133E] hover:bg-[#2F1B52] text-purple-100 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            Branches
          </button>
          <button
            type="button"
            onClick={onResetBaseline}
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#351F59] bg-[#24133E] hover:bg-[#2F1B52] text-purple-100 text-xs font-medium whitespace-nowrap shrink-0"
            title="Reload embedded baseline CSV reports"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            Baseline
          </button>
        </div>

        <button
          type="button"
          onClick={onClearAndRefresh}
          disabled={!hasDataset && !cachedAt}
          className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-rose-500/35 bg-rose-950/35 hover:bg-rose-950/60 disabled:opacity-40 disabled:pointer-events-none text-rose-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          title="Delete all rendered files, release browser cache, and refresh"
        >
          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
          Clear &amp; Refresh
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F7FA] dark:bg-[#110B1C] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[264px] h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/50"
            onClick={() => onSetMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#170F26]/95 backdrop-blur-xs border-b border-slate-200 dark:border-[#2B1C47] no-print">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-col gap-3">
            {/* Top row: Breadcrumb + compact actions */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onSetMobileMenuOpen(true)}
                  className="lg:hidden p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  aria-label="Open navigation menu"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                    <span className="font-medium text-[#521878] dark:text-[#E0AA3E]">
                      Kingdom First Capital Ltd
                    </span>
                    <span>/</span>
                    <span className="text-slate-900 dark:text-slate-100 font-semibold">
                      {activeMeta.label}
                    </span>
                    <span className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline font-mono text-[11px]">{sourceLabel}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {hasDataset && (
                  <button
                    type="button"
                    onClick={onClearAndRefresh}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                    title="Delete rendered files, release browser cache, and refresh"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">Clear &amp; Refresh</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenWarnings}
                  disabled={!hasDataset}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 disabled:opacity-45 disabled:pointer-events-none ${
                    warningCount > 0
                      ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Audit ({warningCount})</span>
                </button>

                <button
                  type="button"
                  onClick={onExportActivePage}
                  disabled={!hasDataset}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-45 disabled:pointer-events-none text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  Export CSV
                </button>

                <button
                  type="button"
                  onClick={onOpenReportModal}
                  disabled={!hasDataset}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#521878] hover:bg-[#642091] disabled:opacity-45 disabled:pointer-events-none text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  PDF Report
                </button>

                <button
                  type="button"
                  onClick={onToggleDark}
                  className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                  aria-label="Toggle color theme"
                >
                  {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Filter & Period Control Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-[#2B1C47]">
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium">Product</span>
                  <select
                    value={productFilter}
                    onChange={(e) => onProductFilterChange(e.target.value as 'All' | ProductCategory)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-100"
                  >
                    <option value="All">All Products</option>
                    {PRODUCT_ORDER.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium">Branch</span>
                  <select
                    value={branchFilter}
                    onChange={(e) => onBranchFilterChange(e.target.value as 'All' | BranchName)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-100"
                  >
                    <option value="All">All Branches</option>
                    <option value="Blantyre">Blantyre</option>
                    <option value="Lilongwe">Lilongwe</option>
                    <option value="Unassigned">Unassigned</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900 p-0.5"
                  role="group"
                  aria-label="Period granularity"
                >
                  {GRANULARITIES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => onGranularityChange(g)}
                      className={`px-2.5 py-1 rounded-xs text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                        granularity === g
                          ? 'bg-[#521878] text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>

                <select
                  value={selectedPeriodKey}
                  onChange={(e) => onSelectedPeriodChange(e.target.value)}
                  aria-label="Select reporting period"
                  className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-mono text-slate-800 dark:text-slate-100"
                >
                  {periods.length === 0 ? (
                    <option value="">No dated periods</option>
                  ) : (
                    [...periods].reverse().map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {statusBanner && (
              <div
                className={`text-xs px-3 py-2 rounded-md border ${
                  statusBanner.isError
                    ? 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
                    : 'border-purple-200 dark:border-purple-900 bg-purple-50 dark:bg-purple-950/40 text-[#521878] dark:text-purple-200'
                }`}
              >
                {statusBanner.text}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
          {children}
        </main>
      </div>
    </div>
  );
};
