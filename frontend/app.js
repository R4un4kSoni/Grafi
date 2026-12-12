/**
 * Grafi (Under — Riko Studio)
 * Frontend-only CSV visualization and comparison.
 */
(() => {
  'use strict';

  // -----------------------------
  // State
  // -----------------------------
  const state = {
    mode: 'generate',
    primary: { name: '', headers: [], rows: [] },
    secondary: { name: '', headers: [], rows: [] },
    chart: null,
    compareChart: null,
    sampleSingle: null,
    sampleCompare: null,
  };

  // -----------------------------
  // Elements
  // -----------------------------
  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');

  const csvInput = document.getElementById('csvInput');
  const csvInputB = document.getElementById('csvInputB');

  const workspaceStatusDot = document.getElementById('workspaceStatusDot');
  const workspaceStatusText = document.getElementById('workspaceStatusText');

  const modeGenerateBtn = document.getElementById('modeGenerateBtn');
  const modeCompareBtn = document.getElementById('modeCompareBtn');
  const generatePanel = document.getElementById('generatePanel');
  const comparePanel = document.getElementById('comparePanel');

  // Generate workspace
  const genFileBadge = document.getElementById('genFileBadge');
  const genFileMeta = document.getElementById('genFileMeta');
  const chartTypeEl = document.getElementById('chartType');
  const xAxisEl = document.getElementById('xAxis');
  const yAxisEl = document.getElementById('yAxis');
  const renderBtn = document.getElementById('renderBtn');
  const resetBtn = document.getElementById('resetBtn');
  const statusMessage = document.getElementById('statusMessage');
  const chartTitle = document.getElementById('chartTitle');
  const rowCountChip = document.getElementById('rowCountChip');
  const columnCountChip = document.getElementById('columnCountChip');
  const chartEmpty = document.getElementById('chartEmpty');
  const chartWrap = document.getElementById('chartWrap');
  const chartCanvas = document.getElementById('chartCanvas');
  const tableEmpty = document.getElementById('tableEmpty');
  const dataTable = document.getElementById('dataTable');
  const tableHead = document.getElementById('tableHead');
  const tableBody = document.getElementById('tableBody');
  const previewSub = document.getElementById('previewSub');

  // Compare workspace
  const compareFileABadge = document.getElementById('compareFileABadge');
  const compareFileAName = document.getElementById('compareFileAName');
  const compareFileAMeta = document.getElementById('compareFileAMeta');
  const compareFileBBadge = document.getElementById('compareFileBBadge');
  const compareFileBName = document.getElementById('compareFileBName');
  const compareFileBMeta = document.getElementById('compareFileBMeta');
  const compareKeyEl = document.getElementById('compareKey');
  const compareValueEl = document.getElementById('compareValue');
  const renderCompareBtn = document.getElementById('renderCompareBtn');
  const compareStatusMessage = document.getElementById('compareStatusMessage');
  const compareChartTitle = document.getElementById('compareChartTitle');
  const compareRowCountChip = document.getElementById('compareRowCountChip');
  const compareChartEmpty = document.getElementById('compareChartEmpty');
  const compareChartWrap = document.getElementById('compareChartWrap');
  const compareChartCanvas = document.getElementById('compareChartCanvas');
  const summaryRowsA = document.getElementById('summaryRowsA');
  const summaryRowsB = document.getElementById('summaryRowsB');
  const summaryMatched = document.getElementById('summaryMatched');
  const loadSampleCompareBtn = document.getElementById('loadSampleCompareBtn');

  const downloadSampleCsvBtn = document.getElementById('downloadSampleCsvBtn');
  const tryGrafiNowBtn = document.getElementById('tryGrafiNowBtn');
  const navTryBtn = document.getElementById('navTryBtn');

  // -----------------------------
  // Helpers
  // -----------------------------
  function setStatus(el, message, type) {
    if (!el) return;
    el.textContent = message || '';
    el.className = 'status-message' + (type ? ' ' + type : '');
  }

  function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '';
    if (bytes < 1024) return bytes + ' B';
    const kb = bytes / 1024;
    if (kb < 1024) return kb.toFixed(1) + ' KB';
    return (kb / 1024).toFixed(2) + ' MB';
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeHeader(header, index, seen) {
    let name = String(header || '').trim();
    if (!name) name = 'Column ' + (index + 1);
    const base = name;
    let counter = 2;
    while (seen.has(name)) {
      name = base + ' (' + counter + ')';
      counter += 1;
    }
    seen.add(name);
    return name;
  }

  function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    const input = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    for (let i = 0; i < input.length; i++) {
      const char = input[i];
      const next = input[i + 1];

      if (inQuotes) {
        if (char === '"') {
          if (next === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else {
          field += char;
        }
        continue;
      }

      if (char === '"') inQuotes = true;
      else if (char === ',') { row.push(field); field = ''; }
      else if (char === '\n') {
        row.push(field);
        const isEmptyLine = row.length === 1 && row[0].trim() === '';
        if (!isEmptyLine) rows.push(row);
        row = [];
        field = '';
      } else if (char === '\t') { row.push(field); field = ''; }
      else { field += char; }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      const isEmptyLine = row.length === 1 && row[0].trim() === '';
      if (!isEmptyLine) rows.push(row);
    }
    return rows;
  }

  function toNumber(value) {
    if (value === null || value === undefined) return null;
    let s = String(value).trim();
    if (!s) return null;

    let negative = false;
    if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1).trim(); }

    const isPercent = s.endsWith('%');
    if (isPercent) s = s.slice(0, -1).trim();

    s = s.replace(/[$€£¥₹\s]/g, '');

    if (/^[-+]?\d{1,3}(,\d{3})*(\.\d+)?$/.test(s) || /^[-+]?\d+(\.\d+)?$/.test(s)) {
      s = s.replace(/,/g, '');
    } else {
      const loose = s.replace(/,/g, '');
      if (!/^[-+]?\d+(\.\d+)?$/.test(loose)) return null;
      s = loose;
    }

    const num = Number(s);
    if (!Number.isFinite(num)) return null;
    return negative ? -num : num;
  }

  function detectNumericColumns(headers, rows) {
    const numeric = [];
    headers.forEach((header) => {
      let numericCount = 0;
      let nonEmptyCount = 0;
      for (let i = 0; i < rows.length; i++) {
        const raw = rows[i][header];
        if (raw === undefined || String(raw).trim() === '') continue;
        nonEmptyCount++;
        if (toNumber(raw) !== null) numericCount++;
      }
      if (nonEmptyCount > 0 && numericCount / nonEmptyCount >= 0.7) numeric.push(header);
    });
    return numeric;
  }

  function getPalette(count, alpha) {
    const base = [
      [139, 231, 202], [240, 201, 173], [148, 196, 255], [255, 229, 163],
      [196, 167, 255], [255, 168, 196], [158, 235, 177], [255, 190, 140]
    ];
    const colors = [];
    for (let i = 0; i < count; i++) {
      const c = base[i % base.length];
      colors.push(`rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`);
    }
    return colors;
  }

  function populateSelect(selectEl, options, placeholder, selectedValue) {
    selectEl.innerHTML = '';
    const ph = document.createElement('option');
    ph.value = '';
    ph.textContent = placeholder;
    selectEl.appendChild(ph);
    options.forEach((opt) => {
      const option = document.createElement('option');
      option.value = opt;
      option.textContent = opt;
      selectEl.appendChild(option);
    });
    if (selectedValue && options.includes(selectedValue)) selectEl.value = selectedValue;
    else selectEl.value = '';
  }

  function hasPrimary() { return state.primary.rows.length > 0 && state.primary.headers.length > 0; }
  function hasSecondary() { return state.secondary.rows.length > 0 && state.secondary.headers.length > 0; }

  function scrollToSection(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const navH = navbar ? navbar.offsetHeight : 0;
    const top = el.getBoundingClientRect().top + window.scrollY - navH - 16;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  // -----------------------------
  // CSV load
  // -----------------------------
  function parseFileText(text, fileName) {
    const matrix = parseCSV(text);
    if (!matrix.length) throw new Error('The file appears to be empty.');

    const seen = new Set();
    const headers = matrix[0].map((h, i) => normalizeHeader(h, i, seen));
    const rows = [];

    for (let i = 1; i < matrix.length; i++) {
      const rawRow = matrix[i];
      const hasValue = rawRow.some((cell) => String(cell || '').trim() !== '');
      if (!hasValue) continue;
      const obj = {};
      headers.forEach((header, idx) => { obj[header] = rawRow[idx] !== undefined ? String(rawRow[idx]).trim() : ''; });
      rows.push(obj);
    }

    if (!headers.length) throw new Error('No columns were found in this CSV.');
    if (!rows.length) throw new Error('No data rows were found. Make sure your CSV has a header row and at least one data row.');

    const MAX_ROWS = 5000;
    const trimmedRows = rows.length > MAX_ROWS ? rows.slice(0, MAX_ROWS) : rows;
    return { name: fileName, headers, rows: trimmedRows, totalRows: rows.length, trimmed: rows.length > MAX_ROWS };
  }

  function readFile(file, onSuccess, onError) {
    if (!file) return;
    const name = file.name || 'uploaded.csv';
    const isCsv = /\.csv$/i.test(name) || file.type === 'text/csv' || file.type === 'application/vnd.ms-excel';
    if (!isCsv) { onError(new Error('Please upload a valid .csv file.')); return; }
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) { onError(new Error('This file is too large for the frontend demo (max 10 MB).')); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      try { onSuccess(parseFileText(String(e.target.result || ''), name), file); }
      catch (err) { onError(err); }
    };
    reader.onerror = () => onError(new Error('Could not read the file. Please try again.'));
    reader.readAsText(file);
  }

  // -----------------------------
  // UI sync
  // -----------------------------
  function updatePrimaryUI(fileSizeText) {
    if (hasPrimary()) {
      workspaceStatusDot.classList.add('active');
      workspaceStatusText.textContent = `${state.primary.name} loaded`;
      genFileBadge.textContent = state.primary.name;
      genFileBadge.classList.add('active');
      genFileMeta.innerHTML = `<strong>${escapeHtml(state.primary.name)}</strong>${fileSizeText ? ' (' + escapeHtml(fileSizeText) + ')' : ''} · ${state.primary.rows.length} rows · ${state.primary.headers.length} columns`;
      compareFileABadge.textContent = state.primary.name;
      compareFileABadge.classList.add('active');
      compareFileAName.textContent = state.primary.name;
      compareFileAMeta.textContent = `${state.primary.rows.length} rows · ${state.primary.headers.length} columns`;
    } else {
      workspaceStatusDot.classList.remove('active');
      workspaceStatusText.textContent = 'No CSV uploaded yet';
      genFileBadge.textContent = 'No file';
      genFileBadge.classList.remove('active');
      genFileMeta.innerHTML = 'Upload a CSV file using the <strong>Upload CSV</strong> button in the navbar.';
      compareFileABadge.textContent = 'No file';
      compareFileABadge.classList.remove('active');
      compareFileAName.textContent = 'Upload a CSV using the navbar button first.';
      compareFileAMeta.textContent = 'This is your main file.';
    }

    rowCountChip.textContent = `${state.primary.rows.length} row${state.primary.rows.length === 1 ? '' : 's'}`;
    columnCountChip.textContent = `${state.primary.headers.length} column${state.primary.headers.length === 1 ? '' : 's'}`;
  }

  function updateSecondaryUI() {
    if (hasSecondary()) {
      compareFileBBadge.textContent = state.secondary.name;
      compareFileBBadge.classList.add('active');
      compareFileBName.textContent = state.secondary.name;
      compareFileBMeta.textContent = `${state.secondary.rows.length} rows · ${state.secondary.headers.length} columns`;
    } else {
      compareFileBBadge.textContent = 'No file';
      compareFileBBadge.classList.remove('active');
      compareFileBName.textContent = 'No comparison file selected.';
      compareFileBMeta.textContent = 'Add another CSV to compare against File A.';
    }
    summaryRowsA.textContent = String(state.primary.rows.length || 0);
    summaryRowsB.textContent = String(state.secondary.rows.length || 0);
  }

  function setMode(mode) {
    state.mode = mode;
    const isGenerate = mode === 'generate';
    generatePanel.hidden = !isGenerate;
    comparePanel.hidden = isGenerate;
    modeGenerateBtn.classList.toggle('active', isGenerate);
    modeCompareBtn.classList.toggle('active', !isGenerate);
    modeGenerateBtn.setAttribute('aria-selected', String(isGenerate));
    modeCompareBtn.setAttribute('aria-selected', String(!isGenerate));
  }

  // -----------------------------
  // Generate chart
  // -----------------------------
  function renderTable(headers, rows) {
    if (!headers.length || !rows.length) {
      tableHead.innerHTML = '';
      tableBody.innerHTML = '';
      dataTable.classList.remove('active');
      tableEmpty.style.display = 'block';
      previewSub.textContent = 'Showing the first rows of your file';
      return;
    }
    const previewRows = rows.slice(0, 12);
    tableHead.innerHTML = '<tr>' + headers.map((h) => '<th>' + escapeHtml(h) + '</th>').join('') + '</tr>';
    tableBody.innerHTML = previewRows.map((row) => '<tr>' + headers.map((h) => '<td>' + escapeHtml(row[h] ?? '') + '</td>').join('') + '</tr>').join('');
    dataTable.classList.add('active');
    tableEmpty.style.display = 'none';
    previewSub.textContent = `Showing ${previewRows.length} of ${rows.length} row${rows.length === 1 ? '' : 's'}`;
  }

  function destroyChart() { if (state.chart) { state.chart.destroy(); state.chart = null; } }
  function showChart() { chartEmpty.style.display = 'none'; chartWrap.classList.add('active'); }
  function hideChart() { chartEmpty.style.display = 'flex'; chartWrap.classList.remove('active'); }

  function configureGenerateControls() {
    if (!hasPrimary()) {
      populateSelect(xAxisEl, [], 'Upload a file first', '');
      populateSelect(yAxisEl, [], 'Upload a file first', '');
      xAxisEl.disabled = true;
      yAxisEl.disabled = true;
      renderBtn.disabled = true;
      renderTable([], []);
      destroyChart();
      hideChart();
      chartTitle.textContent = 'Your graph will appear here';
      return;
    }

    const headers = state.primary.headers;
    const numeric = detectNumericColumns(headers, state.primary.rows);
    const defaultX = headers[0] || '';
    const defaultY = numeric[0] || headers.find((h) => h !== defaultX) || headers[1] || headers[0] || '';

    populateSelect(xAxisEl, headers, 'Select a column', defaultX);
    populateSelect(yAxisEl, headers, 'Select a numeric column', defaultY);
    xAxisEl.disabled = false;
    yAxisEl.disabled = false;
    renderBtn.disabled = false;
    renderTable(headers, state.primary.rows);
  }

  function renderGenerateChart() {
    if (!hasPrimary()) {
      setStatus(statusMessage, 'Upload a CSV file first using the "Upload CSV" button.', 'error');
      scrollToSection('workspace');
      return;
    }

    const xKey = xAxisEl.value;
    const yKey = yAxisEl.value;
    const type = chartTypeEl.value;

    if (!xKey || !yKey) { setStatus(statusMessage, 'Choose both X-axis and Y-axis columns.', 'error'); return; }
    if (xKey === yKey) { setStatus(statusMessage, 'X-axis and Y-axis should be different columns.', 'error'); return; }

    const labels = [];
    const values = [];
    let skipped = 0;

    state.primary.rows.forEach((row, index) => {
      const num = toNumber(row[yKey]);
      if (num === null) { skipped++; return; }
      const label = String(row[xKey] ?? '').trim() || `Row ${index + 1}`;
      labels.push(label);
      values.push(num);
    });

    if (!values.length) {
      setStatus(statusMessage, 'The selected Y-axis column has no numeric values to plot.', 'error');
      destroyChart();
      hideChart();
      chartTitle.textContent = 'Your graph will appear here';
      return;
    }

    const isDoughnut = type === 'doughnut';
    const isArea = type === 'area';
    const chartJsType = isArea ? 'line' : type;

    destroyChart();
    state.chart = new Chart(chartCanvas.getContext('2d'), {
      type: chartJsType,
      data: {
        labels,
        datasets: [{
          label: yKey,
          data: values,
          borderColor: isDoughnut ? getPalette(values.length, 0.9) : 'rgba(139, 231, 202, 0.95)',
          backgroundColor: isDoughnut
            ? getPalette(values.length, 0.72)
            : (isArea ? 'rgba(139, 231, 202, 0.22)' : (type === 'bar' ? 'rgba(139, 231, 202, 0.62)' : 'rgba(139, 231, 202, 0.25)')),
          borderWidth: isDoughnut ? 1 : 2.5,
          pointRadius: (isArea || type === 'line') ? 2.5 : 0,
          pointHoverRadius: (isArea || type === 'line') ? 4 : 0,
          pointBackgroundColor: '#a3f3de',
          pointBorderColor: '#a3f3de',
          tension: (isArea || type === 'line') ? 0.35 : 0,
          fill: isArea,
          borderRadius: type === 'bar' ? 8 : 0,
          maxBarThickness: 56,
          hoverOffset: isDoughnut ? 8 : 0,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 450 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: isDoughnut ? 'bottom' : 'top',
            labels: { color: '#dbeae7', boxWidth: 12, boxHeight: 12, usePointStyle: true, pointStyle: 'circle', padding: 16, font: { family: "'DM Sans', sans-serif", size: 13, weight: '500' } }
          },
          tooltip: { backgroundColor: 'rgba(14, 28, 29, 0.96)', titleColor: '#f1f7f6', bodyColor: '#d6e7e3', borderColor: 'rgba(255,255,255,0.12)', borderWidth: 1, padding: 10 }
        },
        scales: isDoughnut ? {} : {
          x: { ticks: { color: '#c7d8d4', maxRotation: 0, autoSkip: true, maxTicksLimit: 10, font: { family: "'DM Sans', sans-serif", size: 12 } }, grid: { color: 'rgba(255,255,255,0.06)', drawBorder: false }, border: { display: false } },
          y: { ticks: { color: '#c7d8d4', font: { family: "'DM Sans', sans-serif", size: 12 } }, grid: { color: 'rgba(255,255,255,0.08)', drawBorder: false }, border: { display: false }, beginAtZero: type === 'bar' || isArea }
        }
      }
    });

    showChart();
    chartTitle.textContent = `${yKey} by ${xKey}`;
    if (skipped > 0) setStatus(statusMessage, `Graph rendered. Skipped ${skipped} row${skipped === 1 ? '' : 's'} with non-numeric "${yKey}" values.`, 'success');
    else setStatus(statusMessage, 'Graph rendered successfully.', 'success');
  }

  // -----------------------------
  // Compare chart
  // -----------------------------
  function destroyCompareChart() { if (state.compareChart) { state.compareChart.destroy(); state.compareChart = null; } }
  function showCompareChart() { compareChartEmpty.style.display = 'none'; compareChartWrap.classList.add('active'); }
  function hideCompareChart() { compareChartEmpty.style.display = 'flex'; compareChartWrap.classList.remove('active'); }

  function commonHeaders() {
    if (!hasPrimary() || !hasSecondary()) return [];
    const b = new Set(state.secondary.headers);
    return state.primary.headers.filter((h) => b.has(h));
  }

  function configureCompareControls() {
    updateSecondaryUI();
    summaryMatched.textContent = '0';
    compareRowCountChip.textContent = '0 matched rows';

    if (!hasPrimary() || !hasSecondary()) {
      populateSelect(compareKeyEl, [], 'Upload both files first', '');
      populateSelect(compareValueEl, [], 'Upload both files first', '');
      compareKeyEl.disabled = true;
      compareValueEl.disabled = true;
      renderCompareBtn.disabled = true;
      destroyCompareChart();
      hideCompareChart();
      compareChartTitle.textContent = 'Comparison graph will appear here';
      return;
    }

    const common = commonHeaders();
    if (!common.length) {
      populateSelect(compareKeyEl, [], 'No common columns found', '');
      populateSelect(compareValueEl, [], 'No common columns found', '');
      compareKeyEl.disabled = true;
      compareValueEl.disabled = true;
      renderCompareBtn.disabled = true;
      setStatus(compareStatusMessage, 'These files have no common column names to compare. Use matching headers (like Month, Name, ID).', 'error');
      return;
    }

    const numericA = new Set(detectNumericColumns(state.primary.headers, state.primary.rows));
    const numericB = new Set(detectNumericColumns(state.secondary.headers, state.secondary.rows));
    const numericCommon = common.filter((h) => numericA.has(h) && numericB.has(h));

    const defaultKey = common.includes('Month') ? 'Month' : (common.includes('Date') ? 'Date' : common[0]);
    const valueOptions = numericCommon.length ? numericCommon : common.filter((h) => h !== defaultKey);
    const defaultValue = valueOptions[0] || common.find((h) => h !== defaultKey) || common[0];

    populateSelect(compareKeyEl, common, 'Select a key column', defaultKey);
    populateSelect(compareValueEl, valueOptions.length ? valueOptions : common, numericCommon.length ? 'Select a numeric column' : 'Select a column to compare', defaultValue);

    compareKeyEl.disabled = false;
    compareValueEl.disabled = false;
    renderCompareBtn.disabled = false;

    if (!numericCommon.length) {
      setStatus(compareStatusMessage, 'No shared numeric columns were detected. You can still try, but non-numeric values will be skipped.', 'error');
    } else {
      setStatus(compareStatusMessage, 'Ready to compare. Pick a key and a value column.', 'success');
    }
  }

  function aggregateByKey(rows, key, valueKey) {
    const map = new Map();
    rows.forEach((row) => {
      const rawKey = String(row[key] ?? '').trim();
      if (!rawKey) return;
      const num = toNumber(row[valueKey]);
      if (num === null) return;
      if (!map.has(rawKey)) map.set(rawKey, { sum: 0, count: 0 });
      const entry = map.get(rawKey);
      entry.sum += num;
      entry.count += 1;
    });
    const out = new Map();
    map.forEach((v, k) => out.set(k, v.sum / v.count));
    return out;
  }

  function renderCompareChart() {
    if (!hasPrimary()) {
      setStatus(compareStatusMessage, 'Upload File A using the "Upload CSV" button first.', 'error');
      scrollToSection('workspace');
      return;
    }
    if (!hasSecondary()) {
      setStatus(compareStatusMessage, 'Upload a second CSV file to compare.', 'error');
      return;
    }

    const key = compareKeyEl.value;
    const valueKey = compareValueEl.value;
    if (!key || !valueKey) { setStatus(compareStatusMessage, 'Select both a key and a value column.', 'error'); return; }
    if (key === valueKey) { setStatus(compareStatusMessage, 'Key and value columns should be different.', 'error'); return; }

    const mapA = aggregateByKey(state.primary.rows, key, valueKey);
    const mapB = aggregateByKey(state.secondary.rows, key, valueKey);

    const labels = [];
    const seen = new Set();
    state.primary.rows.forEach((row) => {
      const k = String(row[key] ?? '').trim();
      if (k && (mapA.has(k) || mapB.has(k)) && !seen.has(k)) { seen.add(k); labels.push(k); }
    });
    state.secondary.rows.forEach((row) => {
      const k = String(row[key] ?? '').trim();
      if (k && (mapA.has(k) || mapB.has(k)) && !seen.has(k)) { seen.add(k); labels.push(k); }
    });

    const valuesA = labels.map((k) => mapA.has(k) ? mapA.get(k) : null);
    const valuesB = labels.map((k) => mapB.has(k) ? mapB.get(k) : null);
    const matched = labels.filter((k) => mapA.has(k) && mapB.has(k)).length;

    if (!labels.length) {
      setStatus(compareStatusMessage, 'No comparable numeric data found for the selected columns.', 'error');
      destroyCompareChart();
      hideCompareChart();
      compareChartTitle.textContent = 'Comparison graph will appear here';
      summaryMatched.textContent = '0';
      compareRowCountChip.textContent = '0 matched rows';
      return;
    }

    destroyCompareChart();
    state.compareChart = new Chart(compareChartCanvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: state.primary.name || 'File A',
            data: valuesA,
            backgroundColor: 'rgba(139, 231, 202, 0.62)',
            borderColor: 'rgba(139, 231, 202, 0.95)',
            borderWidth: 1.5,
            borderRadius: 7,
            maxBarThickness: 52,
          },
          {
            label: state.secondary.name || 'File B',
            data: valuesB,
            backgroundColor: 'rgba(240, 201, 173, 0.58)',
            borderColor: 'rgba(240, 201, 173, 0.95)',
            borderWidth: 1.5,
            borderRadius: 7,
            maxBarThickness: 52,
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 450 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: true, position: 'top', labels: { color: '#dbeae7', boxWidth: 12, boxHeight: 12, usePointStyle: true, pointStyle: 'circle', padding: 16, font: { family: "'DM Sans', sans-serif", size: 13, weight: '500' } } },
          tooltip: { backgroundColor: 'rgba(14, 28, 29, 0.96)', titleColor: '#f1f7f6', bodyColor: '#d6e7e3', borderColor: 'rgba(255,255,255,0.12)', borderWidth: 1, padding: 10 }
        },
        scales: {
          x: { ticks: { color: '#c7d8d4', maxRotation: 0, autoSkip: true, maxTicksLimit: 10, font: { family: "'DM Sans', sans-serif", size: 12 } }, grid: { color: 'rgba(255,255,255,0.05)', drawBorder: false }, border: { display: false } },
          y: { ticks: { color: '#c7d8d4', font: { family: "'DM Sans', sans-serif", size: 12 } }, grid: { color: 'rgba(255,255,255,0.08)', drawBorder: false }, border: { display: false }, beginAtZero: true }
        }
      }
    });

    showCompareChart();
    compareChartTitle.textContent = `${valueKey} comparison by ${key}`;
    summaryMatched.textContent = String(matched);
    compareRowCountChip.textContent = `${matched} matched key${matched === 1 ? '' : 's'}`;
    setStatus(compareStatusMessage, `Comparison ready. Matched ${matched} key${matched === 1 ? '' : 's'} across both files.`, 'success');
  }

  // -----------------------------
  // Sample charts (landing)
  // -----------------------------
  function renderSampleCharts() {
    if (!window.Chart) return;

    const singleEl = document.getElementById('sampleChartSingle');
    const compareEl = document.getElementById('sampleChartCompare');

    const commonOpts = {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: {
            color: '#dbeae7',
            boxWidth: 12, boxHeight: 12, usePointStyle: true, pointStyle: 'circle', padding: 14,
            font: { family: "'DM Sans', sans-serif", size: 12, weight: '500' }
          }
        },
        tooltip: { enabled: true, backgroundColor: 'rgba(14, 28, 29, 0.96)', titleColor: '#f1f7f6', bodyColor: '#d6e7e3', borderColor: 'rgba(255,255,255,0.12)', borderWidth: 1 }
      },
      scales: {
        x: { ticks: { color: '#b9c9c5', font: { family: "'DM Sans', sans-serif", size: 11 } }, grid: { color: 'rgba(255,255,255,0.05)', drawBorder: false }, border: { display: false } },
        y: { ticks: { color: '#b9c9c5', font: { family: "'DM Sans', sans-serif", size: 11 } }, grid: { color: 'rgba(255,255,255,0.07)', drawBorder: false }, border: { display: false }, beginAtZero: true }
      }
    };

    if (singleEl) {
      state.sampleSingle = new Chart(singleEl.getContext('2d'), {
        type: 'line',
        data: {
          labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'],
          datasets: [{
            label: 'Revenue',
            data: [12000, 15000, 18000, 16000, 21000, 24000, 28000],
            borderColor: 'rgba(139, 231, 202, 0.95)',
            backgroundColor: 'rgba(139, 231, 202, 0.18)',
            borderWidth: 2.5,
            pointRadius: 2.5,
            pointHoverRadius: 4,
            pointBackgroundColor: '#a3f3de',
            tension: 0.35,
            fill: true
          }]
        },
        options: commonOpts
      });
    }

    if (compareEl) {
      state.sampleCompare = new Chart(compareEl.getContext('2d'), {
        type: 'bar',
        data: {
          labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
          datasets: [
            {
              label: 'Product A',
              data: [120, 150, 170, 140, 210, 240],
              backgroundColor: 'rgba(139, 231, 202, 0.62)',
              borderColor: 'rgba(139, 231, 202, 0.95)',
              borderWidth: 1.5,
              borderRadius: 7,
              maxBarThickness: 42
            },
            {
              label: 'Product B',
              data: [100, 130, 160, 170, 190, 220],
              backgroundColor: 'rgba(240, 201, 173, 0.58)',
              borderColor: 'rgba(240, 201, 173, 0.95)',
              borderWidth: 1.5,
              borderRadius: 7,
              maxBarThickness: 42
            }
          ]
        },
        options: commonOpts
      });
    }
  }

  async function downloadSampleCSV() {
    const url = 'https://raw.githubusercontent.com/plotly/datasets/master/2014_apple_stock.csv';
    const btn = downloadSampleCsvBtn;
    const original = btn ? btn.innerHTML : '';

    try {
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>Downloading...</span>';
      }

      const res = await fetch(url);
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const a = document.createElement('a');
      const objectUrl = URL.createObjectURL(blob);
      a.href = objectUrl;
      a.download = 'sample-apple-stock.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);

      if (btn) btn.innerHTML = '<span>Downloaded!</span>';
      setTimeout(() => {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = original;
        }
      }, 1400);
    } catch (err) {
      // Fallback: open source in a new tab
      window.open(url, '_blank', 'noopener');
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = original;
      }
    }
  }

  // -----------------------------
  // Actions / events
  // -----------------------------
  function handlePrimaryFile(file) {
    readFile(
      file,
      (parsed, originalFile) => {
        state.primary = { name: parsed.name, headers: parsed.headers, rows: parsed.rows };
        updatePrimaryUI(formatFileSize(originalFile.size));
        configureGenerateControls();
        destroyChart();
        hideChart();
        chartTitle.textContent = 'Ready to visualize';

        if (hasPrimary() && xAxisEl.value && yAxisEl.value) {
          renderGenerateChart();
        } else {
          setStatus(statusMessage, 'File loaded. Choose columns to render a graph.', 'success');
        }

        configureCompareControls();
        scrollToSection('workspace');
        setMode('generate');

        if (parsed.trimmed) {
          setStatus(statusMessage, 'File loaded (showing first 5000 rows for performance).', 'success');
        }
      },
      (err) => {
        setMode('generate');
        scrollToSection('workspace');
        setStatus(statusMessage, err.message || 'Could not load the CSV file.', 'error');
      }
    );
  }

  function handleSecondaryFile(file) {
    readFile(
      file,
      (parsed, originalFile) => {
        state.secondary = { name: parsed.name, headers: parsed.headers, rows: parsed.rows };
        updateSecondaryUI();
        configureCompareControls();
        setStatus(compareStatusMessage, parsed.trimmed
          ? 'Second file loaded (showing first 5000 rows). Choose columns and compare.'
          : `Second file loaded (${formatFileSize(originalFile.size)}). Ready to compare.`, 'success');
      },
      (err) => {
        setStatus(compareStatusMessage, err.message || 'Could not load the second CSV file.', 'error');
      }
    );
  }

  function loadSampleSecondary() {
    const sample = `Month,Revenue,Expenses,Customers
Jan,10000,7600,110
Feb,13500,8800,130
Mar,16500,9800,160
Apr,17000,9900,150
May,19000,10800,175
Jun,26000,13200,240
`;
    try {
      const parsed = parseFileText(sample, 'sample-comparison.csv');
      state.secondary = { name: parsed.name, headers: parsed.headers, rows: parsed.rows };
      updateSecondaryUI();
      configureCompareControls();
      setStatus(compareStatusMessage, 'Sample comparison file loaded. You can now compare.', 'success');
    } catch (err) {
      setStatus(compareStatusMessage, 'Could not load sample file.', 'error');
    }
  }

  function resetAll() {
    destroyChart();
    destroyCompareChart();

    state.primary = { name: '', headers: [], rows: [] };
    state.secondary = { name: '', headers: [], rows: [] };

    csvInput.value = '';
    csvInputB.value = '';

    updatePrimaryUI();
    updateSecondaryUI();
    configureGenerateControls();
    configureCompareControls();

    chartTypeEl.value = 'line';
    chartTitle.textContent = 'Your graph will appear here';
    compareChartTitle.textContent = 'Comparison graph will appear here';
    summaryMatched.textContent = '0';
    compareRowCountChip.textContent = '0 matched rows';

    setStatus(statusMessage, '');
    setStatus(compareStatusMessage, '');
    setMode('generate');
  }

  function bindEvents() {
    const heroTitle = document.getElementById('heroTitle');
    const heroCenter = document.querySelector('.hero-center');
    const heroSection = document.querySelector('.hero');

    // Reveal hero title from bottom (RIKO-style)
    const revealHeroTitle = () => {
      if (!heroTitle) return;
      // Trigger after a tick so the transition plays
      requestAnimationFrame(() => {
        heroTitle.classList.add('is-visible');
      });
    };

    // Navbar scroll / mobile + hero scroll animation
    const onScroll = () => {
      const y = window.scrollY || 0;
      if (navbar) navbar.classList.toggle('scrolled', y > 10);

      // Scroll animation for hero text/content
      if (heroSection && heroCenter) {
        const h = heroSection.offsetHeight || 1;
        const progress = Math.min(Math.max(y / (h * 0.55), 0), 1);
        const move = progress * 60;
        const fade = 1 - progress * 0.45;
        const scale = 1 - progress * 0.04;
        heroCenter.style.transform = `translate3d(0, ${move}px, 0) scale(${scale})`;
        heroCenter.style.opacity = String(fade);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    revealHeroTitle();

    if (navToggle && navMenu) {
      navToggle.addEventListener('click', () => {
        const isOpen = navMenu.classList.toggle('open');
        navToggle.classList.toggle('active', isOpen);
        navToggle.setAttribute('aria-expanded', String(isOpen));
        document.body.classList.toggle('nav-open', isOpen);
      });

      navMenu.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', () => {
          navMenu.classList.remove('open');
          navToggle.classList.remove('active');
          navToggle.setAttribute('aria-expanded', 'false');
          document.body.classList.remove('nav-open');
        });
      });
    }

    // File inputs
    csvInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handlePrimaryFile(file);
    });

    csvInputB.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleSecondaryFile(file);
    });

    // Mode switch
    modeGenerateBtn.addEventListener('click', () => setMode('generate'));
    modeCompareBtn.addEventListener('click', () => {
      setMode('compare');
      configureCompareControls();
      if (!hasPrimary()) setStatus(compareStatusMessage, 'Upload File A using the "Upload CSV" button first, then add a second CSV.', 'error');
    });

    // Generate controls
    renderBtn.addEventListener('click', renderGenerateChart);
    resetBtn.addEventListener('click', resetAll);
    [chartTypeEl, xAxisEl, yAxisEl].forEach((el) => {
      el.addEventListener('change', () => {
        if (hasPrimary() && xAxisEl.value && yAxisEl.value) renderGenerateChart();
      });
    });

    // Compare controls
    renderCompareBtn.addEventListener('click', renderCompareChart);
    compareKeyEl.addEventListener('change', () => {
      if (compareValueEl.value === compareKeyEl.value) {
        const options = Array.from(compareValueEl.options).map(o => o.value).filter(Boolean);
        const alt = options.find(v => v !== compareKeyEl.value);
        if (alt) compareValueEl.value = alt;
      }
    });
    loadSampleCompareBtn.addEventListener('click', () => {
      loadSampleSecondary();
      if (hasPrimary() && hasSecondary() && compareKeyEl.value && compareValueEl.value) {
        renderCompareChart();
      }
    });

    // Sample CSV download
    if (downloadSampleCsvBtn) {
      downloadSampleCsvBtn.addEventListener('click', downloadSampleCSV);
    }

    // CTA buttons scroll to workspace
    if (tryGrafiNowBtn) {
      tryGrafiNowBtn.addEventListener('click', (e) => {
        // anchor will work, but ensure smooth offset behavior
        e.preventDefault();
        scrollToSection('workspace');
      });
    }
    if (navTryBtn) {
      navTryBtn.addEventListener('click', (e) => {
        e.preventDefault();
        scrollToSection('workspace');
      });
    }

    // Close mobile menu on outside click
    document.addEventListener('click', (e) => {
      if (!navMenu || !navToggle) return;
      if (!navMenu.classList.contains('open')) return;
      if (navMenu.contains(e.target) || navToggle.contains(e.target)) return;
      navMenu.classList.remove('open');
      navToggle.classList.remove('active');
      navToggle.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('nav-open');
    });
  }

  // -----------------------------
  // Init
  // -----------------------------
  function init() {
    if (window.Chart) {
      Chart.defaults.color = '#d7e7e3';
      Chart.defaults.font.family = "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
    }
    bindEvents();
    renderSampleCharts();
    resetAll();

    // Re-run scroll positioning after layout/fonts settle
    window.addEventListener('load', () => {
      window.dispatchEvent(new Event('scroll'));
    }, { once: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
