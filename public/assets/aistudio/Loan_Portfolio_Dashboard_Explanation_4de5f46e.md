# Loan Portfolio Dashboard — Guide

## Overview

The Loan Portfolio Dashboard is a standalone management report that presents loan portfolio performance through summary cards, charts, and tables. It opens with an embedded reporting snapshot; users can also upload current Excel reports to recalculate the dashboard in the browser.

It opens directly in a web browser and does not require a server or an internet connection.

## How to use the dashboard

1. Open `Loan_Portfolio_Dashboard.html` in a browser.
2. Select **Upload workbooks** and choose the loan account report(s) and, when available, the NPA report. Multiple `.xlsx` or legacy `.xls` files can be selected together.
3. If a loan file has no product column and its filename or sheet name does not identify the product, choose the product for that sheet when prompted.
4. Review the load summary and any data-quality warnings, then use the left navigation menu to explore the pages.
5. Use the product and branch selectors to filter pages, and the Daily / Weekly / Monthly / Quarterly / Yearly controls and period selector to review disbursement trends.

Uploaded workbook data is processed locally in the browser and is not sent to a server. The uploaded records remain in memory for the current page session; only officer-to-branch preferences are saved in the browser.

The embedded snapshot is not live. To refresh it, upload newer workbooks. A successfully loaded upload replaces the currently loaded data.

## Dashboard pages

### Executive Overview

Provides the overall portfolio position, including:

- Disbursed amount
- Principal recovered
- Outstanding balance
- Number of loan accounts
- Unique borrowers
- Repeat borrowers
- NPA report accounts
- NPA report exposure
- Reported overdue amounts
- Outstanding and recovered amounts by product
- Loan portfolio mix

### Disbursement Performance

Shows how lending activity is distributed and how it changes over time, including:

- Total disbursement
- Number of loan accounts
- Average loan size
- Highest-disbursement product
- Monthly disbursement trend
- Daily, weekly, monthly, quarterly, and yearly disbursement trends
- Disbursement by product

### Recovery Performance

Shows repayment performance and principal recovery, including:

- Recovered principal
- Outstanding balance
- Recovery divided by disbursement
- Reported overdue amount
- Recovery performance by product

The component principal recovery fields are not added to the total principal recovery figure. This prevents the same recovery amount from being counted more than once.

### Borrower Analysis

Provides customer concentration and borrowing behavior, including:

- Unique borrowers
- Borrowers with two or more loans
- Borrowers with three or more loans
- Borrowers using more than one product
- Top 10 borrowers by loan frequency
- Top 10 borrowers by outstanding exposure
- Cross-product borrowing matrix

Borrower references are masked as UCIC values in the dashboard.

### Portfolio Risk

Highlights reported non-performance exposure and overdue amounts, including:

- NPA report accounts
- NPA report exposure
- Reported overdue amount
- Matched loan accounts
- Report-only accounts and loans not listed in the report
- Account reconciliation by product
- Non-performance exposure by product
- Reported overdue amount by product

The supplied NPA report is an exposure/demand report, not a dated ageing schedule. It cannot be used to calculate accurate Portfolio-at-Risk (PAR) or exact repayment duration without ageing and repayment-date data.

### Product Comparison

Compares loan products using:

- Number of accounts
- Disbursed amount
- Recovered principal
- Outstanding balance
- Average loan size
- Recovery percentage

The products included are Staff Loan, Payroll Loan, Business Loan, and Individual / Group Loan.

### Branch Comparison

Compares attributed Blantyre and Lilongwe loan accounts by disbursement, account count, average loan size, recovery, and outstanding balance. It also shows an **Unassigned** row so incomplete officer attribution is visible. If a branch is selected in the top filter, the comparison shows that branch only.

### Officer Performance

Shows attributed officer accounts, disbursements, average loan size, product mix, recovery, outstanding balances, branch and overall ranking, and a time trend. The selected-period disbursement follows the global period controls. Recovery and outstanding balances remain snapshot totals because the loan export does not contain dated repayment transactions.

## Calculation summary

- **Disbursed amount** = sum of the absolute value of each loan row's disbursed amount.
- **Sanctioned amount** = sum of the loan rows' sanction amounts as supplied; it is displayed as a note under Disbursed when the column is present.
- **Outstanding balance** = sum of the absolute value of each loan row's closing balance. This is separate from exposure in the NPA report.
- **Principal recovered** = sum of the loan rows' Total Principal Recovered Amount values as supplied (signed values are not converted to absolute values). Component recovery columns are not added.
- **NPA exposure / reported overdue** = sum of the absolute values of the NPA report's O/S Balance / Total O/D entries respectively.
- **Average loan size** = disbursed amount divided by the number of loan rows in scope.
- **Recovery ratio** = principal recovered divided by disbursed amount, displayed as a percentage. A zero disbursed total displays as 0%.
- **Product recovery ratio** = a product's principal recovered divided by that product's disbursed amount.
- **Top product** = product with the largest disbursed amount.
- **Unique borrower** = one group per UCIC. When UCIC is blank, that loan is grouped under its account number instead; missing UCICs can therefore make the borrower count higher than the true customer count.
- **Repeat borrower** = borrower group with at least two loan rows; **3+** and **5+** counts use the same grouping and thresholds.
- **Cross-product borrower** = borrower group with loans in more than one distinct product.
- **Period disbursement** = sum of absolute disbursement values for loan rows with a usable disbursement date in that period. Period change = current-period amount minus previous-period amount; the percentage change is that difference divided by the previous-period amount. When the previous amount is zero, no percentage is shown.
- **Daily periods** use calendar dates; **weekly periods** use ISO weeks (Monday through Sunday); **monthly** uses calendar months; **quarterly** uses calendar quarters; and **yearly** uses calendar years.
- **Previous period** means the immediately preceding calendar day, ISO week, month, quarter, or year—not the prior populated period. Recovery and risk totals are not split by period because the loan export has no dated repayment transactions.
- **Account reconciliation** compares distinct normalized account numbers in the loan and NPA report datasets. Normalization ignores case, spaces, and punctuation. Report-only records are not automatically treated as NPA classifications.

### What each displayed calculation represents

| Display | Calculation / interpretation |
| --- | --- |
| Executive Overview: Disbursed, Principal Recovered, Outstanding | Portfolio totals using the loan rows in scope and the sign handling described above. The sanctioned amount appears as a note under Disbursed when supplied. |
| Loan Accounts | Number of loaded loan rows, not distinct account numbers. |
| Unique Borrowers / Repeat Borrowers | UCIC groups, with account-number fallback for rows lacking UCIC. Repeat means 2 or more loan rows; the note also shows the 3+ count. |
| NPA Report Accounts | Number of NPA report rows, not distinct matched loan accounts. Exposure and overdue are independently totaled from the NPA report. |
| Average Loan Size | Disbursed total divided by loan-row count; zero when there are no loan rows. |
| Top Product / product charts | Product with the largest disbursed total; bar length is each product's value divided by the largest value in that chart. |
| Recovery Performance | Recovered principal divided by disbursement for the overall percentage; the product chart shows recovered principal amounts, while Product Comparison shows each product's recovery percentage. |
| Top borrower tables | Top 10 UCIC groups by loan-row count or summed absolute closing balance. These rankings are based on the rows in scope. The exposure table's Overdue column uses the loan export's overdue field when provided; the portfolio Reported Overdue KPI uses the separate NPA report. |
| Cross-Product matrix | For each of the top 10 borrower groups with multiple products, the number of loan rows in each product and their summed absolute closing balance. |
| Risk reconciliation | Matched, report-only, and loan-only counts are distinct normalized account IDs. Report entries and reported amounts remain row-based and can include duplicate account IDs. |
| Branch Comparison | For each attributed branch, disbursement, recovered principal, and absolute closing balance are summed across its loan rows; average loan is branch disbursement divided by its loan-row count. Unassigned is reported separately. |
| Officer Performance | Attributed loan rows only. Branch and overall ranks sort officers by total disbursed amount (descending); account count and average use loan rows; recovery is summed as supplied; outstanding is summed by absolute value. Selected-period disbursement uses the date controls. |
| Officer disbursement trend | Absolute disbursement summed by officer and date period, showing up to the latest 12 periods with usable dates. |
| Number formatting | Amounts of at least 1,000,000 are abbreviated to 2 decimal places in millions (M); amounts of at least 1,000 to 1 decimal place in thousands (K); smaller amounts are shown as whole numbers. Percentages are rounded to 1 decimal place. |

### Filters and period controls

- The **Product** and **Branch** filters recalculate portfolio cards, product/borrower/risk tables and charts, and branch totals from the selected rows. They do not change the imported source data.
- The **Branch** filter includes only records attributed to Blantyre or Lilongwe. Loan rows with no reliable officer-to-branch mapping are Unassigned; they remain in totals when Branch is All but are omitted when a named branch is selected. Unmatched NPA rows also remain Unassigned and are omitted from named-branch risk views.
- The **Daily / Weekly / Monthly / Quarterly / Yearly** buttons and period selector affect disbursement trend and selected-period comparisons, not the snapshot portfolio totals. The period selector defaults to the latest available period after filtering.
- Officer totals and rankings use the selected product filter but rank across all branches; the branch filter limits which ranked officers are displayed. Selected-period officer amounts and trends use the selected product and branch rows.
- Charts use horizontal bars, not a donut/pie chart. Each bar is scaled relative to the largest value in its own chart; its displayed label is the amount or percentage.

## Data scope and interpretation

- The main loan portfolio and NPA report are separate datasets.
- Loan closing balances and NPA report exposure are separate measures.
- Reported overdue amounts come from the NPA report.
- The dashboard should not be treated as real-time management information.
- UCIC values are masked references rather than full customer identifiers.
- The HTML file contains an embedded summary snapshot rather than a live data connection.
- Branch and officer results depend on the presence and quality of Relationship Manager values.
- Where a loan row has no officer, the dashboard may inherit one from an NPA row that matches its account number. Unmatched or conflicting records remain Unassigned and are shown in warnings.
- Unmatched NPA entries remain Unassigned even when their report contains a Relationship Manager; only matched accounts contribute to branch-specific risk views.
- Matching uses account numbers, not borrower names. The current report format does not provide complete officer attribution, so branch and officer totals can be partial.
- NPA reports without a Relationship Manager column cannot provide NPA-based branch attribution.
- The default branch assignments are Lackson and Elson to Lilongwe; Fred, Grey, Charles, and Thomas to Blantyre. Names are matched by first name, so similarly named officers should be reviewed in Settings. Grey remains available in Settings even when absent from the uploaded period.

## Technical overview

The delivered dashboard is one HTML file containing its data snapshot, styles, JavaScript, and Excel parsing library. Source files are also kept alongside it for optional rebuilds and maintenance.

### Main files

- `Loan_Portfolio_Dashboard.html`: Standalone output containing styles, page structure, embedded summary data, charts, tables, and browser-side behavior.
- `build_dashboard.ps1`: Optional generator for the embedded default snapshot.
- `dashboard_app.js`: Browser-side upload, validation, aggregation, branch, period, and officer logic embedded into the HTML during a build.
- `xlsx.full.min.js`: Bundled SheetJS Community Edition 0.20.3 library used for local `.xlsx` and `.xls` parsing.
- `SHEETJS-LICENSE.txt`: Apache License 2.0 for the bundled SheetJS library.

### Technology

- HTML provides the page structure.
- CSS provides layout, card styling, navigation, tables, and responsive behavior.
- JavaScript provides navigation, workbook validation, KPI calculations, matching, chart rendering, filtering, and table population.
- SheetJS parses the selected workbook files in-browser. No external script or web server is required at runtime.
- PowerShell can embed an optional default summary snapshot and the runtime files into the standalone HTML.
- Charts use HTML elements and CSS bars.

## Data preparation

The optional build script loads consolidated source CSV files:

- Consolidated loan accounts
- Borrower summary
- Repeat borrower analysis
- Non-performance report accounts

It converts blank and non-numeric values to zero for totals, then calculates the embedded default portfolio, product, borrower, and risk summaries. It does not run when users upload workbooks through the browser.

For signed source balances, disbursement and outstanding totals use absolute values.

The script performs these principal preparation tasks:

1. Calculates portfolio-level disbursement, recovery, outstanding, overdue, account, and borrower totals.
2. Builds product-level account, disbursement, recovery, outstanding, and average-loan summaries.
3. Aggregates disbursement activity by year and month.
4. Summarizes NPA exposure and overdue amounts by product.
5. Masks borrower identifiers and selects the top 10 borrowers by loan frequency.
6. Identifies the top 10 borrowers by outstanding exposure.
7. Identifies cross-product borrowers and builds their product matrix.
8. Converts the consolidated summaries to JSON.
9. Embeds the JSON and dashboard code into a standalone HTML file.

## Browser behavior

Uploaded workbooks are parsed from their first matching loan-account or NPA table. Header names are normalized through one central column mapping so spacing, punctuation, and known source spelling variations are handled consistently. Required loan columns include account number, disbursed amount, total principal recovered, and closing balance. Required NPA columns include account details/account number, O/S balance, and total overdue.

The browser-side code:

- Scans the first 25 rows of each sheet to find a loan or NPA header. Loan sheets require Account Number, Disbursed Amt. Bal., and Closing Balance; NPA sheets require Account Details / Account Number, O/S Balance, and Total O/D. Total Principal Recovered Amount is read when present; a missing column is treated as zero.
- Reads all selected workbook sheets locally and reports missing required columns clearly. Non-empty rows with an account ID that fails validation are skipped: valid IDs are at least six characters, start with a letter or digit, contain only letters/digits/underscores/hyphens, and include a digit. Blank/non-numeric amounts are treated as zero, and parenthesized numeric values are read as negative.
- Derives a loan product from a product column, filename, sheet name, or workbook Chart of Account / GL section; if none is available, it asks the user to assign one product per sheet.
- Parses dates only in recognized Excel date, ISO-like, or day/month/year formats. Rows with unrecognized or missing dates still contribute to portfolio totals but not to trend periods.
- Recalculates portfolio, product, borrower, and risk totals after upload.
- Matches NPA report rows to loan accounts by normalized account number and uses matched officer assignments where the loan row has no officer.
- Reconciles distinct account numbers across loan and NPA reports and reports unmatched entries separately.
- Leaves missing, unknown, unmatched, or conflicting officer attribution as Unassigned and displays warnings rather than dropping it silently.
- Formats large values as millions (`M`) or thousands (`K`) where appropriate.

Navigation works locally by adding and removing an active CSS class. Only the selected page section is displayed.

## File structure

The HTML file is organized into:

- `<head>`: Metadata and CSS styles.
- `<aside>`: Dashboard branding and navigation.
- `<main>`: Top bar and eight dashboard sections.
- `<script>`: Embedded default data, SheetJS, and browser-side rendering logic.

## Updating the dashboard

For normal reporting, upload the current loan and NPA workbooks in the dashboard. No build step is needed.

The optional `build_dashboard.ps1` is for regenerating the embedded default snapshot or packaging source changes into the standalone HTML. It reads consolidated CSV files from the configured data directory.

PowerShell can run the script with:

```powershell
.\build_dashboard.ps1
```

## Validation checks

Before distribution, confirm:

- Source CSV files are complete and use the expected column names.
- Disbursement and recovery values reconcile to source totals.
- Product classifications are correct.
- Outstanding balances are not accidentally combined with NPA exposure.
- Recovered principal is not counted twice.
- Borrower references remain masked.
- The expected reporting period is shown in the snapshot.
- The correct product is assigned to every sheet without a product column.
- Branch settings are correct and unassigned records have been reviewed.
- Workbook rows skipped for missing account numbers are understood.
- All navigation pages render correctly.
- Large values and chart lengths display clearly.

## Known reporting limitation

The dashboard cannot calculate PAR or exact repayment duration from the supplied NPA report because that report does not contain a dated ageing schedule or sufficient repayment-date history.
