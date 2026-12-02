import { useEffect, useMemo, useState } from 'react';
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
  resolvePendingSheets,
} from './lib/portfolioParser';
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
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const loadBaseline = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const base = await loadEmbeddedBaselineDataset();
      setDataset(base);
      setSelectedPeriodKey('');
      setStatusBanner(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load baseline portfolio reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBaseline();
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
        setDataset(parsed.dataset);
        setSelectedPeriodKey('');
        setProductFilter('All');
        setBranchFilter('All');
        setStatusBanner({
          text: `Loaded ${parsed.dataset.disbursements.length.toLocaleString()} disbursement rows and ${parsed.dataset.demands.length.toLocaleString()} demand/NPA rows locally.`,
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

  if (loadError || !dataset || !aggregated) {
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
        periods={aggregated.periods}
        selectedPeriodKey={aggregated.selectedPeriod?.key || ''}
        onSelectedPeriodChange={setSelectedPeriodKey}
        sourceLabel={dataset.sourceLabel}
        reportFromDate={dataset.reportFromDate}
        reportToDate={dataset.reportToDate}
        isEmbeddedBaseline={dataset.isEmbeddedBaseline}
        warningCount={aggregated.warnings.length}
        onOpenWarnings={() => setWarningsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onUploadFiles={handleUploadFiles}
        onResetBaseline={() => {
          setProductFilter('All');
          setBranchFilter('All');
          setGranularity('Monthly');
          loadBaseline();
        }}
        onExportActivePage={handleExportActivePage}
        onOpenReportModal={() => setReportModalOpen(true)}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        mobileMenuOpen={mobileMenuOpen}
        onSetMobileMenuOpen={setMobileMenuOpen}
        statusBanner={statusBanner}
      >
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
          onApply={(resolved) => {
            const finalDataset = resolvePendingSheets(pendingUpload.dataset, resolved);
            setDataset(finalDataset);
            setPendingUpload(null);
            setSelectedPeriodKey('');
            setStatusBanner({
              text: `Completed import of ${finalDataset.disbursements.length.toLocaleString()} disbursement rows and ${finalDataset.demands.length.toLocaleString()} demand/NPA rows.`,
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

      <DataQualityDrawer
        open={warningsOpen}
        onClose={() => setWarningsOpen(false)}
        warnings={aggregated.warnings}
        parseNotes={dataset.parseNotes}
        filesLoaded={dataset.filesLoaded}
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
  );
}
