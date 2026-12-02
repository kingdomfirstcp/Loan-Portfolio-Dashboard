export type ProductCategory =
  | 'Business Loan'
  | 'Payroll Loan'
  | 'Individual / Group Loan'
  | 'Staff Loan';

export const PRODUCT_ORDER: ProductCategory[] = [
  'Business Loan',
  'Payroll Loan',
  'Individual / Group Loan',
  'Staff Loan',
];

export type BranchName = 'Blantyre' | 'Lilongwe' | 'Unassigned';

export type Granularity = 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly';

export type PageId =
  | 'overview'
  | 'disbursement'
  | 'recovery'
  | 'borrowers'
  | 'risk'
  | 'products'
  | 'branches'
  | 'officers';

export type ReconciliationStatus = 'matched' | 'disbursed_only' | 'demand_only';

export interface RawDisbursementRecord {
  accountNo: string;
  customerId: string;
  productRaw: string;
  product: ProductCategory;
  branchRaw: string;
  officer: string;
  applicationDate: string; // YYYY-MM-DD or ''
  disbursementDate: string; // YYYY-MM-DD or ''
  maturityDate: string; // YYYY-MM-DD or ''
  firstInstallmentDate: string;
  gender: string;
  maritalStatus: string;
  occupation: string;
  clientType: string;
  income: number;
  applicationAmount: number;
  sanctionAmount: number;
  adminFees: number;
  crbFees: number;
  insuranceFees: number;
  processingFees: number;
  gstAmount: number;
  totalDeduction: number;
  existingLoanSettled: number;
  netDisbursementAmount: number;
  actualDisbursementAmount: number;
  totalTenure: number;
  interestRate: number;
  repaymentFrequency: string;
  installmentAmount: number;
  sourceFile: string;
}

export interface RawDemandRecord {
  srNo: number;
  glLabel: string;
  product: ProductCategory;
  accountNo: string;
  accountName: string;
  osBalanceSigned: number; // negative = debit (owed), positive = credit (overpaid)
  demArr: number;
  demCurr: number;
  totalDemand: number;
  collArr: number;
  collCur: number;
  advRecovery: number; // component of collections; never double-counted
  totalColl: number;
  odArr: number;
  odCurr: number;
  totalOdSigned: number; // positive = overdue, negative = advance/ahead
  officer: string;
  sourceFile: string;
}

export interface UnifiedLoanRecord {
  accountNo: string;
  ucic: string; // CustomerId or masked account fallback
  ucicDisplay: string; // Masked "UCIC <id>"
  hasRealUcic: boolean;
  product: ProductCategory;
  officer: string;
  branch: BranchName;
  reconciliationStatus: ReconciliationStatus;
  hasDisbursement: boolean;
  hasDemand: boolean;
  // Disbursement attributes
  applicationDate: string;
  disbursementDate: string;
  maturityDate: string;
  gender: string;
  occupation: string;
  clientType: string;
  sanctionAmount: number;
  disbursedAmount: number; // uses ActualDisbursementAmount > 0 ? ActualDisbursementAmount : SanctionAmount
  netDisbursementAmount: number;
  totalDeduction: number;
  adminFees: number;
  crbFees: number;
  insuranceFees: number;
  processingFees: number;
  gstAmount: number;
  totalTenure: number;
  interestRate: number;
  repaymentFrequency: string;
  installmentAmount: number;
  // Demand & Collection attributes
  osBalanceSigned: number;
  debitOsExposure: number; // osBalanceSigned < 0 ? Math.abs(osBalanceSigned) : 0
  creditOverpayment: number; // osBalanceSigned > 0 ? osBalanceSigned : 0
  demArr: number;
  demCurr: number;
  totalDemand: number;
  collArr: number;
  collCur: number;
  advRecovery: number;
  totalColl: number;
  odArr: number;
  odCurr: number;
  totalOdSigned: number;
  grossOverdue: number; // totalOdSigned > 0 ? totalOdSigned : 0
  advanceCreditOd: number; // totalOdSigned < 0 ? Math.abs(totalOdSigned) : 0
}

export interface UnresolvedSheetPrompt {
  id: string;
  fileName: string;
  sheetName: string;
  rowCount: number;
  rows: Record<string, unknown>[];
  selectedProduct: ProductCategory;
}

export interface PortfolioDataset {
  sourceLabel: string;
  reportFromDate: string;
  reportToDate: string;
  loadedAt: string;
  filesLoaded: string[];
  isEmbeddedBaseline: boolean;
  disbursements: RawDisbursementRecord[];
  demands: RawDemandRecord[];
  formatType: 'cbs_csv' | 'legacy_workbook' | 'mixed';
  parseNotes: string[];
}

export interface DataQualityWarning {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  detail: string;
  count?: number;
}

export interface PeriodPoint {
  key: string;
  label: string;
  disbursed: number;
  netDisbursed: number;
  fees: number;
  accounts: number;
}

export interface ProductMetrics {
  product: ProductCategory;
  totalAccounts: number;
  disbursedAccounts: number;
  demandAccounts: number;
  matchedAccounts: number;
  disbursedOnlyAccounts: number;
  demandOnlyAccounts: number;
  disbursedAmount: number;
  netDisbursedAmount: number;
  totalFees: number;
  avgLoanSize: number;
  avgInterestRate: number;
  avgTenure: number;
  totalDemand: number;
  totalCollected: number;
  advRecovery: number;
  collectionRatePct: number;
  recoveryToDisbursedPct: number;
  netOsSigned: number;
  netOsMagnitude: number; // Math.abs(netOsSigned) when net negative, else 0
  debitOsExposure: number;
  creditOverpayment: number;
  netOverdueSigned: number;
  grossOverdue: number;
  overdueAccounts: number;
  overdueRateOfDemandPct: number;
}

export interface BranchMetrics {
  branch: BranchName;
  totalAccounts: number;
  disbursedAccounts: number;
  demandAccounts: number;
  disbursedAmount: number;
  totalFees: number;
  avgLoanSize: number;
  totalDemand: number;
  totalCollected: number;
  collectionRatePct: number;
  debitOsExposure: number;
  netOsSigned: number;
  grossOverdue: number;
  overdueAccounts: number;
}

export interface OfficerMetrics {
  officer: string;
  branch: BranchName;
  overallRank: number;
  branchRank: number | null;
  totalAccounts: number;
  disbursedAccounts: number;
  demandAccounts: number;
  disbursedAmount: number;
  selectedPeriodDisbursed: number;
  selectedPeriodAccounts: number;
  totalFees: number;
  avgLoanSize: number;
  totalDemand: number;
  totalCollected: number;
  collectionRatePct: number;
  debitOsExposure: number;
  netOsSigned: number;
  grossOverdue: number;
  overdueAccounts: number;
  productMix: Record<ProductCategory, number>;
}

export interface BorrowerSummary {
  ucic: string;
  ucicDisplay: string;
  hasRealUcic: boolean;
  loanCount: number;
  products: ProductCategory[];
  disbursedAmount: number;
  totalDemand: number;
  totalCollected: number;
  debitOsExposure: number;
  grossOverdue: number;
  primaryBranch: BranchName;
  primaryOfficer: string;
}

export interface AggregatedPortfolio {
  records: UnifiedLoanRecord[];
  totals: {
    totalAccounts: number;
    disbursedAccounts: number;
    demandAccounts: number;
    matchedAccounts: number;
    disbursedOnlyAccounts: number;
    demandOnlyAccounts: number;
    uniqueBorrowers: number;
    realUcicBorrowers: number;
    repeatBorrowers2Plus: number;
    repeatBorrowers3Plus: number;
    multiProductBorrowers: number;
    disbursedAmount: number;
    sanctionedAmount: number;
    netDisbursedAmount: number;
    totalFees: number;
    adminFees: number;
    crbFees: number;
    insuranceFees: number;
    processingFees: number;
    gstAmount: number;
    feeYieldPct: number;
    avgLoanSize: number;
    avgInterestRate: number;
    avgTenure: number;
    totalDemand: number;
    demArr: number;
    demCurr: number;
    totalCollected: number;
    collArr: number;
    collCur: number;
    advRecovery: number;
    collectionRatePct: number;
    recoveryToDisbursedPct: number;
    netOsSigned: number;
    netOsDisplay: number;
    debitOsExposure: number;
    creditOverpayment: number;
    activeDebitAccounts: number;
    settledZeroAccounts: number;
    overpaidCreditAccounts: number;
    netOverdueSigned: number;
    grossOverdue: number;
    overdueAccounts: number;
    advanceOdAccounts: number;
    odArr: number;
    odCurr: number;
    topProductByDisbursement: ProductCategory | null;
  };
  products: ProductMetrics[];
  branches: BranchMetrics[];
  officers: OfficerMetrics[];
  periods: PeriodPoint[];
  selectedPeriod: PeriodPoint | null;
  previousPeriod: PeriodPoint | null;
  periodDeltaAmount: number | null;
  periodDeltaPct: number | null;
  borrowersTopByCount: BorrowerSummary[];
  borrowersTopByExposure: BorrowerSummary[];
  crossProductMatrix: Record<ProductCategory, Record<ProductCategory, number>>;
  genderMix: { label: string; accounts: number; disbursed: number }[];
  clientTypeMix: { label: string; accounts: number; disbursed: number }[];
  officerTrends: { periods: PeriodPoint[]; officers: string[]; matrix: Record<string, Record<string, number>> };
  warnings: DataQualityWarning[];
}
