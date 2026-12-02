import {
  PortfolioDataset,
  ProductCategory,
  RawDemandRecord,
  RawDisbursementRecord,
  UnresolvedSheetPrompt,
} from '../types/portfolio';
import { normalizeSpace } from './formatters';

const ACCOUNT_ID_REGEX = /^(?=.*\d)[A-Za-z0-9][A-Za-z0-9_-]{5,}$/;

export function parseCsvMatrix(text: string): string[][] {
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cur);
        cur = '';
      } else if (ch === '\r') {
        // skip CR
      } else if (ch === '\n') {
        row.push(cur);
        rows.push(row);
        row = [];
        cur = '';
      } else {
        cur += ch;
      }
    }
  }
  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }
  return rows;
}

function parseNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (val === null || val === undefined) return 0;
  const str = String(val).replace(/,/g, '').replace(/MWK/gi, '').trim();
  if (!str || str === '-' || str === '—') return 0;
  const n = Number(str);
  return Number.isFinite(n) ? n : 0;
}

function parseIsoDate(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number' && val > 20000 && val < 80000) {
    // Excel serial date
    const utcDays = Math.floor(val - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toISOString().slice(0, 10);
    }
  }
  const s = String(val).trim();
  if (!s) return '';
  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return s.slice(0, 10);
  }
  // DD-MMM-YYYY or DD/MM/YYYY or DD-MM-YYYY
  const dmyText = s.match(/^(\d{1,2})[-/\s]([A-Za-z]{3,9})[-/\s](\d{4})$/);
  if (dmyText) {
    const dt = new Date(`${dmyText[1]} ${dmyText[2]} ${dmyText[3]} UTC`);
    if (!Number.isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
  }
  const dmyNum = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (dmyNum) {
    const day = Number(dmyNum[1]);
    const month = Number(dmyNum[2]);
    let year = Number(dmyNum[3]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return '';
}

export function normalizeProductCategory(raw: string): ProductCategory | null {
  const s = normalizeSpace(raw).toLowerCase();
  if (!s) return null;
  if (s.includes('staff')) return 'Staff Loan';
  if (s.includes('payroll') || s.includes('pay roll')) return 'Payroll Loan';
  if (s.includes('business')) return 'Business Loan';
  if (s.includes('group') || s.includes('individual')) return 'Individual / Group Loan';
  return null;
}

function normHeaderKey(val: unknown): string {
  return String(val ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function isValidAccountId(val: unknown): string {
  const s = normalizeSpace(String(val ?? ''));
  return ACCOUNT_ID_REGEX.test(s) ? s : '';
}

function isDisbursementMatrix(rows: string[][]): number {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const keys = rows[i].map(normHeaderKey);
    if (
      keys.includes('loanaccountno') &&
      (keys.includes('sanctionamount') || keys.includes('actualdisbursementamount') || keys.includes('loandisbursementdate'))
    ) {
      return i;
    }
  }
  return -1;
}

function isDemandMatrix(rows: string[][]): number {
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const keys = rows[i].map(normHeaderKey);
    if (
      keys.includes('accountdetails') &&
      (keys.includes('totaldemand') || keys.includes('osbalance') || keys.includes('totalcoll'))
    ) {
      return i;
    }
  }
  return -1;
}

function parseCbsDisbursementMatrix(rows: string[][], headerIdx: number, sourceFile: string): RawDisbursementRecord[] {
  const header = rows[headerIdx];
  const colIndex = new Map<string, number>();
  header.forEach((h, idx) => {
    const k = normHeaderKey(h);
    if (k && !colIndex.has(k)) colIndex.set(k, idx);
  });

  const get = (row: string[], ...candidates: string[]): string => {
    for (const c of candidates) {
      const idx = colIndex.get(c);
      if (idx !== undefined && idx < row.length) {
        return row[idx] ?? '';
      }
    }
    return '';
  };

  const out: RawDisbursementRecord[] = [];
  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || !row.length) continue;
    const acct = isValidAccountId(get(row, 'loanaccountno', 'accountno', 'accountnumber'));
    if (!acct) continue;

    const prodRaw = normalizeSpace(get(row, 'productname', 'product'));
    const product = normalizeProductCategory(prodRaw) || 'Business Loan';

    out.push({
      accountNo: acct,
      customerId: normalizeSpace(get(row, 'customerid', 'ucic')),
      productRaw: prodRaw || product,
      product,
      branchRaw: normalizeSpace(get(row, 'branchnameandcode', 'branch')),
      officer: normalizeSpace(get(row, 'relationshipmanager', 'officer')),
      applicationDate: parseIsoDate(get(row, 'loanapplicationdate', 'applicationdate')),
      disbursementDate: parseIsoDate(get(row, 'loandisbursementdate', 'disbursementdate')),
      maturityDate: parseIsoDate(get(row, 'maturitydate')),
      firstInstallmentDate: parseIsoDate(get(row, 'firstinstallmentdate')),
      gender: normalizeSpace(get(row, 'gender')),
      maritalStatus: normalizeSpace(get(row, 'maritalstatus')),
      occupation: normalizeSpace(get(row, 'occupation')),
      clientType: normalizeSpace(get(row, 'clienttype')),
      income: parseNumber(get(row, 'income')),
      applicationAmount: parseNumber(get(row, 'loanapplicationamount')),
      sanctionAmount: parseNumber(get(row, 'sanctionamount')),
      adminFees: parseNumber(get(row, 'administrationfees')),
      crbFees: parseNumber(get(row, 'crbfees')),
      insuranceFees: parseNumber(get(row, 'insurancefees')),
      processingFees: parseNumber(get(row, 'processingfees')),
      gstAmount: parseNumber(get(row, 'gstamount')),
      totalDeduction: parseNumber(get(row, 'totaldeduction')),
      existingLoanSettled: parseNumber(get(row, 'existingloansettledamount')),
      netDisbursementAmount: parseNumber(get(row, 'netdisbursementamount')),
      actualDisbursementAmount: parseNumber(get(row, 'actualdisbursementamount')),
      totalTenure: parseNumber(get(row, 'totaltenure')),
      interestRate: parseNumber(get(row, 'interestrate')),
      repaymentFrequency: normalizeSpace(get(row, 'repaymentmodeandfrequncy', 'repaymentmodeandfrequency')),
      installmentAmount: parseNumber(get(row, 'installmentamount')),
      sourceFile,
    });
  }
  return out;
}

function parseCbsDemandMatrix(
  rows: string[][],
  headerIdx: number,
  sourceFile: string
): { records: RawDemandRecord[]; fromDate: string; toDate: string } {
  let fromDate = '';
  let toDate = '';
  for (let i = 0; i < headerIdx; i++) {
    const joined = rows[i].map((c) => normalizeSpace(c)).filter(Boolean);
    for (let j = 0; j < joined.length; j++) {
      if (/^from\s*date/i.test(joined[j]) && joined[j + 1]) {
        fromDate = parseIsoDate(joined[j + 1]) || joined[j + 1];
      }
      if (/^to\s*date/i.test(joined[j]) && joined[j + 1]) {
        toDate = parseIsoDate(joined[j + 1]) || joined[j + 1];
      }
    }
  }

  const mainRow = rows[headerIdx] || [];
  const subRow = rows[headerIdx + 1] || [];
  const colIndex = new Map<string, number>();

  const maxCols = Math.max(mainRow.length, subRow.length);
  for (let c = 0; c < maxCols; c++) {
    const kMain = normHeaderKey(mainRow[c]);
    const kSub = normHeaderKey(subRow[c]);
    if (kMain && !colIndex.has(kMain)) colIndex.set(kMain, c);
    if (kSub && !colIndex.has(kSub)) colIndex.set(kSub, c);
  }

  const col = (name: string, fallback: number): number => colIndex.get(name) ?? fallback;

  const idxSr = col('srno', 0);
  const idxAcct = col('accountdetails', 2);
  const idxName = col('name', 4);
  const idxOs = col('osbalance', 6);
  const idxDemArr = col('demarr', 8);
  const idxDemCurr = col('demcurr', 10);
  const idxTotalDem = col('totaldemand', 12);
  const idxCollArr = col('collarr', 13);
  const idxCollCur = col('collcur', 15);
  const idxAdvRec = col('advrecovery', 16);
  const idxTotalColl = col('totalcoll', 18);
  const idxOdArr = col('odarr', 20);
  const idxOdCurr = col('odcurr', 22);
  const idxTotalOd = col('totalod', 24);
  const idxRm = col('relationshipmanager', 26);

  let currentGL = '';
  let currentProduct: ProductCategory = 'Business Loan';
  const records: RawDemandRecord[] = [];

  for (let r = headerIdx + 2; r < rows.length; r++) {
    const row = rows[r];
    if (!row || !row.length) continue;

    const c0 = normalizeSpace(row[0] ?? '');
    const c1 = normalizeSpace(row[1] ?? '');
    const c2 = normalizeSpace(row[idxAcct] ?? row[2] ?? '');

    if (/^GL\s*:/i.test(c0)) {
      currentGL = c2 || normalizeSpace(row.slice(1).join(' '));
      currentProduct = normalizeProductCategory(currentGL) || currentProduct;
      continue;
    }

    if (/^(total\s*accdet|grand\s*total|clerk\s*\/\s*cashier|printed\s*by)/i.test(c0) || /^(total\s*accdet|grand\s*total)/i.test(c1)) {
      continue;
    }

    const srVal = normalizeSpace(row[idxSr] ?? c0);
    const acct = isValidAccountId(c2);
    if (!acct || !/^\d+$/.test(srVal)) continue;

    records.push({
      srNo: Number(srVal),
      glLabel: currentGL,
      product: currentProduct,
      accountNo: acct,
      accountName: normalizeSpace(row[idxName] ?? ''),
      osBalanceSigned: parseNumber(row[idxOs]),
      demArr: parseNumber(row[idxDemArr]),
      demCurr: parseNumber(row[idxDemCurr]),
      totalDemand: parseNumber(row[idxTotalDem]),
      collArr: parseNumber(row[idxCollArr]),
      collCur: parseNumber(row[idxCollCur]),
      advRecovery: parseNumber(row[idxAdvRec]),
      totalColl: parseNumber(row[idxTotalColl]),
      odArr: parseNumber(row[idxOdArr]),
      odCurr: parseNumber(row[idxOdCurr]),
      totalOdSigned: parseNumber(row[idxTotalOd]),
      officer: normalizeSpace(row[idxRm] ?? ''),
      sourceFile,
    });
  }

  return { records, fromDate, toDate };
}

function matrixToObjects(rows: string[][]): { header: string[]; objects: Record<string, unknown>[] } {
  let headerRow = 0;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const nonEmpty = rows[i].filter((c) => normalizeSpace(c) !== '');
    if (nonEmpty.length >= 3) {
      const keys = nonEmpty.map(normHeaderKey);
      if (
        keys.some((k) =>
          ['accountnumber', 'loanaccountno', 'loanac', 'accountno', 'sanctionedamount', 'demandamount', 'closingbalance'].includes(k)
        )
      ) {
        headerRow = i;
        break;
      }
    }
  }
  const rawHeader = rows[headerRow] || [];
  const objects: Record<string, unknown>[] = [];
  for (let r = headerRow + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((c) => !normalizeSpace(c))) continue;
    const obj: Record<string, unknown> = {};
    rawHeader.forEach((h, idx) => {
      const key = normalizeSpace(h);
      if (key) obj[key] = row[idx] ?? '';
    });
    objects.push(obj);
  }
  return { header: rawHeader, objects };
}

function parseLegacyRows(
  objects: Record<string, unknown>[],
  fileName: string,
  sheetName: string,
  forcedProduct?: ProductCategory
): {
  kind: 'loan' | 'npa' | 'unresolved' | 'unknown';
  disbursements: RawDisbursementRecord[];
  demands: RawDemandRecord[];
  unresolved?: UnresolvedSheetPrompt;
} {
  if (!objects.length) return { kind: 'unknown', disbursements: [], demands: [] };

  const sampleKeys = new Set<string>();
  objects.slice(0, 5).forEach((o) => Object.keys(o).forEach((k) => sampleKeys.add(normHeaderKey(k))));

  const findVal = (obj: Record<string, unknown>, ...keys: string[]): unknown => {
    for (const [k, v] of Object.entries(obj)) {
      if (keys.includes(normHeaderKey(k))) return v;
    }
    return '';
  };

  // Legacy NPA sheet detection
  if (sampleKeys.has('loanac') || sampleKeys.has('demandamount') || sampleKeys.has('overdue') || sampleKeys.has('osbalance')) {
    const demands: RawDemandRecord[] = [];
    objects.forEach((obj, idx) => {
      const acct = isValidAccountId(findVal(obj, 'loanac', 'accountnumber', 'accountno', 'loanaccountno'));
      if (!acct) return;
      const prod =
        normalizeProductCategory(String(findVal(obj, 'product', 'productname', 'gl', 'scheme') || '')) ||
        normalizeProductCategory(sheetName) ||
        normalizeProductCategory(fileName) ||
        forcedProduct ||
        'Business Loan';

      const osRaw = parseNumber(findVal(obj, 'osbalance', 'outstanding', 'closingbalance'));
      const odRaw = parseNumber(findVal(obj, 'overdue', 'totalod', 'overdueamount'));
      const demRaw = parseNumber(findVal(obj, 'demandamount', 'totaldemand'));
      const collRaw = parseNumber(findVal(obj, 'totalcoll', 'collected', 'recovered'));

      demands.push({
        srNo: idx + 1,
        glLabel: prod,
        product: prod,
        accountNo: acct,
        accountName: normalizeSpace(String(findVal(obj, 'customername', 'name') || '')),
        osBalanceSigned: osRaw > 0 ? -osRaw : osRaw,
        demArr: 0,
        demCurr: demRaw,
        totalDemand: demRaw,
        collArr: 0,
        collCur: collRaw,
        advRecovery: 0,
        totalColl: collRaw,
        odArr: odRaw,
        odCurr: 0,
        totalOdSigned: odRaw,
        officer: normalizeSpace(String(findVal(obj, 'relationshipmanager', 'officer', 'rm') || '')),
        sourceFile: `${fileName} (${sheetName})`,
      });
    });
    if (demands.length > 0) return { kind: 'npa', disbursements: [], demands };
  }

  // Legacy Loan Account sheet detection
  if (sampleKeys.has('accountnumber') || sampleKeys.has('sanctionedamount') || sampleKeys.has('closingbalance')) {
    const hasProdCol = sampleKeys.has('product') || sampleKeys.has('productname') || sampleKeys.has('scheme');
    const inferredFromName = normalizeProductCategory(sheetName) || normalizeProductCategory(fileName);

    if (!hasProdCol && !inferredFromName && !forcedProduct) {
      return {
        kind: 'unresolved',
        disbursements: [],
        demands: [],
        unresolved: {
          id: `${fileName}::${sheetName}`,
          fileName,
          sheetName,
          rowCount: objects.length,
          rows: objects,
          selectedProduct: 'Business Loan',
        },
      };
    }

    const disbursements: RawDisbursementRecord[] = [];
    const demands: RawDemandRecord[] = [];

    objects.forEach((obj, idx) => {
      const acct = isValidAccountId(findVal(obj, 'accountnumber', 'loanaccountno', 'accountno'));
      if (!acct) return;
      const prod =
        normalizeProductCategory(String(findVal(obj, 'product', 'productname', 'scheme') || '')) ||
        inferredFromName ||
        forcedProduct ||
        'Business Loan';

      const sanctioned = parseNumber(findVal(obj, 'sanctionedamount', 'sanctionamount', 'disbursedamount', 'actualdisbursementamount'));
      const officer = normalizeSpace(String(findVal(obj, 'relationshipmanager', 'officer', 'rm') || ''));
      const ucic = normalizeSpace(String(findVal(obj, 'ucic', 'customerid', 'cif') || ''));
      const disbDate = parseIsoDate(findVal(obj, 'disbursementdate', 'loandisbursementdate', 'openeddate', 'date'));
      const closing = parseNumber(findVal(obj, 'closingbalance', 'outstandingbalance'));
      const recovered = parseNumber(findVal(obj, 'totalprincipalrecoveredamount', 'totalprinciplerecoveredamount', 'principalrecovered'));

      disbursements.push({
        accountNo: acct,
        customerId: ucic,
        productRaw: prod,
        product: prod,
        branchRaw: normalizeSpace(String(findVal(obj, 'branch', 'branchnameandcode') || '')),
        officer,
        applicationDate: disbDate,
        disbursementDate: disbDate,
        maturityDate: parseIsoDate(findVal(obj, 'maturitydate')),
        firstInstallmentDate: '',
        gender: normalizeSpace(String(findVal(obj, 'gender') || '')),
        maritalStatus: '',
        occupation: normalizeSpace(String(findVal(obj, 'occupation') || '')),
        clientType: normalizeSpace(String(findVal(obj, 'clienttype') || '')),
        income: 0,
        applicationAmount: sanctioned,
        sanctionAmount: sanctioned,
        adminFees: 0,
        crbFees: 0,
        insuranceFees: 0,
        processingFees: 0,
        gstAmount: 0,
        totalDeduction: 0,
        existingLoanSettled: 0,
        netDisbursementAmount: sanctioned,
        actualDisbursementAmount: sanctioned,
        totalTenure: parseNumber(findVal(obj, 'totaltenure', 'tenure')),
        interestRate: parseNumber(findVal(obj, 'interestrate', 'rate')),
        repaymentFrequency: '',
        installmentAmount: 0,
        sourceFile: `${fileName} (${sheetName})`,
      });

      if (closing !== 0 || recovered !== 0) {
        demands.push({
          srNo: idx + 1,
          glLabel: prod,
          product: prod,
          accountNo: acct,
          accountName: '',
          osBalanceSigned: closing > 0 ? -closing : closing,
          demArr: 0,
          demCurr: recovered + Math.abs(closing),
          totalDemand: recovered + Math.abs(closing),
          collArr: 0,
          collCur: recovered,
          advRecovery: 0,
          totalColl: recovered,
          odArr: 0,
          odCurr: 0,
          totalOdSigned: 0,
          officer,
          sourceFile: `${fileName} (${sheetName})`,
        });
      }
    });

    return { kind: 'loan', disbursements, demands };
  }

  return { kind: 'unknown', disbursements: [], demands: [] };
}

export async function loadEmbeddedBaselineDataset(): Promise<PortfolioDataset> {
  const base = import.meta.env.BASE_URL || '/';
  const [disbResp, demResp] = await Promise.all([
    fetch(`${base}assets/aistudio/Disbursement_Report_de6e34b1.csv`),
    fetch(`${base}assets/aistudio/Loan_Demand_Collection_Report_0bc693f4.csv`),
  ]);

  if (!disbResp.ok || !demResp.ok) {
    throw new Error('Could not load embedded baseline CSV reports.');
  }

  const [disbText, demText] = await Promise.all([disbResp.text(), demResp.text()]);
  const disbMatrix = parseCsvMatrix(disbText);
  const demMatrix = parseCsvMatrix(demText);

  const disbHeaderIdx = isDisbursementMatrix(disbMatrix);
  const demHeaderIdx = isDemandMatrix(demMatrix);

  const disbursements = disbHeaderIdx >= 0 ? parseCbsDisbursementMatrix(disbMatrix, disbHeaderIdx, 'Disbursement_Report.csv') : [];
  const demandParsed =
    demHeaderIdx >= 0
      ? parseCbsDemandMatrix(demMatrix, demHeaderIdx, 'Loan_Demand_Collection_Report.csv')
      : { records: [], fromDate: '', toDate: '' };

  return {
    sourceLabel: 'Embedded CBS Snapshot (01 Jan 2023 – 02 Dec 2026)',
    reportFromDate: demandParsed.fromDate || '2023-01-01',
    reportToDate: demandParsed.toDate || '2026-12-02',
    loadedAt: new Date().toISOString(),
    filesLoaded: ['Disbursement Report.csv', 'Loan Demand Collection Report.csv'],
    isEmbeddedBaseline: true,
    disbursements,
    demands: demandParsed.records,
    formatType: 'cbs_csv',
    parseNotes: [
      `Loaded ${disbursements.length.toLocaleString()} disbursement accounts and ${demandParsed.records.length.toLocaleString()} demand/collection accounts locally in browser.`,
    ],
  };
}

export async function parseUploadedFiles(files: File[]): Promise<{
  dataset: PortfolioDataset;
  unresolved: UnresolvedSheetPrompt[];
}> {
  const disbursements: RawDisbursementRecord[] = [];
  const demands: RawDemandRecord[] = [];
  const unresolved: UnresolvedSheetPrompt[] = [];
  const filesLoaded: string[] = [];
  const parseNotes: string[] = [];
  let reportFromDate = '';
  let reportToDate = '';
  let hasCbs = false;
  let hasLegacy = false;

  for (const file of files) {
    filesLoaded.push(file.name);
    const ext = file.name.split('.').pop()?.toLowerCase() || '';

    const matrices: { sheetName: string; rows: string[][] }[] = [];

    if (ext === 'csv') {
      const text = await file.text();
      matrices.push({ sheetName: 'CSV', rows: parseCsvMatrix(text) });
    } else {
      const XLSX = await import('xlsx');
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array', cellDates: false });
      for (const sheetName of wb.SheetNames) {
        const ws = wb.Sheets[sheetName];
        const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
        const strMatrix = rawMatrix.map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')) : []));
        matrices.push({ sheetName, rows: strMatrix });
      }
    }

    for (const { sheetName, rows } of matrices) {
      if (!rows.length) continue;
      const disbIdx = isDisbursementMatrix(rows);
      if (disbIdx >= 0) {
        hasCbs = true;
        const parsed = parseCbsDisbursementMatrix(rows, disbIdx, `${file.name} (${sheetName})`);
        disbursements.push(...parsed);
        parseNotes.push(`${file.name} [${sheetName}]: parsed ${parsed.length} disbursement records.`);
        continue;
      }

      const demIdx = isDemandMatrix(rows);
      if (demIdx >= 0) {
        hasCbs = true;
        const parsed = parseCbsDemandMatrix(rows, demIdx, `${file.name} (${sheetName})`);
        demands.push(...parsed.records);
        if (parsed.fromDate) reportFromDate = parsed.fromDate;
        if (parsed.toDate) reportToDate = parsed.toDate;
        parseNotes.push(`${file.name} [${sheetName}]: parsed ${parsed.records.length} demand/collection records.`);
        continue;
      }

      // Fallback to legacy workbook formats
      const { objects } = matrixToObjects(rows);
      const legacy = parseLegacyRows(objects, file.name, sheetName);
      if (legacy.kind === 'unresolved' && legacy.unresolved) {
        hasLegacy = true;
        unresolved.push(legacy.unresolved);
      } else if (legacy.kind === 'loan' || legacy.kind === 'npa') {
        hasLegacy = true;
        disbursements.push(...legacy.disbursements);
        demands.push(...legacy.demands);
        parseNotes.push(
          `${file.name} [${sheetName}]: parsed ${legacy.disbursements.length} loan & ${legacy.demands.length} demand/NPA records.`
        );
      }
    }
  }

  if (disbursements.length === 0 && demands.length === 0 && unresolved.length === 0) {
    throw new Error(
      'No recognizable Disbursement, Loan Demand Collection, Loan Account, or NPA tables were found in the selected files.'
    );
  }

  const dates = disbursements.map((d) => d.disbursementDate).filter(Boolean).sort();
  const formatType = hasCbs && hasLegacy ? 'mixed' : hasCbs ? 'cbs_csv' : 'legacy_workbook';

  return {
    dataset: {
      sourceLabel: `Uploaded Reports (${filesLoaded.length} file${filesLoaded.length === 1 ? '' : 's'})`,
      reportFromDate: reportFromDate || dates[0] || '',
      reportToDate: reportToDate || dates[dates.length - 1] || '',
      loadedAt: new Date().toISOString(),
      filesLoaded,
      isEmbeddedBaseline: false,
      disbursements,
      demands,
      formatType,
      parseNotes,
    },
    unresolved,
  };
}

export function resolvePendingSheets(
  dataset: PortfolioDataset,
  resolvedPrompts: UnresolvedSheetPrompt[]
): PortfolioDataset {
  const newDisbursements = [...dataset.disbursements];
  const newDemands = [...dataset.demands];
  const newNotes = [...dataset.parseNotes];

  for (const prompt of resolvedPrompts) {
    const res = parseLegacyRows(prompt.rows, prompt.fileName, prompt.sheetName, prompt.selectedProduct);
    newDisbursements.push(...res.disbursements);
    newDemands.push(...res.demands);
    newNotes.push(
      `${prompt.fileName} [${prompt.sheetName}]: assigned to ${prompt.selectedProduct} (${res.disbursements.length} records).`
    );
  }

  return {
    ...dataset,
    disbursements: newDisbursements,
    demands: newDemands,
    parseNotes: newNotes,
  };
}

const BASELINE_FILE_ALIASES: Record<string, string> = {
  'Disbursement Report.csv': 'Disbursement_Report.csv',
  'Loan Demand Collection Report.csv': 'Loan_Demand_Collection_Report.csv',
};

function matchesSourceFile(recordSourceFile: string, targetFileName: string): boolean {
  if (recordSourceFile === targetFileName) return true;
  if (recordSourceFile.startsWith(`${targetFileName} (`)) return true;
  const alias = BASELINE_FILE_ALIASES[targetFileName];
  return Boolean(alias && recordSourceFile === alias);
}

/**
 * Removes all records and audit notes belonging to `fileName` from `dataset`.
 * Returns `null` when no rendered files or records remain.
 */
export function removeSourceFileFromDataset(
  dataset: PortfolioDataset,
  fileName: string
): PortfolioDataset | null {
  const disbursements = dataset.disbursements.filter((r) => !matchesSourceFile(r.sourceFile, fileName));
  const demands = dataset.demands.filter((r) => !matchesSourceFile(r.sourceFile, fileName));
  const filesLoaded = dataset.filesLoaded.filter((f) => f !== fileName);
  const parseNotes = dataset.parseNotes.filter((n) => !n.startsWith(`${fileName} [`));

  if (filesLoaded.length === 0 || (disbursements.length === 0 && demands.length === 0)) {
    return null;
  }

  const dates = disbursements.map((d) => d.disbursementDate).filter(Boolean).sort();
  const reportFromDate = demands.length > 0 ? dataset.reportFromDate || dates[0] || '' : dates[0] || '';
  const reportToDate =
    demands.length > 0 ? dataset.reportToDate || dates[dates.length - 1] || '' : dates[dates.length - 1] || '';

  const sourceLabel = dataset.isEmbeddedBaseline
    ? `Baseline CBS Snapshot (${filesLoaded.length} file${filesLoaded.length === 1 ? '' : 's'})`
    : `Uploaded Reports (${filesLoaded.length} file${filesLoaded.length === 1 ? '' : 's'})`;

  return {
    ...dataset,
    sourceLabel,
    reportFromDate,
    reportToDate,
    filesLoaded,
    disbursements,
    demands,
    parseNotes,
  };
}
