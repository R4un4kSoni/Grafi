/**
 * Grafi - CSV to Chart (frontend-only)
 * Handles CSV upload/parsing and renders charts with Chart.js.
 */
(() => {
  'use strict';

  // -----------------------------
  // State
  // -----------------------------
  const state = {
    fileName: '',
    headers: [],
    rows: [],
    numericColumns: [],
    chart: null,
  };

  // -----------------------------
  // Elements
  // -----------------------------
  const csvInput = document.getElementById('csvInput');
  const dropzone = document.getElementById('dropzone');
  const fileBadge = document.getElementById('fileBadge');
  const fileMeta = document.getElementById('fileMeta');
  const chartTypeEl = document.getElementById('chartType');
  const xAxisEl = document.getElementById('xAxis');
  const yAxisEl = document.getElementById('yAxis');
  const renderBtn = document.getElementById('renderBtn');
  const resetBtn = document.getElementById('resetBtn');
  const statusMessage = document.getElementById('statusMessage');

  const chartTitle = document.getElementById('chartTitle');
  const rowCountChip = document.getElementById('rowCountChip');
  const chartEmpty = document.getElementById('chartEmpty');
  const chartWrap = document.getElementById('chartWrap');
  const chartCanvas = document.getElementById('chartCanvas');

  const previewSub = document.getElementById('previewSub');
  const tableEmpty = document.getElementById('tableEmpty');
  const dataTable = document.getElementById('dataTable');
  const tableHead = document.getElementById('tableHead');
  const tableBody = document.getElementById('tableBody');

  // -----------------------------
  // Utilities
  // -----------------------------
  function setStatus(message, type) {
    statusMessage.textContent = message || '';
    statusMessage.className = 'status-message' + (type ? ' ' + type : '');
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

  /**
   * Parse CSV text into a 2D array.
   * Supports quoted fields, escaped quotes, commas, tabs, and newlines.
   */
  function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    // Normalize line endings and strip BOM
    const input = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    for (let i = 0; i < input.length; i++) {
      const char = input[i];
      const next = input[i + 1];

      if (inQuotes) {
        if (char === '"') {
          if (next === '"') {
            field += '"';
            i++; // skip escaped quote
          } else {
            inQuotes = false;
          }
        } else {
          field += char;
        }
        continue;
      }

      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        row.push(field);
        field = '';
      } else if (char === '\n') {
        row.push(field);
        // Ignore completely empty trailing line
        const isEmptyLine = row.length === 1 && row[0].trim() === '';
        if (!isEmptyLine) rows.push(row);
        row = [];
        field = '';
      } else if (char === '\t') {
        // Basic TSV fallback
        row.push(field);
        field = '';
      } else {
        field += char;
      }
    }

    // Push last field/row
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

    // Handle parentheses as negative numbers: (123)
    let negative = false;
    if (/^\(.*\)$/.test(s)) {
      negative = true;
      s = s.slice(1, -1).trim();
    }

    // Remove currency symbols, spaces, and thousands separators
    s = s.replace(/[$€£¥₹\s]/g, '');

    // Handle percent
    const isPercent = s.endsWith('%');
    if (isPercent) s = s.slice(0, -1).trim();

    // Keep only valid numeric characters
    if (!/^[-+]?\d{1,3}(,\d{3})*(\.\d+)?$/.test(s) && !/^[-+]?\d+(\.\d+)?$/.test(s)) {
      // Try a looser parse if it still looks numeric
      const loose = s.replace(/,/g, '');
      if (!/^[-+]?\d+(\.\d+)?$/.test(loose)) return null;
      s = loose;
    } else {
      s = s.replace(/,/g, '');
    }

    const num = Number(s);
    if (!Number.isFinite(num)) return null;
    return negative ? (isPercent ? -(num) : -num) : (isPercent ? num : num);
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

      // Consider numeric if enough non-empty values parse as numbers
      if (nonEmptyCount > 0 && numericCount / nonEmptyCount >= 0.7) {
        numeric.push(header);
      }
    });
    return numeric;
  }

  function getPalette(count, alpha) {
    const base = [
      [126, 230, 200], // mint
      [242, 198, 166], // peach
      [148, 196, 255], // blue
      [255, 229, 163], // yellow
      [196, 167, 255], // lavender
      [255, 168, 196], // pink
      [158, 235, 177], // green
      [255, 190, 140], // orange
    ];
    const colors = [];
    for (let i = 0; i < count; i++) {
      const c = base[i % base.length];
      colors.push('rgba(' + c[0] + ', ' + c[1] + ', ' + c[2] + ', ' + alpha + ')');
    }
    return colors;
  }

  function setControlsEnabled(hasData) {
    xAxisEl.disabled = !hasData;
    yAxisEl.disabled = !hasData;
    renderBtn.disabled = !hasData;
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

    if (selectedValue && options.includes(selectedValue)) {
      selectEl.value = selectedValue;
    } else {
      selectEl.value = '';
    }
  }

  // -----------------------------
  // Rendering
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
    tableBody.innerHTML = previewRows
      .map((row) => {
        return '<tr>' + headers.map((h) => '<td>' + escapeHtml(row[h] ?? '') + '</td>').join('') + '</tr>';
      })
      .join('');

    dataTable.classList.add('active');
    tableEmpty.style.display = 'none';
    const shown = previewRows.length;
    const total = rows.length;
    previewSub.textContent = 'Showing ' + shown + ' of ' + total + ' row' + (total === 1 ? '' : 's');
  }

  function destroyChart() {
    if (state.chart) {
      state.chart.destroy();
      state.chart = null;
    }
  }

  function showChart() {
    chartEmpty.style.display = 'none';
    chartWrap.classList.add('active');
  }

  function hideChart() {
    chartEmpty.style.display = 'flex';
    chartWrap.classList.remove('active');
  }

  function renderChart() {
    if (!state.rows.length || !state.headers.length) {
      setStatus('Upload a CSV file first.', 'error');
      return;
    }

    const xKey = xAxisEl.value;
    const yKey = yAxisEl.value;
    const type = chartTypeEl.value;

    if (!xKey || !yKey) {
      setStatus('Choose both an X-axis and a Y-axis column.', 'error');
      return;
    }
    if (xKey === yKey) {
      setStatus('X-axis and Y-axis should be different columns.', 'error');
      return;
    }

    // Build data points (keep rows where Y is numeric)
    const labels = [];
    const values = [];
    let skipped = 0;

    state.rows.forEach((row, index) => {
      const rawY = row[yKey];
      const num = toNumber(rawY);
      if (num === null) {
        skipped++;
        return;
      }
      const rawX = row[xKey];
      const label = String(rawX ?? '').trim() || 'Row ' + (index + 1);
      labels.push(label);
      values.push(num);
    });

    if (!values.length) {
      setStatus('The selected Y-axis column has no numeric values to plot.', 'error');
      destroyChart();
      hideChart();
      chartTitle.textContent = 'Your chart will appear here';
      return;
    }

    const isDoughnut = type === 'doughnut';
    const isArea = type === 'area';
    const chartJsType = isArea ? 'line' : type;

    const borderColor = isDoughnut ? getPalette(values.length, 0.9) : 'rgba(126, 230, 200, 0.95)';
    const backgroundColor = isDoughnut
      ? getPalette(values.length, 0.72)
      : (isArea ? 'rgba(126, 230, 200, 0.22)' : (type === 'bar' ? 'rgba(126, 230, 200, 0.62)' : 'rgba(126, 230, 200, 0.25)'));

    const dataset = {
      label: yKey,
      data: values,
      borderColor: borderColor,
      backgroundColor: backgroundColor,
      borderWidth: isDoughnut ? 1 : 2.5,
      pointRadius: (isArea || type === 'line') ? 2.5 : 0,
      pointHoverRadius: (isArea || type === 'line') ? 4 : 0,
      pointBackgroundColor: '#9ff2dc',
      pointBorderColor: '#9ff2dc',
      tension: (isArea || type === 'line') ? 0.35 : 0,
      fill: isArea,
      borderRadius: type === 'bar' ? 8 : 0,
      maxBarThickness: 56,
      hoverOffset: isDoughnut ? 8 : 0,
    };

    destroyChart();

    const config = {
      type: chartJsType,
      data: {
        labels: labels,
        datasets: [dataset],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 500,
        },
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: true,
            position: isDoughnut ? 'bottom' : 'top',
            labels: {
              color: '#dbeae7',
              boxWidth: 12,
              boxHeight: 12,
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 16,
              font: {
                family: "'DM Sans', sans-serif",
                size: 13,
                weight: '500',
              },
            },
          },
          tooltip: {
            backgroundColor: 'rgba(14, 28, 26, 0.96)',
            titleColor: '#f1f7f6',
            bodyColor: '#d6e7e3',
            borderColor: 'rgba(255,255,255,0.12)',
            borderWidth: 1,
            padding: 10,
            displayColors: true,
          },
        },
        scales: isDoughnut ? {} : {
          x: {
            ticks: {
              color: '#c7d8d4',
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: 10,
              font: { family: "'DM Sans', sans-serif", size: 12 },
            },
            grid: {
              color: 'rgba(255, 255, 255, 0.06)',
              drawBorder: false,
            },
            border: { display: false },
          },
          y: {
            ticks: {
              color: '#c7d8d4',
              font: { family: "'DM Sans', sans-serif", size: 12 },
            },
            grid: {
              color: 'rgba(255, 255, 255, 0.08)',
              drawBorder: false,
            },
            border: { display: false },
            beginAtZero: type === 'bar' || isArea,
          },
        },
      },
    };

    state.chart = new Chart(chartCanvas.getContext('2d'), config);
    showChart();

    chartTitle.textContent = yKey + ' by ' + xKey;
    const total = state.rows.length;
    rowCountChip.textContent = total + ' row' + (total === 1 ? '' : 's');

    if (skipped > 0) {
      setStatus('Chart rendered. Skipped ' + skipped + ' row' + (skipped === 1 ? '' : 's') + ' with non-numeric values in "' + yKey + '".', 'success');
    } else {
      setStatus('Chart rendered successfully.', 'success');
    }
  }

  // -----------------------------
  // Data loading
  // -----------------------------
  function loadParsedData(headers, rows, fileName) {
    state.fileName = fileName || '';
    state.headers = headers;
    state.rows = rows;
    state.numericColumns = detectNumericColumns(headers, rows);

    fileBadge.textContent = fileName || 'Loaded';
    fileBadge.classList.toggle('active', !!fileName);

    const numericCount = state.numericColumns.length;
    fileMeta.innerHTML = '<strong>' + escapeHtml(fileName || 'Dataset') + '</strong> · ' +
      rows.length + ' row' + (rows.length === 1 ? '' : 's') + ' · ' +
      headers.length + ' column' + (headers.length === 1 ? '' : 's') + ' · ' +
      numericCount + ' numeric';

    rowCountChip.textContent = rows.length + ' row' + (rows.length === 1 ? '' : 's');

    // Populate selects
    const defaultX = headers[0] || '';
    const defaultY = state.numericColumns[0] || headers.find((h) => h !== defaultX) || '';

    populateSelect(xAxisEl, headers, 'Select a column', defaultX);
    populateSelect(yAxisEl, headers, 'Select a numeric column', defaultY);

    setControlsEnabled(true);
    renderTable(headers, rows);

    // Auto-render if we have a sensible numeric column
    destroyChart();
    hideChart();
    chartTitle.textContent = 'Ready to visualize';

    if (defaultX && defaultY) {
      renderChart();
    } else {
      setStatus('File loaded. Choose columns to render a chart.', 'success');
    }
  }

  function handleCSVText(text, fileName) {
    try {
      const matrix = parseCSV(text);

      if (!matrix.length) {
        throw new Error('The file appears to be empty.');
      }

      // Extract headers
      const seen = new Set();
      const headers = matrix[0].map((h, i) => normalizeHeader(h, i, seen));

      // Map rows to objects
      const rows = [];
      for (let i = 1; i < matrix.length; i++) {
        const rawRow = matrix[i];
        // Skip fully empty rows
        const hasValue = rawRow.some((cell) => String(cell || '').trim() !== '');
        if (!hasValue) continue;

        const obj = {};
        headers.forEach((header, idx) => {
          obj[header] = rawRow[idx] !== undefined ? String(rawRow[idx]).trim() : '';
        });
        rows.push(obj);
      }

      if (!headers.length) {
        throw new Error('No columns were found in this CSV.');
      }
      if (!rows.length) {
        throw new Error('No data rows were found. Make sure your CSV has a header row and at least one data row.');
      }

      // Limit very large files for smooth browser rendering (frontend-only safety)
      const MAX_ROWS = 5000;
      let trimmedRows = rows;
      let trimmedNote = '';
      if (rows.length > MAX_ROWS) {
        trimmedRows = rows.slice(0, MAX_ROWS);
        trimmedNote = ' Showing the first ' + MAX_ROWS + ' rows for performance.';
      }

      loadParsedData(headers, trimmedRows, fileName);

      if (trimmedNote) {
        setStatus('File loaded.' + trimmedNote, 'success');
      }
    } catch (err) {
      console.error(err);
      setStatus(err.message || 'Could not parse the CSV file.', 'error');
    }
  }

  function handleFile(file) {
    if (!file) return;

    const name = file.name || 'uploaded.csv';
    const isCsv = /\.csv$/i.test(name) || file.type === 'text/csv' || file.type === 'application/vnd.ms-excel';
    if (!isCsv) {
      setStatus('Please upload a valid .csv file.', 'error');
      return;
    }

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      setStatus('This file is too large for the frontend demo (max 10 MB).', 'error');
      return;
    }

    setStatus('Reading file…');
    fileMeta.textContent = 'Loading ' + name + ' (' + formatFileSize(file.size) + ')…';

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = String(e.target.result || '');
      handleCSVText(text, name);
    };
    reader.onerror = () => {
      setStatus('Could not read the file. Please try again.', 'error');
    };
    reader.readAsText(file);
  }

  function resetAll() {
    destroyChart();
    state.fileName = '';
    state.headers = [];
    state.rows = [];
    state.numericColumns = [];

    csvInput.value = '';
    fileBadge.textContent = 'No file';
    fileBadge.classList.remove('active');
    fileMeta.textContent = 'Tip: use a CSV with a header row for best results.';

    populateSelect(xAxisEl, [], 'Upload a file first', '');
    populateSelect(yAxisEl, [], 'Upload a file first', '');
    chartTypeEl.value = 'line';
    setControlsEnabled(false);

    chartTitle.textContent = 'Your chart will appear here';
    rowCountChip.textContent = '0 rows';
    hideChart();
    renderTable([], []);
    setStatus('');
  }

  // -----------------------------
  // Events
  // -----------------------------
  csvInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    handleFile(file);
  });

  // Drag and drop
  ['dragenter', 'dragover'].forEach((eventName) => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach((eventName) => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove('dragover');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) {
      // Also reflect in the input when possible
      try {
        const dt = new DataTransfer();
        dt.items.add(file);
        csvInput.files = dt.files;
      } catch (_) {
        // Ignore (not critical)
      }
      handleFile(file);
    }
  });

  // Prevent browser from opening the file when dropped outside the zone
  ['dragover', 'drop'].forEach((eventName) => {
    document.addEventListener(eventName, (e) => {
      if (e.target !== csvInput && !dropzone.contains(e.target)) {
        e.preventDefault();
      }
    });
  });

  renderBtn.addEventListener('click', () => {
    renderChart();
  });

  resetBtn.addEventListener('click', () => {
    resetAll();
  });

  // Auto re-render when controls change (if data is loaded)
  chartTypeEl.addEventListener('change', () => {
    if (state.rows.length && xAxisEl.value && yAxisEl.value) {
      renderChart();
    }
  });

  xAxisEl.addEventListener('change', () => {
    if (state.rows.length && xAxisEl.value && yAxisEl.value) {
      renderChart();
    }
  });

  yAxisEl.addEventListener('change', () => {
    if (state.rows.length && xAxisEl.value && yAxisEl.value) {
      renderChart();
    }
  });

  // -----------------------------
  // Init
  // -----------------------------
  function init() {
    resetAll();

    // Chart.js global defaults for consistent look
    if (window.Chart) {
      Chart.defaults.color = '#d7e7e3';
      Chart.defaults.font.family = "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
