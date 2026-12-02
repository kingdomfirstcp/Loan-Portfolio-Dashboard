import {
  AggregatedPortfolio,
  BorrowerSummary,
  BranchMetrics,
  BranchName,
  DataQualityWarning,
  Granularity,
  OfficerMetrics,
  PeriodPoint,
  PortfolioDataset,
  PRODUCT_ORDER,
  ProductCategory,
  ProductMetrics,
  RawDemandRecord,
  RawDisbursementRecord,
  UnifiedLoanRecord,
} from '../types/portfolio';
import { formatCompactMWK, getPeriodKeyAndLabel, normalizeSpace } from './formatters';

export const OFFICER_BRANCH_STORAGE_KEY = 'kfc-dashboard-officer-branches-v1';

export const DEFAULT_OFFICER_BRANCHES: Record<string, BranchName> = {
  lackson: 'Lilongwe',
  elson: 'Lilongwe',
  fred: 'Blantyre',
  grey: 'Blantyre',
  charles: 'Blantyre',
  thomas: 'Blantyre',
};

export function officerKey(name: string): string {
  const clean = normalizeSpace(name).toLowerCase();
  if (!clean) return '';
  return clean.split(/\s+/)[0] || clean;
}

export function loadOfficerBranchMap(): Record<string, BranchName> {
  try {
    const raw = localStorage.getItem(OFFICER_BRANCH_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_OFFICER_BRANCHES };
    const parsed = JSON.parse(raw) as Record<string, BranchName>;
    return { ...DEFAULT_OFFICER_BRANCHES, ...parsed };
  } catch {
    return { ...DEFAULT_OFFICER_BRANCHES };
  }
}

export function saveOfficerBranchMap(map: Record<string, BranchName>): void {
  try {
    localStorage.setItem(OFFICER_BRANCH_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function resolveBranchForOfficer(officer: string, branchMap: Record<string, BranchName>): BranchName {
  const key = officerKey(officer);
  if (!key) return 'Unassigned';
  return branchMap[key] || 'Unassigned';
}

function buildUnifiedRecords(
  dataset: PortfolioDataset,
  branchMap: Record<string, BranchName>
): UnifiedLoanRecord[] {
  const disbMap = new Map<string, RawDisbursementRecord>();
  for (const d of dataset.disbursements) {
    disbMap.set(d.accountNo, d);
  }

  const demMap = new Map<string, RawDemandRecord>();
  for (const dm of dataset.demands) {
    demMap.set(dm.accountNo, dm);
  }

  const allAccountNos = new Set<string>([...disbMap.keys(), ...demMap.keys()]);
  const records: UnifiedLoanRecord[] = [];

  for (const accountNo of allAccountNos) {
    const d = disbMap.get(accountNo);
    const dm = demMap.get(accountNo);

    const hasDisbursement = Boolean(d);
    const hasDemand = Boolean(dm);
    const reconciliationStatus =
      hasDisbursement && hasDemand ? 'matched' : hasDisbursement ? 'disbursed_only' : 'demand_only';

    const officer = normalizeSpace(d?.officer || dm?.officer || '');
    const branch = resolveBranchForOfficer(officer, branchMap);
    const product = d?.product || dm?.product || 'Business Loan';

    const rawUcic = normalizeSpace(d?.customerId || '');
    const hasRealUcic = Boolean(rawUcic);
    const ucic = hasRealUcic ? rawUcic : `UNLINKED-${accountNo}`;
    const ucicDisplay = hasRealUcic ? `UCIC ${rawUcic}` : `ACCT …${accountNo.slice(-6)}`;

    const disbursedAmount = d
      ? d.actualDisbursementAmount > 0
        ? d.actualDisbursementAmount
        : d.sanctionAmount
      : 0;

    const osBalanceSigned = dm ? dm.osBalanceSigned : 0;
    const totalOdSigned = dm ? dm.totalOdSigned : 0;

    records.push({
      accountNo,
      ucic,
      ucicDisplay,
      hasRealUcic,
      product,
      officer,
      branch,
      reconciliationStatus,
      hasDisbursement,
      hasDemand,
      applicationDate: d?.applicationDate || '',
      disbursementDate: d?.disbursementDate || '',
      maturityDate: d?.maturityDate || '',
      gender: d?.gender || 'Unspecified',
      occupation: d?.occupation || 'Unspecified',
      clientType: d?.clientType || 'Unspecified',
      sanctionAmount: d?.sanctionAmount || 0,
      disbursedAmount,
      netDisbursementAmount: d?.netDisbursementAmount || 0,
      totalDeduction: d?.totalDeduction || 0,
      adminFees: d?.adminFees || 0,
      crbFees: d?.crbFees || 0,
      insuranceFees: d?.insuranceFees || 0,
      processingFees: d?.processingFees || 0,
      gstAmount: d?.gstAmount || 0,
      totalTenure: d?.totalTenure || 0,
      interestRate: d?.interestRate || 0,
      repaymentFrequency: d?.repaymentFrequency || '',
      installmentAmount: d?.installmentAmount || 0,
      osBalanceSigned,
      debitOsExposure: osBalanceSigned < 0 ? Math.abs(osBalanceSigned) : 0,
      creditOverpayment: osBalanceSigned > 0 ? osBalanceSigned : 0,
      demArr: dm?.demArr || 0,
      demCurr: dm?.demCurr || 0,
      totalDemand: dm?.totalDemand || 0,
      collArr: dm?.collArr || 0,
      collCur: dm?.collCur || 0,
      advRecovery: dm?.advRecovery || 0,
      totalColl: dm?.totalColl || 0,
      odArr: dm?.odArr || 0,
      odCurr: dm?.odCurr || 0,
      totalOdSigned,
      grossOverdue: totalOdSigned > 0 ? totalOdSigned : 0,
      advanceCreditOd: totalOdSigned < 0 ? Math.abs(totalOdSigned) : 0,
    });
  }

  return records;
}

export interface AnalyticsFilter {
  productFilter: 'All' | ProductCategory;
  branchFilter: 'All' | BranchName;
  granularity: Granularity;
  selectedPeriodKey: string;
}

export function aggregatePortfolio(
  dataset: PortfolioDataset,
  branchMap: Record<string, BranchName>,
  filter: AnalyticsFilter
): AggregatedPortfolio {
  const allUnified = buildUnifiedRecords(dataset, branchMap);

  const records = allUnified.filter((r) => {
    if (filter.productFilter !== 'All' && r.product !== filter.productFilter) return false;
    if (filter.branchFilter !== 'All' && r.branch !== filter.branchFilter) return false;
    return true;
  });

  // Totals
  let disbursedAccounts = 0;
  let demandAccounts = 0;
  let matchedAccounts = 0;
  let disbursedOnlyAccounts = 0;
  let demandOnlyAccounts = 0;
  let disbursedAmount = 0;
  let sanctionedAmount = 0;
  let netDisbursementAmount = 0;
  let totalFees = 0;
  let adminFees = 0;
  let crbFees = 0;
  let insuranceFees = 0;
  let processingFees = 0;
  let gstAmount = 0;
  let rateSum = 0;
  let rateCount = 0;
  let tenureSum = 0;
  let tenureCount = 0;

  let totalDemand = 0;
  let demArr = 0;
  let demCurr = 0;
  let totalCollected = 0;
  let collArr = 0;
  let collCur = 0;
  let advRecovery = 0;
  let netOsSigned = 0;
  let debitOsExposure = 0;
  let creditOverpayment = 0;
  let activeDebitAccounts = 0;
  let settledZeroAccounts = 0;
  let overpaidCreditAccounts = 0;
  let netOverdueSigned = 0;
  let grossOverdue = 0;
  let overdueAccounts = 0;
  let advanceOdAccounts = 0;
  let odArr = 0;
  let odCurr = 0;

  // Borrower map
  const borrowerMap = new Map<
    string,
    {
      ucic: string;
      ucicDisplay: string;
      hasRealUcic: boolean;
      loanCount: number;
      products: Set<ProductCategory>;
      disbursedAmount: number;
      totalDemand: number;
      totalCollected: number;
      debitOsExposure: number;
      grossOverdue: number;
      branchCounts: Map<BranchName, number>;
      officerCounts: Map<string, number>;
    }
  >();

  // Gender & ClientType
  const genderMap = new Map<string, { accounts: number; disbursed: number }>();
  const clientTypeMap = new Map<string, { accounts: number; disbursed: number }>();

  // Periods
  const periodMap = new Map<string, PeriodPoint>();

  for (const r of records) {
    if (r.hasDisbursement) disbursedAccounts++;
    if (r.hasDemand) demandAccounts++;
    if (r.reconciliationStatus === 'matched') matchedAccounts++;
    else if (r.reconciliationStatus === 'disbursed_only') disbursedOnlyAccounts++;
    else demandOnlyAccounts++;

    disbursedAmount += r.disbursedAmount;
    sanctionedAmount += r.sanctionAmount;
    netDisbursementAmount += r.netDisbursementAmount;
    totalFees += r.totalDeduction;
    adminFees += r.adminFees;
    crbFees += r.crbFees;
    insuranceFees += r.insuranceFees;
    processingFees += r.processingFees;
    gstAmount += r.gstAmount;

    if (r.interestRate > 0) {
      rateSum += r.interestRate;
      rateCount++;
    }
    if (r.totalTenure > 0) {
      tenureSum += r.totalTenure;
      tenureCount++;
    }

    totalDemand += r.totalDemand;
    demArr += r.demArr;
    demCurr += r.demCurr;
    totalCollected += r.totalColl;
    collArr += r.collArr;
    collCur += r.collCur;
    advRecovery += r.advRecovery;

    netOsSigned += r.osBalanceSigned;
    debitOsExposure += r.debitOsExposure;
    creditOverpayment += r.creditOverpayment;

    if (r.hasDemand) {
      if (r.osBalanceSigned < 0) activeDebitAccounts++;
      else if (r.osBalanceSigned > 0) overpaidCreditAccounts++;
      else settledZeroAccounts++;
    }

    netOverdueSigned += r.totalOdSigned;
    grossOverdue += r.grossOverdue;
    if (r.totalOdSigned > 0) overdueAccounts++;
    else if (r.totalOdSigned < 0) advanceOdAccounts++;
    odArr += r.odArr;
    odCurr += r.odCurr;

    // Borrower accumulation
    let b = borrowerMap.get(r.ucic);
    if (!b) {
      b = {
        ucic: r.ucic,
        ucicDisplay: r.ucicDisplay,
        hasRealUcic: r.hasRealUcic,
        loanCount: 0,
        products: new Set(),
        disbursedAmount: 0,
        totalDemand: 0,
        totalCollected: 0,
        debitOsExposure: 0,
        grossOverdue: 0,
        branchCounts: new Map(),
        officerCounts: new Map(),
      };
      borrowerMap.set(r.ucic, b);
    }
    b.loanCount++;
    b.products.add(r.product);
    b.disbursedAmount += r.disbursedAmount;
    b.totalDemand += r.totalDemand;
    b.totalCollected += r.totalColl;
    b.debitOsExposure += r.debitOsExposure;
    b.grossOverdue += r.grossOverdue;
    b.branchCounts.set(r.branch, (b.branchCounts.get(r.branch) || 0) + 1);
    if (r.officer) b.officerCounts.set(r.officer, (b.officerCounts.get(r.officer) || 0) + 1);

    // Demographics (only for disbursed rows with metadata)
    if (r.hasDisbursement) {
      const gLabel = r.gender || 'Unspecified';
      const gEntry = genderMap.get(gLabel) || { accounts: 0, disbursed: 0 };
      gEntry.accounts++;
      gEntry.disbursed += r.disbursedAmount;
      genderMap.set(gLabel, gEntry);

      const cLabel = r.clientType || 'Unspecified';
      const cEntry = clientTypeMap.get(cLabel) || { accounts: 0, disbursed: 0 };
      cEntry.accounts++;
      cEntry.disbursed += r.disbursedAmount;
      clientTypeMap.set(cLabel, cEntry);
    }

    // Period point
    if (r.hasDisbursement && r.disbursementDate) {
      const p = getPeriodKeyAndLabel(r.disbursementDate, filter.granularity);
      if (p) {
        const existing = periodMap.get(p.key) || {
          key: p.key,
          label: p.label,
          disbursed: 0,
          netDisbursed: 0,
          fees: 0,
          accounts: 0,
        };
        existing.disbursed += r.disbursedAmount;
        existing.netDisbursed += r.netDisbursementAmount;
        existing.fees += r.totalDeduction;
        existing.accounts++;
        periodMap.set(p.key, existing);
      }
    }
  }

  const periods = Array.from(periodMap.values()).sort((a, b) => a.key.localeCompare(b.key));
  const activePeriodKey =
    filter.selectedPeriodKey && periods.some((p) => p.key === filter.selectedPeriodKey)
      ? filter.selectedPeriodKey
      : periods.length
      ? periods[periods.length - 1].key
      : '';

  const selectedIdx = periods.findIndex((p) => p.key === activePeriodKey);
  const selectedPeriod = selectedIdx >= 0 ? periods[selectedIdx] : null;
  const previousPeriod = selectedIdx > 0 ? periods[selectedIdx - 1] : null;
  const periodDeltaAmount =
    selectedPeriod && previousPeriod ? selectedPeriod.disbursed - previousPeriod.disbursed : null;
  const periodDeltaPct =
    selectedPeriod && previousPeriod && previousPeriod.disbursed > 0
      ? ((selectedPeriod.disbursed - previousPeriod.disbursed) / previousPeriod.disbursed) * 100
      : null;

  // Borrower summaries & cross-product matrix
  const crossProductMatrix = {} as Record<ProductCategory, Record<ProductCategory, number>>;
  for (const p1 of PRODUCT_ORDER) {
    crossProductMatrix[p1] = {} as Record<ProductCategory, number>;
    for (const p2 of PRODUCT_ORDER) {
      crossProductMatrix[p1][p2] = 0;
    }
  }

  const borrowers: BorrowerSummary[] = [];
  let repeatBorrowers2Plus = 0;
  let repeatBorrowers3Plus = 0;
  let multiProductBorrowers = 0;

  for (const b of borrowerMap.values()) {
    if (b.loanCount >= 2) repeatBorrowers2Plus++;
    if (b.loanCount >= 3) repeatBorrowers3Plus++;
    if (b.products.size > 1) multiProductBorrowers++;

    for (const p1 of b.products) {
      for (const p2 of b.products) {
        crossProductMatrix[p1][p2]++;
      }
    }

    let primaryBranch: BranchName = 'Unassigned';
    let bestBranchCnt = -1;
    for (const [br, cnt] of b.branchCounts.entries()) {
      if (cnt > bestBranchCnt) {
        bestBranchCnt = cnt;
        primaryBranch = br;
      }
    }

    let primaryOfficer = 'Unassigned';
    let bestOffCnt = -1;
    for (const [off, cnt] of b.officerCounts.entries()) {
      if (cnt > bestOffCnt) {
        bestOffCnt = cnt;
        primaryOfficer = off;
      }
    }

    borrowers.push({
      ucic: b.ucic,
      ucicDisplay: b.ucicDisplay,
      hasRealUcic: b.hasRealUcic,
      loanCount: b.loanCount,
      products: Array.from(b.products),
      disbursedAmount: b.disbursedAmount,
      totalDemand: b.totalDemand,
      totalCollected: b.totalCollected,
      debitOsExposure: b.debitOsExposure,
      grossOverdue: b.grossOverdue,
      primaryBranch,
      primaryOfficer,
    });
  }

  const borrowersTopByCount = [...borrowers]
    .sort((a, b) => b.loanCount - a.loanCount || b.disbursedAmount - a.disbursedAmount)
    .slice(0, 10);

  const borrowersTopByExposure = [...borrowers]
    .sort((a, b) => b.debitOsExposure - a.debitOsExposure || b.disbursedAmount - a.disbursedAmount)
    .slice(0, 10);

  // Products
  const products: ProductMetrics[] = PRODUCT_ORDER.map((product) => {
    const subset = records.filter((r) => r.product === product);
    const disbSubset = subset.filter((r) => r.hasDisbursement);
    const demSubset = subset.filter((r) => r.hasDemand);

    const pDisb = subset.reduce((s, r) => s + r.disbursedAmount, 0);
    const pNetDisb = subset.reduce((s, r) => s + r.netDisbursementAmount, 0);
    const pFees = subset.reduce((s, r) => s + r.totalDeduction, 0);
    const pDemand = subset.reduce((s, r) => s + r.totalDemand, 0);
    const pColl = subset.reduce((s, r) => s + r.totalColl, 0);
    const pAdv = subset.reduce((s, r) => s + r.advRecovery, 0);
    const pNetOs = subset.reduce((s, r) => s + r.osBalanceSigned, 0);
    const pDebitOs = subset.reduce((s, r) => s + r.debitOsExposure, 0);
    const pCredit = subset.reduce((s, r) => s + r.creditOverpayment, 0);
    const pNetOd = subset.reduce((s, r) => s + r.totalOdSigned, 0);
    const pGrossOd = subset.reduce((s, r) => s + r.grossOverdue, 0);
    const pOdAccts = subset.filter((r) => r.totalOdSigned > 0).length;

    const pRateRows = disbSubset.filter((r) => r.interestRate > 0);
    const pTenRows = disbSubset.filter((r) => r.totalTenure > 0);

    return {
      product,
      totalAccounts: subset.length,
      disbursedAccounts: disbSubset.length,
      demandAccounts: demSubset.length,
      matchedAccounts: subset.filter((r) => r.reconciliationStatus === 'matched').length,
      disbursedOnlyAccounts: subset.filter((r) => r.reconciliationStatus === 'disbursed_only').length,
      demandOnlyAccounts: subset.filter((r) => r.reconciliationStatus === 'demand_only').length,
      disbursedAmount: pDisb,
      netDisbursedAmount: pNetDisb,
      totalFees: pFees,
      avgLoanSize: disbSubset.length > 0 ? pDisb / disbSubset.length : 0,
      avgInterestRate: pRateRows.length > 0 ? pRateRows.reduce((s, r) => s + r.interestRate, 0) / pRateRows.length : 0,
      avgTenure: pTenRows.length > 0 ? pTenRows.reduce((s, r) => s + r.totalTenure, 0) / pTenRows.length : 0,
      totalDemand: pDemand,
      totalCollected: pColl,
      advRecovery: pAdv,
      collectionRatePct: pDemand > 0 ? (pColl / pDemand) * 100 : 0,
      recoveryToDisbursedPct: pDisb > 0 ? (pColl / pDisb) * 100 : 0,
      netOsSigned: pNetOs,
      netOsMagnitude: pNetOs < 0 ? Math.abs(pNetOs) : 0,
      debitOsExposure: pDebitOs,
      creditOverpayment: pCredit,
      netOverdueSigned: pNetOd,
      grossOverdue: pGrossOd,
      overdueAccounts: pOdAccts,
      overdueRateOfDemandPct: pDemand > 0 ? (pGrossOd / pDemand) * 100 : 0,
    };
  });

  const topProd = [...products].sort((a, b) => b.disbursedAmount - a.disbursedAmount)[0];
  const topProductByDisbursement = topProd && topProd.disbursedAmount > 0 ? topProd.product : null;

  // Branches
  const branchOrder: BranchName[] =
    filter.branchFilter === 'All' ? ['Blantyre', 'Lilongwe', 'Unassigned'] : [filter.branchFilter];

  const branches: BranchMetrics[] = branchOrder.map((branch) => {
    const subset = records.filter((r) => r.branch === branch);
    const disbSubset = subset.filter((r) => r.hasDisbursement);
    const demSubset = subset.filter((r) => r.hasDemand);
    const bDisb = subset.reduce((s, r) => s + r.disbursedAmount, 0);
    const bFees = subset.reduce((s, r) => s + r.totalDeduction, 0);
    const bDem = subset.reduce((s, r) => s + r.totalDemand, 0);
    const bColl = subset.reduce((s, r) => s + r.totalColl, 0);
    const bDebitOs = subset.reduce((s, r) => s + r.debitOsExposure, 0);
    const bNetOs = subset.reduce((s, r) => s + r.osBalanceSigned, 0);
    const bGrossOd = subset.reduce((s, r) => s + r.grossOverdue, 0);
    const bOdAccts = subset.filter((r) => r.totalOdSigned > 0).length;

    return {
      branch,
      totalAccounts: subset.length,
      disbursedAccounts: disbSubset.length,
      demandAccounts: demSubset.length,
      disbursedAmount: bDisb,
      totalFees: bFees,
      avgLoanSize: disbSubset.length > 0 ? bDisb / disbSubset.length : 0,
      totalDemand: bDem,
      totalCollected: bColl,
      collectionRatePct: bDem > 0 ? (bColl / bDem) * 100 : 0,
      debitOsExposure: bDebitOs,
      netOsSigned: bNetOs,
      grossOverdue: bGrossOd,
      overdueAccounts: bOdAccts,
    };
  });

  // Officers
  const officerNames = Array.from(new Set(records.map((r) => r.officer).filter(Boolean)));
  const officerRawList: OfficerMetrics[] = officerNames.map((officer) => {
    const subset = records.filter((r) => r.officer === officer);
    const disbSubset = subset.filter((r) => r.hasDisbursement);
    const demSubset = subset.filter((r) => r.hasDemand);

    let selPeriodDisb = 0;
    let selPeriodAccts = 0;
    if (activePeriodKey) {
      for (const r of disbSubset) {
        if (!r.disbursementDate) continue;
        const p = getPeriodKeyAndLabel(r.disbursementDate, filter.granularity);
        if (p && p.key === activePeriodKey) {
          selPeriodDisb += r.disbursedAmount;
          selPeriodAccts++;
        }
      }
    }

    const oDisb = subset.reduce((s, r) => s + r.disbursedAmount, 0);
    const oFees = subset.reduce((s, r) => s + r.totalDeduction, 0);
    const oDem = subset.reduce((s, r) => s + r.totalDemand, 0);
    const oColl = subset.reduce((s, r) => s + r.totalColl, 0);
    const oDebitOs = subset.reduce((s, r) => s + r.debitOsExposure, 0);
    const oNetOs = subset.reduce((s, r) => s + r.osBalanceSigned, 0);
    const oGrossOd = subset.reduce((s, r) => s + r.grossOverdue, 0);
    const oOdAccts = subset.filter((r) => r.totalOdSigned > 0).length;

    const productMix: Record<ProductCategory, number> = {
      'Business Loan': 0,
      'Payroll Loan': 0,
      'Individual / Group Loan': 0,
      'Staff Loan': 0,
    };
    for (const r of subset) {
      productMix[r.product]++;
    }

    return {
      officer,
      branch: resolveBranchForOfficer(officer, branchMap),
      overallRank: 0,
      branchRank: null,
      totalAccounts: subset.length,
      disbursedAccounts: disbSubset.length,
      demandAccounts: demSubset.length,
      disbursedAmount: oDisb,
      selectedPeriodDisbursed: selPeriodDisb,
      selectedPeriodAccounts: selPeriodAccts,
      totalFees: oFees,
      avgLoanSize: disbSubset.length > 0 ? oDisb / disbSubset.length : 0,
      totalDemand: oDem,
      totalCollected: oColl,
      collectionRatePct: oDem > 0 ? (oColl / oDem) * 100 : 0,
      debitOsExposure: oDebitOs,
      netOsSigned: oNetOs,
      grossOverdue: oGrossOd,
      overdueAccounts: oOdAccts,
      productMix,
    };
  });

  officerRawList.sort((a, b) => b.disbursedAmount - a.disbursedAmount || b.totalCollected - a.totalCollected);
  const branchRankCounter = new Map<BranchName, number>();
  officerRawList.forEach((o, idx) => {
    o.overallRank = idx + 1;
    if (o.branch !== 'Unassigned') {
      const next = (branchRankCounter.get(o.branch) || 0) + 1;
      branchRankCounter.set(o.branch, next);
      o.branchRank = next;
    }
  });

  // Officer trends
  const officerTrendMatrix: Record<string, Record<string, number>> = {};
  const recentPeriods = periods.slice(-10);
  for (const p of recentPeriods) {
    officerTrendMatrix[p.key] = {};
    for (const off of officerRawList) {
      officerTrendMatrix[p.key][off.officer] = 0;
    }
  }
  for (const r of records) {
    if (!r.hasDisbursement || !r.disbursementDate || !r.officer) continue;
    const p = getPeriodKeyAndLabel(r.disbursementDate, filter.granularity);
    if (p && officerTrendMatrix[p.key] && officerTrendMatrix[p.key][r.officer] !== undefined) {
      officerTrendMatrix[p.key][r.officer] += r.disbursedAmount;
    }
  }

  // Data Quality Warnings (evaluated on unfiltered or filtered? Better on allUnified for structural checks + filtered notes)
  const warnings: DataQualityWarning[] = [];

  if (dataset.demands.length === 0) {
    warnings.push({
      id: 'no-demand',
      severity: 'warning',
      title: 'No Demand / NPA Report Loaded',
      detail: 'Collection efficiency, O/S balances, and overdue exposure require a Loan Demand Collection or NPA report.',
    });
  }

  const unmappedOfficers = Array.from(
    new Set(
      allUnified
        .map((r) => r.officer)
        .filter((name) => name && resolveBranchForOfficer(name, branchMap) === 'Unassigned')
    )
  );
  if (unmappedOfficers.length > 0) {
    warnings.push({
      id: 'unmapped-officers',
      severity: 'warning',
      title: 'Unmapped Relationship Managers',
      detail: `Officers not assigned to Blantyre or Lilongwe: ${unmappedOfficers.join(', ')}. Configure branch mapping in Settings.`,
      count: unmappedOfficers.length,
    });
  }

  const missingOfficerCount = allUnified.filter((r) => !r.officer).length;
  if (missingOfficerCount > 0) {
    warnings.push({
      id: 'missing-officer',
      severity: 'warning',
      title: 'Accounts Missing Relationship Manager',
      detail: `${missingOfficerCount.toLocaleString()} accounts have no Relationship Manager and fall into Unassigned branch totals.`,
      count: missingOfficerCount,
    });
  }

  const allDemandOnly = allUnified.filter((r) => r.reconciliationStatus === 'demand_only');
  if (allDemandOnly.length > 0) {
    warnings.push({
      id: 'demand-only',
      severity: 'info',
      title: 'Demand-Only Accounts (Not in Disbursement File)',
      detail: `${allDemandOnly.length.toLocaleString()} accounts appear in the Demand Collection Report (${formatCompactMWK(
        allDemandOnly.reduce((s, r) => s + r.debitOsExposure, 0)
      )} active debit O/S) without a matching row in the Disbursement Report.`,
      count: allDemandOnly.length,
    });
  }

  const allDisbOnly = allUnified.filter((r) => r.reconciliationStatus === 'disbursed_only');
  if (allDisbOnly.length > 0) {
    warnings.push({
      id: 'disb-only',
      severity: 'info',
      title: 'Disbursed Accounts Pending First Demand Cycle',
      detail: `${allDisbOnly.length.toLocaleString()} newly disbursed accounts (${formatCompactMWK(
        allDisbOnly.reduce((s, r) => s + r.disbursedAmount, 0)
      )}) are not yet present in the Demand Collection Report.`,
      count: allDisbOnly.length,
    });
  }

  const blankDisbAmount = allUnified.filter((r) => r.hasDisbursement && r.disbursedAmount === 0);
  if (blankDisbAmount.length > 0) {
    warnings.push({
      id: 'zero-disb',
      severity: 'warning',
      title: 'Disbursement Rows With Zero / Blank Sanction Amount',
      detail: `${blankDisbAmount.length.toLocaleString()} disbursement row(s) (e.g. ${blankDisbAmount
        .slice(0, 3)
        .map((r) => r.accountNo)
        .join(', ')}) have blank Sanction & Actual Disbursement fields in the source export.`,
      count: blankDisbAmount.length,
    });
  }

  const missingUcic = allUnified.filter((r) => !r.hasRealUcic).length;
  if (missingUcic > 0) {
    warnings.push({
      id: 'missing-ucic',
      severity: 'info',
      title: 'Accounts Without CustomerId / UCIC Link',
      detail: `${missingUcic.toLocaleString()} demand-only account(s) lack a Disbursement CustomerId; borrower counts fall back to masked account references for those rows.`,
      count: missingUcic,
    });
  }

  return {
    records,
    totals: {
      totalAccounts: records.length,
      disbursedAccounts,
      demandAccounts,
      matchedAccounts,
      disbursedOnlyAccounts,
      demandOnlyAccounts,
      uniqueBorrowers: borrowerMap.size,
      realUcicBorrowers: borrowers.filter((b) => b.hasRealUcic).length,
      repeatBorrowers2Plus,
      repeatBorrowers3Plus,
      multiProductBorrowers,
      disbursedAmount,
      sanctionedAmount,
      netDisbursedAmount: netDisbursementAmount,
      totalFees,
      adminFees,
      crbFees,
      insuranceFees,
      processingFees,
      gstAmount,
      feeYieldPct: disbursedAmount > 0 ? (totalFees / disbursedAmount) * 100 : 0,
      avgLoanSize: disbursedAccounts > 0 ? disbursedAmount / disbursedAccounts : 0,
      avgInterestRate: rateCount > 0 ? rateSum / rateCount : 0,
      avgTenure: tenureCount > 0 ? tenureSum / tenureCount : 0,
      totalDemand,
      demArr,
      demCurr,
      totalCollected,
      collArr,
      collCur,
      advRecovery,
      collectionRatePct: totalDemand > 0 ? (totalCollected / totalDemand) * 100 : 0,
      recoveryToDisbursedPct: disbursedAmount > 0 ? (totalCollected / disbursedAmount) * 100 : 0,
      netOsSigned,
      netOsDisplay: netOsSigned < 0 ? Math.abs(netOsSigned) : 0,
      debitOsExposure,
      creditOverpayment,
      activeDebitAccounts,
      settledZeroAccounts,
      overpaidCreditAccounts,
      netOverdueSigned,
      grossOverdue,
      overdueAccounts,
      advanceOdAccounts,
      odArr,
      odCurr,
      topProductByDisbursement,
    },
    products,
    branches,
    officers: officerRawList,
    periods,
    selectedPeriod,
    previousPeriod,
    periodDeltaAmount,
    periodDeltaPct,
    borrowersTopByCount,
    borrowersTopByExposure,
    crossProductMatrix,
    genderMix: Array.from(genderMap.entries())
      .map(([label, v]) => ({ label, ...v }))
      .sort((a, b) => b.accounts - a.accounts),
    clientTypeMix: Array.from(clientTypeMap.entries())
      .map(([label, v]) => ({ label, ...v }))
      .sort((a, b) => b.accounts - a.accounts),
    officerTrends: {
      periods: recentPeriods,
      officers: officerRawList.map((o) => o.officer),
      matrix: officerTrendMatrix,
    },
    warnings,
  };
}
