/**
 * Grafi App Page
 * Upload CSV, analyze via pandas backend (with local fallback), generate/compare charts.
 */
(() => {
  'use strict';

  const state = {
    mode: 'generate',
    primary: { name: '', headers: [], rows: [], rawText: '' },
    secondary: { name: '', headers: [], rows: [], rawText: '' },
    chart: null,
    compareChart: null,
  };

  const $ = (id) => document.getElementById(id);

  const navbar = $('navbar');
  const navToggle = $('navToggle');
  const navMenu = $('navMenu');

  const csvInputA = $('csvInputA');
  const csvInputB = $('csvInputB');

  const workspaceStatusDot = $('workspaceStatusDot');
  const workspaceStatusText = $('workspaceStatusText');
  const fileABadge = $('fileABadge');
  const fileAName = $('fileAName');
  const fileAMeta = $('fileAMeta');
  const fileBBadge = $('fileBBadge');
  const fileBName = $('fileBName');
  const fileBMeta = $('fileBMeta');

  const modeGenerateBtn = $('modeGenerateBtn');
  const modeCompareBtn = $('modeCompareBtn');
  const generatePanel = $('generatePanel');
  const comparePanel = $('comparePanel');

  // Generate
  const genFileBadge = $('genFileBadge');
  const genFileMeta = $('genFileMeta');
  const chartTypeEl = $('chartType');
  const xAxisEl = $('xAxis');
  const yAxisEl = $('yAxis');
  const renderBtn = $('renderBtn');
  const resetBtn = $('resetBtn');
  const statusMessage = $('statusMessage');
  const chartTitle = $('chartTitle');
  const rowCountChip = $('rowCountChip');
  const columnCountChip = $('columnCountChip');
  const chartEmpty = $('chartEmpty');
  const chartWrap = $('chartWrap');
  const chartCanvas = $('chartCanvas');
  const tableEmpty = $('tableEmpty');
  const dataTable = $('dataTable');
  const tableHead = $('tableHead');
  const tableBody = $('tableBody');
  const previewSub = $('previewSub');

  // Compare
  const compareKeyEl = $('compareKey');
  const compareValueEl = $('compareValue');
  const renderCompareBtn = $('renderCompareBtn');
  const compareStatusMessage = $('compareStatusMessage');
  const compareChartTitle = $('compareChartTitle');
  const compareRowCountChip = $('compareRowCountChip');
  const compareChartEmpty = $('compareChartEmpty');
  const compareChartWrap = $('compareChartWrap');
  const compareChartCanvas = $('compareChartCanvas');
  const summaryRowsA = $('summaryRowsA');
  const summaryRowsB = $('summaryRowsB');
  const summaryMatched = $('summaryMatched');
  const loadSampleCompareBtn = $('loadSampleCompareBtn');

  // Analysis
  const analysisSourceChip = $('analysisSourceChip');
  const analysisStatus = $('analysisStatus');
  const statRows = $('statRows');
  const statCols = $('statCols');
  const statNumeric = $('statNumeric');
  const statMissing = $('statMissing');
  const summaryEmpty = $('summaryEmpty');
  const summaryTable = $('summaryTable');
  const summaryBody = $('summaryBody');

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
    while (seen.has(name)) { name = base + ' (' + counter + ')'; counter += 1; }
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
          if (next === '"') { field += '"'; i++; } else { inQuotes = false; }
        } else { field += char; }
        continue;
      }
      if (char === '"') inQuotes = true;
      else if (char === ',') { row.push(field); field = ''; }
      else if (char === '\n') {
        row.push(field);
        const isEmptyLine = row.length === 1 && row[0].trim() === '';
        if (!isEmptyLine) rows.push(row);
        row = []; field = '';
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
  }

  function hasPrimary() { return state.primary.rows.length > 0 && state.primary.headers.length > 0; }
  function hasSecondary() { return state.secondary.rows.length > 0 && state.secondary.headers.length > 0; }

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
    return { name: fileName, headers, rows: trimmedRows, totalRows: rows.length, trimmed: rows.length > MAX_ROWS, rawText: text };
  }

  function readFile(file, onSuccess, onError) {
    if (!file) return;
    const name = file.name || 'uploaded.csv';
    const isCsv = /\.csv$/i.test(name) || file.type === 'text/csv' || file.type === 'application/vnd.ms-excel';
    if (!isCsv) { onError(new Error('Please upload a valid .csv file.')); return; }
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) { onError(new Error('This file is too large (max 10 MB).')); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      try { onSuccess(parseFileText(String(e.target.result || ''), name), file); }
      catch (err) { onError(err); }
    };
    reader.onerror = () => onError(new Error('Could not read the file. Please try again.'));
    reader.readAsText(file);
  }

  function updatePrimaryUI(fileSizeText) {
    if (hasPrimary()) {
      workspaceStatusDot.classList.add('active');
      workspaceStatusText.textContent = `${state.primary.name} loaded`;
      fileABadge.textContent = state.primary.name;
      fileABadge.classList.add('active');
      fileAName.textContent = state.primary.name;
      fileAMeta.textContent = `${state.primary.rows.length} rows · ${state.primary.headers.length} columns${fileSizeText ? ' · ' + fileSizeText : ''}`;
      genFileBadge.textContent = state.primary.name;
      genFileBadge.classList.add('active');
      genFileMeta.innerHTML = `<strong>${escapeHtml(state.primary.name)}</strong> · ${state.primary.rows.length} rows · ${state.primary.headers.length} columns`;
    } else {
      workspaceStatusDot.classList.remove('active');
      workspaceStatusText.textContent = 'No CSV uploaded yet';
      fileABadge.textContent = 'No file';
      fileABadge.classList.remove('active');
      fileAName.textContent = 'No CSV uploaded yet.';
      fileAMeta.textContent = 'Upload a CSV to analyze and visualize it.';
      genFileBadge.textContent = 'No file';
      genFileBadge.classList.remove('active');
      genFileMeta.innerHTML = 'Upload a CSV to get started.';
    }
    rowCountChip.textContent = `${state.primary.rows.length} row${state.primary.rows.length === 1 ? '' : 's'}`;
    columnCountChip.textContent = `${state.primary.headers.length} column${state.primary.headers.length === 1 ? '' : 's'}`;
  }

  function updateSecondaryUI() {
    if (hasSecondary()) {
      fileBBadge.textContent = state.secondary.name;
      fileBBadge.classList.add('active');
      fileBName.textContent = state.secondary.name;
      fileBMeta.textContent = `${state.secondary.rows.length} rows · ${state.secondary.headers.length} columns`;
    } else {
      fileBBadge.textContent = 'No file';
      fileBBadge.classList.remove('active');
      fileBName.textContent = 'No second CSV added.';
      fileBMeta.textContent = 'Add another CSV to compare datasets.';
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
  }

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

  function buildChartConfig(type, labels, values, xKey, yKey) {
    const isPieLike = type === 'pie' || type === 'doughnut';
    const isRadar = type === 'radar';
    const isScatter = type === 'scatter';
    const isArea = type === 'area';
    const chartJsType = isArea ? 'line' : type;

    let data;
    if (isScatter) {
      const points = [];
      for (let i = 0; i < state.primary.rows.length; i++) {
        const row = state.primary.rows[i];
        const xNum = toNumber(row[xKey]);
        const yNum = toNumber(row[yKey]);
        if (xNum === null || yNum === null) continue;
        points.push({ x: xNum, y: yNum });
      }
      data = {
        datasets: [{
          label: `${yKey} vs ${xKey}`,
          data: points,
          backgroundColor: 'rgba(139, 231, 202, 0.55)',
          borderColor: 'rgba(139, 231, 202, 0.95)',
          pointRadius: 4,
          pointHoverRadius: 5,
          showLine: false,
        }]
      };
      return { chartJsType: 'scatter', data, isPieLike, isRadar, isScatter: true, pointsCount: points.length };
    }

    data = {
      labels,
      datasets: [{
        label: yKey,
        data: values,
        borderColor: isPieLike ? getPalette(values.length, 0.9) : 'rgba(139, 231, 202, 0.95)',
        backgroundColor: isPieLike
          ? getPalette(values.length, 0.72)
          : (isRadar ? 'rgba(139, 231, 202, 0.20)' : (isArea ? 'rgba(139, 231, 202, 0.22)' : (type === 'bar' ? 'rgba(139, 231, 202, 0.62)' : 'rgba(139, 231, 202, 0.18)'))),
        borderWidth: isPieLike ? 1 : 2.5,
        pointRadius: (type === 'line' || isArea || isRadar) ? 2.5 : 0,
        pointHoverRadius: (type === 'line' || isArea || isRadar) ? 4 : 0,
        pointBackgroundColor: '#a3f3de',
        pointBorderColor: '#a3f3de',
        tension: (type === 'line' || isArea || isRadar) ? 0.35 : 0,
        fill: isArea || isRadar,
        borderRadius: type === 'bar' ? 8 : 0,
        maxBarThickness: 56,
        hoverOffset: isPieLike ? 8 : 0,
      }]
    };

    return { chartJsType, data, isPieLike, isRadar, isScatter: false, pointsCount: values.length };
  }

  function renderGenerateChart() {
    if (!hasPrimary()) {
      setStatus(statusMessage, 'Upload a CSV file first.', 'error');
      return;
    }
    const xKey = xAxisEl.value;
    const yKey = yAxisEl.value;
    const type = chartTypeEl.value;
    if (!xKey || !yKey) { setStatus(statusMessage, 'Choose both X-axis and Y-axis columns.', 'error'); return; }
    if (xKey === yKey && type !== 'radar') { setStatus(statusMessage, 'X-axis and Y-axis should be different columns.', 'error'); return; }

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

    const built = buildChartConfig(type, labels, values, xKey, yKey);
    if (built.isScatter) {
      if (built.pointsCount === 0) {
        setStatus(statusMessage, 'Scatter plot needs numeric values in both selected columns.', 'error');
        destroyChart(); hideChart(); chartTitle.textContent = 'Your graph will appear here'; return;
      }
    } else if (!values.length) {
      setStatus(statusMessage, 'The selected Y-axis column has no numeric values to plot.', 'error');
      destroyChart(); hideChart(); chartTitle.textContent = 'Your graph will appear here'; return;
    }

    destroyChart();
    state.chart = new Chart(chartCanvas.getContext('2d'), {
      type: built.chartJsType,
      data: built.data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 450 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: (built.isPieLike) ? 'bottom' : 'top',
            labels: { color: '#dbeae7', boxWidth: 12, boxHeight: 12, usePointStyle: true, pointStyle: 'circle', padding: 16, font: { family: "'DM Sans', sans-serif", size: 13, weight: '500' } }
          },
          tooltip: { backgroundColor: 'rgba(14, 28, 29, 0.96)', titleColor: '#f1f7f6', bodyColor: '#d6e7e3', borderColor: 'rgba(255,255,255,0.12)', borderWidth: 1, padding: 10 }
        },
        scales: (built.isPieLike || built.isRadar) ? (built.isRadar ? {
          r: {
            angleLines: { color: 'rgba(255,255,255,0.08)' },
            grid: { color: 'rgba(255,255,255,0.08)' },
            pointLabels: { color: '#d7e7e3', font: { family: "'DM Sans', sans-serif", size: 12 } },
            ticks: { color: '#c7d8d4', backdropColor: 'transparent' }
          }
        } : {}) : {
          x: {
            type: built.isScatter ? 'linear' : 'category',
            ticks: { color: '#c7d8d4', maxRotation: 0, autoSkip: true, maxTicksLimit: 10, font: { family: "'DM Sans', sans-serif", size: 12 } },
            grid: { color: 'rgba(255,255,255,0.06)', drawBorder: false },
            border: { display: false },
            title: built.isScatter ? { display: true, text: xKey, color: '#cfe2dd' } : undefined
          },
          y: {
            ticks: { color: '#c7d8d4', font: { family: "'DM Sans', sans-serif", size: 12 } },
            grid: { color: 'rgba(255,255,255,0.08)', drawBorder: false },
            border: { display: false },
            beginAtZero: type === 'bar' || isArea,
            title: built.isScatter ? { display: true, text: yKey, color: '#cfe2dd' } : undefined
          }
        }
      }
    });

    showChart();
    chartTitle.textContent = built.isScatter ? `${yKey} vs ${xKey}` : `${yKey} by ${xKey}`;
    if (!built.isScatter && skipped > 0) {
      setStatus(statusMessage, `Graph rendered. Skipped ${skipped} row${skipped === 1 ? '' : 's'} with non-numeric "${yKey}" values.`, 'success');
    } else {
      setStatus(statusMessage, 'Graph rendered successfully.', 'success');
    }
  }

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
      compareKeyEl.disabled = true; compareValueEl.disabled = true; renderCompareBtn.disabled = true;
      setStatus(compareStatusMessage, 'These files have no common column names to compare.', 'error');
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
    setStatus(compareStatusMessage, numericCommon.length ? 'Ready to compare. Pick a key and a value column.' : 'No shared numeric columns detected. Non-numeric values will be skipped.', numericCommon.length ? 'success' : 'error');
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
      entry.sum += num; entry.count += 1;
    });
    const out = new Map();
    map.forEach((v, k) => out.set(k, v.sum / v.count));
    return out;
  }

  function renderCompareChart() {
    if (!hasPrimary()) { setStatus(compareStatusMessage, 'Upload File A first.', 'error'); return; }
    if (!hasSecondary()) { setStatus(compareStatusMessage, 'Upload a second CSV file to compare.', 'error'); return; }
    const key = compareKeyEl.value;
    const valueKey = compareValueEl.value;
    if (!key || !valueKey) { setStatus(compareStatusMessage, 'Select both a key and a value column.', 'error'); return; }
    if (key === valueKey) { setStatus(compareStatusMessage, 'Key and value columns should be different.', 'error'); return; }

    const mapA = aggregateByKey(state.primary.rows, key, valueKey);
    const mapB = aggregateByKey(state.secondary.rows, key, valueKey);
    const labels = [];
    const seen = new Set();
    [...state.primary.rows, ...state.secondary.rows].forEach((row) => {
      const k = String(row[key] ?? '').trim();
      if (k && (mapA.has(k) || mapB.has(k)) && !seen.has(k)) { seen.add(k); labels.push(k); }
    });

    const valuesA = labels.map((k) => mapA.has(k) ? mapA.get(k) : null);
    const valuesB = labels.map((k) => mapB.has(k) ? mapB.get(k) : null);
    const matched = labels.filter((k) => mapA.has(k) && mapB.has(k)).length;

    if (!labels.length) {
      setStatus(compareStatusMessage, 'No comparable numeric data found for the selected columns.', 'error');
      destroyCompareChart(); hideCompareChart();
      compareChartTitle.textContent = 'Comparison graph will appear here';
      summaryMatched.textContent = '0'; compareRowCountChip.textContent = '0 matched rows';
      return;
    }

    destroyCompareChart();
    state.compareChart = new Chart(compareChartCanvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: state.primary.name || 'File A', data: valuesA, backgroundColor: 'rgba(139, 231, 202, 0.62)', borderColor: 'rgba(139, 231, 202, 0.95)', borderWidth: 1.5, borderRadius: 7, maxBarThickness: 52 },
          { label: state.secondary.name || 'File B', data: valuesB, backgroundColor: 'rgba(240, 201, 173, 0.58)', borderColor: 'rgba(240, 201, 173, 0.95)', borderWidth: 1.5, borderRadius: 7, maxBarThickness: 52 }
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

  function localAnalysis(fileName, headers, rows) {
    const numericCols = detectNumericColumns(headers, rows);
    let missingTotal = 0;
    const missing = headers.map((h) => {
      let miss = 0;
      rows.forEach((r) => { if (r[h] === undefined || String(r[h]).trim() === '') miss++; });
      missingTotal += miss;
      return { column: h, missing: miss };
    });

    const summary = numericCols.map((col) => {
      const nums = rows.map((r) => toNumber(r[col])).filter((v) => v !== null);
      const count = nums.length;
      const mean = count ? nums.reduce((a,b) => a+b, 0) / count : 0;
      const sorted = [...nums].sort((a,b)=>a-b);
      const mid = Math.floor(sorted.length / 2);
      const median = sorted.length ? (sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2) : 0;
      const min = sorted.length ? sorted[0] : 0;
      const max = sorted.length ? sorted[sorted.length - 1] : 0;
      return { column: col, count, mean, median, min, max };
    });

    return {
      name: fileName,
      rows: rows.length,
      columnsCount: headers.length,
      numericColumns: numericCols,
      missing,
      missingTotal,
      summary,
      source: 'Local analysis (pandas backend unavailable)',
    };
  }

  function renderAnalysis(analysis) {
    if (!analysis) {
      statRows.textContent = '0';
      statCols.textContent = '0';
      statNumeric.textContent = '0';
      statMissing.textContent = '0';
      analysisStatus.textContent = 'Upload a CSV to see column stats, missing values, and numeric summaries.';
      analysisSourceChip.textContent = 'Local analysis';
      summaryBody.innerHTML = '';
      summaryTable.classList.remove('active');
      summaryEmpty.style.display = 'block';
      return;
    }

    statRows.textContent = String(analysis.rows ?? 0);
    statCols.textContent = String(analysis.columnsCount ?? 0);
    statNumeric.textContent = String((analysis.numericColumns || []).length);
    const missingTotal = analysis.missingTotal ?? (analysis.missing || []).reduce((acc, m) => acc + (m.missing || 0), 0);
    statMissing.textContent = String(missingTotal);
    analysisStatus.textContent = `Analysis ready for ${analysis.name || 'your file'}. ${analysis.summary?.length ? 'Numeric summary generated.' : 'No numeric columns detected for summary stats.'}`;
    analysisSourceChip.textContent = analysis.source || 'Pandas backend';

    const summary = (analysis.summary || []).slice(0, 8);
    if (!summary.length) {
      summaryBody.innerHTML = '';
      summaryTable.classList.remove('active');
      summaryEmpty.style.display = 'block';
      return;
    }

    summaryBody.innerHTML = summary.map((s) => `
      <tr>
        <td>${escapeHtml(s.column)}</td>
        <td>${escapeHtml(s.count)}</td>
        <td>${escapeHtml(Number(s.mean).toFixed ? Number(s.mean).toFixed(2) : s.mean)}</td>
        <td>${escapeHtml(Number(s.min).toFixed ? Number(s.min).toFixed(2) : s.min)}</td>
        <td>${escapeHtml(Number(s.max).toFixed ? Number(s.max).toFixed(2) : s.max)}</td>
      </tr>
    `).join('');
    summaryTable.classList.add('active');
    summaryEmpty.style.display = 'none';
  }

  async function analyzeWithBackend(file) {
    const fd = new FormData();
    fd.append('file', file);

    const endpoints = ['/api/analyze', 'http://localhost:5000/api/analyze'];
    let lastErr = null;

    for (const url of endpoints) {
      try {
        const res = await fetch(url, { method: 'POST', body: fd });
        if (!res.ok) {
          let msg = 'Backend analysis failed.';
          try { const err = await res.json(); msg = err.error || msg; } catch (_) {}
          throw new Error(msg);
        }
        const data = await res.json();
        data.source = 'Pandas backend';
        data.missingTotal = (data.missing || []).reduce((acc, m) => acc + (m.missing || 0), 0);
        return data;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('Backend analysis unavailable.');
  }

  async function handlePrimaryFile(file) {
    readFile(file, async (parsed, originalFile) => {
      state.primary = { name: parsed.name, headers: parsed.headers, rows: parsed.rows, rawText: parsed.rawText || '' };
      updatePrimaryUI(formatFileSize(originalFile.size));
      configureGenerateControls();
      destroyChart();
      hideChart();
      chartTitle.textContent = 'Ready to visualize';

      if (parsed.trimmed) {
        setStatus(statusMessage, 'File loaded (showing first 5000 rows for performance).', 'success');
      } else {
        setStatus(statusMessage, 'File loaded. Choose columns and render a graph.', 'success');
      }

      if (xAxisEl.value && yAxisEl.value) renderGenerateChart();

      // pandas/backend analysis (fallback to local)
      try {
        const analysis = await analyzeWithBackend(file);
        renderAnalysis(analysis);
      } catch (err) {
        const local = localAnalysis(parsed.name, parsed.headers, parsed.rows);
        renderAnalysis(local);
        analysisStatus.textContent += ' (Backend unavailable, showing local analysis.)';
      }

      configureCompareControls();
    }, (err) => {
      setStatus(statusMessage, err.message || 'Could not load the CSV file.', 'error');
    });
  }

  function handleSecondaryFile(file) {
    readFile(file, (parsed) => {
      state.secondary = { name: parsed.name, headers: parsed.headers, rows: parsed.rows, rawText: parsed.rawText || '' };
      updateSecondaryUI();
      configureCompareControls();
      setStatus(compareStatusMessage, 'Second CSV loaded. Ready to compare.', 'success');
    }, (err) => {
      setStatus(compareStatusMessage, err.message || 'Could not load the second CSV file.', 'error');
    });
  }

  function loadSampleSecondary() {
    const sample = `Month,Revenue,Expenses,Customers\nJan,10000,7600,110\nFeb,13500,8800,130\nMar,16500,9800,160\nApr,17000,9900,150\nMay,19000,10800,175\nJun,26000,13200,240\n`;
    const parsed = parseFileText(sample, 'sample-comparison.csv');
    state.secondary = { name: parsed.name, headers: parsed.headers, rows: parsed.rows, rawText: sample };
    updateSecondaryUI();
    configureCompareControls();
    setStatus(compareStatusMessage, 'Sample comparison file loaded. You can now compare.', 'success');
  }

  function resetAll() {
    destroyChart();
    destroyCompareChart();
    state.primary = { name: '', headers: [], rows: [], rawText: '' };
    state.secondary = { name: '', headers: [], rows: [], rawText: '' };
    csvInputA.value = '';
    csvInputB.value = '';
    updatePrimaryUI();
    updateSecondaryUI();
    configureGenerateControls();
    configureCompareControls();
    renderAnalysis(null);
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
    const onScroll = () => { if (navbar) navbar.classList.toggle('scrolled', window.scrollY > 10); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if (navToggle && navMenu) {
      navToggle.addEventListener('click', () => {
        const isOpen = navMenu.classList.toggle('open');
        navToggle.classList.toggle('active', isOpen);
        navToggle.setAttribute('aria-expanded', String(isOpen));
        document.body.classList.toggle('nav-open', isOpen);
      });
      navMenu.querySelectorAll('a[href]').forEach((link) => {
        link.addEventListener('click', () => {
          navMenu.classList.remove('open');
          navToggle.classList.remove('active');
          navToggle.setAttribute('aria-expanded', 'false');
          document.body.classList.remove('nav-open');
        });
      });
    }

    csvInputA.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handlePrimaryFile(file);
    });
    csvInputB.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleSecondaryFile(file);
    });

    modeGenerateBtn.addEventListener('click', () => setMode('generate'));
    modeCompareBtn.addEventListener('click', () => {
      setMode('compare');
      configureCompareControls();
    });

    renderBtn.addEventListener('click', renderGenerateChart);
    resetBtn.addEventListener('click', resetAll);
    [chartTypeEl, xAxisEl, yAxisEl].forEach((el) => {
      el.addEventListener('change', () => {
        if (hasPrimary() && xAxisEl.value && yAxisEl.value) renderGenerateChart();
      });
    });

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
      if (hasPrimary() && compareKeyEl.value && compareValueEl.value) renderCompareChart();
    });
  }

  function loadPendingLandingCSV() {
    try {
      const name = sessionStorage.getItem('grafi_pending_csv_name');
      const text = sessionStorage.getItem('grafi_pending_csv_text');
      if (!name || !text) return;

      // Clear immediately to avoid reloading on refresh loops
      sessionStorage.removeItem('grafi_pending_csv_name');
      sessionStorage.removeItem('grafi_pending_csv_text');
      sessionStorage.removeItem('grafi_pending_csv_type');

      const parsed = parseFileText(text, name);
      state.primary = { name: parsed.name, headers: parsed.headers, rows: parsed.rows, rawText: text };
      updatePrimaryUI('');
      configureGenerateControls();
      destroyChart();
      hideChart();
      chartTitle.textContent = 'Ready to visualize';
      setStatus(statusMessage, parsed.trimmed ? 'File loaded from landing page (showing first 5000 rows).' : 'File loaded from landing page. Choose columns and render a graph.', 'success');
      if (xAxisEl.value && yAxisEl.value) renderGenerateChart();

      // Try backend analysis by creating a File object
      const file = new File([text], name, { type: 'text/csv' });
      analyzeWithBackend(file).then(renderAnalysis).catch(() => {
        const local = localAnalysis(parsed.name, parsed.headers, parsed.rows);
        renderAnalysis(local);
        analysisStatus.textContent += ' (Backend unavailable, showing local analysis.)';
      });

      configureCompareControls();
    } catch (err) {
      console.error('Failed to load pending CSV', err);
      setStatus(statusMessage, 'Could not load the CSV from the landing page. Please upload it again.', 'error');
    }
  }

  function init() {
    if (window.Chart) {
      Chart.defaults.color = '#d7e7e3';
      Chart.defaults.font.family = "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
    }
    bindEvents();
    resetAll();
    loadPendingLandingCSV();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
