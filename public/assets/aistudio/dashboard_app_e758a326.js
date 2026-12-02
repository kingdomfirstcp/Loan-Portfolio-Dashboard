(function () {
  'use strict';

  var DEFAULT_BRANCHES = {
    lackson: 'Lilongwe',
    elson: 'Lilongwe',
    fred: 'Blantyre',
    grey: 'Blantyre',
    charles: 'Blantyre',
    thomas: 'Blantyre'
  };
  var BRANCH_STORAGE_KEY = 'kfc-dashboard-officer-branches-v1';
  var PRODUCTS = ['Staff Loan', 'Payroll Loan', 'Business Loan', 'Individual / Group Loan'];
  var dataSet = null;
  var branchMap = loadBranchMap();
  var branchFilter = 'All';
  var productFilter = 'All';
  var granularity = 'Monthly';
  var selectedPeriod = '';
  var dashboardCleared = false;

  function text(value) {
    return value == null ? '' : String(value).trim();
  }

  function number(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    var cleaned = text(value).replace(/[,\s]/g, '').replace(/[()]/g, function (match) {
      return match === '(' ? '-' : '';
    });
    var parsed = Number(cleaned);
    return isFinite(parsed) ? parsed : 0;
  }

  function amount(value) {
    var n = number(value);
    var abs = Math.abs(n);
    if (abs >= 1000000) return (n / 1000000).toFixed(2) + 'M';
    if (abs >= 1000) return (n / 1000).toFixed(1) + 'K';
    return n.toLocaleString();
  }

  function integer(value) {
    return Math.round(number(value)).toLocaleString();
  }

  function normalized(value) {
    return text(value).toLocaleLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function officerKey(value) {
    var name = text(value).toLocaleLowerCase();
    return name ? name.split(/\s+/)[0] : '';
  }

  function loadBranchMap() {
    var saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(BRANCH_STORAGE_KEY) || 'null');
    } catch (error) {
      showMessage('Branch settings could not be read from this browser. You can still set them for this session.', true);
    }
    return Object.assign({}, DEFAULT_BRANCHES, saved && typeof saved === 'object' ? saved : {});
  }

  function saveBranchMap() {
    try {
      localStorage.setItem(BRANCH_STORAGE_KEY, JSON.stringify(branchMap));
    } catch (error) {
      showMessage('Branch settings could not be saved in this browser. They will apply until this page is closed.', true);
    }
  }

  function showMessage(message, isError) {
    var status = document.getElementById('fileStatus');
    if (!status) return;
    status.hidden = false;
    status.className = isError ? 'callout error' : 'callout';
    status.textContent = message;
  }

  function setStatusSummary(summary) {
    var status = document.getElementById('fileStatus');
    if (!status) return;
    status.hidden = false;
    status.className = 'callout';
    status.textContent = summary;
  }

  function addOption(select, value, label) {
    var option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.appendChild(option);
  }

  function findHeaderIndex(rows, kind) {
    var end = Math.min(rows.length, 25);
    for (var i = 0; i < end; i++) {
      var headers = (rows[i] || []).map(normalized);
      var has = function (names) { return names.some(function (name) { return headers.indexOf(name) >= 0; }); };
      if (kind === 'loan' &&
          has(['accountnumber']) &&
          has(['disbursedamtbal', 'disbursedamount']) &&
          has(['closingbalance'])) return i;
      if (kind === 'npa' &&
          has(['accountdetails', 'accountnumber']) &&
          has(['osbalance', 'outstandingbalance']) &&
          has(['totalod', 'totaloverdue'])) return i;
    }
    return -1;
  }

  function identifySheet(rows) {
    var loanHeader = findHeaderIndex(rows, 'loan');
    var npaHeader = findHeaderIndex(rows, 'npa');
    if (loanHeader >= 0) return { kind: 'loan', headerIndex: loanHeader };
    if (npaHeader >= 0) return { kind: 'npa', headerIndex: npaHeader };
    return null;
  }

  function findColumn(headers, candidates) {
    var normalizedHeaders = headers.map(normalized);
    for (var i = 0; i < candidates.length; i++) {
      var index = normalizedHeaders.indexOf(candidates[i]);
      if (index >= 0) return index;
    }
    return -1;
  }

  function readColumns(headers, kind) {
    var mapping = {
      accountNumber: findColumn(headers, kind === 'loan' ? ['accountnumber'] : ['accountdetails', 'accountnumber']),
      ucic: findColumn(headers, ['ucic']),
      product: findColumn(headers, ['loanproduct', 'product', 'productname']),
      sanctioned: findColumn(headers, ['sanctionamount']),
      disbursementDate: findColumn(headers, ['disbursementdate', 'disbursdate', 'disbursedate']),
      disbursed: findColumn(headers, ['disbursedamtbal', 'disbursedamount']),
      recovered: findColumn(headers, ['totalprinciplerecoveredamount', 'totalprincipalrecoveredamount', 'totalprinciplerecoveredamount']),
      outstanding: findColumn(headers, kind === 'loan' ? ['closingbalance'] : ['osbalance', 'outstandingbalance']),
      overdue: findColumn(headers, ['totalod', 'totaloverdue', 'overdueamount']),
      relationshipManager: findColumn(headers, ['relationshipmanager', 'officer', 'loanofficer'])
    };
    var required = kind === 'loan'
      ? [['Account Number', mapping.accountNumber], ['Disbursed Amt. Bal.', mapping.disbursed], ['Total Principal Recovered Amount', mapping.recovered], ['Closing Balance', mapping.outstanding]]
      : [['Account Details / Account Number', mapping.accountNumber], ['O/S Balance', mapping.outstanding], ['Total O/D', mapping.overdue]];
    return { mapping: mapping, missing: required.filter(function (item) { return item[1] < 0; }).map(function (item) { return item[0]; }) };
  }

  function detectProduct(sourceName, sheetName) {
    var source = normalized(sourceName + ' ' + sheetName);
    if (source.indexOf('individual') >= 0 || source.indexOf('group') >= 0) return 'Individual / Group Loan';
    if (source.indexOf('payroll') >= 0) return 'Payroll Loan';
    if (source.indexOf('business') >= 0) return 'Business Loan';
    if (source.indexOf('staff') >= 0) return 'Staff Loan';
    return '';
  }

  function parseDate(value) {
    if (value instanceof Date && !isNaN(value.getTime())) {
      return value.getUTCFullYear() + '-' + pad(value.getUTCMonth() + 1) + '-' + pad(value.getUTCDate());
    }
    if (typeof value === 'number' && window.XLSX && XLSX.SSF) {
      var parts = XLSX.SSF.parse_date_code(value);
      if (parts) return parts.y + '-' + pad(parts.m) + '-' + pad(parts.d);
    }
    var raw = text(value);
    if (!raw) return '';
    var iso = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (iso) return iso[1] + '-' + pad(iso[2]) + '-' + pad(iso[3]);
    var dmy = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (dmy) return dmy[3] + '-' + pad(dmy[2]) + '-' + pad(dmy[1]);
    return '';
  }

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function rowIsEmpty(row) {
    return !row || row.every(function (value) { return text(value) === ''; });
  }

  function readCell(row, index) {
    return index >= 0 && index < row.length ? row[index] : '';
  }

  function readProduct(row, mapping, inferred) {
    var value = mapping.product >= 0 ? text(row[mapping.product]) : '';
    return value || inferred || '';
  }

  function isAccountIdentifier(value) {
    var account = text(value);
    // Exclude labels and signed subtotal values; real account IDs include a digit and start alphanumerically.
    return /^(?=.*\d)[A-Za-z0-9][A-Za-z0-9_-]{5,}$/.test(account);
  }

  function canonicalProduct(value) {
    var key = normalized(value);
    if (key.indexOf('individual') >= 0 || key.indexOf('group') >= 0) return 'Individual / Group Loan';
    if (key.indexOf('payroll') >= 0) return 'Payroll Loan';
    if (key.indexOf('business') >= 0) return 'Business Loan';
    if (key.indexOf('staff') >= 0) return 'Staff Loan';
    return text(value);
  }

  function parseSheet(rows, sourceName, sheetName) {
    var detected = identifySheet(rows);
    if (!detected) return { ignored: true, rowsRead: 0, rowsSkipped: 0 };
    var headers = rows[detected.headerIndex] || [];
    var result = readColumns(headers, detected.kind);
    if (result.missing.length) {
      throw new Error(sourceName + ' / ' + sheetName + ' is missing required columns: ' + result.missing.join(', ') +
        '. Check the header row or use the expected workbook export.');
    }
    var mapping = result.mapping;
    var inferred = detectProduct(sourceName, sheetName);
    var sectionProduct = inferred;
    var output = [];
    var skipped = 0;
    var nonEmpty = 0;
    for (var i = detected.headerIndex + 1; i < rows.length; i++) {
      var row = rows[i] || [];
      if (rowIsEmpty(row)) continue;
      nonEmpty++;
      var firstCell = normalized(readCell(row, 0));
      if (firstCell === 'gl' || firstCell === 'chartofaccount') {
        var metadataProduct = detectProduct('', row.join(' '));
        if (metadataProduct) sectionProduct = metadataProduct;
        continue;
      }
      var account = text(readCell(row, mapping.accountNumber));
      if (!isAccountIdentifier(account)) {
        skipped++;
        continue;
      }
      var product = readProduct(row, mapping, sectionProduct);
      var record = {
        accountNumber: account,
        ucic: text(readCell(row, mapping.ucic)),
        product: canonicalProduct(product),
        sanctioned: number(readCell(row, mapping.sanctioned)),
        disbursementDate: parseDate(readCell(row, mapping.disbursementDate)),
        disbursed: number(readCell(row, mapping.disbursed)),
        recovered: number(readCell(row, mapping.recovered)),
        outstanding: number(readCell(row, mapping.outstanding)),
        overdue: number(readCell(row, mapping.overdue)),
        officer: text(readCell(row, mapping.relationshipManager))
      };
      if (detected.kind === 'loan') {
        output.push({ type: 'loan', record: record, sourceName: sourceName + ' / ' + sheetName, needsProduct: !record.product });
      } else {
        output.push({ type: 'npa', record: record, sourceName: sourceName + ' / ' + sheetName });
      }
    }
    return {
      ignored: false,
      kind: detected.kind,
      rowsRead: nonEmpty,
      rowsSkipped: skipped,
      hasOfficerColumn: mapping.relationshipManager >= 0,
      records: output
    };
  }

  async function parseFiles(files) {
    if (!window.XLSX || !XLSX.read) {
      throw new Error('The embedded Excel reader is unavailable. Rebuild the dashboard with its offline library included.');
    }
    var parsed = [];
    var totalRead = 0;
    var totalSkipped = 0;
    var npaSheetCount = 0;
    var npaOfficerColumnCount = 0;
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      var workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true, raw: true });
      var foundTable = false;
      for (var s = 0; s < workbook.SheetNames.length; s++) {
        var sheetName = workbook.SheetNames[s];
        var rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
          header: 1,
          raw: true,
          defval: '',
          blankrows: false
        });
        var sheet = parseSheet(rows, file.name, sheetName);
        if (sheet.ignored) continue;
        foundTable = true;
        totalRead += sheet.rowsRead;
        totalSkipped += sheet.rowsSkipped;
        if (sheet.kind === 'npa') {
          npaSheetCount++;
          if (sheet.hasOfficerColumn) npaOfficerColumnCount++;
        }
        sheet.records.forEach(function (item) { parsed.push(item); });
      }
      if (!foundTable) {
        throw new Error(file.name + ' has no recognized loan-account or NPA table. Required headers include Account Number / Disbursed Amt. Bal. / Closing Balance, or Account Details / O/S Balance / Total O/D.');
      }
    }
    var loans = parsed.filter(function (item) { return item.type === 'loan'; }).map(function (item) { return item.record; });
    var npa = parsed.filter(function (item) { return item.type === 'npa'; }).map(function (item) { return item.record; });
    if (!loans.length) throw new Error('No loan-account rows were found. Upload at least one loan workbook.');
    var unresolved = parsed.filter(function (item) { return item.type === 'loan' && item.needsProduct; });
    return {
      loans: loans,
      npa: npa,
      unresolved: unresolved,
      totalRead: totalRead,
      totalSkipped: totalSkipped,
      npaHasOfficerColumn: npaSheetCount > 0 && npaOfficerColumnCount === npaSheetCount,
      officers: unique(npa.map(function (row) { return row.officer; }).concat(loans.map(function (row) { return row.officer; })).filter(Boolean))
    };
  }

  function unique(values) {
    var seen = {};
    return values.filter(function (value) {
      var key = text(value);
      if (!key || seen[key]) return false;
      seen[key] = true;
      return true;
    }).sort();
  }

  function openProductAssignment(parsed) {
    var panel = document.getElementById('productAssignmentPanel');
    var list = document.getElementById('productAssignmentList');
    list.textContent = '';
    var unresolvedBySource = groupBy(parsed.unresolved, function (item) { return item.sourceName; });
    parsed.unresolvedSources = Array.from(unresolvedBySource.entries()).map(function (entry) {
      return { sourceName: entry[0], records: entry[1] };
    });
    parsed.unresolvedSources.forEach(function (source, index) {
      var row = document.createElement('div');
      row.className = 'assignment-row';
      var label = document.createElement('label');
      label.textContent = source.sourceName;
      label.htmlFor = 'product-' + index;
      var select = document.createElement('select');
      select.id = 'product-' + index;
      select.dataset.index = String(index);
      addOption(select, '', 'Select product');
      PRODUCTS.forEach(function (product) { addOption(select, product, product); });
      row.appendChild(label);
      row.appendChild(select);
      list.appendChild(row);
    });
    panel.hidden = false;
    panel.dataset.pending = 'true';
    panel._parsed = parsed;
  }

  function applyProductAssignments() {
    var panel = document.getElementById('productAssignmentPanel');
    var parsed = panel._parsed;
    if (!parsed) return;
    var selects = Array.prototype.slice.call(panel.querySelectorAll('select'));
    var chosen = selects.map(function (select) { return select.value; });
    if (chosen.some(function (value) { return !value; })) {
      showMessage('Choose a product for every loan sheet before loading the data.', true);
      return;
    }
    parsed.unresolvedSources.forEach(function (source, index) {
      source.records.forEach(function (item) { item.record.product = chosen[index]; });
    });
    panel.hidden = true;
    panel._parsed = null;
    activateData(parsed);
  }

  function activateData(parsed) {
    dataSet = { loans: parsed.loans, npa: parsed.npa, npaHasOfficerColumn: parsed.npaHasOfficerColumn };
    dashboardCleared = false;
    selectedPeriod = '';
    renderAll();
    var dates = parsed.loans.map(function (row) { return row.disbursementDate; }).filter(Boolean).sort();
    var dateRange = dates.length ? dates[0] + ' to ' + dates[dates.length - 1] : 'No usable disbursement dates';
    setStatusSummary('Scanned ' + integer(parsed.totalRead) + ' non-empty rows; loaded ' +
      integer(parsed.loans.length) + ' loan accounts and ' + integer(parsed.npa.length) +
      ' NPA entries. Date range: ' + dateRange + '. Officers detected: ' +
      (parsed.officers.length ? parsed.officers.join(', ') : 'none') +
      '. Non-account rows ignored: ' + integer(parsed.totalSkipped) + '. Data stays in this browser session.');
    renderWarnings();
    renderSettings();
  }

  function keyForAccount(value) {
    return normalized(value);
  }

  function branchForOfficer(name) {
    var key = officerKey(name);
    return key && branchMap[key] ? branchMap[key] : 'Unassigned';
  }

  function decorateData() {
    var loans = dataSet.loans;
    var npa = dataSet.npa;
    var loanByKey = new Map();
    var npaByKey = new Map();
    loans.forEach(function (loan) {
      var key = keyForAccount(loan.accountNumber);
      if (key && !loanByKey.has(key)) loanByKey.set(key, []);
      if (key) loanByKey.get(key).push(loan);
    });
    npa.forEach(function (row) {
      var key = keyForAccount(row.accountNumber);
      if (key && !npaByKey.has(key)) npaByKey.set(key, []);
      if (key) npaByKey.get(key).push(row);
    });
    function resolvedOfficer(account, matches) {
      if (account.officer) return account.officer;
      var names = unique((matches || []).map(function (row) { return row.officer; }).filter(Boolean));
      return names.length === 1 ? names[0] : '';
    }
    var loanViews = loans.map(function (loan) {
      var matches = npaByKey.get(keyForAccount(loan.accountNumber)) || [];
      var officer = resolvedOfficer(loan, matches);
      return Object.assign({}, loan, { officer: officer, branch: branchForOfficer(officer), matchedNpaRows: matches.length });
    });
    var npaViews = npa.map(function (row) {
      var matches = loanByKey.get(keyForAccount(row.accountNumber)) || [];
      var officer = resolvedOfficer(row, matches);
      var matchedLoan = matches.length === 1 ? matches[0] : null;
      return Object.assign({}, row, {
        officer: officer,
        branch: matches.length ? branchForOfficer(officer) : 'Unassigned',
        matched: matches.length > 0,
        product: canonicalProduct(row.product || (matchedLoan && matchedLoan.product) || 'Unattributed')
      });
    });
    return { loans: loanViews, npa: npaViews };
  }

  function filteredRows(rows) {
    return rows.filter(function (row) {
      return (branchFilter === 'All' || row.branch === branchFilter) &&
        (productFilter === 'All' || row.product === productFilter);
    });
  }

  function groupBy(rows, keyFn) {
    var result = new Map();
    rows.forEach(function (row) {
      var key = keyFn(row);
      if (!result.has(key)) result.set(key, []);
      result.get(key).push(row);
    });
    return result;
  }

  function reconcileAccounts(loans, npaRows) {
    // Compare unique normalized account IDs, while keeping report-row counts separate.
    var products = PRODUCTS.concat(unique(loans.concat(npaRows).map(function (row) {
      return row.product;
    }).filter(function (product) { return PRODUCTS.indexOf(product) < 0; })));
    var output = products.map(function (product) {
      var loanRows = loans.filter(function (row) { return row.product === product; });
      var reportRows = npaRows.filter(function (row) { return row.product === product; });
      var loanKeys = new Set(loanRows.map(function (row) { return keyForAccount(row.accountNumber); }).filter(Boolean));
      var reportKeys = new Set(reportRows.map(function (row) { return keyForAccount(row.accountNumber); }).filter(Boolean));
      var matched = Array.from(reportKeys).filter(function (key) { return loanKeys.has(key); }).length;
      var reportOnly = Array.from(reportKeys).filter(function (key) { return !loanKeys.has(key); }).length;
      var loanOnly = Array.from(loanKeys).filter(function (key) { return !reportKeys.has(key); }).length;
      return {
        product: product,
        loanAccounts: loanKeys.size,
        reportEntries: reportRows.length,
        matchedAccounts: matched,
        reportOnly: reportOnly,
        loanOnly: loanOnly,
        reportOutstanding: reportRows.reduce(function (total, row) { return total + Math.abs(number(row.outstanding)); }, 0),
        reportOverdue: reportRows.reduce(function (total, row) { return total + Math.abs(number(row.overdue)); }, 0)
      };
    }).filter(function (row) {
      return row.loanAccounts || row.reportEntries;
    });

    var allLoanKeys = new Set(loans.map(function (row) { return keyForAccount(row.accountNumber); }).filter(Boolean));
    var allReportKeys = new Set(npaRows.map(function (row) { return keyForAccount(row.accountNumber); }).filter(Boolean));
    output.push({
      product: 'All products',
      loanAccounts: allLoanKeys.size,
      reportEntries: npaRows.length,
      matchedAccounts: Array.from(allReportKeys).filter(function (key) { return allLoanKeys.has(key); }).length,
      reportOnly: Array.from(allReportKeys).filter(function (key) { return !allLoanKeys.has(key); }).length,
      loanOnly: Array.from(allLoanKeys).filter(function (key) { return !allReportKeys.has(key); }).length,
      reportOutstanding: npaRows.reduce(function (total, row) { return total + Math.abs(number(row.outstanding)); }, 0),
      reportOverdue: npaRows.reduce(function (total, row) { return total + Math.abs(number(row.overdue)); }, 0)
    });
    return output;
  }

  function sum(rows, key) {
    return rows.reduce(function (total, row) { return total + number(row[key]); }, 0);
  }

  function sumMagnitude(rows, key) {
    return rows.reduce(function (total, row) { return total + Math.abs(number(row[key])); }, 0);
  }

  function periodKey(dateText, unit) {
    if (!dateText) return '';
    var date = new Date(dateText + 'T00:00:00Z');
    if (isNaN(date.getTime())) return '';
    if (unit === 'Daily') return dateText;
    if (unit === 'Monthly') return dateText.slice(0, 7);
    if (unit === 'Quarterly') return date.getUTCFullYear() + '-Q' + (Math.floor(date.getUTCMonth() / 3) + 1);
    if (unit === 'Yearly') return String(date.getUTCFullYear());
    return isoWeekKey(date);
  }

  function isoWeekKey(date) {
    var thursday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    thursday.setUTCDate(thursday.getUTCDate() + 3 - ((thursday.getUTCDay() + 6) % 7));
    var year = thursday.getUTCFullYear();
    var januaryFourth = new Date(Date.UTC(year, 0, 4));
    var firstMonday = new Date(januaryFourth);
    firstMonday.setUTCDate(firstMonday.getUTCDate() - ((firstMonday.getUTCDay() + 6) % 7));
    var week = 1 + Math.round((thursday - firstMonday) / 604800000);
    return year + '-W' + pad(week);
  }

  function previousPeriod(key, unit) {
    if (!key) return '';
    if (unit === 'Monthly') {
      var monthDate = new Date(key + '-01T00:00:00Z');
      monthDate.setUTCMonth(monthDate.getUTCMonth() - 1);
      return monthDate.getUTCFullYear() + '-' + pad(monthDate.getUTCMonth() + 1);
    }
    if (unit === 'Daily') {
      var dayDate = new Date(key + 'T00:00:00Z');
      dayDate.setUTCDate(dayDate.getUTCDate() - 1);
      return dayDate.toISOString().slice(0, 10);
    }
    if (unit === 'Quarterly') {
      var quarterParts = key.match(/^(\d{4})-Q([1-4])$/);
      if (!quarterParts) return '';
      var year = Number(quarterParts[1]);
      var quarter = Number(quarterParts[2]) - 1;
      if (quarter === 0) { year--; quarter = 4; }
      return year + '-Q' + quarter;
    }
    if (unit === 'Yearly') {
      var yearValue = Number(key);
      return isFinite(yearValue) ? String(yearValue - 1) : '';
    }
    var weekParts = key.match(/^(\d{4})-W(\d{2})$/);
    if (!weekParts) return '';
    var januaryFourth = new Date(Date.UTC(Number(weekParts[1]), 0, 4));
    var firstMonday = new Date(januaryFourth);
    firstMonday.setUTCDate(firstMonday.getUTCDate() - ((firstMonday.getUTCDay() + 6) % 7));
    var monday = new Date(firstMonday);
    monday.setUTCDate(monday.getUTCDate() + (Number(weekParts[2]) - 2) * 7);
    return isoWeekKey(monday);
  }

  function periodLabel(key, unit) {
    if (!key) return 'No period';
    if (unit === 'Monthly') return key;
    if (unit === 'Quarterly') return key.replace('-Q', ' Q');
    if (unit === 'Yearly') return key;
    if (unit === 'Weekly') return key;
    return key;
  }

  function periodsFor(rows) {
    return unique(rows.map(function (row) { return periodKey(row.disbursementDate, granularity); }).filter(Boolean)).sort();
  }

  function periodRows(rows, key) {
    return rows.filter(function (row) { return periodKey(row.disbursementDate, granularity) === key; });
  }

  function selectedPeriodMetrics(rows) {
    var periods = periodsFor(rows);
    if (!periods.length) return { periods: [], current: [], previous: [], currentKey: '', previousKey: '' };
    if (!selectedPeriod || periods.indexOf(selectedPeriod) < 0) selectedPeriod = periods[periods.length - 1];
    var prior = previousPeriod(selectedPeriod, granularity);
    return {
      periods: periods,
      current: periodRows(rows, selectedPeriod),
      previous: periodRows(rows, prior),
      currentKey: selectedPeriod,
      previousKey: prior
    };
  }

  function aggregate(rows, npaRows) {
    var borrowerGroups = groupBy(rows, function (row) { return row.ucic || 'ACCOUNT:' + row.accountNumber; });
    var borrowerRows = [];
    borrowerGroups.forEach(function (items, key) {
      var products = unique(items.map(function (row) { return row.product; }));
      borrowerRows.push({
        ref: key.indexOf('ACCOUNT:') === 0 ? 'Reference unavailable' : 'UCIC ' + key,
        accounts: items.length,
        sanctioned: sum(items, 'sanctioned'),
        outstanding: sumMagnitude(items, 'outstanding'),
        overdue: sumMagnitude(items, 'overdue'),
        products: products.join('; '),
        productCount: products.length,
        staff: items.filter(function (row) { return row.product === 'Staff Loan'; }).length,
        payroll: items.filter(function (row) { return row.product === 'Payroll Loan'; }).length,
        business: items.filter(function (row) { return row.product === 'Business Loan'; }).length,
        group: items.filter(function (row) { return row.product === 'Individual / Group Loan'; }).length
      });
    });
    var products = PRODUCTS.concat(unique(rows.map(function (row) { return row.product; }).filter(function (product) { return PRODUCTS.indexOf(product) < 0; })))
      .map(function (product) {
        var items = rows.filter(function (row) { return row.product === product; });
        var disbursed = sumMagnitude(items, 'disbursed');
        return {
          product: product,
          accounts: items.length,
          disbursed: disbursed,
          recovered: sum(items, 'recovered'),
          outstanding: sumMagnitude(items, 'outstanding'),
          average: items.length ? disbursed / items.length : 0
        };
      }).filter(function (item) { return item.accounts > 0; });
    var npaProducts = unique(npaRows.map(function (row) { return row.product; })).map(function (product) {
      var items = npaRows.filter(function (row) { return row.product === product; });
      return { product: product, accounts: items.length, outstanding: sumMagnitude(items, 'outstanding'), overdue: sumMagnitude(items, 'overdue') };
    });
    var monthlyMap = new Map();
    rows.forEach(function (row) {
      var key = periodKey(row.disbursementDate, 'Monthly');
      if (!key) return;
      if (!monthlyMap.has(key)) monthlyMap.set(key, { month: key, accounts: 0, amount: 0 });
      var entry = monthlyMap.get(key);
      entry.accounts++;
      entry.amount += Math.abs(number(row.disbursed));
    });
    var byFrequency = borrowerRows.slice().sort(function (a, b) { return b.accounts - a.accounts; }).slice(0, 10);
    var byExposure = borrowerRows.slice().sort(function (a, b) { return b.outstanding - a.outstanding; }).slice(0, 10);
    var repeatBorrowers = borrowerRows.filter(function (row) { return row.accounts >= 2; });
    var crossProduct = borrowerRows.filter(function (row) { return row.productCount > 1; })
      .sort(function (a, b) { return b.accounts - a.accounts; }).slice(0, 10);
    var sanctioned = sum(rows, 'sanctioned');
    var disbursed = rows.reduce(function (total, row) { return total + Math.abs(number(row.disbursed)); }, 0);
    var recovered = sum(rows, 'recovered');
    var outstanding = rows.reduce(function (total, row) { return total + Math.abs(number(row.outstanding)); }, 0);
    var loanKeys = new Set(rows.map(function (row) { return keyForAccount(row.accountNumber); }).filter(Boolean));
    var reportKeys = new Set(npaRows.map(function (row) { return keyForAccount(row.accountNumber); }).filter(Boolean));
    var matchedReportKeys = Array.from(reportKeys).filter(function (key) { return loanKeys.has(key); });
    var npaOutstanding = npaRows.reduce(function (total, row) { return total + Math.abs(number(row.outstanding)); }, 0);
    var npaOverdue = npaRows.reduce(function (total, row) { return total + Math.abs(number(row.overdue)); }, 0);
    return {
      kpis: {
        sanctioned: sanctioned, disbursed: disbursed, recovered: recovered, outstanding: outstanding,
        overdue: sumMagnitude(rows, 'overdue'), accounts: rows.length, borrowers: borrowerGroups.size,
        repeat2: repeatBorrowers.length,
        repeat3: borrowerRows.filter(function (row) { return row.accounts >= 3; }).length,
        repeat5: borrowerRows.filter(function (row) { return row.accounts >= 5; }).length,
        crossProduct: borrowerRows.filter(function (row) { return row.productCount > 1; }).length,
        npaAccounts: npaRows.length, npaOutstanding: npaOutstanding, npaOverdue: npaOverdue,
        npaMatched: matchedReportKeys.length,
        npaUnmatched: Array.from(reportKeys).filter(function (key) { return !loanKeys.has(key); }).length,
        loanNotInNpa: Array.from(loanKeys).filter(function (key) { return !reportKeys.has(key); }).length
      },
      products: products,
      monthly: Array.from(monthlyMap.values()).sort(function (a, b) { return a.month.localeCompare(b.month); }),
      npaProducts: npaProducts,
      reconciliation: reconcileAccounts(rows, npaRows),
      topBorrowers: byFrequency,
      topExposure: byExposure,
      crossProduct: crossProduct
    };
  }

  function table(id, headers, rows) {
    var target = document.getElementById(id);
    if (!target) return;
    target.textContent = '';
    var head = document.createElement('thead');
    var headerRow = document.createElement('tr');
    headers.forEach(function (header) {
      var cell = document.createElement('th');
      cell.textContent = header;
      headerRow.appendChild(cell);
    });
    head.appendChild(headerRow);
    target.appendChild(head);
    var body = document.createElement('tbody');
    rows.forEach(function (row) {
      var tr = document.createElement('tr');
      row.forEach(function (value) {
        var td = document.createElement('td');
        td.textContent = text(value);
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    target.appendChild(body);
  }

  function bars(id, items, labelKey, valueKey, color, valueFormatter) {
    var host = document.getElementById(id);
    if (!host) return;
    host.textContent = '';
    var max = items.reduce(function (highest, item) { return Math.max(highest, number(item[valueKey])); }, 0);
    if (!items.length) {
      host.textContent = 'No data for this selection.';
      return;
    }
    items.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'bar-row';
      var label = document.createElement('div');
      label.className = 'bar-label';
      label.textContent = text(item[labelKey]).replace('Individual / Group Loan', 'Individual / Group');
      var track = document.createElement('div');
      track.className = 'bar-track';
      var bar = document.createElement('div');
      bar.className = 'bar-fill';
      bar.style.width = (max > 0 ? number(item[valueKey]) / max * 100 : 0) + '%';
      bar.style.backgroundColor = color;
      track.appendChild(bar);
      var value = document.createElement('div');
      value.className = 'bar-value';
      value.textContent = (valueFormatter || amount)(item[valueKey]);
      row.appendChild(label);
      row.appendChild(track);
      row.appendChild(value);
      host.appendChild(row);
    });
  }

  function renderSnapshot(snapshot) {
    var k = snapshot.kpis;
    fillKpis(snapshot);
    document.getElementById('sanctionedNote').textContent = 'Sanctioned ' + amount(k.sanctioned);
    document.getElementById('recoveryNote').textContent = ((k.recovered / k.disbursed || 0) * 100).toFixed(1) + '% of disbursed';
    document.getElementById('borrowerNote').textContent = integer(k.borrowers) + ' unique borrowers';
    document.getElementById('repeatNote').textContent = integer(k.repeat3) + ' with 3+ loans';
    document.getElementById('averageLoan').textContent = amount(k.disbursed / k.accounts);
    document.getElementById('recoveryRatio').textContent = ((k.recovered / k.disbursed || 0) * 100).toFixed(1) + '%';
    var topProduct = snapshot.products.slice().sort(function (a, b) { return b.disbursed - a.disbursed; })[0];
    document.getElementById('topProduct').textContent = topProduct ? topProduct.product : '—';
    bars('overviewProduct', snapshot.products, 'product', 'outstanding', '#d8a84e');
    bars('overviewDonut', snapshot.products, 'product', 'disbursed', '#17a2a4');
    bars('monthlyChart', snapshot.monthly.slice(-12), 'month', 'amount', '#1f5a7a');
    bars('productBar', snapshot.products, 'product', 'disbursed', '#1f5a7a');
    bars('recoveryChart', snapshot.products, 'product', 'recovered', '#17a2a4');
    bars('npaProductChart', snapshot.npaProducts, 'product', 'outstanding', '#17324d');
    bars('npaOverdueChart', snapshot.npaProducts, 'product', 'overdue', '#d8a84e');
    bars('compareDisbursed', snapshot.products, 'product', 'disbursed', '#1f5a7a');
    bars('compareRecovery', snapshot.products.map(function (product) {
      return { product: product.product, recovery: (product.recovered / product.disbursed || 0) * 100 };
    }), 'product', 'recovery', '#17a2a4', function (value) { return number(value).toFixed(1) + '%'; });
    table('frequencyTable', ['Borrower', 'Loans', 'Sanctioned', 'Outstanding'], snapshot.topBorrowers.map(function (row) {
      return [row.ref, row.accounts, amount(row.sanctioned), amount(row.outstanding)];
    }));
    table('exposureTable', ['Borrower', 'Loans', 'Outstanding', 'Overdue'], snapshot.topExposure.map(function (row) {
      return [row.ref, row.accounts, amount(row.outstanding), amount(row.overdue)];
    }));
    table('crossTable', ['Borrower', 'Staff', 'Payroll', 'Business', 'Individual', 'Outstanding'], snapshot.crossProduct.map(function (row) {
      return [row.ref, row.staff, row.payroll, row.business, row.group, amount(row.outstanding)];
    }));
    table('productTable', ['Product', 'Accounts', 'Disbursed', 'Recovered', 'Outstanding', 'Avg Loan', 'Recovery'], snapshot.products.map(function (row) {
      return [row.product, row.accounts, amount(row.disbursed), amount(row.recovered), amount(row.outstanding), amount(row.average), ((row.recovered / row.disbursed || 0) * 100).toFixed(1) + '%'];
    }));
    table('reconciliationTable', ['Product', 'Loan accounts', 'Report entries', 'Matched accounts', 'Report only', 'Loans not listed', 'Report O/S', 'Report overdue'], (snapshot.reconciliation || []).map(function (row) {
      return [row.product, integer(row.loanAccounts), integer(row.reportEntries), integer(row.matchedAccounts),
        integer(row.reportOnly), integer(row.loanOnly), amount(row.reportOutstanding), amount(row.reportOverdue)];
    }));
  }

  function fillKpis(snapshot) {
    document.querySelectorAll('[data-kpi]').forEach(function (element) {
      var key = element.dataset.kpi;
      var value = snapshot.kpis[key];
      element.textContent = ['disbursed', 'recovered', 'outstanding', 'npaOutstanding', 'npaOverdue', 'sanctioned'].indexOf(key) >= 0
        ? amount(value) : integer(value);
    });
  }

  function renderDynamic() {
    setFilterControls(true);
    var decorated = decorateData();
    var loans = filteredRows(decorated.loans);
    var npa = filteredRows(decorated.npa);
    var snapshot = aggregate(loans, npa);
    renderSnapshot(snapshot);
    renderPeriodControls(loans);
    renderPeriodSummary(loans);
    renderBranchComparison(decorated);
    renderOfficers(decorated);
    renderWarnings(decorated);
    document.getElementById('updatedLabel').textContent = 'Workbook uploaded in this browser';
  }

  function renderPeriodControls(loans) {
    var select = document.getElementById('periodSelect');
    var previous = selectedPeriod;
    var options = periodsFor(loans);
    select.textContent = '';
    if (!options.length) {
      addOption(select, '', 'No dates available');
      selectedPeriod = '';
      return;
    }
    if (options.indexOf(previous) < 0) selectedPeriod = options[options.length - 1];
    options.forEach(function (key) { addOption(select, key, periodLabel(key, granularity)); });
    select.value = selectedPeriod;
  }

  function renderPeriodSummary(loans) {
    var metrics = selectedPeriodMetrics(loans);
    var currentDisbursed = metrics.current.reduce(function (total, row) { return total + Math.abs(number(row.disbursed)); }, 0);
    var previousDisbursed = metrics.previous.reduce(function (total, row) { return total + Math.abs(number(row.disbursed)); }, 0);
    var currentAccounts = metrics.current.length;
    var previousAccounts = metrics.previous.length;
    document.getElementById('currentPeriodAmount').textContent = metrics.currentKey ? amount(currentDisbursed) : '—';
    document.getElementById('currentPeriodNote').textContent = metrics.currentKey
      ? periodLabel(metrics.currentKey, granularity) + ' • ' + integer(currentAccounts) + ' accounts'
      : 'No usable disbursement dates';
    document.getElementById('previousPeriodAmount').textContent = metrics.currentKey ? amount(previousDisbursed) : '—';
    document.getElementById('previousPeriodNote').textContent = metrics.currentKey
      ? periodLabel(metrics.previousKey, granularity) + ' • ' + integer(previousAccounts) + ' accounts'
      : 'Upload data with disbursement dates';
    var difference = currentDisbursed - previousDisbursed;
    document.getElementById('periodChange').textContent = metrics.currentKey
      ? (difference > 0 ? '+' : '') + amount(difference)
      : '—';
    document.getElementById('periodChangeNote').textContent = !metrics.currentKey
      ? 'Upload data to compare periods'
      : previousDisbursed > 0
        ? ((difference / previousDisbursed * 100) > 0 ? '+' : '') + (difference / previousDisbursed * 100).toFixed(1) + '% vs previous period'
        : currentDisbursed > 0 ? 'No prior-period disbursement' : 'No disbursement in either period';
    var trendRows = new Map();
    loans.forEach(function (row) {
      var key = periodKey(row.disbursementDate, granularity);
      if (!key) return;
      if (!trendRows.has(key)) trendRows.set(key, { period: key, amount: 0, accounts: 0 });
      var entry = trendRows.get(key);
      entry.amount += Math.abs(number(row.disbursed));
      entry.accounts++;
    });
    var trends = Array.from(trendRows.values()).sort(function (a, b) { return a.period.localeCompare(b.period); });
    bars('monthlyChart', trends.slice(-12), 'period', 'amount', '#1f5a7a');
    document.getElementById('monthlyChartTitle').textContent = granularity + ' disbursement trend';
  }

  function renderBranchComparison(decorated) {
    var rows = ['Blantyre', 'Lilongwe', 'Unassigned'].map(function (branch) {
      var loans = filteredRows(decorated.loans).filter(function (row) { return row.branch === branch; });
      var disbursed = loans.reduce(function (total, row) { return total + Math.abs(number(row.disbursed)); }, 0);
      return [branch, amount(disbursed), integer(loans.length), amount(loans.length ? disbursed / loans.length : 0),
        amount(sum(loans, 'recovered')), amount(loans.reduce(function (total, row) { return total + Math.abs(number(row.outstanding)); }, 0))];
    });
    var shown = branchFilter === 'All' ? rows : rows.filter(function (row) { return row[0] === branchFilter; });
    table('branchComparisonTable', ['Branch', 'Disbursed', 'Accounts', 'Average loan', 'Recovered', 'Outstanding'], shown);
  }

  function renderOfficers(decorated) {
    var allRows = decorated.loans;
    var visibleRows = filteredRows(allRows);
    var rankedRows = productFilter === 'All' ? allRows : allRows.filter(function (row) { return row.product === productFilter; });
    var allGroups = groupBy(rankedRows.filter(function (row) { return row.officer && row.branch !== 'Unassigned'; }), function (row) { return row.officer; });
    var visibleGroups = groupBy(visibleRows.filter(function (row) { return row.officer && row.branch !== 'Unassigned'; }), function (row) { return row.officer; });
    var fullRows = Array.from(allGroups.entries()).map(function (entry) {
      var rows = entry[1];
      var disbursed = rows.reduce(function (total, row) { return total + Math.abs(number(row.disbursed)); }, 0);
      return {
        officer: entry[0], branch: rows[0].branch, accounts: rows.length, disbursed: disbursed,
        recovered: sum(rows, 'recovered'),
        outstanding: rows.reduce(function (total, row) { return total + Math.abs(number(row.outstanding)); }, 0),
        average: rows.length ? disbursed / rows.length : 0,
        products: unique(rows.map(function (row) { return row.product; })).map(function (product) {
          var productRows = rows.filter(function (row) { return row.product === product; });
          var productDisbursed = productRows.reduce(function (total, row) { return total + Math.abs(number(row.disbursed)); }, 0);
          return product.replace(' Loan', '') + ' ' + amount(productDisbursed);
        }).join('; ')
      };
    }).sort(function (a, b) { return b.disbursed - a.disbursed; });
    var overallRanks = {};
    fullRows.forEach(function (row, index) { overallRanks[row.officer] = index + 1; });
    var branchRanks = {};
    ['Blantyre', 'Lilongwe'].forEach(function (branch) {
      fullRows.filter(function (row) { return row.branch === branch; })
        .sort(function (a, b) { return b.disbursed - a.disbursed; })
        .forEach(function (row, index) { branchRanks[row.officer] = index + 1; });
    });
    var period = selectedPeriodMetrics(visibleRows);
    var currentPeriodByOfficer = groupBy(period.current, function (row) { return row.officer || 'Unassigned'; });
    var visible = Array.from(visibleGroups.entries()).map(function (entry) {
      var base = fullRows.find(function (row) { return row.officer === entry[0]; });
      var periodRowsForOfficer = currentPeriodByOfficer.get(entry[0]) || [];
      return {
        rankValue: base.disbursed,
        cells: [
          entry[0], base.branch, branchRanks[entry[0]] || '—', overallRanks[entry[0]] || '—',
          integer(base.accounts), amount(base.disbursed), amount(base.average), base.products,
          amount(periodRowsForOfficer.reduce(function (total, row) { return total + Math.abs(number(row.disbursed)); }, 0)),
          amount(sum(entry[1], 'recovered')),
          amount(entry[1].reduce(function (total, row) { return total + Math.abs(number(row.outstanding)); }, 0))
        ]
      };
    });
    var unassignedRows = visibleRows.filter(function (row) { return row.branch === 'Unassigned'; });
    if (branchFilter === 'All' && unassignedRows.length) {
      var unassignedDisbursed = unassignedRows.reduce(function (total, row) { return total + Math.abs(number(row.disbursed)); }, 0);
      visible.push({
        rankValue: -1,
        cells: [
          'Unassigned', 'Unassigned', '—', '—', integer(unassignedRows.length),
          amount(unassignedDisbursed), amount(unassignedDisbursed / unassignedRows.length),
          'Officer or branch not available',
          amount(period.current.filter(function (row) { return row.branch === 'Unassigned'; })
            .reduce(function (total, row) { return total + Math.abs(number(row.disbursed)); }, 0)),
          amount(sum(unassignedRows, 'recovered')),
          amount(unassignedRows.reduce(function (total, row) { return total + Math.abs(number(row.outstanding)); }, 0))
        ]
      });
    }
    visible.sort(function (a, b) { return b.rankValue - a.rankValue; });
    table('officerTable', ['Officer', 'Branch', 'Branch rank', 'Overall rank', 'Accounts', 'Disbursed', 'Average loan', 'Product mix', 'Selected-period disbursed', 'Recovered', 'Outstanding'], visible.map(function (row) { return row.cells; }));
    renderOfficerTrend(visibleRows);
  }

  function renderOfficerTrend(rows) {
    var officers = unique(rows.map(function (row) { return row.branch === 'Unassigned' ? 'Unassigned' : row.officer; }).filter(Boolean));
    var grouped = new Map();
    rows.forEach(function (row) {
      var period = periodKey(row.disbursementDate, granularity);
      if (!period || (!row.officer && row.branch !== 'Unassigned')) return;
      if (!grouped.has(period)) grouped.set(period, new Map());
      var officersForPeriod = grouped.get(period);
      var label = row.branch === 'Unassigned' ? 'Unassigned' : row.officer;
      officersForPeriod.set(label, (officersForPeriod.get(label) || 0) + Math.abs(number(row.disbursed)));
    });
    var periods = Array.from(grouped.keys()).sort().slice(-12);
    var output = periods.map(function (period) {
      var counts = grouped.get(period);
      return [period].concat(officers.map(function (officer) { return amount(counts.get(officer) || 0); }));
    });
    table('officerTrendTable', ['Period'].concat(officers), output);
  }

  function renderWarnings(decorated) {
    var target = document.getElementById('warningPanel');
    if (!target) return;
    target.textContent = '';
    if (!dataSet) {
      target.hidden = true;
      return;
    }
    var messages = [];
    if (!dataSet.npa.length) messages.push('No NPA workbook was uploaded; risk totals and NPA-based officer attribution are unavailable.');
    if (dataSet.npa.length && !dataSet.npaHasOfficerColumn) {
      messages.push('The NPA workbook is missing the Relationship Manager column; NPA-based branch attribution is unavailable.');
    }
    var rows = decorated || decorateData();
    var unmatchedNpa = rows.npa.filter(function (row) { return !row.matched; }).length;
    var unmatchedLoans = rows.loans.filter(function (row) { return row.branch === 'Unassigned'; }).length;
    var unknown = unique(rows.npa.concat(rows.loans).map(function (row) { return row.officer; }).filter(function (name) {
      return name && branchForOfficer(name) === 'Unassigned';
    }));
    if (unknown.length) messages.push('Unmapped officers: ' + unknown.join(', ') + '. Set their branch in Settings.');
    if (unmatchedNpa) messages.push(integer(unmatchedNpa) + ' NPA entries could not be matched to a loan account and remain unattributed.');
    if (unmatchedLoans) messages.push(integer(unmatchedLoans) + ' loan accounts have no branch attribution and are excluded from Blantyre/Lilongwe totals.');
    var missingOfficers = rows.npa.filter(function (row) { return !row.officer; }).length;
    if (missingOfficers) messages.push(integer(missingOfficers) + ' NPA entries have no Relationship Manager.');
    var missingUcic = dataSet.loans.filter(function (row) { return !row.ucic; }).length;
    if (missingUcic) messages.push(integer(missingUcic) + ' loan accounts have no UCIC; borrower counts use account-level references where needed.');
    var unattributedNpa = rows.npa.filter(function (row) { return row.branch === 'Unassigned'; });
    var npaNote = document.getElementById('npaAttributionNote');
    npaNote.hidden = !dataSet.npa.length;
    if (dataSet.npa.length) {
      npaNote.textContent = integer(unattributedNpa.length) + ' NPA entries with ' +
        amount(unattributedNpa.reduce(function (total, row) { return total + Math.abs(number(row.outstanding)); }, 0)) +
        ' outstanding exposure and ' +
        amount(unattributedNpa.reduce(function (total, row) { return total + Math.abs(number(row.overdue)); }, 0)) +
        ' overdue are Unassigned and excluded from branch-specific risk views.';
    } else {
      npaNote.textContent = '';
    }
    target.hidden = messages.length === 0;
    if (messages.length) {
      var list = document.createElement('ul');
      messages.forEach(function (message) {
        var item = document.createElement('li');
        item.textContent = message;
        list.appendChild(item);
      });
      target.appendChild(list);
    }
  }

  function renderSettings() {
    var container = document.getElementById('settingsList');
    if (!container) return;
    container.textContent = '';
    var names = Object.keys(DEFAULT_BRANCHES).map(function (key) { return key; });
    if (dataSet) {
      names = names.concat(decorateData().npa.concat(decorateData().loans).map(function (row) { return officerKey(row.officer); }));
    }
    names = unique(names.filter(Boolean));
    names.forEach(function (key) {
      var actual = dataSet ? unique(decorateData().npa.concat(decorateData().loans)
        .filter(function (row) { return officerKey(row.officer) === key; }).map(function (row) { return row.officer; }))[0] : '';
      var labelText = actual || (key.charAt(0).toUpperCase() + key.slice(1) + ' (not in current data)');
      var row = document.createElement('div');
      row.className = 'settings-row';
      var label = document.createElement('label');
      label.textContent = labelText;
      var select = document.createElement('select');
      select.dataset.officerKey = key;
      addOption(select, 'Blantyre', 'Blantyre');
      addOption(select, 'Lilongwe', 'Lilongwe');
      addOption(select, 'Unassigned', 'Unassigned');
      select.value = branchMap[key] || 'Unassigned';
      row.appendChild(label);
      row.appendChild(select);
      container.appendChild(row);
    });
  }

  function renderAll() {
    if (dataSet) {
      renderDynamic();
      return;
    }
    if (dashboardCleared) {
      renderEmptyDashboard();
      return;
    }
    setFilterControls(false);
    renderSnapshot(DEFAULT_DATA);
    document.getElementById('updatedLabel').textContent = 'Embedded reporting snapshot';
    document.getElementById('branchComparisonTable').innerHTML = '<tbody><tr><td>Upload workbooks to calculate branch comparisons.</td></tr></tbody>';
    document.getElementById('officerTable').innerHTML = '<tbody><tr><td>Upload workbooks to calculate officer performance.</td></tr></tbody>';
    document.getElementById('officerTrendTable').innerHTML = '';
    document.getElementById('periodSelect').textContent = '';
    addOption(document.getElementById('periodSelect'), '', 'Upload data to select a period');
    document.getElementById('currentPeriodAmount').textContent = '—';
    document.getElementById('currentPeriodNote').textContent = 'Upload data with disbursement dates';
    document.getElementById('previousPeriodAmount').textContent = '—';
    document.getElementById('previousPeriodNote').textContent = 'Upload data with disbursement dates';
    document.getElementById('periodChange').textContent = '—';
    document.getElementById('periodChangeNote').textContent = 'Upload data to compare periods';
    document.getElementById('warningPanel').hidden = true;
  }

  function renderEmptyDashboard() {
    setFilterControls(false);
    document.querySelectorAll('[data-kpi], #sanctionedNote, #recoveryNote, #borrowerNote, #repeatNote, #averageLoan, #topProduct, #recoveryRatio, #currentPeriodAmount, #currentPeriodNote, #previousPeriodAmount, #previousPeriodNote, #periodChange, #periodChangeNote, .chart, .chart-sm, table').forEach(function (element) {
      element.textContent = '';
    });
    document.getElementById('productFilter').value = 'All';
    document.getElementById('branchFilter').value = 'All';
    document.getElementById('periodSelect').textContent = '';
    document.getElementById('updatedLabel').textContent = '';
    document.getElementById('fileStatus').textContent = '';
    document.getElementById('fileStatus').hidden = true;
    document.getElementById('warningPanel').textContent = '';
    document.getElementById('warningPanel').hidden = true;
    document.getElementById('npaAttributionNote').textContent = '';
    document.getElementById('npaAttributionNote').hidden = true;
    document.querySelectorAll('[data-granularity]').forEach(function (button) {
      button.classList.toggle('active', button.dataset.granularity === 'Monthly');
    });
  }

  function setFilterControls(enabled) {
    document.getElementById('productFilter').disabled = !enabled;
    document.getElementById('branchFilter').disabled = !enabled;
    document.getElementById('periodSelect').disabled = !enabled;
    document.querySelectorAll('[data-granularity]').forEach(function (button) { button.disabled = !enabled; });
  }

  function setBranchFilter(value) {
    branchFilter = value;
    renderAll();
  }

  function bindNavigation() {
    document.querySelectorAll('.nav button[data-page]').forEach(function (button) {
      button.addEventListener('click', function () {
        document.querySelectorAll('.nav button').forEach(function (item) { item.classList.remove('active'); });
        document.querySelectorAll('.page').forEach(function (page) { page.classList.remove('active'); });
        button.classList.add('active');
        document.getElementById(button.dataset.page).classList.add('active');
        document.getElementById('title').textContent = button.textContent;
      });
    });
  }

  function bindControls() {
    document.getElementById('uploadButton').addEventListener('click', function () {
      document.getElementById('workbookInput').click();
    });
    document.getElementById('refreshButton').addEventListener('click', function () {
      dataSet = null;
      dashboardCleared = true;
      branchFilter = 'All';
      productFilter = 'All';
      granularity = 'Monthly';
      selectedPeriod = '';
      document.getElementById('workbookInput').value = '';
      document.getElementById('productAssignmentPanel').hidden = true;
      document.getElementById('productAssignmentPanel')._parsed = null;
      document.getElementById('settingsPanel').hidden = true;
      renderAll();
    });
    document.getElementById('workbookInput').addEventListener('change', async function (event) {
      var files = Array.prototype.slice.call(event.target.files || []);
      event.target.value = '';
      if (!files.length) return;
      showMessage('Reading workbook data locally…', false);
      try {
        var parsed = await parseFiles(files);
        if (parsed.unresolved.length) {
          setStatusSummary('Workbook tables were read. Assign a product to each unclassified loan sheet to complete the import.');
          openProductAssignment(parsed);
        }
        else activateData(parsed);
      } catch (error) {
        showMessage(error.message || 'The selected workbooks could not be read.', true);
      }
    });
    document.getElementById('branchFilter').addEventListener('change', function (event) {
      setBranchFilter(event.target.value);
    });
    document.getElementById('productFilter').addEventListener('change', function (event) {
      productFilter = event.target.value;
      renderAll();
    });
    document.querySelectorAll('[data-granularity]').forEach(function (button) {
      button.addEventListener('click', function () {
        granularity = button.dataset.granularity;
        document.querySelectorAll('[data-granularity]').forEach(function (item) { item.classList.toggle('active', item === button); });
        selectedPeriod = '';
        renderAll();
      });
    });
    document.getElementById('periodSelect').addEventListener('change', function (event) {
      selectedPeriod = event.target.value;
      renderAll();
    });
    document.getElementById('settingsButton').addEventListener('click', function () {
      renderSettings();
      document.getElementById('settingsPanel').hidden = false;
    });
    document.getElementById('closeSettings').addEventListener('click', function () {
      document.getElementById('settingsPanel').hidden = true;
    });
    document.getElementById('saveSettings').addEventListener('click', function () {
      document.querySelectorAll('#settingsList select').forEach(function (select) {
        branchMap[select.dataset.officerKey] = select.value;
      });
      saveBranchMap();
      document.getElementById('settingsPanel').hidden = true;
      renderAll();
    });
    document.getElementById('applyProducts').addEventListener('click', applyProductAssignments);
    document.getElementById('cancelProducts').addEventListener('click', function () {
      document.getElementById('productAssignmentPanel').hidden = true;
      showMessage('Workbook import cancelled. Previously loaded data, if any, were not changed.', false);
    });
  }

  function initialize() {
    bindNavigation();
    bindControls();
    renderSettings();
    renderAll();
  }

  initialize();
}());
