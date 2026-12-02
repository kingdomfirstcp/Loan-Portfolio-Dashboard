import jsPDF from 'jspdf';
import autoTable, { UserOptions } from 'jspdf-autotable';
import {
  AggregatedPortfolio,
  BranchName,
  Granularity,
  PRODUCT_ORDER,
  ProductCategory,
} from '../types/portfolio';
import {
  formatCompactMWK,
  formatDateShort,
  formatInt,
  formatMWK,
  formatPct,
} from './formatters';

export interface PdfReportSections {
  executiveSummary: boolean;
  productPerformance: boolean;
  disbursementTrend: boolean;
  recoveryIntegrity: boolean;
  branchAndOfficer: boolean;
  borrowerConcentration: boolean;
  riskAndReconciliation: boolean;
}

export interface PdfReportConfig {
  title: string;
  preparedBy: string;
  executiveNotes: string;
  sections: PdfReportSections;
  productFilter: 'All' | ProductCategory;
  branchFilter: 'All' | BranchName;
  granularity: Granularity;
  reportFromDate: string;
  reportToDate: string;
  sourceLabel: string;
}

// Kingdom First Capital brand RGB palette
const C_PLUM_DARK: [number, number, number] = [28, 15, 48];
const C_PURPLE: [number, number, number] = [82, 24, 120];
const C_GOLD: [number, number, number] = [201, 147, 34];
const C_INK: [number, number, number] = [24, 24, 34];
const C_MUTED: [number, number, number] = [94, 92, 108];
const C_BORDER: [number, number, number] = [226, 220, 235];
const C_SURFACE: [number, number, number] = [249, 248, 252];
const C_TOTAL_BG: [number, number, number] = [240, 235, 248];
const C_EMERALD: [number, number, number] = [21, 128, 61];
const C_CRIMSON: [number, number, number] = [185, 28, 28];
const C_AMBER_BG: [number, number, number] = [255, 251, 235];
const C_AMBER_BORDER: [number, number, number] = [245, 196, 98];

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 14;
const CONTENT_W = PAGE_W - MARGIN * 2;

function getLastTableY(doc: jsPDF, fallback: number): number {
  const internal = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return internal.lastAutoTable?.finalY ?? fallback;
}

function ensureSpace(doc: jsPDF, y: number, neededMm: number): number {
  if (y + neededMm > PAGE_H - 18) {
    doc.addPage();
    return 22;
  }
  return y;
}

function drawSectionHeading(doc: jsPDF, y: number, title: string, subtitle?: string): number {
  let nextY = ensureSpace(doc, y, subtitle ? 16 : 11);
  doc.setFillColor(...C_PURPLE);
  doc.rect(MARGIN, nextY, 2.2, 5.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...C_PLUM_DARK);
  doc.text(title, MARGIN + 5, nextY + 4.1);

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...C_MUTED);
    doc.text(subtitle, MARGIN + 5, nextY + 8.6);
    nextY += 11.5;
  } else {
    nextY += 7.5;
  }

  doc.setDrawColor(...C_BORDER);
  doc.setLineWidth(0.25);
  doc.line(MARGIN, nextY, MARGIN + CONTENT_W, nextY);
  return nextY + 3.5;
}

function runStyledTable(
  doc: jsPDF,
  startY: number,
  options: Omit<UserOptions, 'startY' | 'margin'>
): number {
  autoTable(doc, {
    startY,
    margin: { left: MARGIN, right: MARGIN, top: 20, bottom: 18 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      cellPadding: { top: 2.1, right: 2.4, bottom: 2.1, left: 2.4 },
      textColor: C_INK,
      lineColor: C_BORDER,
      lineWidth: 0.2,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: C_PURPLE,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.6,
    },
    alternateRowStyles: {
      fillColor: C_SURFACE,
    },
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    ...options,
  });
  return getLastTableY(doc, startY) + 6;
}

function drawCoverMasthead(doc: jsPDF, config: PdfReportConfig): number {
  // Deep Royal Plum banner
  doc.setFillColor(...C_PLUM_DARK);
  doc.rect(0, 0, PAGE_W, 42, 'F');

  // Gold accent strip
  doc.setFillColor(...C_GOLD);
  doc.rect(0, 42, PAGE_W, 1.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(224, 170, 62);
  doc.text('KINGDOM FIRST CAPITAL LTD', MARGIN, 13);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17.5);
  doc.setTextColor(255, 255, 255);
  doc.text(config.title || 'Loan Portfolio Management Report', MARGIN, 23);

  const dateSpan =
    config.reportFromDate && config.reportToDate
      ? `${formatDateShort(config.reportFromDate)} – ${formatDateShort(config.reportToDate)}`
      : config.sourceLabel;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(218, 206, 236);
  doc.text(
    `Reporting Window: ${dateSpan}   |   Scope: ${config.productFilter} Products · ${config.branchFilter} Branches · ${config.granularity} Trend`,
    MARGIN,
    31
  );

  const generatedStamp = new Date().toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const prepLine = config.preparedBy
    ? `Prepared by: ${config.preparedBy}   |   Generated: ${generatedStamp}`
    : `Generated: ${generatedStamp}   |   Source: ${config.sourceLabel}`;
  doc.setFontSize(8);
  doc.text(prepLine, MARGIN, 36.8);

  return 50;
}

function drawKpiCards(doc: jsPDF, y: number, data: AggregatedPortfolio): number {
  const { totals } = data;
  const cards: {
    label: string;
    value: string;
    sub: string;
    accent: [number, number, number];
  }[] = [
    {
      label: 'TOTAL DISBURSED (GROSS)',
      value: formatMWK(totals.disbursedAmount),
      sub: `${formatInt(totals.disbursedAccounts)} loans · Avg ${formatCompactMWK(totals.avgLoanSize)}`,
      accent: C_PURPLE,
    },
    {
      label: 'NET DISBURSED & FEES',
      value: formatMWK(totals.netDisbursedAmount),
      sub: `Fees retained: ${formatMWK(totals.totalFees)} (${formatPct(totals.feeYieldPct, 2)})`,
      accent: C_GOLD,
    },
    {
      label: 'TOTAL COLLECTIONS',
      value: formatMWK(totals.totalCollected),
      sub: `${formatPct(totals.collectionRatePct)} of ${formatCompactMWK(totals.totalDemand)} demand`,
      accent: C_EMERALD,
    },
    {
      label: 'NET O/S BALANCE',
      value: formatMWK(totals.netOsDisplay),
      sub: `Active debit: ${formatCompactMWK(totals.debitOsExposure)} (${formatInt(totals.activeDebitAccounts)} accts)`,
      accent: C_PURPLE,
    },
    {
      label: 'UNIQUE BORROWERS (UCIC)',
      value: formatInt(totals.uniqueBorrowers),
      sub: `${formatInt(totals.repeatBorrowers2Plus)} repeat (2+) · ${formatInt(totals.multiProductBorrowers)} multi-product`,
      accent: C_GOLD,
    },
    {
      label: 'GROSS OVERDUE (O/D > 0)',
      value: formatMWK(totals.grossOverdue),
      sub: `${formatInt(totals.overdueAccounts)} accounts overdue · Net O/D ${formatCompactMWK(totals.netOverdueSigned)}`,
      accent: C_CRIMSON,
    },
  ];

  const cols = 3;
  const gap = 3.5;
  const cardW = (CONTENT_W - gap * (cols - 1)) / cols;
  const cardH = 21;

  cards.forEach((card, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = MARGIN + col * (cardW + gap);
    const cy = y + row * (cardH + gap);

    doc.setFillColor(...C_SURFACE);
    doc.setDrawColor(...C_BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(cx, cy, cardW, cardH, 1.2, 1.2, 'FD');

    // Subtle top rule
    doc.setFillColor(...card.accent);
    doc.rect(cx, cy, cardW, 1.1, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...C_MUTED);
    doc.text(card.label, cx + 3, cy + 5.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...card.accent);
    doc.text(card.value, cx + 3, cy + 12.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(...C_MUTED);
    doc.text(card.sub, cx + 3, cy + 17.5, { maxWidth: cardW - 6 });
  });

  return y + 2 * cardH + gap + 6;
}

function drawProductComparisonChart(doc: jsPDF, y: number, data: AggregatedPortfolio): number {
  const blockH = 48;
  let curY = ensureSpace(doc, y, blockH);

  doc.setFillColor(...C_SURFACE);
  doc.setDrawColor(...C_BORDER);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN, curY, CONTENT_W, blockH, 1.2, 1.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...C_PLUM_DARK);
  doc.text('Demand vs. Collected Volume by Product', MARGIN + 4, curY + 5.5);

  // Legend
  doc.setFillColor(...C_PURPLE);
  doc.rect(MARGIN + 115, curY + 3.2, 3, 2.5, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...C_MUTED);
  doc.text('Total Demand', MARGIN + 119.5, curY + 5.3);

  doc.setFillColor(...C_GOLD);
  doc.rect(MARGIN + 146, curY + 3.2, 3, 2.5, 'F');
  doc.text('Total Collected', MARGIN + 150.5, curY + 5.3);

  const maxVal = Math.max(
    ...data.products.flatMap((p) => [p.totalDemand, p.totalCollected]),
    1
  );
  const labelX = MARGIN + 4;
  const barX = MARGIN + 44;
  const barMaxW = 92;

  let rowY = curY + 11;
  data.products.forEach((p) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...C_INK);
    doc.text(p.product, labelX, rowY + 3.5);

    const wDem = Math.max(0.8, (p.totalDemand / maxVal) * barMaxW);
    const wCol = Math.max(0.8, (p.totalCollected / maxVal) * barMaxW);

    doc.setFillColor(232, 228, 240);
    doc.rect(barX, rowY, barMaxW, 2.3, 'F');
    doc.setFillColor(...C_PURPLE);
    doc.rect(barX, rowY, wDem, 2.3, 'F');

    doc.setFillColor(232, 228, 240);
    doc.rect(barX, rowY + 2.9, barMaxW, 2.3, 'F');
    doc.setFillColor(...C_GOLD);
    doc.rect(barX, rowY + 2.9, wCol, 2.3, 'F');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(...C_MUTED);
    doc.text(
      `${formatCompactMWK(p.totalDemand)} / ${formatCompactMWK(p.totalCollected)} (${formatPct(p.collectionRatePct)})`,
      barX + barMaxW + 4,
      rowY + 3.8
    );

    rowY += 8.6;
  });

  return curY + blockH + 6;
}

function addRunningHeadersAndFooters(doc: jsPDF, config: PdfReportConfig): void {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    if (i > 1) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...C_PURPLE);
      doc.text('KINGDOM FIRST CAPITAL LTD', MARGIN, 10);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C_MUTED);
      doc.text(
        `${config.title || 'Loan Portfolio Report'}  ·  ${config.productFilter} / ${config.branchFilter}`,
        PAGE_W - MARGIN,
        10,
        { align: 'right' }
      );

      doc.setDrawColor(...C_BORDER);
      doc.setLineWidth(0.25);
      doc.line(MARGIN, 12.5, PAGE_W - MARGIN, 12.5);
    }

    doc.setDrawColor(...C_BORDER);
    doc.setLineWidth(0.25);
    doc.line(MARGIN, PAGE_H - 13, PAGE_W - MARGIN, PAGE_H - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...C_MUTED);
    doc.text(
      'Confidential — Management Report  ·  Borrower identifiers masked as UCIC  ·  Currency: MWK',
      MARGIN,
      PAGE_H - 8.5
    );
    doc.text(`Page ${i} of ${totalPages}`, PAGE_W - MARGIN, PAGE_H - 8.5, { align: 'right' });
  }
}

export function generatePortfolioPdfReport(
  data: AggregatedPortfolio,
  config: PdfReportConfig
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  let y = drawCoverMasthead(doc, config);
  const { totals } = data;

  // 1. Executive Summary
  if (config.sections.executiveSummary) {
    y = drawSectionHeading(
      doc,
      y,
      '1. Executive Summary & Portfolio Snapshot',
      `${formatInt(totals.totalAccounts)} accounts (${formatInt(totals.matchedAccounts)} matched · ${formatInt(
        totals.disbursedOnlyAccounts
      )} disbursed-only · ${formatInt(totals.demandOnlyAccounts)} demand-only)`
    );

    y = drawKpiCards(doc, y, data);

    if (config.executiveNotes.trim()) {
      const noteLines = doc.splitTextToSize(config.executiveNotes.trim(), CONTENT_W - 8);
      const boxH = Math.max(12, noteLines.length * 4 + 6);
      y = ensureSpace(doc, y, boxH + 4);
      doc.setFillColor(...C_SURFACE);
      doc.setDrawColor(...C_BORDER);
      doc.roundedRect(MARGIN, y, CONTENT_W, boxH, 1.2, 1.2, 'FD');
      doc.setFillColor(...C_GOLD);
      doc.rect(MARGIN, y, 1.8, boxH, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(...C_PLUM_DARK);
      doc.text('Management Notes', MARGIN + 4.5, y + 4.8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...C_INK);
      doc.text(noteLines, MARGIN + 4.5, y + 9);
      y += boxH + 5;
    }

    // Fee Economics Summary Table
    y = runStyledTable(doc, y, {
      head: [['Upfront Fee & Deduction Component', 'Amount (MWK)', 'Share of Total Deductions', 'Portfolio Rate / Yield']],
      body: [
        [
          'Administration Fees',
          formatMWK(totals.adminFees),
          formatPct(totals.totalFees > 0 ? (totals.adminFees / totals.totalFees) * 100 : 0),
          '—',
        ],
        [
          'Processing Fees',
          formatMWK(totals.processingFees),
          formatPct(totals.totalFees > 0 ? (totals.processingFees / totals.totalFees) * 100 : 0),
          '—',
        ],
        [
          'Insurance Fees',
          formatMWK(totals.insuranceFees),
          formatPct(totals.totalFees > 0 ? (totals.insuranceFees / totals.totalFees) * 100 : 0),
          '—',
        ],
        [
          'CRB & Tax (GST) Fees',
          formatMWK(totals.crbFees + totals.gstAmount),
          formatPct(
            totals.totalFees > 0 ? ((totals.crbFees + totals.gstAmount) / totals.totalFees) * 100 : 0
          ),
          '—',
        ],
        [
          'Total Deductions Retained',
          formatMWK(totals.totalFees),
          '100.0%',
          `${formatPct(totals.feeYieldPct, 2)} of Gross Disbursed`,
        ],
      ],
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
      },
      didParseCell: (hook) => {
        if (hook.section === 'body' && hook.row.index === 4) {
          hook.cell.styles.fontStyle = 'bold';
          hook.cell.styles.fillColor = C_TOTAL_BG;
        }
      },
    });
  }

  // 2. Product Performance & Mix
  if (config.sections.productPerformance) {
    y = drawSectionHeading(
      doc,
      y,
      '2. Product Performance & Mix',
      'Origination volume, pricing, collections, and active exposure by loan product'
    );
    y = drawProductComparisonChart(doc, y, data);
    y = runStyledTable(doc, y, {
      head: [
        [
          'Product',
          'Accts',
          'Disbursed (MWK)',
          'Avg Ticket',
          'Avg Rate',
          'Total Demand',
          'Collected',
          'Coll %',
          'Debit O/S',
          'Gross O/D',
        ],
      ],
      body: [
        ...data.products.map((p) => [
          p.product,
          formatInt(p.totalAccounts),
          formatMWK(p.disbursedAmount).replace('MWK ', ''),
          formatCompactMWK(p.avgLoanSize).replace('MWK ', ''),
          p.avgInterestRate > 0 ? `${p.avgInterestRate.toFixed(1)}%` : '—',
          formatMWK(p.totalDemand).replace('MWK ', ''),
          formatMWK(p.totalCollected).replace('MWK ', ''),
          formatPct(p.collectionRatePct),
          formatMWK(p.debitOsExposure).replace('MWK ', ''),
          formatMWK(p.grossOverdue).replace('MWK ', ''),
        ]),
        [
          'Portfolio Total',
          formatInt(totals.totalAccounts),
          formatMWK(totals.disbursedAmount).replace('MWK ', ''),
          formatCompactMWK(totals.avgLoanSize).replace('MWK ', ''),
          `${totals.avgInterestRate.toFixed(1)}%`,
          formatMWK(totals.totalDemand).replace('MWK ', ''),
          formatMWK(totals.totalCollected).replace('MWK ', ''),
          formatPct(totals.collectionRatePct),
          formatMWK(totals.debitOsExposure).replace('MWK ', ''),
          formatMWK(totals.grossOverdue).replace('MWK ', ''),
        ],
      ],
      styles: { fontSize: 6.9, cellPadding: 1.7 },
      headStyles: { fontSize: 6.9 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
        8: { halign: 'right' },
        9: { halign: 'right' },
      },
      didParseCell: (hook) => {
        if (hook.section === 'body' && hook.row.index === data.products.length) {
          hook.cell.styles.fontStyle = 'bold';
          hook.cell.styles.fillColor = C_TOTAL_BG;
        }
      },
    });
  }

  // 3. Disbursement Trend
  if (config.sections.disbursementTrend && data.periods.length > 0) {
    const recent = [...data.periods].reverse().slice(0, 12);
    const selectedNote = data.selectedPeriod
      ? `Selected period: ${data.selectedPeriod.label} (${formatMWK(data.selectedPeriod.disbursed)})`
      : '';
    y = drawSectionHeading(
      doc,
      y,
      `3. Disbursement Trajectory (${config.granularity})`,
      `Most recent ${recent.length} active periods${selectedNote ? ` · ${selectedNote}` : ''}`
    );

    y = runStyledTable(doc, y, {
      head: [['Period', 'Loans', 'Gross Disbursed (MWK)', 'Net Disbursed (MWK)', 'Fees Retained (MWK)', 'Avg Loan Size']],
      body: recent.map((p) => [
        p.label,
        formatInt(p.accounts),
        formatMWK(p.disbursed),
        formatMWK(p.netDisbursed),
        formatMWK(p.fees),
        formatMWK(p.accounts > 0 ? p.disbursed / p.accounts : 0),
      ]),
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
      },
    });
  }

  // 4. Recovery & Collection Integrity
  if (config.sections.recoveryIntegrity) {
    y = drawSectionHeading(
      doc,
      y,
      '4. Recovery & Collection Position',
      'Advance Recovery and Arrears/Current collections are presented as sub-components of Total Coll (non-additive)'
    );

    y = runStyledTable(doc, y, {
      head: [['Portfolio Balance / Collection Metric', 'Accounts / Scope', 'Amount (MWK)', 'Ratio / Note']],
      body: [
        [
          'Total Demand Billed (Dem Arr + Dem Curr)',
          `${formatInt(totals.demandAccounts)} demand accounts`,
          formatMWK(totals.totalDemand),
          `Arrears: ${formatCompactMWK(totals.demArr)} · Curr: ${formatCompactMWK(totals.demCurr)}`,
        ],
        [
          'Total Collections Recovered (Total Coll)',
          `${formatInt(totals.demandAccounts)} demand accounts`,
          formatMWK(totals.totalCollected),
          `${formatPct(totals.collectionRatePct)} of Demand · ${formatPct(totals.recoveryToDisbursedPct)} of Disbursed`,
        ],
        [
          '  ↳ Advance / Prepayment Recovery (Component)',
          'Sub-component (non-additive)',
          formatMWK(totals.advRecovery),
          'Already included inside Total Coll',
        ],
        [
          'Active Debit O/S Exposure',
          `${formatInt(totals.activeDebitAccounts)} debit accounts`,
          formatMWK(totals.debitOsExposure),
          'Accounts with negative CBS O/S balance',
        ],
        [
          'Credit / Overpaid Account Balances',
          `${formatInt(totals.overpaidCreditAccounts)} credit accounts`,
          formatMWK(totals.creditOverpayment),
          'Accounts with positive CBS O/S balance',
        ],
        [
          'Net Portfolio O/S Balance',
          `${formatInt(totals.demandAccounts)} total demand accts`,
          formatMWK(totals.netOsDisplay),
          `${formatInt(totals.settledZeroAccounts)} settled zero-balance accounts`,
        ],
      ],
      columnStyles: {
        2: { halign: 'right' },
      },
      didParseCell: (hook) => {
        if (hook.section === 'body' && (hook.row.index === 1 || hook.row.index === 5)) {
          hook.cell.styles.fontStyle = 'bold';
        }
      },
    });
  }

  // 5. Branch & Officer Performance
  if (config.sections.branchAndOfficer) {
    y = drawSectionHeading(
      doc,
      y,
      '5. Branch & Relationship Manager Performance',
      'Branch totals attributed via officer mapping; selected-period disbursements reflect global period controls'
    );

    y = runStyledTable(doc, y, {
      head: [['Branch', 'Accts', 'Disbursed (MWK)', 'Avg Ticket', 'Total Demand', 'Collected', 'Coll %', 'Debit O/S', 'Gross O/D']],
      body: data.branches.map((b) => [
        b.branch,
        formatInt(b.totalAccounts),
        formatMWK(b.disbursedAmount).replace('MWK ', ''),
        formatCompactMWK(b.avgLoanSize).replace('MWK ', ''),
        formatMWK(b.totalDemand).replace('MWK ', ''),
        formatMWK(b.totalCollected).replace('MWK ', ''),
        formatPct(b.collectionRatePct),
        formatMWK(b.debitOsExposure).replace('MWK ', ''),
        formatMWK(b.grossOverdue).replace('MWK ', ''),
      ]),
      styles: { fontSize: 7.2, cellPadding: 1.8 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
        8: { halign: 'right' },
      },
    });

    if (data.officers.length > 0) {
      const periodHeader = data.selectedPeriod ? `Period (${data.selectedPeriod.label})` : 'Period Disb';
      y = runStyledTable(doc, y, {
        head: [['Rank', 'Officer', 'Branch', 'Accts', periodHeader, 'Snapshot Disbursed', 'Collected', 'Coll %', 'Debit O/S']],
        body: data.officers.map((o) => [
          `#${o.overallRank}${o.branchRank ? ` (${o.branch.slice(0, 3)} #${o.branchRank})` : ''}`,
          o.officer,
          o.branch,
          formatInt(o.totalAccounts),
          formatMWK(o.selectedPeriodDisbursed).replace('MWK ', ''),
          formatMWK(o.disbursedAmount).replace('MWK ', ''),
          formatMWK(o.totalCollected).replace('MWK ', ''),
          formatPct(o.collectionRatePct),
          formatMWK(o.debitOsExposure).replace('MWK ', ''),
        ]),
        styles: { fontSize: 7.1, cellPadding: 1.8 },
        columnStyles: {
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
          6: { halign: 'right' },
          7: { halign: 'right' },
          8: { halign: 'right' },
        },
      });
    }
  }

  // 6. Borrower Concentration (UCIC Masked)
  if (config.sections.borrowerConcentration) {
    y = drawSectionHeading(
      doc,
      y,
      '6. Borrower Concentration & Cross-Product Overlap',
      'All customer identifiers masked as UCIC values in accordance with reporting privacy policy'
    );

    if (data.borrowersTopByExposure.length > 0) {
      y = runStyledTable(doc, y, {
        head: [['Top Borrowers (Masked UCIC)', 'Branch', 'Products', 'Loans', 'Disbursed (MWK)', 'Debit O/S', 'Gross Overdue']],
        body: data.borrowersTopByExposure.map((b) => [
          b.ucicDisplay,
          b.primaryBranch,
          b.products.join(', '),
          formatInt(b.loanCount),
          formatMWK(b.disbursedAmount).replace('MWK ', ''),
          formatMWK(b.debitOsExposure).replace('MWK ', ''),
          formatMWK(b.grossOverdue).replace('MWK ', ''),
        ]),
        styles: { fontSize: 7.2, cellPadding: 1.8 },
        columnStyles: {
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
          6: { halign: 'right' },
        },
      });
    }

    y = runStyledTable(doc, y, {
      head: [['Cross-Product UCIC Overlap Matrix', ...PRODUCT_ORDER]],
      body: PRODUCT_ORDER.map((rowProd) => [
        rowProd,
        ...PRODUCT_ORDER.map((colProd) => formatInt(data.crossProductMatrix[rowProd]?.[colProd] || 0)),
      ]),
      styles: { fontSize: 7.3, cellPadding: 2 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
    });
  }

  // 7. Portfolio Risk, Reconciliation & Audit Notes
  if (config.sections.riskAndReconciliation) {
    y = drawSectionHeading(
      doc,
      y,
      '7. Portfolio Risk, Account Reconciliation & Audit Notes',
      'Cross-report matching between Disbursement and Loan Demand Collection extracts'
    );

    // PAR Methodology Callout Box
    const parNotice =
      'PAR & Ageing Scope Notice: The supplied Loan Demand Collection Report is an exposure and demand/overdue schedule without dated DPD ageing buckets or individual repayment dates. Accurate PAR-30 / PAR-60 / PAR-90 ageing cannot be derived without a dated ageing schedule.';
    const parLines = doc.splitTextToSize(parNotice, CONTENT_W - 8);
    const parBoxH = parLines.length * 3.8 + 6;
    y = ensureSpace(doc, y, parBoxH + 4);
    doc.setFillColor(...C_AMBER_BG);
    doc.setDrawColor(...C_AMBER_BORDER);
    doc.roundedRect(MARGIN, y, CONTENT_W, parBoxH, 1.2, 1.2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(120, 53, 15);
    doc.text(parLines, MARGIN + 4, y + 4.8);
    y += parBoxH + 4.5;

    y = runStyledTable(doc, y, {
      head: [['Product', 'Matched Accts', 'Disbursed Only', 'Demand Only', 'Overdue Accts', 'Gross Overdue (MWK)', 'O/D % Demand']],
      body: data.products.map((p) => [
        p.product,
        formatInt(p.matchedAccounts),
        formatInt(p.disbursedOnlyAccounts),
        formatInt(p.demandOnlyAccounts),
        formatInt(p.overdueAccounts),
        formatMWK(p.grossOverdue),
        formatPct(p.overdueRateOfDemandPct),
      ]),
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
      },
    });

    if (data.warnings.length > 0) {
      y = runStyledTable(doc, y, {
        head: [['Severity', 'Audit / Data-Quality Finding', 'Details']],
        body: data.warnings.map((w) => [w.severity.toUpperCase(), w.title, w.detail]),
        styles: { fontSize: 7.2, cellPadding: 1.9 },
        columnStyles: {
          0: { cellWidth: 20, fontStyle: 'bold' },
          1: { cellWidth: 50, fontStyle: 'bold' },
        },
      });
    }
  }

  addRunningHeadersAndFooters(doc, config);

  const dateSuffix = new Date().toISOString().slice(0, 10);
  const fileName = `Kingdom_First_Capital_Portfolio_Report_${dateSuffix}.pdf`;
  doc.save(fileName);
  return fileName;
}
