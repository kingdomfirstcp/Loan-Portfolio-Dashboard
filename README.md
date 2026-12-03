# Loan Portfolio Dashboard

An executive loan portfolio management and financial reporting web application. It opens with no portfolio data loaded. Managers can upload `.csv`, `.xlsx`, or `.xls` Disbursement, Loan Demand Collection, Loan Account, and NPA reports directly in the browser—with zero server uploads required. Uploaded report data is saved in that browser's local cache for later sessions and can be removed with **Clear & Refresh**.

## Key Capabilities

- **Browser-Local Ingestion & Reconciliation**: Parses CBS Disbursement and Loan Demand Collection extracts (as well as legacy Excel loan/NPA workbooks) locally in memory, reconciling accounts across reports into *Matched*, *Disbursed Only*, and *Demand Only* states while flagging missing officers, unlinked Customer IDs, and blank sanction records in an Audit drawer.
- **Global Filtering & Time Controls**: Filter across all views by **Product** (`Business Loan`, `Payroll Loan`, `Individual / Group Loan`, `Staff Loan`), **Branch** (`Blantyre`, `Lilongwe`, `Unassigned`), and **Period Granularity** (`Daily`, `Weekly`, `Monthly`, `Quarterly`, `Yearly`) with interactive period selection.
- **Eight Management Views**:
  1. **Executive Overview** — Portfolio-wide KPIs, disbursement trajectory, demand-versus-collection mix, and product totals.
  2. **Disbursement Performance** — Gross vs. net disbursement economics, upfront fee and deduction breakdowns (Administration, Processing, Insurance, CRB, and tax fees), interest/tenure averages, and period-over-period variance.
  3. **Recovery & Collections** — Billed demand, verified collections, collection efficiency, active debit versus overpaid credit O/S balances, and non-additive advance recovery reporting.
  4. **Borrower Analysis** — Repeat-borrowing metrics, Top 10 borrowers by loan frequency and exposure, cross-product overlap matrix, and borrower gender/client-type mix with identifiers masked as UCIC references.
  5. **Portfolio Risk & Reconciliation** — Overdue exposure tracking, product-level reconciliation summary, searchable account explorer, and explicit PAR/ageing scope disclosures.
  6. **Product Comparison** — Side-by-side matrix of volume, pricing, tenure, collection efficiency, and overdue burden.
  7. **Branch Comparison** — Blantyre, Lilongwe, and Unassigned branch rollups derived from officer attribution.
  8. **Officer Performance** — Overall and branch rankings, period-responsive disbursement figures, product mix, and recent disbursement trends.
- **Configurable Branch Attribution**: Map Relationship Managers to Blantyre, Lilongwe, or Unassigned in-app, persisted locally in `localStorage`.
- **Styled PDF & CSV Exports**: Generate multi-page A4 executive PDF management reports (with customizable title, recipient, commentary, selectable sections, KPI cards, charts, and tables) as well as per-view CSV exports.

## Data Integrity & Privacy Safeguards

- **100% Client-Side Processing**: Uploaded CSV and Excel files stay in browser memory and are never transmitted to an external server.
- **UCIC Privacy Masking**: Borrower-level views and exports mask customer identities using UCIC references.
- **No Double-Counting**: Component recovery fields (such as Advance Recovery, Arrears Collections, and Current Collections) are displayed strictly as sub-components rather than added onto Total Collections.
- **Honest PAR Reporting**: Clearly distinguishes exposure/demand overdue totals from dated DPD ageing schedules so PAR metrics are never overstated.
