/**
 * Grafi landing page
 * Hero animation + sample charts + sample CSV download.
 */
(() => {
  'use strict';

  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');
  const downloadSampleCsvBtn = document.getElementById('downloadSampleCsvBtn');
  const tryGrafiNowBtn = document.getElementById('tryGrafiNowBtn');
  const navTryBtn = document.getElementById('navTryBtn');

  function scrollToSection(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const navH = navbar ? navbar.offsetHeight : 0;
    const top = el.getBoundingClientRect().top + window.scrollY - navH - 16;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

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
      new Chart(singleEl.getContext('2d'), {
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
      new Chart(compareEl.getContext('2d'), {
        type: 'bar',
        data: {
          labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
          datasets: [
            { label: 'Product A', data: [120, 150, 170, 140, 210, 240], backgroundColor: 'rgba(139, 231, 202, 0.62)', borderColor: 'rgba(139, 231, 202, 0.95)', borderWidth: 1.5, borderRadius: 7, maxBarThickness: 42 },
            { label: 'Product B', data: [100, 130, 160, 170, 190, 220], backgroundColor: 'rgba(240, 201, 173, 0.58)', borderColor: 'rgba(240, 201, 173, 0.95)', borderWidth: 1.5, borderRadius: 7, maxBarThickness: 42 }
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
      if (btn) { btn.disabled = true; btn.innerHTML = '<span>Downloading...</span>'; }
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
      setTimeout(() => { if (btn) { btn.disabled = false; btn.innerHTML = original; } }, 1400);
    } catch (err) {
      window.open(url, '_blank', 'noopener');
      if (btn) { btn.disabled = false; btn.innerHTML = original; }
    }
  }

  function bindEvents() {
    const heroTitle = document.getElementById('heroTitle');
    const heroCenter = document.querySelector('.hero-center');
    const heroSection = document.querySelector('.hero');
    const landingCsvInput = document.getElementById('landingCsvInput');

    // When a user uploads a CSV on the landing page, store it and move to app page
    if (landingCsvInput) {
      landingCsvInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          sessionStorage.setItem('grafi_pending_csv_name', file.name || 'data.csv');
          sessionStorage.setItem('grafi_pending_csv_text', text);
          sessionStorage.setItem('grafi_pending_csv_type', file.type || 'text/csv');
          window.location.href = 'app.html';
        } catch (err) {
          console.error('Could not read CSV file', err);
          alert('Could not read the selected CSV file. Please try again.');
        }
      });
    }

    const revealHeroTitle = () => {
      if (!heroTitle) return;
      requestAnimationFrame(() => heroTitle.classList.add('is-visible'));
    };

    const onScroll = () => {
      const y = window.scrollY || 0;
      if (navbar) navbar.classList.toggle('scrolled', y > 10);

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

    if (downloadSampleCsvBtn) downloadSampleCsvBtn.addEventListener('click', downloadSampleCSV);

    if (tryGrafiNowBtn) {
      tryGrafiNowBtn.addEventListener('click', (e) => {
        // Go to app page instead of same-page workspace
        // Keep href as app.html in HTML; no-op here.
      });
    }
    if (navTryBtn) {
      navTryBtn.addEventListener('click', () => {
        // anchor to workspace section on landing
      });
    }

    document.addEventListener('click', (e) => {
      if (!navMenu || !navToggle) return;
      if (!navMenu.classList.contains('open')) return;
      if (navMenu.contains(e.target) || navToggle.contains(e.target)) return;
      navMenu.classList.remove('open');
      navToggle.classList.remove('active');
      navToggle.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('nav-open');
    });

    window.addEventListener('load', () => window.dispatchEvent(new Event('scroll')), { once: true });
  }

  function init() {
    if (window.Chart) {
      Chart.defaults.color = '#d7e7e3';
      Chart.defaults.font.family = "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
    }
    bindEvents();
    renderSampleCharts();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
