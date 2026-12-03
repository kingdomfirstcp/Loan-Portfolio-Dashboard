import { useEffect, useMemo, useRef, useState } from 'react';
import { ShieldCheck, Upload } from 'lucide-react';
import {
  BranchName,
  Granularity,
  PageId,
  PortfolioDataset,
  ProductCategory,
  UnresolvedSheetPrompt,
} from './types/portfolio';
import {
  parseUploadedFiles,
  removeSourceFileFromDataset,
  resolvePendingSheets,
} from './lib/portfolioParser';
import {
  clearUploadedDatasetCache,
  loadUploadedDatasetFromCache,
  saveUploadedDatasetToCache,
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

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      try {
        const cached = await loadUploadedDatasetFromCache();
        if (!active) return;
        if (cached) {
          setDataset(cached.dataset);
          setCachedAt(cached.cachedAt);
          setStatusBanner({
            text: `Restored ${cached.dataset.filesLoaded.length} file(s) from browser cache (${cached.dataset.disbursements.length.toLocaleString()} disbursement rows, ${cached.dataset.demands.length.toLocaleString()} demand/NPA rows).`,
            isError: false,
          });
        } else {
          setDataset(null);
          setCachedAt(null);
          setStatusBanner(null);
        }
      } catch (err) {
        if (!active) return;
        setDataset(null);
        setCachedAt(null);
        setStatusBanner({
          text: `Could not read uploaded reports from this browser's cache: ${err instanceof Error ? err.message : 'Unknown storage error.'}`,
          isError: true,
        });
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
        const cached = await saveUploadedDatasetToCache(parsed.dataset);
        setDataset(parsed.dataset);
        setCachedAt(cached.cachedAt);
        setSelectedPeriodKey('');
        setProductFilter('All');
        setBranchFilter('All');
        setStatusBanner({
          text: `Loaded and saved ${parsed.dataset.disbursements.length.toLocaleString()} disbursement rows and ${parsed.dataset.demands.length.toLocaleString()} demand/NPA rows in this browser's cache.`,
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
    try {
      const nextDataset = removeSourceFileFromDataset(dataset, fileName);
      if (!nextDataset) {
        await clearUploadedDatasetCache();
        setDataset(null);
        setCachedAt(null);
        setWarningsOpen(false);
        setReportModalOpen(false);
        setProductFilter('All');
        setBranchFilter('All');
        setGranularity('Monthly');
        setSelectedPeriodKey('');
        setStatusBanner({
          text: `Deleted "${fileName}" and cleared the uploaded reports from this browser.`,
          isError: false,
        });
        return;
      }

      const cached = await saveUploadedDatasetToCache(nextDataset);
      setDataset(nextDataset);
      setCachedAt(cached.cachedAt);
      setSelectedPeriodKey('');
      setStatusBanner({
        text: `Deleted "${fileName}" from the active reports and updated the browser cache.`,
        isError: false,
      });
    } catch (err) {
      setStatusBanner({
        text: err instanceof Error ? err.message : `Could not update the browser cache after deleting "${fileName}".`,
        isError: true,
      });
    }
  };

  const handleClearAndRefresh = async () => {
    try {
      await clearUploadedDatasetCache();
      setDataset(null);
      setPendingUpload(null);
      setCachedAt(null);
      setWarningsOpen(false);
      setReportModalOpen(false);
      window.location.reload();
    } catch (err) {
      setStatusBanner({
        text: err instanceof Error ? `Could not clear uploaded reports from this browser: ${err.message}` : 'Could not clear uploaded reports from this browser.',
        isError: true,
      });
    }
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
            Checking this browser for saved reports…
          </div>
          <div className="h-2 w-full rounded-xs bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full w-2/3 bg-[#521878] animate-pulse rounded-xs" />
          </div>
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
        filesLoaded={dataset?.filesLoaded ?? []}
        cachedAt={cachedAt}
        warningCount={aggregated?.warnings.length ?? 0}
        onOpenWarnings={() => setWarningsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onUploadFiles={handleUploadFiles}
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
                  No Reports Loaded
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Upload the CBS reports you need to review. Reports are processed and saved in this browser only, and can be removed here or cleared with <span className="font-semibold">Clear &amp; Refresh</span>.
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
                  Upload Reports (.csv / .xlsx / .xls)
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
            try {
              const cached = await saveUploadedDatasetToCache(finalDataset);
              setDataset(finalDataset);
              setCachedAt(cached.cachedAt);
              setPendingUpload(null);
              setSelectedPeriodKey('');
              setStatusBanner({
                text: `Completed import and saved ${finalDataset.disbursements.length.toLocaleString()} disbursement rows and ${finalDataset.demands.length.toLocaleString()} demand/NPA rows in this browser's cache.`,
                isError: false,
              });
            } catch (err) {
              setStatusBanner({
                text: err instanceof Error ? `Could not save uploaded reports in this browser's cache: ${err.message}` : 'Could not save uploaded reports in this browser\'s cache.',
                isError: true,
              });
            }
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
