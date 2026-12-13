/**
 * Grafi — Clean Analytics Workspace
 * Drag-and-drop CSV parsing, theme-aware Chart.js rendering, PNG export,
 * dataset comparison, and tabbed insights (Preview, Statistics, Correlations).
 */
(() => {
  'use strict';

  const SERIES_COLORS = [
    '#186a65',
    '#20857f',
    '#c47a1a',
    '#6b4fbb',
    '#bf4f45',
    '#6b7d1f',
    '#20857f',
    '#8a5a3b',
  ];

  let themeCache = null;

  function cssVar(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  function chartTheme() {
    const key = document.documentElement.dataset.theme || 'light';
    if (themeCache && themeCache.key === key) return themeCache.value;
    const value = {
      ink: cssVar('--chart-ink', '#454d58'),
      muted: cssVar('--chart-muted', '#6d7480'),
      grid: cssVar('--chart-grid', 'rgba(32, 36, 43, 0.09)'),
      surface: cssVar('--chart-surface', '#fffefb'),
      tooltipBg: cssVar('--chart-tooltip-bg', '#fffdf7'),
      tooltipTitle: cssVar('--chart-tooltip-title', '#20242b'),
      tooltipBody: cssVar('--chart-tooltip-body', '#454d58'),
      tooltipBorder: cssVar('--chart-tooltip-border', 'rgba(32, 36, 43, 0.18)'),
      series: SERIES_COLORS.map((fallback, index) => cssVar(`--series-${index + 1}`, fallback)),
    };
    themeCache = { key, value };
    return value;
  }

  const state = {
    mode: 'generate',
    insightTab: 'preview',
    previewPage: 0,
    chartType: 'line',
    compareChartType: 'bar',
    primary: { name: '', headers: [], rows: [], rawText: '' },
    secondary: { name: '', headers: [], rows: [], rawText: '' },
    chart: null,
    compareChart: null,
  };

  const $ = (id) => document.getElementById(id);

  const navToggle = $('navToggle');
  const navMenu = $('navMenu');

  const csvInputA = $('csvInputA');
  const csvInputB = $('csvInputB');
  const wsUploadBar = $('wsUploadBar');
  const dropZoneA = $('dropZoneA');
  const dropZoneB = $('dropZoneB');

  const engineStatusPill = $('engineStatusPill');
  const engineStatusText = $('engineStatusText');
  const workspaceFileStatus = $('workspaceFileStatus');
  const workspaceStatusText = $('workspaceStatusText');
  const fileALabel = $('fileALabel');
  const fileAName = $('fileAName');
  const fileAMeta = $('fileAMeta');
  const fileBName = $('fileBName');
  const fileBMeta = $('fileBMeta');

  const modeGenerateBtn = $('modeGenerateBtn');
  const modeCompareBtn = $('modeCompareBtn');
  const generatePanel = $('generatePanel');
  const comparePanel = $('comparePanel');
  const loadSamplePrimaryBtn = $('loadSamplePrimaryBtn');
  const resetBtn = $('resetBtn');

  // Generate controls
  const chartTypeEl = $('chartType');
  const chartTypePicker = $('chartTypePicker');
  const xAxisEl = $('xAxis');
  const yAxisPicker = $('yAxisPicker');
  const selectedColumnCount = $('selectedColumnCount');
  const selectAllColumnsBtn = $('selectAllColumnsBtn');
  const clearColumnsBtn = $('clearColumnsBtn');
  const renderBtn = $('renderBtn');
  const statusMessage = $('statusMessage');
  const chartTitle = $('chartTitle');
  const rowCountChip = $('rowCountChip');
  const columnCountChip = $('columnCountChip');
  const exportChartBtn = $('exportChartBtn');
  const workspaceDownloadBtn = $('workspaceDownloadBtn');
  const workspaceEditBtn = $('workspaceEditBtn');
  const workspacePreviewBtn = $('workspacePreviewBtn');
  const customChartTitle = $('customChartTitle');
  const customXAxisTitle = $('customXAxisTitle');
  const customYAxisTitle = $('customYAxisTitle');
  const showLegendToggle = $('showLegendToggle');
  const yAxisMin = $('yAxisMin');
  const yAxisMax = $('yAxisMax');
  const startAtZeroToggle = $('startAtZeroToggle');
  const showGridToggle = $('showGridToggle');
  const showPointsToggle = $('showPointsToggle');
  const lineSmoothness = $('lineSmoothness');
  const lineSmoothnessValue = $('lineSmoothnessValue');
  const chartEmpty = $('chartEmpty');
  const chartWrap = $('chartWrap');
  const chartCanvas = $('chartCanvas');

  // Insights tabs & tables
  const insightTabs = $('insightTabs');
  const insightPreviewPane = $('insightPreviewPane');
  const insightStatsPane = $('insightStatsPane');
  const insightCorrelationsPane = $('insightCorrelationsPane');
  const previewFilterInput = $('previewFilterInput');
  const tableEmpty = $('tableEmpty');
  const dataTable = $('dataTable');
  const previewPagination = $('previewPagination');
  const previewRowsInfo = $('previewRowsInfo');
  const previewPageInfo = $('previewPageInfo');
  const previewPreviousBtn = $('previewPreviousBtn');
  const previewNextBtn = $('previewNextBtn');
  const PREVIEW_PAGE_SIZE = 50;
  const tableHead = $('tableHead');
  const tableBody = $('tableBody');

  // Compare controls
  const compareTypePicker = $('compareTypePicker');
  const compareKeyEl = $('compareKey');
  const compareValueEl = $('compareValue');
  const renderCompareBtn = $('renderCompareBtn');
  const loadSampleCompareBtn = $('loadSampleCompareBtn');
  const compareStatusMessage = $('compareStatusMessage');
  const compareChartTitle = $('compareChartTitle');
  const compareRowCountChip = $('compareRowCountChip');
  const exportCompareBtn = $('exportCompareBtn');
  const compareChartEmpty = $('compareChartEmpty');
  const compareChartWrap = $('compareChartWrap');
  const compareChartCanvas = $('compareChartCanvas');
  const summaryRowsA = $('summaryRowsA');
  const summaryRowsB = $('summaryRowsB');
  const summaryMatched = $('summaryMatched');

  // Stats & Correlations
  const statRows = $('statRows');
  const statCols = $('statCols');
  const statNumeric = $('statNumeric');
  const statMissing = $('statMissing');
  const summaryEmpty = $('summaryEmpty');
  const summaryTable = $('summaryTable');
  const summaryBody = $('summaryBody');
  const correlationsEmpty = $('correlationsEmpty');
  const correlationsList = $('correlationsList');

  function setStatus(el, message, type) {
    if (!el) return;
    el.textContent = message || '';
    el.className = 'status-message' + (type ? ' ' + type : '');
  }

  function setEngineState(stateName, label) {
    if (!engineStatusPill) return;
    engineStatusPill.classList.remove('is-online', 'is-local', 'is-busy');
    if (stateName) engineStatusPill.classList.add(stateName);
    if (engineStatusText) engineStatusText.textContent = label;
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

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function getSeriesColor(index) {
    const series = chartTheme().series;
    return series[index % series.length];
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

  function detectDelimiter(input) {
    const candidates = [',', ';', '\t', '|'];
    const sampleLines = input.split('\n').filter((line) => line.trim()).slice(0, 8);
    let winner = ',';
    let bestScore = -1;
    candidates.forEach((delimiter) => {
      const counts = sampleLines
        .map((line) => {
          let count = 0;
          let quoted = false;
          for (let i = 0; i < line.length; i++) {
            if (line[i] === '"') {
              if (quoted && line[i + 1] === '"') i++;
              else quoted = !quoted;
            } else if (!quoted && line[i] === delimiter) {
              count++;
            }
          }
          return count;
        })
        .filter((count) => count > 0);
      if (!counts.length) return;
      const average = counts.reduce((sum, c) => sum + c, 0) / counts.length;
      const consistency = counts.filter((c) => c === counts[0]).length / counts.length;
      const score = average * (0.5 + consistency * 0.5);
      if (score > bestScore) {
        bestScore = score;
        winner = delimiter;
      }
    });
    return winner;
  }

  function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    const input = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const delimiter = detectDelimiter(input);
    for (let i = 0; i < input.length; i++) {
      const char = input[i];
      const next = input[i + 1];
      if (inQuotes) {
        if (char === '"') {
          if (next === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += char;
        }
        continue;
      }
      if (char === '"') inQuotes = true;
      else if (char === delimiter) {
        row.push(field);
        field = '';
      } else if (char === '\n') {
        row.push(field);
        if (!(row.length === 1 && row[0].trim() === '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += char;
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      if (!(row.length === 1 && row[0].trim() === '')) rows.push(row);
    }
    return rows;
  }

  function toNumber(value) {
    if (value === null || value === undefined) return null;
    let s = String(value).trim();
    if (!s) return null;
    let negative = false;
    if (/^\(.*\)$/.test(s)) {
      negative = true;
      s = s.slice(1, -1).trim();
    }
    if (s.endsWith('%')) s = s.slice(0, -1).trim();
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

  function hasPrimary() {
    return state.primary.rows.length > 0 && state.primary.headers.length > 0;
  }

  function hasSecondary() {
    return state.secondary.rows.length > 0 && state.secondary.headers.length > 0;
  }

  function parseFileText(text, fileName) {
    const matrix = parseCSV(text);
    if (!matrix.length) throw new Error('The file appears to be empty.');
    const seen = new Set();
    const headers = matrix[0].map((h, i) => normalizeHeader(h, i, seen));
    const rows = [];
    for (let i = 1; i < matrix.length; i++) {
      const rawRow = matrix[i];
      if (!rawRow.some((cell) => String(cell || '').trim() !== '')) continue;
      const obj = {};
      headers.forEach((header, idx) => {
        obj[header] = rawRow[idx] !== undefined ? String(rawRow[idx]).trim() : '';
      });
      rows.push(obj);
    }
    if (!headers.length) throw new Error('No columns were found in this CSV.');
    if (!rows.length) throw new Error('No data rows were found in this CSV.');
    const MAX_ROWS = 5000;
    const trimmedRows = rows.length > MAX_ROWS ? rows.slice(0, MAX_ROWS) : rows;
    return {
      name: fileName,
      headers,
      rows: trimmedRows,
      totalRows: rows.length,
      trimmed: rows.length > MAX_ROWS,
      rawText: text,
    };
  }

  function readFile(file, onSuccess, onError) {
    if (!file) return;
    const name = file.name || 'uploaded.csv';
    const isCsv = /\.(csv|tsv)$/i.test(name) || file.type === 'text/csv' || file.type === 'application/vnd.ms-excel';
    if (!isCsv) {
      onError(new Error('Please upload a valid .csv file.'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onError(new Error('File exceeds the 10 MB limit.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        onSuccess(parseFileText(String(e.target.result || ''), name), file);
      } catch (err) {
        onError(err);
      }
    };
    reader.onerror = () => onError(new Error('Could not read the file. Please try again.'));
    reader.readAsText(file);
  }

  function updatePrimaryUI(fileSizeText) {
    if (hasPrimary()) {
      dropZoneA.classList.add('has-file');
      if (workspaceFileStatus) workspaceFileStatus.classList.add('has-data');
      workspaceStatusText.textContent = state.primary.name;
      fileAName.textContent = state.primary.name;
      fileAMeta.textContent = `${state.primary.rows.length} rows · ${state.primary.headers.length} cols${fileSizeText ? ' · ' + fileSizeText : ''}`;
    } else {
      dropZoneA.classList.remove('has-file');
      if (workspaceFileStatus) workspaceFileStatus.classList.remove('has-data');
      workspaceStatusText.textContent = 'No CSV loaded';
      fileAName.textContent = 'Drop a CSV or choose a file';
      fileAMeta.textContent = 'CSV · up to 10 MB · first 5,000 rows';
    }
    rowCountChip.textContent = `${state.primary.rows.length} row${state.primary.rows.length === 1 ? '' : 's'}`;
    columnCountChip.textContent = `${state.primary.headers.length} col${state.primary.headers.length === 1 ? '' : 's'}`;
  }

  function updateSecondaryUI() {
    if (hasSecondary()) {
      dropZoneB.classList.add('has-file');
      fileBName.textContent = state.secondary.name;
      fileBMeta.textContent = `${state.secondary.rows.length} rows · ${state.secondary.headers.length} cols`;
    } else {
      dropZoneB.classList.remove('has-file');
      fileBName.textContent = 'Drop second .csv to compare';
      fileBMeta.textContent = 'Match shared keys against File A';
    }
    summaryRowsA.textContent = String(state.primary.rows.length || 0);
    summaryRowsB.textContent = String(state.secondary.rows.length || 0);
  }

  function setMode(mode) {
    state.mode = mode;
    const isGenerate = mode === 'generate';
    generatePanel.hidden = !isGenerate;
    comparePanel.hidden = isGenerate;
    dropZoneB.hidden = isGenerate;
    wsUploadBar.classList.toggle('is-compare', !isGenerate);
    fileALabel.textContent = isGenerate ? 'Dataset' : 'File A · Primary';

    modeGenerateBtn.classList.toggle('active', isGenerate);
    modeGenerateBtn.setAttribute('aria-selected', String(isGenerate));
    modeCompareBtn.classList.toggle('active', !isGenerate);
    modeCompareBtn.setAttribute('aria-selected', String(!isGenerate));
  }

  function setInsightTab(tab) {
    state.insightTab = tab;
    insightTabs.querySelectorAll('[data-insight-tab]').forEach((btn) => {
      const active = btn.dataset.insightTab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    insightPreviewPane.hidden = tab !== 'preview';
    insightStatsPane.hidden = tab !== 'stats';
    insightCorrelationsPane.hidden = tab !== 'correlations';
    previewFilterInput.hidden = tab !== 'preview';
  }

  function renderTable(headers, rows, query = '') {
    if (!headers.length || !rows.length) {
      tableHead.innerHTML = '';
      tableBody.innerHTML = '';
      dataTable.classList.remove('active');
      tableEmpty.style.display = 'block';
      previewFilterInput.disabled = true;
      if (previewPagination) previewPagination.hidden = true;
      return;
    }

    previewFilterInput.disabled = false;
    const term = query.trim().toLowerCase();
    const filtered = term
      ? rows.filter((row) => headers.some((h) => String(row[h] ?? '').toLowerCase().includes(term)))
      : rows;
    const pageCount = Math.max(1, Math.ceil(filtered.length / PREVIEW_PAGE_SIZE));
    state.previewPage = Math.min(state.previewPage, pageCount - 1);
    const start = state.previewPage * PREVIEW_PAGE_SIZE;
    const previewRows = filtered.slice(start, start + PREVIEW_PAGE_SIZE);
    if (previewPagination) previewPagination.hidden = filtered.length === 0;
    if (previewRowsInfo) previewRowsInfo.textContent = filtered.length
      ? `Rows ${start + 1}–${start + previewRows.length} of ${filtered.length.toLocaleString()}${term ? ` matching “${query.trim()}”` : ''}`
      : 'No matching rows';
    if (previewPageInfo) previewPageInfo.textContent = `Page ${state.previewPage + 1} of ${pageCount}`;
    if (previewPreviousBtn) previewPreviousBtn.disabled = state.previewPage === 0;
    if (previewNextBtn) previewNextBtn.disabled = state.previewPage >= pageCount - 1;

    tableHead.innerHTML = '<tr>' + headers.map((h) => '<th>' + escapeHtml(h) + '</th>').join('') + '</tr>';
    if (!previewRows.length) {
      tableBody.innerHTML = `<tr><td colspan="${headers.length}" style="text-align:center;color:var(--ink-3);">No matching rows for "${escapeHtml(query)}".</td></tr>`;
    } else {
      tableBody.innerHTML = previewRows
        .map((row) => '<tr>' + headers.map((h) => '<td>' + escapeHtml(row[h] ?? '') + '</td>').join('') + '</tr>')
        .join('');
    }
    dataTable.classList.add('active');
    tableEmpty.style.display = 'none';
  }

  function destroyChart() {
    if (state.chart) {
      state.chart.destroy();
      state.chart = null;
    }
    exportChartBtn.disabled = true;
    if (workspaceDownloadBtn) workspaceDownloadBtn.disabled = true;
  }

  function showChart() {
    chartEmpty.style.display = 'none';
    chartWrap.classList.add('active');
    exportChartBtn.disabled = false;
    if (workspaceDownloadBtn) workspaceDownloadBtn.disabled = false;
  }

  function hideChart() {
    chartEmpty.style.display = 'flex';
    chartWrap.classList.remove('active');
    exportChartBtn.disabled = true;
    if (workspaceDownloadBtn) workspaceDownloadBtn.disabled = true;
  }

  function getSelectedYKeys() {
    return Array.from(yAxisPicker.querySelectorAll('input[name="yColumn"]:checked')).map((i) => i.value);
  }

  function updateColumnPickerState() {
    const count = getSelectedYKeys().length;
    selectedColumnCount.textContent = `${count} selected`;
    selectAllColumnsBtn.disabled = !hasPrimary() || !yAxisPicker.querySelector('input[name="yColumn"]');
    clearColumnsBtn.disabled = count === 0;
    renderBtn.disabled = !hasPrimary() || count === 0;
  }

  function populateYAxisPicker(numericColumns) {
    yAxisPicker.innerHTML = '';
    if (!numericColumns.length) {
      const empty = document.createElement('p');
      empty.className = 'column-picker-empty';
      empty.textContent = 'No numeric columns detected.';
      yAxisPicker.appendChild(empty);
      updateColumnPickerState();
      return;
    }
    numericColumns.forEach((header, index) => {
      const label = document.createElement('label');
      label.className = 'column-option';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.name = 'yColumn';
      checkbox.value = header;
      checkbox.checked = index < Math.min(3, numericColumns.length);
      const dot = document.createElement('span');
      dot.className = 'column-option-dot';
      dot.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.textContent = header;
      label.append(checkbox, dot, text);
      yAxisPicker.appendChild(label);
    });
    updateColumnPickerState();
  }

  function configureGenerateControls() {
    if (!hasPrimary()) {
      populateSelect(xAxisEl, [], 'Upload a file first', '');
      yAxisPicker.innerHTML = '<p class="column-picker-empty">Upload a CSV to select columns.</p>';
      selectedColumnCount.textContent = '0 selected';
      xAxisEl.disabled = true;
      selectAllColumnsBtn.disabled = true;
      clearColumnsBtn.disabled = true;
      renderBtn.disabled = true;
      previewFilterInput.value = '';
      renderTable([], []);
      destroyChart();
      hideChart();
      chartTitle.textContent = 'Your graph will appear here';
      return;
    }
    const headers = state.primary.headers;
    state.previewPage = 0;
    const numeric = detectNumericColumns(headers, state.primary.rows);
    const defaultX = headers.find((h) => !numeric.includes(h)) || headers[0] || '';
    populateSelect(xAxisEl, headers, 'Select a column', defaultX);
    populateYAxisPicker(numeric);
    xAxisEl.disabled = false;
    previewFilterInput.value = '';
    renderTable(headers, state.primary.rows);
  }

  function buildChartConfig(type, xKey, yKeys) {
    const theme = chartTheme();
    const isPieLike = type === 'pie' || type === 'doughnut';
    const isRadar = type === 'radar';
    const isScatter = type === 'scatter';
    const isArea = type === 'area';
    const chartJsType = isArea ? 'line' : type;
    const chartKeys = isPieLike ? yKeys.slice(0, 1) : yKeys;
    let skipped = 0;

    if (isScatter) {
      const datasets = chartKeys.map((key, idx) => {
        const color = getSeriesColor(idx);
        const points = [];
        state.primary.rows.forEach((row) => {
          const x = toNumber(row[xKey]);
          const y = toNumber(row[key]);
          if (x === null || y === null) {
            skipped++;
            return;
          }
          points.push({ x, y });
        });
        return {
          label: key,
          data: points,
          backgroundColor: hexToRgba(color, 0.85),
          borderColor: color,
          pointRadius: 4,
          pointHoverRadius: 6,
          showLine: false,
        };
      });
      return { chartJsType: 'scatter', data: { datasets }, isPieLike, isRadar, isScatter: true, skipped, seriesKeys: chartKeys };
    }

    if (isPieLike) {
      const key = chartKeys[0];
      const pieRows = state.primary.rows.filter((row) => toNumber(row[key]) !== null);
      const labels = pieRows.map((row, index) => String(row[xKey] ?? '').trim() || `Row ${index + 1}`);
      const values = pieRows.map((row) => toNumber(row[key]));
      const sliceColors = values.map((_, idx) => hexToRgba(getSeriesColor(idx), 0.84));
      skipped = state.primary.rows.length - pieRows.length;
      return {
        chartJsType,
        data: {
          labels,
          datasets: [{
            label: key,
            data: values,
            backgroundColor: sliceColors,
            borderColor: theme.surface,
            borderWidth: 2,
            hoverOffset: 8,
          }],
        },
        isPieLike,
        isRadar,
        isScatter: false,
        skipped,
        seriesKeys: [key],
      };
    }

    const labels = state.primary.rows.map((row, index) => String(row[xKey] ?? '').trim() || `Row ${index + 1}`);
    const datasets = chartKeys.map((key, idx) => {
      const color = getSeriesColor(idx);
      const values = state.primary.rows.map((row) => {
        const v = toNumber(row[key]);
        if (v === null) skipped++;
        return v;
      });
      return {
        label: key,
        data: values,
        borderColor: color,
        backgroundColor: isRadar || isArea ? hexToRgba(color, 0.2) : hexToRgba(color, 0.72),
        borderWidth: type === 'bar' ? 0 : 2.5,
        pointRadius: showPointsToggle && !showPointsToggle.checked ? 0 : (labels.length <= 40 ? 3 : 0),
        pointHoverRadius: 5,
        pointBackgroundColor: color,
        pointBorderColor: theme.surface,
        tension: type === 'line' || isArea || isRadar ? Number(lineSmoothness?.value || 0) : 0,
        fill: isArea || isRadar,
        borderRadius: type === 'bar' ? 7 : 0,
        maxBarThickness: 42,
      };
    });
    return { chartJsType, data: { labels, datasets }, isPieLike, isRadar, isScatter: false, skipped, seriesKeys: chartKeys };
  }

  function renderGenerateChart() {
    if (!hasPrimary()) {
      setStatus(statusMessage, 'Upload a CSV file first.', 'error');
      return;
    }
    const xKey = xAxisEl.value;
    const selectedKeys = getSelectedYKeys();
    const yKeys = selectedKeys.filter((k) => k !== xKey);
    const type = state.chartType;

    if (!xKey || !yKeys.length) {
      setStatus(
        statusMessage,
        selectedKeys.length
          ? 'Choose a different X-axis column from the plotted series.'
          : 'Select at least one numeric column to plot.',
        'error'
      );
      return;
    }

    const theme = chartTheme();
    const built = buildChartConfig(type, xKey, yKeys);
    const plottedPoints = built.data.datasets.reduce((sum, ds) => sum + ds.data.length, 0);
    if (!plottedPoints) {
      setStatus(
        statusMessage,
        type === 'scatter'
          ? 'Scatter plots require numeric values in both X and Y columns.'
          : 'Selected columns contain no numeric values to plot.',
        'error'
      );
      destroyChart();
      hideChart();
      chartTitle.textContent = 'Your graph will appear here';
      return;
    }

    destroyChart();
    showChart();
    state.chart = new Chart(chartCanvas.getContext('2d'), {
      type: built.chartJsType,
      data: built.data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 320 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          title: {
            display: Boolean(customChartTitle && customChartTitle.value.trim()),
            text: customChartTitle ? customChartTitle.value.trim() : '',
            color: theme.ink,
            align: 'start',
            font: { family: "'Outfit', sans-serif", size: 18, weight: '600' },
            padding: { bottom: 18 },
          },
          legend: {
            display: !showLegendToggle || showLegendToggle.checked,
            position: built.isPieLike ? 'bottom' : 'top',
            align: built.isPieLike ? 'center' : 'end',
            labels: {
              color: theme.ink,
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 16,
              font: { family: "'Inter', sans-serif", size: 12, weight: '600' },
            },
          },
          tooltip: {
            backgroundColor: theme.tooltipBg,
            titleColor: theme.tooltipTitle,
            bodyColor: theme.tooltipBody,
            borderColor: theme.tooltipBorder,
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
          },
        },
        scales: built.isPieLike
          ? {}
          : built.isRadar
            ? {
                r: {
                  angleLines: { color: theme.grid },
                  grid: { color: theme.grid },
                  pointLabels: { color: theme.ink, font: { family: "'Inter', sans-serif", size: 11 } },
                  ticks: { color: theme.muted, backdropColor: 'transparent' },
                },
              }
            : {
                x: {
                  type: built.isScatter ? 'linear' : 'category',
                  ticks: {
                    color: theme.muted,
                    maxRotation: 0,
                    autoSkip: true,
                    maxTicksLimit: 12,
                    font: { family: "'IBM Plex Mono', monospace", size: 11 },
                  },
                  grid: { color: showGridToggle && !showGridToggle.checked ? 'transparent' : theme.grid, drawBorder: false },
                  border: { display: false },
                  title: (customXAxisTitle && customXAxisTitle.value.trim()) || built.isScatter ? { display: true, text: (customXAxisTitle && customXAxisTitle.value.trim()) || xKey, color: theme.ink } : undefined,
                },
                y: {
                  ticks: { color: theme.muted, font: { family: "'IBM Plex Mono', monospace", size: 11 } },
                  grid: { color: showGridToggle && !showGridToggle.checked ? 'transparent' : theme.grid, drawBorder: false },
                  border: { display: false },
                  beginAtZero: Boolean(startAtZeroToggle && startAtZeroToggle.checked) || type === 'bar' || type === 'area',
                  min: yAxisMin && yAxisMin.value !== '' ? Number(yAxisMin.value) : undefined,
                  max: yAxisMax && yAxisMax.value !== '' ? Number(yAxisMax.value) : undefined,
                  title: (customYAxisTitle && customYAxisTitle.value.trim()) || built.isScatter ? { display: true, text: (customYAxisTitle && customYAxisTitle.value.trim()) || 'Values', color: theme.ink } : undefined,
                },
              },
      },
    });

    showChart();
    chartTitle.textContent = built.isScatter
      ? `${built.seriesKeys.join(', ')} vs ${xKey}`
      : `${built.seriesKeys.join(', ')} by ${xKey}`;
    setStatus(
      statusMessage,
      built.skipped
        ? `Rendered ${built.seriesKeys.length} series (${built.skipped} skipped cells).`
        : `Rendered ${built.seriesKeys.length} series.`,
      'success'
    );
  }

  function destroyCompareChart() {
    if (state.compareChart) {
      state.compareChart.destroy();
      state.compareChart = null;
    }
    exportCompareBtn.disabled = true;
  }

  function showCompareChart() {
    compareChartEmpty.style.display = 'none';
    compareChartWrap.classList.add('active');
    exportCompareBtn.disabled = false;
    if (workspaceDownloadBtn) workspaceDownloadBtn.disabled = false;
  }

  function hideCompareChart() {
    compareChartEmpty.style.display = 'flex';
    compareChartWrap.classList.remove('active');
    exportCompareBtn.disabled = true;
    if (workspaceDownloadBtn && !state.chart) workspaceDownloadBtn.disabled = true;
  }

  function commonHeaders() {
    if (!hasPrimary() || !hasSecondary()) return [];
    const b = new Set(state.secondary.headers);
    return state.primary.headers.filter((h) => b.has(h));
  }

  function configureCompareControls() {
    updateSecondaryUI();
    summaryMatched.textContent = '0';
    compareRowCountChip.textContent = '0 matched keys';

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
      setStatus(compareStatusMessage, 'These files have no shared column names to compare.', 'error');
      return;
    }

    const numericA = new Set(detectNumericColumns(state.primary.headers, state.primary.rows));
    const numericB = new Set(detectNumericColumns(state.secondary.headers, state.secondary.rows));
    const numericCommon = common.filter((h) => numericA.has(h) && numericB.has(h));

    const defaultKey = common.includes('Month') ? 'Month' : common.includes('Date') ? 'Date' : common[0];
    const valueOptions = numericCommon.length ? numericCommon : common.filter((h) => h !== defaultKey);
    const defaultValue = valueOptions[0] || common.find((h) => h !== defaultKey) || common[0];

    populateSelect(compareKeyEl, common, 'Select a key column', defaultKey);
    populateSelect(
      compareValueEl,
      valueOptions.length ? valueOptions : common,
      numericCommon.length ? 'Select a numeric column' : 'Select a column to compare',
      defaultValue
    );
    compareKeyEl.disabled = false;
    compareValueEl.disabled = false;
    renderCompareBtn.disabled = false;
    setStatus(
      compareStatusMessage,
      numericCommon.length
        ? 'Ready to compare.'
        : 'No shared numeric columns detected. Non-numeric values will be skipped.',
      numericCommon.length ? 'success' : 'error'
    );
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
      setStatus(compareStatusMessage, 'Upload File A first.', 'error');
      return;
    }
    if (!hasSecondary()) {
      setStatus(compareStatusMessage, 'Upload File B to compare.', 'error');
      return;
    }
    const key = compareKeyEl.value;
    const valueKey = compareValueEl.value;
    if (!key || !valueKey) {
      setStatus(compareStatusMessage, 'Select both a key and a metric column.', 'error');
      return;
    }
    if (key === valueKey) {
      setStatus(compareStatusMessage, 'Key and metric columns must be different.', 'error');
      return;
    }

    const mapA = aggregateByKey(state.primary.rows, key, valueKey);
    const mapB = aggregateByKey(state.secondary.rows, key, valueKey);
    const labels = [];
    const seen = new Set();
    [...state.primary.rows, ...state.secondary.rows].forEach((row) => {
      const k = String(row[key] ?? '').trim();
      if (k && (mapA.has(k) || mapB.has(k)) && !seen.has(k)) {
        seen.add(k);
        labels.push(k);
      }
    });

    const valuesA = labels.map((k) => (mapA.has(k) ? mapA.get(k) : null));
    const valuesB = labels.map((k) => (mapB.has(k) ? mapB.get(k) : null));
    const matched = labels.filter((k) => mapA.has(k) && mapB.has(k)).length;

    if (!labels.length) {
      setStatus(compareStatusMessage, 'No comparable numeric values found.', 'error');
      destroyCompareChart();
      hideCompareChart();
      compareChartTitle.textContent = 'Comparison graph will appear here';
      summaryMatched.textContent = '0';
      compareRowCountChip.textContent = '0 matched keys';
      return;
    }

    const theme = chartTheme();
    const colorA = theme.series[0];
    const colorB = theme.series[1];
    const isBar = state.compareChartType === 'bar';
    destroyCompareChart();
    showCompareChart();
    state.compareChart = new Chart(compareChartCanvas.getContext('2d'), {
      type: state.compareChartType,
      data: {
        labels,
        datasets: [
          {
            label: state.primary.name || 'File A',
            data: valuesA,
            backgroundColor: isBar ? hexToRgba(colorA, 0.72) : hexToRgba(colorA, 0.12),
            borderColor: colorA,
            borderWidth: isBar ? 0 : 2.5,
            borderRadius: isBar ? 7 : 0,
            maxBarThickness: 42,
            tension: 0.34,
            pointRadius: 3,
            fill: !isBar,
          },
          {
            label: state.secondary.name || 'File B',
            data: valuesB,
            backgroundColor: isBar ? hexToRgba(colorB, 0.66) : hexToRgba(colorB, 0.1),
            borderColor: colorB,
            borderWidth: isBar ? 0 : 2.5,
            borderRadius: isBar ? 7 : 0,
            maxBarThickness: 42,
            tension: 0.34,
            pointRadius: 3,
            fill: !isBar,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 360 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'end',
            labels: {
              color: theme.ink,
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 16,
              font: { family: "'Inter', sans-serif", size: 12, weight: '600' },
            },
          },
          tooltip: {
            backgroundColor: theme.tooltipBg,
            titleColor: theme.tooltipTitle,
            bodyColor: theme.tooltipBody,
            borderColor: theme.tooltipBorder,
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
          },
        },
        scales: {
          x: {
            ticks: { color: theme.muted, maxRotation: 0, autoSkip: true, maxTicksLimit: 12, font: { family: "'IBM Plex Mono', monospace", size: 11 } },
            grid: { color: theme.grid, drawBorder: false },
            border: { display: false },
          },
          y: {
            ticks: { color: theme.muted, font: { family: "'IBM Plex Mono', monospace", size: 11 } },
            grid: { color: theme.grid, drawBorder: false },
            border: { display: false },
            beginAtZero: true,
          },
        },
      },
    });

    showCompareChart();
    compareChartTitle.textContent = `${valueKey} comparison by ${key}`;
    summaryMatched.textContent = String(matched);
    compareRowCountChip.textContent = `${matched} matched key${matched === 1 ? '' : 's'}`;
    setStatus(compareStatusMessage, `Matched ${matched} key${matched === 1 ? '' : 's'}.`, 'success');
  }

  function computeLocalCorrelations(rows, numericCols) {
    if (numericCols.length < 2) return [];
    const pairs = [];
    for (let i = 0; i < numericCols.length; i++) {
      for (let j = i + 1; j < numericCols.length; j++) {
        const colA = numericCols[i];
        const colB = numericCols[j];
        const xs = [];
        const ys = [];
        rows.forEach((r) => {
          const a = toNumber(r[colA]);
          const b = toNumber(r[colB]);
          if (a !== null && b !== null) {
            xs.push(a);
            ys.push(b);
          }
        });
        if (xs.length < 2) continue;
        const meanX = xs.reduce((s, v) => s + v, 0) / xs.length;
        const meanY = ys.reduce((s, v) => s + v, 0) / ys.length;
        let num = 0;
        let denX = 0;
        let denY = 0;
        for (let k = 0; k < xs.length; k++) {
          const dx = xs[k] - meanX;
          const dy = ys[k] - meanY;
          num += dx * dy;
          denX += dx * dx;
          denY += dy * dy;
        }
        const denom = Math.sqrt(denX * denY);
        if (!denom) continue;
        pairs.push({ colA, colB, corr: Number((num / denom).toFixed(4)) });
      }
    }
    pairs.sort((a, b) => Math.abs(b.corr) - Math.abs(a.corr));
    return pairs.slice(0, 6);
  }

  function localAnalysis(fileName, headers, rows) {
    const numericCols = detectNumericColumns(headers, rows);
    let missingTotal = 0;
    const missing = headers.map((h) => {
      let miss = 0;
      rows.forEach((r) => {
        if (r[h] === undefined || String(r[h]).trim() === '') miss++;
      });
      missingTotal += miss;
      return { column: h, missing: miss };
    });

    const summary = numericCols.map((col) => {
      const nums = rows.map((r) => toNumber(r[col])).filter((v) => v !== null);
      const count = nums.length;
      const mean = count ? nums.reduce((a, b) => a + b, 0) / count : 0;
      const sorted = [...nums].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      const median = sorted.length ? (sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2) : 0;
      const min = sorted.length ? sorted[0] : 0;
      const max = sorted.length ? sorted[sorted.length - 1] : 0;
      const variance = count > 1 ? nums.reduce((s, v) => s + (v - mean) ** 2, 0) / (count - 1) : 0;
      const std = Math.sqrt(variance);
      return { column: col, count, mean, median, min, max, std };
    });

    return {
      name: fileName,
      rows: rows.length,
      columnsCount: headers.length,
      numericColumns: numericCols,
      missing,
      missingTotal,
      summary,
      correlations: computeLocalCorrelations(rows, numericCols),
    };
  }

  function renderAnalysis(analysis) {
    if (!analysis) {
      statRows.textContent = '0';
      statCols.textContent = '0';
      statNumeric.textContent = '0';
      statMissing.textContent = '0';
      summaryBody.innerHTML = '';
      summaryTable.classList.remove('active');
      summaryEmpty.style.display = 'block';
      correlationsEmpty.hidden = false;
      correlationsList.hidden = true;
      correlationsList.innerHTML = '';
      return;
    }

    statRows.textContent = String(analysis.rows ?? 0);
    statCols.textContent = String(analysis.columnsCount ?? 0);
    statNumeric.textContent = String((analysis.numericColumns || []).length);
    const missingTotal = analysis.missingTotal ?? (analysis.missing || []).reduce((acc, m) => acc + (m.missing || 0), 0);
    statMissing.textContent = String(missingTotal);

    const summary = (analysis.summary || []).slice(0, 10);
    if (!summary.length) {
      summaryBody.innerHTML = '';
      summaryTable.classList.remove('active');
      summaryEmpty.style.display = 'block';
    } else {
      const fmt = (n) => (Number.isFinite(Number(n)) ? Number(n).toFixed(2) : String(n ?? '—'));
      summaryBody.innerHTML = summary
        .map(
          (s) => `
          <tr>
            <td><strong>${escapeHtml(s.column)}</strong></td>
            <td>${escapeHtml(s.count)}</td>
            <td>${escapeHtml(fmt(s.mean))}</td>
            <td>${escapeHtml(fmt(s.median))}</td>
            <td>${escapeHtml(fmt(s.min))}</td>
            <td>${escapeHtml(fmt(s.max))}</td>
            <td>${escapeHtml(fmt(s.std))}</td>
          </tr>
        `
        )
        .join('');
      summaryTable.classList.add('active');
      summaryEmpty.style.display = 'none';
    }

    const corrs = analysis.correlations || [];
    if (!corrs.length) {
      correlationsEmpty.hidden = false;
      correlationsList.hidden = true;
      correlationsList.innerHTML = '';
    } else {
      correlationsEmpty.hidden = true;
      correlationsList.hidden = false;
      correlationsList.innerHTML = corrs
        .map((c) => {
          const pct = Math.min(100, Math.round(Math.abs(c.corr) * 100));
          const isNeg = c.corr < 0;
          return `
            <div class="corr-card">
              <div class="corr-pair">
                <span>${escapeHtml(c.colA)} × ${escapeHtml(c.colB)}</span>
                <span class="corr-score ${isNeg ? 'negative' : ''}">${c.corr > 0 ? '+' : ''}${c.corr.toFixed(2)}</span>
              </div>
              <div class="corr-bar-track">
                <div class="corr-bar-fill ${isNeg ? 'negative' : ''}" style="width: ${pct}%;"></div>
              </div>
            </div>
          `;
        })
        .join('');
    }
  }

  async function checkBackendHealth() {
    const endpoints = ['/api/health', 'http://localhost:5000/api/health'];
    for (const url of endpoints) {
      try {
        const res = await fetch(url, { method: 'GET' });
        if (res.ok) {
          setEngineState('is-online', 'Pandas engine');
          return;
        }
      } catch (_) {}
    }
    setEngineState('is-local', 'Browser engine');
  }

  async function analyzeWithBackend(file) {
    const fd = new FormData();
    fd.append('file', file);
    const endpoints = ['/api/analyze', 'http://localhost:5000/api/analyze'];
    let lastErr = null;
    for (const url of endpoints) {
      try {
        const res = await fetch(url, { method: 'POST', body: fd });
        if (!res.ok) throw new Error('Backend analysis failed.');
        const data = await res.json();
        data.missingTotal = (data.missing || []).reduce((acc, m) => acc + (m.missing || 0), 0);
        return data;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('Backend unavailable');
  }

  async function applyPrimaryParsed(parsed, originalFile, sizeLabel) {
    state.primary = { name: parsed.name, headers: parsed.headers, rows: parsed.rows, rawText: parsed.rawText || '' };
    updatePrimaryUI(sizeLabel);
    configureGenerateControls();
    destroyChart();
    hideChart();
    chartTitle.textContent = 'Ready to visualize';
    setStatus(
      statusMessage,
      parsed.trimmed ? 'Loaded first 5,000 rows.' : 'Dataset loaded cleanly.',
      'success'
    );

    if (xAxisEl.value && getSelectedYKeys().length) renderGenerateChart();

    try {
      const fileForApi = originalFile || new File([parsed.rawText || ''], parsed.name, { type: 'text/csv' });
      const analysis = await analyzeWithBackend(fileForApi);
      renderAnalysis(analysis);
    } catch (_) {
      renderAnalysis(localAnalysis(parsed.name, parsed.headers, parsed.rows));
    }

    configureCompareControls();
  }

  function handlePrimaryFile(file) {
    setStatus(statusMessage, `Reading ${file && file.name ? file.name : 'CSV'}…`);
    readFile(
      file,
      (parsed, originalFile) => applyPrimaryParsed(parsed, originalFile, formatFileSize(originalFile.size)),
      (err) => setStatus(statusMessage, err.message || 'Could not load the CSV file.', 'error')
    );
  }

  function handleSecondaryFile(file) {
    setStatus(compareStatusMessage, `Reading ${file && file.name ? file.name : 'CSV'}…`);
    readFile(
      file,
      (parsed) => {
        state.secondary = { name: parsed.name, headers: parsed.headers, rows: parsed.rows, rawText: parsed.rawText || '' };
        updateSecondaryUI();
        configureCompareControls();
        setStatus(compareStatusMessage, 'Second CSV loaded.', 'success');
        if (hasPrimary() && compareKeyEl.value && compareValueEl.value) renderCompareChart();
      },
      (err) => setStatus(compareStatusMessage, err.message || 'Could not load the second CSV file.', 'error')
    );
  }

  function loadSamplePrimary() {
    const sample = `Month,Revenue,Expenses,Customers\nJan,12000,8000,120\nFeb,15000,9200,145\nMar,18000,10000,168\nApr,14000,9500,132\nMay,21000,11000,190\nJun,24000,12500,220\n`;
    const parsed = parseFileText(sample, 'sample-revenue.csv');
    applyPrimaryParsed(parsed, null, '');
  }

  function loadSampleSecondary() {
    const sample = `Month,Revenue,Expenses,Customers\nJan,10000,7600,110\nFeb,13500,8800,130\nMar,16500,9800,160\nApr,17000,9900,150\nMay,19000,10800,175\nJun,26000,13200,240\n`;
    const parsed = parseFileText(sample, 'sample-comparison.csv');
    state.secondary = { name: parsed.name, headers: parsed.headers, rows: parsed.rows, rawText: sample };
    updateSecondaryUI();
    configureCompareControls();
    setStatus(compareStatusMessage, 'Sample comparison CSV loaded.', 'success');
  }

  function exportCanvasPng(chartInstance, filename) {
    if (!chartInstance) return;
    const url = chartInstance.toBase64Image('image/png', 1.0);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function wireDropZone(zone, handler) {
    if (!zone) return;
    ['dragenter', 'dragover'].forEach((evt) => {
      zone.addEventListener(evt, (e) => {
        e.preventDefault();
        zone.classList.add('drag-over');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      zone.addEventListener(evt, (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
      });
    });
    zone.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handler(file);
    });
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
    state.chartType = 'line';
    chartTypeEl.value = 'line';
    chartTypePicker.querySelectorAll('.chart-type-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.chartType === 'line');
    });
    chartTitle.textContent = 'Your graph will appear here';
    compareChartTitle.textContent = 'Comparison graph will appear here';
    summaryMatched.textContent = '0';
    compareRowCountChip.textContent = '0 matched keys';
    setStatus(statusMessage, '');
    setStatus(compareStatusMessage, '');
    setInsightTab('preview');
    setMode('generate');
  }

  function bindEvents() {
    if (navToggle && navMenu) {
      navToggle.addEventListener('click', () => {
        const isOpen = navMenu.classList.toggle('open');
        navToggle.classList.toggle('active', isOpen);
        navToggle.setAttribute('aria-expanded', String(isOpen));
        document.body.classList.toggle('nav-open', isOpen);
      });
      navMenu.querySelectorAll('a').forEach((link) => {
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

    document.querySelectorAll('[data-upload-trigger]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const target = $(trigger.dataset.uploadTrigger) || csvInputA;
        if (target) target.click();
      });
    });

    wireDropZone(dropZoneA, handlePrimaryFile);
    wireDropZone(dropZoneB, handleSecondaryFile);

    modeGenerateBtn.addEventListener('click', () => {
      setMode('generate');
      if (state.chart) renderGenerateChart();
    });
    modeCompareBtn.addEventListener('click', () => {
      setMode('compare');
      configureCompareControls();
      if (state.compareChart && hasPrimary() && hasSecondary()) renderCompareChart();
    });

    window.addEventListener('grafi:themechange', () => {
      themeCache = null;
      if (!window.Chart) return;
      Chart.defaults.color = chartTheme().muted;
      if (state.chart && !generatePanel.hidden) renderGenerateChart();
      if (state.compareChart && !comparePanel.hidden && hasPrimary() && hasSecondary()) renderCompareChart();
    });

    insightTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-insight-tab]');
      if (btn) setInsightTab(btn.dataset.insightTab);
    });

    const setWorkspaceEditing = (editing) => {
      document.body.classList.toggle('workspace-preview-mode', !editing);
      if (workspaceEditBtn) workspaceEditBtn.setAttribute('aria-expanded', String(editing));
      if (workspacePreviewBtn) workspacePreviewBtn.setAttribute('aria-pressed', String(!editing));
      window.setTimeout(() => {
        if (state.chart) state.chart.resize();
        if (state.compareChart) state.compareChart.resize();
      }, 80);
    };
    workspaceEditBtn.addEventListener('click', () => setWorkspaceEditing(true));
    workspacePreviewBtn.addEventListener('click', () => setWorkspaceEditing(false));
    workspaceDownloadBtn.addEventListener('click', () => {
      const compareMode = state.mode === 'compare' && state.compareChart;
      exportCanvasPng(compareMode ? state.compareChart : state.chart, compareMode ? 'grafi-comparison.png' : 'grafi-chart.png');
    });

    [customChartTitle, customXAxisTitle, customYAxisTitle, showLegendToggle, yAxisMin, yAxisMax, startAtZeroToggle, showGridToggle, showPointsToggle, lineSmoothness].forEach((control) => {
      control.addEventListener('change', () => {
        if (hasPrimary() && xAxisEl.value && getSelectedYKeys().length) renderGenerateChart();
      });
      if (control !== showLegendToggle && control !== startAtZeroToggle && control !== showGridToggle && control !== showPointsToggle) control.addEventListener('input', () => {
        if (hasPrimary() && xAxisEl.value && getSelectedYKeys().length) renderGenerateChart();
      });
    });

    lineSmoothness.addEventListener('input', () => { lineSmoothnessValue.value = lineSmoothness.value; lineSmoothnessValue.textContent = lineSmoothness.value; });
    previewFilterInput.addEventListener('input', () => { state.previewPage = 0; });
    previewPreviousBtn.addEventListener('click', () => { if (state.previewPage > 0) { state.previewPage--; renderTable(state.primary.headers, state.primary.rows, previewFilterInput.value); } });
    previewNextBtn.addEventListener('click', () => { state.previewPage++; renderTable(state.primary.headers, state.primary.rows, previewFilterInput.value); });

    loadSamplePrimaryBtn.addEventListener('click', loadSamplePrimary);
    resetBtn.addEventListener('click', resetAll);

    chartTypePicker.addEventListener('click', (e) => {
      const btn = e.target.closest('.chart-type-btn');
      if (!btn) return;
      const type = btn.dataset.chartType;
      state.chartType = type;
      chartTypeEl.value = type;
      chartTypePicker.querySelectorAll('.chart-type-btn').forEach((b) => b.classList.toggle('active', b === btn));
      if (hasPrimary() && xAxisEl.value && getSelectedYKeys().length) renderGenerateChart();
    });

    xAxisEl.addEventListener('change', () => {
      if (hasPrimary() && xAxisEl.value && getSelectedYKeys().length) renderGenerateChart();
    });

    yAxisPicker.addEventListener('change', () => {
      updateColumnPickerState();
      if (hasPrimary() && xAxisEl.value && getSelectedYKeys().length) renderGenerateChart();
    });

    selectAllColumnsBtn.addEventListener('click', () => {
      yAxisPicker.querySelectorAll('input[name="yColumn"]').forEach((i) => { i.checked = true; });
      updateColumnPickerState();
      renderGenerateChart();
    });

    clearColumnsBtn.addEventListener('click', () => {
      yAxisPicker.querySelectorAll('input[name="yColumn"]').forEach((i) => { i.checked = false; });
      updateColumnPickerState();
      destroyChart();
      hideChart();
      chartTitle.textContent = 'Select columns to plot';
      setStatus(statusMessage, 'Select one or more numeric columns to build a chart.', '');
    });

    renderBtn.addEventListener('click', renderGenerateChart);
    exportChartBtn.addEventListener('click', () => exportCanvasPng(state.chart, 'grafi-chart.png'));

    previewFilterInput.addEventListener('input', () => {
      if (hasPrimary()) renderTable(state.primary.headers, state.primary.rows, previewFilterInput.value);
    });

    compareTypePicker.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-compare-chart]');
      if (!btn) return;
      state.compareChartType = btn.dataset.compareChart;
      compareTypePicker.querySelectorAll('[data-compare-chart]').forEach((b) => b.classList.toggle('active', b === btn));
      if (hasPrimary() && hasSecondary() && compareKeyEl.value && compareValueEl.value) renderCompareChart();
    });

    renderCompareBtn.addEventListener('click', renderCompareChart);
    exportCompareBtn.addEventListener('click', () => exportCanvasPng(state.compareChart, 'grafi-comparison.png'));

    compareKeyEl.addEventListener('change', () => {
      if (compareValueEl.value === compareKeyEl.value) {
        const opts = Array.from(compareValueEl.options).map((o) => o.value).filter(Boolean);
        const alt = opts.find((v) => v !== compareKeyEl.value);
        if (alt) compareValueEl.value = alt;
      }
    });

    loadSampleCompareBtn.addEventListener('click', () => {
      loadSampleSecondary();
      if (hasPrimary() && compareKeyEl.value && compareValueEl.value) renderCompareChart();
    });
  }

  function loadPendingOrSample() {
    try {
      const name = sessionStorage.getItem('grafi_pending_csv_name');
      const text = sessionStorage.getItem('grafi_pending_csv_text');
      if (name && text) {
        sessionStorage.removeItem('grafi_pending_csv_name');
        sessionStorage.removeItem('grafi_pending_csv_text');
        sessionStorage.removeItem('grafi_pending_csv_type');
        const parsed = parseFileText(text, name);
        applyPrimaryParsed(parsed, null, '');
        return;
      }
    } catch (err) {
      console.error('Failed to load pending CSV', err);
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get('sample') === '1') {
      loadSamplePrimary();
    }
  }

  function init() {
    if (window.Chart) {
      Chart.defaults.color = chartTheme().muted;
      Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, sans-serif";
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        Chart.defaults.animation = false;
      }
      Chart.register({
        id: 'paperBackground',
        beforeDraw(chart) {
          const { ctx } = chart;
          ctx.save();
          ctx.globalCompositeOperation = 'destination-over';
          ctx.fillStyle = cssVar('--chart-surface', '#fffefb');
          ctx.fillRect(0, 0, chart.width, chart.height);
          ctx.restore();
        },
      });
    }
    bindEvents();
    resetAll();
    checkBackendHealth();
    loadPendingOrSample();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
