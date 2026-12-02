$ErrorActionPreference = 'Stop'
$workspace = 'C:\Users\kawon\OneDrive\Desktop\Dashboard'
$dataDir = 'C:\Users\kawon\.copilot\session-state\7e55dc88-aeb4-43fb-b1a0-43eafa9841b0\files'

# Load the previously inspected and consolidated source tables used by the dashboard.
$loans = Import-Csv "$dataDir\consolidated_loan_accounts.csv"
$borrowers = Import-Csv "$dataDir\borrower_summary.csv"
$repeatBorrowers = Import-Csv "$dataDir\repeat_borrower_analysis.csv"
$npa = Import-Csv "$dataDir\non_performance_report_accounts.csv"

# Convert CSV values to numbers; blanks and non-numeric entries count as zero in totals.
function Num([object]$value) {
    if ($null -eq $value -or [string]$value -eq '') { return 0.0 }
    try { return [double]([string]$value) } catch { return 0.0 }
}

function Currency($value) {
    $v = [double]$value
    if ([math]::Abs($v) -ge 1000000) { return ('{0:N2}M' -f ($v / 1000000)) }
    if ([math]::Abs($v) -ge 1000) { return ('{0:N2}K' -f ($v / 1000)) }
    return ('{0:N0}' -f $v)
}

$sanctioned = ($loans | Measure-Object -Property 'Sanction Amount' -Sum).Sum
$disbursed = 0.0
$recovered = 0.0
$outstanding = 0.0
$overdue = 0.0
# Amounts in the source exports can be signed, so balances are totaled by magnitude.
foreach ($loan in $loans) {
    $disbursed += [math]::Abs((Num $loan.'Disbursed Amt. Bal.'))
    $recovered += Num $loan.'Total Principal Recovered Amount'
    $outstanding += [math]::Abs((Num $loan.'Closing Balance'))
    $overdue += [math]::Abs((Num $loan.'Overdue Amount'))
}

# Build product-level lending, recovery, balance, and average-loan summaries.
$productRows = foreach ($product in @('Staff Loan','Payroll Loan','Business Loan','Individual / Group Loan')) {
    $rows = @($loans | Where-Object { $_.LoanProduct -eq $product })
    $pDisbursed = 0.0
    $pRecovered = 0.0
    $pOutstanding = 0.0
    foreach ($row in $rows) {
        $pDisbursed += [math]::Abs((Num $row.'Disbursed Amt. Bal.'))
        $pRecovered += Num $row.'Total Principal Recovered Amount'
        $pOutstanding += [math]::Abs((Num $row.'Closing Balance'))
    }
    [pscustomobject]@{
        product = $product
        accounts = $rows.Count
        disbursed = $pDisbursed
        recovered = $pRecovered
        outstanding = $pOutstanding
        average = if ($rows.Count) { $pDisbursed / $rows.Count } else { 0 }
    }
}

# Aggregate disbursements by the year-month portion of each available disbursement date.
$monthly = @{}
foreach ($loan in $loans) {
    $dateText = [string]$loan.'Disbursement Date'
    if ($dateText -match '^(\d{4}-\d{2})') {
        $month = $Matches[1]
        if (-not $monthly.ContainsKey($month)) { $monthly[$month] = [pscustomobject]@{month=$month; accounts=0; amount=0.0} }
        $monthly[$month].accounts++
        $monthly[$month].amount += [math]::Abs((Num $loan.'Disbursed Amt. Bal.'))
    }
}
$monthlyRows = @($monthly.Values | Sort-Object month)

# Summarize the separate non-performance report; overdue is kept distinct from balance.
$npaByProduct = @{}
$npaOutstanding = 0.0
$npaOverdue = 0.0
foreach ($row in $npa) {
    $product = [string]$row.LoanProduct
    if (-not $product) { $product = 'Business Loan' }
    if (-not $npaByProduct.ContainsKey($product)) {
        $npaByProduct[$product] = [pscustomobject]@{product=$product; accounts=0; outstanding=0.0; overdue=0.0}
    }
    $npaByProduct[$product].accounts++
    $os = [math]::Abs((Num $row.'O/S Balance'))
    $od = [math]::Abs((Num $row.'Total O/D'))
    $npaByProduct[$product].outstanding += $os
    $npaByProduct[$product].overdue += $od
    $npaOutstanding += $os
    $npaOverdue += $od
}

# Match NPA report entries to loan accounts by account number for the snapshot.
$loanAccountKeys = @{}
foreach ($loan in $loans) {
    $accountKey = ([string]$loan.'Account Number').Trim().ToUpperInvariant()
    if ($accountKey) { $loanAccountKeys[$accountKey] = $true }
}
$npaAccountKeys = @{}
$matchedNpaAccountKeys = @{}
foreach ($row in $npa) {
    $accountKey = ([string]$row.'Account Details').Trim().ToUpperInvariant()
    if (-not $accountKey) { continue }
    $npaAccountKeys[$accountKey] = $true
    if ($loanAccountKeys.ContainsKey($accountKey)) { $matchedNpaAccountKeys[$accountKey] = $true }
}
$npaMatched = $matchedNpaAccountKeys.Count
$npaUnmatched = $npaAccountKeys.Count - $npaMatched
$loanNotInNpa = @($loanAccountKeys.Keys | Where-Object { -not $npaAccountKeys.ContainsKey($_) }).Count

# Reconcile unique account numbers by product without treating report rows as NPA classifications.
$reconciliationRows = foreach ($product in @('Staff Loan','Payroll Loan','Business Loan','Individual / Group Loan')) {
    $loanProductRows = @($loans | Where-Object { $_.LoanProduct -eq $product })
    $npaProductRows = @($npa | Where-Object { $_.LoanProduct -eq $product })
    $loanKeys = @{}
    $reportKeys = @{}
    foreach ($row in $loanProductRows) {
        $key = ([string]$row.'Account Number').Trim().ToUpperInvariant()
        if ($key) { $loanKeys[$key] = $true }
    }
    foreach ($row in $npaProductRows) {
        $key = ([string]$row.'Account Details').Trim().ToUpperInvariant()
        if ($key) { $reportKeys[$key] = $true }
    }
    $matchedCount = @($loanKeys.Keys | Where-Object { $reportKeys.ContainsKey($_) }).Count
    $reportOnlyCount = @($reportKeys.Keys | Where-Object { -not $loanKeys.ContainsKey($_) }).Count
    $loanOnlyCount = @($loanKeys.Keys | Where-Object { -not $reportKeys.ContainsKey($_) }).Count
    $npaAmount = 0.0
    $npaOverdueAmount = 0.0
    foreach ($row in $npaProductRows) {
        $npaAmount += [math]::Abs((Num $row.'O/S Balance'))
        $npaOverdueAmount += [math]::Abs((Num $row.'Total O/D'))
    }
    [pscustomobject]@{
        product = $product
        loanAccounts = $loanKeys.Count
        reportEntries = $npaProductRows.Count
        matchedAccounts = $matchedCount
        reportOnly = $reportOnlyCount
        loanOnly = $loanOnlyCount
        reportOutstanding = $npaAmount
        reportOverdue = $npaOverdueAmount
    }
}
$reconciliationRows += [pscustomobject]@{
    product = 'All products'
    loanAccounts = $loanAccountKeys.Count
    reportEntries = $npa.Count
    matchedAccounts = $npaMatched
    reportOnly = $npaUnmatched
    loanOnly = $loanNotInNpa
    reportOutstanding = $npaOutstanding
    reportOverdue = $npaOverdue
}

# Prepare masked borrower references for the dashboard's ranking tables.
$topBorrowers = @($borrowers |
    Sort-Object @{Expression={ [double]$_.LoanCount };Descending=$true} |
    Select-Object -First 10 |
    ForEach-Object {
        [pscustomobject]@{
            ref = 'UCIC ' + $_.UCIC
            accounts = [int]$_.LoanCount
            sanctioned = Num $_.SanctionedAmount
            outstanding = Num $_.OutstandingBalance
            products = $_.Products
        }
    })

$topExposure = @($borrowers |
    Sort-Object @{Expression={ [double]$_.OutstandingBalance };Descending=$true} |
    Select-Object -First 10 |
    ForEach-Object {
        [pscustomobject]@{
            ref = 'UCIC ' + $_.UCIC
            accounts = [int]$_.LoanCount
            outstanding = Num $_.OutstandingBalance
            overdue = Num $_.OverdueAmount
            products = $_.Products
        }
    })

$crossProduct = @($repeatBorrowers |
    Where-Object { [int]$_.ProductCount -gt 1 } |
    Sort-Object @{Expression={ [double]$_.LoanCount };Descending=$true} |
    Select-Object -First 10 |
    ForEach-Object {
        [pscustomobject]@{
            ref = 'UCIC ' + $_.UCIC
            staff = [int]$_.StaffLoans
            payroll = [int]$_.PayrollLoans
            business = [int]$_.BusinessLoans
            group = [int]$_.IndividualGroupLoans
            outstanding = Num $_.OutstandingBalance
        }
    })

# Collect all values consumed by the page into one compact JSON object.
$data = [pscustomobject]@{
    kpis = [pscustomobject]@{
        sanctioned = $sanctioned
        disbursed = $disbursed
        recovered = $recovered
        outstanding = $outstanding
        overdue = $overdue
        accounts = $loans.Count
        borrowers = $borrowers.Count
        repeat2 = @($repeatBorrowers | Where-Object { [int]$_.LoanCount -ge 2 }).Count
        repeat3 = @($repeatBorrowers | Where-Object { [int]$_.LoanCount -ge 3 }).Count
        repeat5 = @($repeatBorrowers | Where-Object { [int]$_.LoanCount -ge 5 }).Count
        crossProduct = @($repeatBorrowers | Where-Object { [int]$_.ProductCount -gt 1 }).Count
        npaAccounts = $npa.Count
        npaOutstanding = $npaOutstanding
        npaOverdue = $npaOverdue
        npaMatched = $npaMatched
        npaUnmatched = $npaUnmatched
        loanNotInNpa = $loanNotInNpa
    }
    products = @($productRows)
    monthly = $monthlyRows
    npaProducts = @($npaByProduct.Values)
    reconciliation = @($reconciliationRows)
    topBorrowers = $topBorrowers
    topExposure = $topExposure
    crossProduct = $crossProduct
}

$json = $data | ConvertTo-Json -Depth 8 -Compress

# The HTML, styles, and browser-side rendering are bundled into one offline page.
$html = @'
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kingdom First Capital | Loan Portfolio Dashboard</title>
<style>
:root{--navy:#17324d;--blue:#1f5a7a;--teal:#17a2a4;--gold:#d8a84e;--ink:#1e2b3a;--muted:#6d7b8a;--bg:#eef3f7;--card:#fff;--line:#dce5ec}
*{box-sizing:border-box} body{margin:0;font-family:"Segoe UI",Arial,sans-serif;color:var(--ink);background:var(--bg)}
.shell{display:grid;grid-template-columns:230px 1fr;min-height:100vh}
.sidebar{background:linear-gradient(180deg,#17324d 0%,#10293f 100%);color:white;padding:24px 16px}
.brand{font-size:18px;font-weight:700;line-height:1.25;margin-bottom:28px}.brand span{display:block;color:#b9cedc;font-size:11px;margin-top:6px;text-transform:uppercase;letter-spacing:1.2px}
.nav button{width:100%;border:0;background:transparent;color:#d7e3ec;text-align:left;padding:11px 12px;border-radius:6px;margin:3px 0;font-size:13px;cursor:pointer}
.nav button.active{background:#2d5d78;color:white;border-left:3px solid var(--gold)}
.privacy{position:absolute;bottom:24px;width:198px;font-size:11px;color:#aabcca;line-height:1.5}
.main{padding:22px 26px 36px}.topbar{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin-bottom:18px}
h1{margin:0;font-size:23px}.subtitle{color:var(--muted);font-size:12px;margin-top:5px}
.updated{background:white;border:1px solid var(--line);border-radius:6px;padding:8px 10px;font-size:11px;color:var(--muted)}
.toolbar{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:7px}.toolbar label{font-size:11px;color:var(--muted)}
select,.button{border:1px solid var(--line);background:#fff;border-radius:5px;padding:7px 9px;color:var(--ink);font:inherit;font-size:12px}
.button{cursor:pointer}.button.primary{background:var(--blue);border-color:var(--blue);color:#fff}.button.active{background:#e8f2f5;border-color:var(--teal);color:var(--blue)}
.period-controls{display:flex;gap:3px}.period-controls .button{padding:7px}
.page{display:none}.page.active{display:block}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:14px}.kpis.secondary{grid-template-columns:repeat(4,1fr)}
.card{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:14px;box-shadow:0 2px 8px rgba(24,50,77,.04)}
.kpi{min-height:92px}.kpi .label{color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.5px}.kpi .value{font-size:24px;font-weight:700;margin:7px 0 3px}.kpi .note{font-size:11px;color:var(--muted)}
.grid2{display:grid;grid-template-columns:1.15fr .85fr;gap:14px}.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.card h2{font-size:14px;margin:0 0 12px}.chart{width:100%;height:280px}.chart-sm{width:100%;height:220px}
table{width:100%;border-collapse:collapse;font-size:12px} th{text-align:left;color:var(--muted);font-size:10px;text-transform:uppercase;border-bottom:1px solid var(--line);padding:8px} td{border-bottom:1px solid #edf2f5;padding:9px 8px}
.bar-wrap{display:flex;align-items:center;gap:8px}.bar{height:8px;border-radius:5px;background:var(--teal)}
.tag{display:inline-block;border-radius:12px;background:#edf4f7;color:#2f5d76;padding:3px 8px;font-size:10px}
.callout{border-left:4px solid var(--gold);background:#fffaf0;padding:10px 12px;font-size:12px;color:#6d5d36;margin-top:12px}
.callout.error{border-color:#b42318;background:#fff2f0;color:#8a1c13}.callout ul{margin:0;padding-left:18px}.data-status{margin:0 0 14px}
.bar-row{display:grid;grid-template-columns:125px minmax(80px,1fr) 82px;align-items:center;gap:8px;margin:10px 0}
.bar-label,.bar-value{font-size:11px}.bar-value{text-align:right}.bar-track{height:18px;background:#edf2f5;border-radius:4px;overflow:hidden}.bar-fill{height:100%;border-radius:4px}
.overlay{position:fixed;inset:0;background:rgba(12,29,44,.45);z-index:10;display:flex;align-items:center;justify-content:center;padding:18px}
.overlay[hidden]{display:none}.dialog{width:min(650px,100%);max-height:85vh;overflow:auto;background:#fff;border-radius:8px;padding:18px;box-shadow:0 12px 40px rgba(0,0,0,.2)}
.dialog h2{margin-top:0}.settings-row,.assignment-row{display:grid;grid-template-columns:minmax(180px,1fr) 180px;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);font-size:12px}
.dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}.muted{color:var(--muted);font-size:11px}.table-wrap{overflow:auto}
.license{margin-top:24px;color:var(--muted);font-size:11px}.license pre{white-space:pre-wrap;max-height:300px;overflow:auto;background:#fff;padding:12px;border:1px solid var(--line);border-radius:6px}
.matrix td:not(:first-child),.matrix th:not(:first-child){text-align:center}
@media(max-width:1000px){.shell{grid-template-columns:190px 1fr}.topbar{display:block}.toolbar{justify-content:flex-start;margin-top:12px}.kpis{grid-template-columns:repeat(2,1fr)}.grid2,.grid3{grid-template-columns:1fr}}
@media(max-width:680px){.shell{display:block}.sidebar{position:relative}.nav{display:flex;overflow:auto}.nav button{white-space:nowrap;width:auto}.privacy{display:none}.main{padding:16px}.kpis,.kpis.secondary{grid-template-columns:1fr}}
</style>
</head>
<body>
<div class="shell">
<aside class="sidebar">
<div class="brand">KINGDOM FIRST CAPITAL<span>Loan Portfolio Management</span></div>
<nav class="nav">
<button class="active" data-page="overview">Executive Overview</button>
<button data-page="disbursement">Disbursement Performance</button>
<button data-page="recovery">Recovery Performance</button>
<button data-page="borrowers">Borrower Analysis</button>
<button data-page="risk">Portfolio Risk</button>
<button data-page="products">Product Comparison</button>
<button data-page="branches">Branch Comparison</button>
<button data-page="officers">Officer Performance</button>
</nav>
<div class="privacy">Confidential management information<br>Uploaded files stay in this browser.</div>
</aside>
<main class="main">
<div class="topbar">
<div><h1 id="title">Executive Overview</h1><div class="subtitle" id="updatedLabel">Embedded reporting snapshot</div></div>
<div class="toolbar">
<label for="productFilter">Product</label><select id="productFilter" disabled><option value="All">All products</option><option>Staff Loan</option><option>Payroll Loan</option><option>Business Loan</option><option>Individual / Group Loan</option><option>Unattributed</option></select>
<label for="branchFilter">Branch</label><select id="branchFilter" disabled><option>All</option><option>Blantyre</option><option>Lilongwe</option></select>
<div class="period-controls" aria-label="Trend period">
<button class="button" type="button" data-granularity="Daily" disabled>Daily</button>
<button class="button" type="button" data-granularity="Weekly" disabled>Weekly</button>
<button class="button active" type="button" data-granularity="Monthly" disabled>Monthly</button>
<button class="button" type="button" data-granularity="Quarterly" disabled>Quarterly</button>
<button class="button" type="button" data-granularity="Yearly" disabled>Yearly</button>
</div>
<select id="periodSelect" aria-label="Select period" disabled><option>Upload data to select a period</option></select>
<button class="button" type="button" id="settingsButton">Settings</button>
<button class="button primary" type="button" id="uploadButton">Upload workbooks</button>
<button class="button" type="button" id="refreshButton" title="Clear dashboard values and discard uploaded workbook data">Clear &amp; refresh</button>
<input id="workbookInput" type="file" accept=".xlsx,.xls" multiple hidden>
</div></div>
<div id="fileStatus" class="callout data-status" hidden></div>
<div id="warningPanel" class="callout" hidden></div>
<div id="periodSummary" class="grid3" style="margin-bottom:14px">
<div class="card kpi"><div class="label">Selected Period</div><div class="value" id="currentPeriodAmount">—</div><div class="note" id="currentPeriodNote"></div></div>
<div class="card kpi"><div class="label">Previous Period</div><div class="value" id="previousPeriodAmount">—</div><div class="note" id="previousPeriodNote"></div></div>
<div class="card kpi"><div class="label">Change in Disbursement</div><div class="value" id="periodChange">—</div><div class="note" id="periodChangeNote">Upload data to compare periods</div></div>
</div>

<section id="overview" class="page active">
<div class="kpis">
<div class="card kpi"><div class="label">Disbursed</div><div class="value" data-kpi="disbursed"></div><div class="note" id="sanctionedNote"></div></div>
<div class="card kpi"><div class="label">Principal Recovered</div><div class="value" data-kpi="recovered"></div><div class="note" id="recoveryNote"></div></div>
<div class="card kpi"><div class="label">Outstanding Balance</div><div class="value" data-kpi="outstanding"></div><div class="note">Loan account closing balances</div></div>
<div class="card kpi"><div class="label">Loan Accounts</div><div class="value" data-kpi="accounts"></div><div class="note" id="borrowerNote"></div></div>
</div>
<div class="kpis secondary">
<div class="card kpi"><div class="label">NPA Report Accounts</div><div class="value" data-kpi="npaAccounts"></div><div class="note">Non-performance report entries</div></div>
<div class="card kpi"><div class="label">NPA Report Exposure</div><div class="value" data-kpi="npaOutstanding"></div><div class="note">Outstanding / O/S balance</div></div>
<div class="card kpi"><div class="label">Reported Overdue</div><div class="value" data-kpi="npaOverdue"></div><div class="note">Separate from closing balance</div></div>
<div class="card kpi"><div class="label">Repeat Borrowers</div><div class="value" data-kpi="repeat2"></div><div class="note" id="repeatNote"></div></div>
</div>
<div class="grid2"><div class="card"><h2>Outstanding by Product</h2><div id="overviewProduct" class="chart"></div></div><div class="card"><h2>Loan Portfolio Mix</h2><div id="overviewDonut" class="chart"></div></div></div>
</section>

<section id="disbursement" class="page">
<div class="kpis">
<div class="card kpi"><div class="label">Total Disbursement</div><div class="value" data-kpi="disbursed"></div></div>
<div class="card kpi"><div class="label">Number of Accounts</div><div class="value" data-kpi="accounts"></div></div>
<div class="card kpi"><div class="label">Average Loan Size</div><div class="value" id="averageLoan"></div></div>
<div class="card kpi"><div class="label">Top Product</div><div class="value" id="topProduct"></div></div>
</div>
<div class="grid2"><div class="card"><h2 id="monthlyChartTitle">Monthly disbursement trend</h2><div id="monthlyChart" class="chart"></div></div><div class="card"><h2>Disbursement by Product</h2><div id="productBar" class="chart"></div></div></div>
</section>

<section id="recovery" class="page">
<div class="kpis">
<div class="card kpi"><div class="label">Recovered Principal</div><div class="value" data-kpi="recovered"></div></div>
<div class="card kpi"><div class="label">Loan Outstanding</div><div class="value" data-kpi="outstanding"></div></div>
<div class="card kpi"><div class="label">Recovery / Disbursed</div><div class="value" id="recoveryRatio"></div></div>
<div class="card kpi"><div class="label">Reported Overdue</div><div class="value" data-kpi="npaOverdue"></div></div>
</div>
<div class="card"><h2>Recovery Performance by Product</h2><div id="recoveryChart" class="chart"></div></div>
<div class="callout">Total Principal Recovered is used only once. Component principal recovery fields are not added to it, avoiding double-counting.</div>
</section>

<section id="borrowers" class="page">
<div class="kpis">
<div class="card kpi"><div class="label">Unique Borrowers</div><div class="value" data-kpi="borrowers"></div></div>
<div class="card kpi"><div class="label">Repeat: 2+ Loans</div><div class="value" data-kpi="repeat2"></div></div>
<div class="card kpi"><div class="label">Repeat: 3+ Loans</div><div class="value" data-kpi="repeat3"></div></div>
<div class="card kpi"><div class="label">Cross-Product</div><div class="value" data-kpi="crossProduct"></div></div>
</div>
<div class="grid2">
<div class="card"><h2>Top 10 by Loan Frequency</h2><table id="frequencyTable"></table></div>
<div class="card"><h2>Top 10 by Outstanding Exposure</h2><table id="exposureTable"></table></div>
</div>
<div class="card" style="margin-top:14px"><h2>Cross-Product Borrowing Matrix</h2><table id="crossTable" class="matrix"></table></div>
</section>

<section id="risk" class="page">
<div class="kpis">
<div class="card kpi"><div class="label">NPA Report Accounts</div><div class="value" data-kpi="npaAccounts"></div></div>
<div class="card kpi"><div class="label">NPA Report Exposure</div><div class="value" data-kpi="npaOutstanding"></div></div>
<div class="card kpi"><div class="label">Reported Overdue</div><div class="value" data-kpi="npaOverdue"></div></div>
<div class="card kpi"><div class="label">Matched Accounts</div><div class="value" data-kpi="npaMatched"></div></div>
<div class="card kpi"><div class="label">Report-Only Accounts</div><div class="value" data-kpi="npaUnmatched"></div><div class="note">Not found in loan account export</div></div>
<div class="card kpi"><div class="label">Loans Not in Report</div><div class="value" data-kpi="loanNotInNpa"></div><div class="note">Not listed in non-performance report</div></div>
</div>
<div class="grid2"><div class="card"><h2>Non-Performance Exposure by Product</h2><div id="npaProductChart" class="chart"></div></div><div class="card"><h2>Reported Overdue by Product</h2><div id="npaOverdueChart" class="chart"></div></div></div>
<div class="card" style="margin-top:14px"><h2>Loan and Report Account Reconciliation</h2><div class="table-wrap"><table id="reconciliationTable"></table></div><div class="muted">Matched and unmatched counts use distinct account numbers. Report entries are not confirmed NPA classifications.</div></div>
<div id="npaAttributionNote" class="callout" hidden></div>
<div class="callout">The supplied report is an exposure/demand report, not a dated ageing schedule. PAR and exact repayment duration cannot be calculated without ageing and repayment-date data.</div>
</section>

<section id="products" class="page">
<div class="card"><h2>Product Comparison</h2><table id="productTable"></table></div>
<div class="grid2" style="margin-top:14px"><div class="card"><h2>Disbursed Amount</h2><div id="compareDisbursed" class="chart-sm"></div></div><div class="card"><h2>Recovery Ratio</h2><div id="compareRecovery" class="chart-sm"></div></div></div>
</section>

<section id="branches" class="page">
<div class="card"><h2>Branch Comparison</h2><p class="muted">Branch figures use officer assignments. Loan accounts without a reliable officer match are not included in either branch.</p>
<div class="table-wrap"><table id="branchComparisonTable"></table></div></div>
</section>

<section id="officers" class="page">
<div class="card"><h2>Officer Performance</h2><p class="muted">Rankings use attributed loan accounts. The selected-period amount follows the Daily / Weekly / Monthly controls; recovery and outstanding are cumulative balances from the uploaded snapshot.</p>
<div class="table-wrap"><table id="officerTable"></table></div></div>
<div class="card" style="margin-top:14px"><h2>Disbursement Trend by Officer</h2><div class="table-wrap"><table id="officerTrendTable"></table></div></div>
</section>
</main></div>

<div id="settingsPanel" class="overlay" hidden>
<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="settingsTitle">
<h2 id="settingsTitle">Officer branch settings</h2>
<p class="muted">Assignments are saved only in this browser. Matching uses the first name in Relationship Manager; unmapped names remain Unassigned.</p>
<div id="settingsList"></div>
<div class="dialog-actions"><button class="button" type="button" id="closeSettings">Cancel</button><button class="button primary" type="button" id="saveSettings">Save settings</button></div>
</div></div>
<div id="productAssignmentPanel" class="overlay" hidden>
<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="productAssignmentTitle">
<h2 id="productAssignmentTitle">Identify loan products</h2>
<p class="muted">The uploaded loan sheet has no product column, and its filename or sheet name did not identify the product. Choose one product for each sheet.</p>
<div id="productAssignmentList"></div>
<div class="dialog-actions"><button class="button" type="button" id="cancelProducts">Cancel</button><button class="button primary" type="button" id="applyProducts">Continue</button></div>
</div></div>
<details class="license"><summary>Third-party software license</summary><p>Excel parsing uses SheetJS Community Edition 0.20.3.</p><pre>__SHEETJS_LICENSE__</pre></details>
<script>const DEFAULT_DATA=__DATA__;</script>
<script>/*__SHEETJS__*/</script>
<script>/*__APP__*/</script>
</body>
</html>
'@

# Insert current data and write the standalone dashboard file.
$html = $html.Replace('__DATA__', $json)
$sheetJsPath = Join-Path $workspace 'xlsx.full.min.js'
$appPath = Join-Path $workspace 'dashboard_app.js'
$licensePath = Join-Path $workspace 'SHEETJS-LICENSE.txt'
$html = $html.Replace('/*__SHEETJS__*/', [IO.File]::ReadAllText($sheetJsPath))
$html = $html.Replace('/*__APP__*/', [IO.File]::ReadAllText($appPath))
$licenseText = [System.Net.WebUtility]::HtmlEncode([IO.File]::ReadAllText($licensePath))
$html = $html.Replace('__SHEETJS_LICENSE__', $licenseText)
$output = Join-Path $workspace 'Loan_Portfolio_Dashboard.html'
[IO.File]::WriteAllText($output, $html, [Text.UTF8Encoding]::new($false))
Write-Output $output
