import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, ShieldCheck, Upload } from 'lucide-react';
import {
  BranchName,
  Granularity,
  PageId,
  PortfolioDataset,
  ProductCategory,
  UnresolvedSheetPrompt,
} from './types/portfolio';
import {
  loadEmbeddedBaselineDataset,
  parseUploadedFiles,
  removeSourceFileFromDataset,
  resolvePendingSheets,
} from './lib/portfolioParser';
import {
  clearUploadedDatasetCache,
  isWorkspaceCleared,
  loadUploadedDatasetFromCache,
  saveUploadedDatasetToCache,
  setWorkspaceCleared,
} from './lib/portfolioCache';
import {
  aggregatePortfolio,
  loadOfficerBranchMap,
  saveOfficerBranchMap,
} from './lib/portfolioAnalytics';
import { exportRowsToCsv } from './lib/formatters';
import { Layout } from './components/Layout';
import { DataQualityDrawer, ProductAssignmentModal, SettingsModal } from './components/Modals';
import { ReportModal } from './components/ReportModal';
import { ExecutiveOverview } from './components/pages/ExecutiveOverview';
import { DisbursementPerformance } from './components/pages/DisbursementPerformance';
import { RecoveryPerformance } from './components/pages/RecoveryPerformance';
import { BorrowerAnalysis } from './components/pages/BorrowerAnalysis';
import { PortfolioRisk } from './components/pages/PortfolioRisk';
import { ProductComparison } from './components/pages/ProductComparison';
import { BranchComparison } from './components/pages/BranchComparison';
import { OfficerPerformance } from './components/pages/OfficerPerformance';

export default function App() {
  const [dataset, setDataset] = useState<PortfolioDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activePage, setActivePage] = useState<PageId>('overview');
  const [productFilter, setProductFilter] = useState<'All' | ProductCategory>('All');
  const [branchFilter, setBranchFilter] = useState<'All' | BranchName>('All');
  const [granularity, setGranularity] = useState<Granularity>('Monthly');
  const [selectedPeriodKey, setSelectedPeriodKey] = useState<string>('');

  const [branchMap, setBranchMap] = useState<Record<string, BranchName>>(() => loadOfficerBranchMap());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [warningsOpen, setWarningsOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [pendingUpload, setPendingUpload] = useState<{
    dataset: PortfolioDataset;
    unresolved: UnresolvedSheetPrompt[];
  } | null>(null);

  const [statusBanner, setStatusBanner] = useState<{ text: string; isError: boolean } | null>(null);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const emptyUploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const loadBaseline = async () => {
    setLoading(true);
    setLoadError(null);
    setWorkspaceCleared(false);
    try {
      await clearUploadedDatasetCache();
      const base = await loadEmbeddedBaselineDataset();
      setDataset(base);
      setCachedAt(null);
      setSelectedPeriodKey('');
      setStatusBanner(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load baseline portfolio reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        if (isWorkspaceCleared()) {
          if (!active) return;
          setDataset(null);
          setCachedAt(null);
          setStatusBanner({
            text: 'Rendered CSV files cleared and browser cache released. Upload new reports or load the baseline snapshot.',
            isError: false,
          });
          return;
        }

        const cached = await loadUploadedDatasetFromCache();
        if (cached) {
          if (!active) return;
          setDataset(cached.dataset);
          setCachedAt(cached.cachedAt);
          setStatusBanner({
            text: `Restored ${cached.dataset.filesLoaded.length} file(s) from browser cache (${cached.dataset.disbursements.length.toLocaleString()} disbursement rows, ${cached.dataset.demands.length.toLocaleString()} demand/NPA rows).`,
            isError: false,
          });
          return;
        }

        const base = await loadEmbeddedBaselineDataset();
        if (!active) return;
        setDataset(base);
        setCachedAt(null);
        setStatusBanner(null);
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load baseline portfolio reports.');
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, []);

  const aggregated = useMemo(() => {
    if (!dataset) return null;
    return aggregatePortfolio(dataset, branchMap, {
      productFilter,
      branchFilter,
      granularity,
      selectedPeriodKey,
    });
  }, [dataset, branchMap, productFilter, branchFilter, granularity, selectedPeriodKey]);

  const officersInData = useMemo(() => {
    if (!dataset) return [];
    const set = new Set<string>();
    dataset.disbursements.forEach((d) => d.officer && set.add(d.officer));
    dataset.demands.forEach((d) => d.officer && set.add(d.officer));
    return Array.from(set).sort();
  }, [dataset]);

  const handleUploadFiles = async (files: File[]) => {
    setStatusBanner({ text: 'Parsing selected workbooks locally in your browser…', isError: false });
    try {
      const parsed = await parseUploadedFiles(files);
      if (parsed.unresolved.length > 0) {
        setPendingUpload(parsed);
        setStatusBanner({
          text: 'Assign a product to each unclassified worksheet to finish loading.',
          isError: false,
        });
      } else {
        setWorkspaceCleared(false);
        let nextCachedAt: string | null = null;
        try {
          const cached = await saveUploadedDatasetToCache(parsed.dataset);
          nextCachedAt = cached.cachedAt;
        } catch {
          // Continue even if IndexedDB storage is unavailable
        }
        setDataset(parsed.dataset);
        setCachedAt(nextCachedAt);
        setSelectedPeriodKey('');
        setProductFilter('All');
        setBranchFilter('All');
        setStatusBanner({
          text: `Loaded ${parsed.dataset.disbursements.length.toLocaleString()} disbursement rows and ${parsed.dataset.demands.length.toLocaleString()} demand/NPA rows locally${nextCachedAt ? ' (kept in browser cache until released)' : ''}.`,
          isError: false,
        });
      }
    } catch (err) {
      setStatusBanner({
        text: err instanceof Error ? err.message : 'Could not parse the selected files.',
        isError: true,
      });
    }
  };

  const handleRemoveFile = async (fileName: string) => {
    if (!dataset) return;
    const nextDataset = removeSourceFileFromDataset(dataset, fileName);

    if (!nextDataset) {
      await clearUploadedDatasetCache();
      setWorkspaceCleared(true);
      setDataset(null);
      setCachedAt(null);
      setWarningsOpen(false);
      setReportModalOpen(false);
      setProductFilter('All');
      setBranchFilter('All');
      setGranularity('Monthly');
      setSelectedPeriodKey('');
      setStatusBanner({
        text: `Deleted "${fileName}" and released browser cache. All rendered files removed.`,
        isError: false,
      });
      return;
    }

    let nextCachedAt: string | null = null;
    if (!nextDataset.isEmbeddedBaseline) {
      try {
        const cached = await saveUploadedDatasetToCache(nextDataset);
        nextCachedAt = cached.cachedAt;
      } catch {
        // Ignore cache write errors
      }
    }

    setDataset(nextDataset);
    setCachedAt(nextCachedAt);
    setSelectedPeriodKey('');
    setStatusBanner({
      text: `Deleted "${fileName}" from rendered view${!nextDataset.isEmbeddedBaseline ? ' and updated browser cache' : ''}.`,
      isError: false,
    });
  };

  const handleClearAndRefresh = async () => {
    await clearUploadedDatasetCache();
    setWorkspaceCleared(true);
    setDataset(null);
    setPendingUpload(null);
    setCachedAt(null);
    setWarningsOpen(false);
    setReportModalOpen(false);
    window.location.reload();
  };

  const handleExportActivePage = () => {
    if (!aggregated) return;
    const prefix = `kfc_${activePage}_${new Date().toISOString().slice(0, 10)}.csv`;

    if (activePage === 'overview' || activePage === 'products' || activePage === 'recovery') {
      exportRowsToCsv(
        prefix,
        [
          'Product',
          'Accounts',
          'Disbursed',
          'Net Disbursed',
          'Fees Retained',
          'Avg Loan Size',
          'Avg Rate %',
          'Avg Tenure',
          'Total Demand',
          'Total Collected',
          'Collection Rate %',
          'Debit O/S Exposure',
          'Gross Overdue',
        ],
        aggregated.products.map((p) => [
          p.product,
          p.totalAccounts,
          p.disbursedAmount,
          p.netDisbursedAmount,
          p.totalFees,
          Math.round(p.avgLoanSize),
          p.avgInterestRate.toFixed(2),
          p.avgTenure.toFixed(1),
          p.totalDemand,
          p.totalCollected,
          p.collectionRatePct.toFixed(2),
          p.debitOsExposure,
          p.grossOverdue,
        ])
      );
      return;
    }

    if (activePage === 'disbursement') {
      exportRowsToCsv(
        prefix,
        ['Period', 'Accounts', 'Gross Disbursed', 'Net Disbursed', 'Fees Retained'],
        aggregated.periods.map((p) => [p.label, p.accounts, p.disbursed, p.netDisbursed, p.fees])
      );
      return;
    }

    if (activePage === 'borrowers') {
      exportRowsToCsv(
        prefix,
        ['Masked UCIC', 'Branch', 'Loan Count', 'Products', 'Disbursed', 'Debit O/S', 'Gross Overdue'],
        aggregated.borrowersTopByExposure.map((b) => [
          b.ucicDisplay,
          b.primaryBranch,
          b.loanCount,
          b.products.join(' | '),
          b.disbursedAmount,
          b.debitOsExposure,
          b.grossOverdue,
        ])
      );
      return;
    }

    if (activePage === 'risk') {
      exportRowsToCsv(
        prefix,
        [
          'Account No',
          'Masked UCIC',
          'Product',
          'Officer',
          'Branch',
          'Reconciliation',
          'Disbursed',
          'Total Demand',
          'Total Collected',
          'Signed O/S Balance',
          'Gross Overdue',
        ],
        aggregated.records.map((r) => [
          r.accountNo,
          r.ucicDisplay,
          r.product,
          r.officer || 'Unassigned',
          r.branch,
          r.reconciliationStatus,
          r.disbursedAmount,
          r.totalDemand,
          r.totalColl,
          r.osBalanceSigned,
          r.grossOverdue,
        ])
      );
      return;
    }

    if (activePage === 'branches') {
      exportRowsToCsv(
        prefix,
        ['Branch', 'Accounts', 'Disbursed', 'Total Demand', 'Total Collected', 'Collection %', 'Debit O/S', 'Gross Overdue'],
        aggregated.branches.map((b) => [
          b.branch,
          b.totalAccounts,
          b.disbursedAmount,
          b.totalDemand,
          b.totalCollected,
          b.collectionRatePct.toFixed(2),
          b.debitOsExposure,
          b.grossOverdue,
        ])
      );
      return;
    }

    if (activePage === 'officers') {
      exportRowsToCsv(
        prefix,
        [
          'Overall Rank',
          'Officer',
          'Branch',
          'Accounts',
          'Selected Period Disbursed',
          'Snapshot Disbursed',
          'Total Demand',
          'Total Collected',
          'Collection %',
          'Debit O/S',
          'Gross Overdue',
        ],
        aggregated.officers.map((o) => [
          o.overallRank,
          o.officer,
          o.branch,
          o.totalAccounts,
          o.selectedPeriodDisbursed,
          o.disbursedAmount,
          o.totalDemand,
          o.totalCollected,
          o.collectionRatePct.toFixed(2),
          o.debitOsExposure,
          o.grossOverdue,
        ])
      );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F7FA] dark:bg-[#110B1C] p-6 flex items-center justify-center">
        <div className="w-full max-w-md rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#521878] dark:text-[#E0AA3E]">
            Kingdom First Capital Ltd
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            Parsing loan disbursement & demand collection reports…
          </div>
          <div className="h-2 w-full rounded-xs bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full w-2/3 bg-[#521878] animate-pulse rounded-xs" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 flex items-center justify-center">
        <div className="w-full max-w-md rounded-lg border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-6 space-y-3">
          <div className="text-sm font-semibold text-red-700 dark:text-red-400">
            Portfolio Load Error
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">{loadError || 'Dataset unavailable.'}</p>
          <button
            type="button"
            onClick={loadBaseline}
            className="px-3.5 py-2 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            Retry Loading Baseline
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Layout
        activePage={activePage}
        onSelectPage={setActivePage}
        productFilter={productFilter}
        onProductFilterChange={setProductFilter}
        branchFilter={branchFilter}
        onBranchFilterChange={setBranchFilter}
        granularity={granularity}
        onGranularityChange={(g) => {
          setGranularity(g);
          setSelectedPeriodKey('');
        }}
        periods={aggregated?.periods ?? []}
        selectedPeriodKey={aggregated?.selectedPeriod?.key || ''}
        onSelectedPeriodChange={setSelectedPeriodKey}
        sourceLabel={dataset?.sourceLabel ?? 'No Active Dataset'}
        reportFromDate={dataset?.reportFromDate ?? ''}
        reportToDate={dataset?.reportToDate ?? ''}
        hasDataset={Boolean(dataset && aggregated)}
        isEmbeddedBaseline={dataset?.isEmbeddedBaseline ?? false}
        filesLoaded={dataset?.filesLoaded ?? []}
        cachedAt={cachedAt}
        warningCount={aggregated?.warnings.length ?? 0}
        onOpenWarnings={() => setWarningsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onUploadFiles={handleUploadFiles}
        onResetBaseline={() => {
          setProductFilter('All');
          setBranchFilter('All');
          setGranularity('Monthly');
          loadBaseline();
        }}
        onRemoveFile={handleRemoveFile}
        onClearAndRefresh={handleClearAndRefresh}
        onExportActivePage={handleExportActivePage}
        onOpenReportModal={() => setReportModalOpen(true)}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        mobileMenuOpen={mobileMenuOpen}
        onSetMobileMenuOpen={setMobileMenuOpen}
        statusBanner={statusBanner}
      >
        {!dataset || !aggregated ? (
          <div className="py-12 flex items-center justify-center">
            <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-[#2B1C47] bg-white dark:bg-[#170F26] p-7 shadow-xs space-y-4 text-center">
              <div className="mx-auto w-11 h-11 rounded-full bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-[#521878] dark:text-[#E0AA3E]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  No Rendered CSV / Workbook Files Active
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Uploaded reports are kept in local browser cache while you review them and can be deleted individually or released anytime with <span className="font-semibold">Clear &amp; Refresh</span>.
                </p>
              </div>
              <input
                ref={emptyUploadInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = '';
                  if (files.length) handleUploadFiles(files);
                }}
              />
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => emptyUploadInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#C99322] hover:bg-[#D9A22B] text-slate-950 text-xs font-semibold transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Reports (.csv / .xlsx)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProductFilter('All');
                    setBranchFilter('All');
                    setGranularity('Monthly');
                    loadBaseline();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Load Baseline Snapshot
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {activePage === 'overview' && (
              <ExecutiveOverview
                data={aggregated}
                onSelectPeriod={setSelectedPeriodKey}
                onNavigate={setActivePage}
              />
            )}
            {activePage === 'disbursement' && (
              <DisbursementPerformance data={aggregated} onSelectPeriod={setSelectedPeriodKey} />
            )}
            {activePage === 'recovery' && <RecoveryPerformance data={aggregated} />}
            {activePage === 'borrowers' && <BorrowerAnalysis data={aggregated} />}
            {activePage === 'risk' && <PortfolioRisk data={aggregated} />}
            {activePage === 'products' && <ProductComparison data={aggregated} />}
            {activePage === 'branches' && (
              <BranchComparison data={aggregated} onOpenSettings={() => setSettingsOpen(true)} />
            )}
            {activePage === 'officers' && (
              <OfficerPerformance data={aggregated} onOpenSettings={() => setSettingsOpen(true)} />
            )}
          </>
        )}
      </Layout>

      <SettingsModal
        key={settingsOpen ? 'settings-open' : 'settings-closed'}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        branchMap={branchMap}
        officersInData={officersInData}
        onSave={(nextMap) => {
          setBranchMap(nextMap);
          saveOfficerBranchMap(nextMap);
        }}
      />

      {pendingUpload && (
        <ProductAssignmentModal
          prompts={pendingUpload.unresolved}
          onApply={async (resolved) => {
            const finalDataset = resolvePendingSheets(pendingUpload.dataset, resolved);
            setWorkspaceCleared(false);
            let nextCachedAt: string | null = null;
            try {
              const cached = await saveUploadedDatasetToCache(finalDataset);
              nextCachedAt = cached.cachedAt;
            } catch {
              // Ignore cache write errors
            }
            setDataset(finalDataset);
            setCachedAt(nextCachedAt);
            setPendingUpload(null);
            setSelectedPeriodKey('');
            setStatusBanner({
              text: `Completed import of ${finalDataset.disbursements.length.toLocaleString()} disbursement rows and ${finalDataset.demands.length.toLocaleString()} demand/NPA rows${nextCachedAt ? ' (kept in browser cache until released)' : ''}.`,
              isError: false,
            });
          }}
          onCancel={() => {
            setPendingUpload(null);
            setStatusBanner({
              text: 'Workbook import cancelled. Active portfolio data unchanged.',
              isError: false,
            });
          }}
        />
      )}

      {dataset && aggregated && (
        <>
          <DataQualityDrawer
            open={warningsOpen}
            onClose={() => setWarningsOpen(false)}
            warnings={aggregated.warnings}
            parseNotes={dataset.parseNotes}
            filesLoaded={dataset.filesLoaded}
            cachedAt={cachedAt}
            onRemoveFile={handleRemoveFile}
            onClearAndRefresh={handleClearAndRefresh}
          />

          <ReportModal
            open={reportModalOpen}
            onClose={() => setReportModalOpen(false)}
            data={aggregated}
            productFilter={productFilter}
            branchFilter={branchFilter}
            granularity={granularity}
            reportFromDate={dataset.reportFromDate}
            reportToDate={dataset.reportToDate}
            sourceLabel={dataset.sourceLabel}
            onGenerated={(fileName) => {
              setStatusBanner({
                text: `Generated styled PDF report: ${fileName}`,
                isError: false,
              });
            }}
          />
        </>
      )}
    </>
  );
}
