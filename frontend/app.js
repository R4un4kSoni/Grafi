/**
 * Grafi — Landing Page
 * Curtain-stacking scroll depth, hero spotlight, scroll-triggered reveals,
 * range-triggered typing animation, and CSV handoff to workspace.
 */
(() => {
  'use strict';

  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');
  const landingCsvInput = document.getElementById('landingCsvInput');
  const heroSection = document.getElementById('home');
  const heroParallax = document.getElementById('heroParallax');
  const heroSpotlight = document.getElementById('heroSpotlight');
  const heroDropzone = document.getElementById('heroDropzone');

  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function updateStackStickyOffsets() {
    if (prefersReducedMotion) return;
    const vh = window.innerHeight || 800;
    document.querySelectorAll('.stack-section').forEach((sec) => {
      const h = sec.offsetHeight || vh;
      const top = Math.min(0, vh - h);
      sec.style.setProperty('--sticky-top', `${top}px`);
    });
  }

  function setupRevealObserver() {
    const items = document.querySelectorAll('[data-reveal]');
    if (!items.length) return;
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          obs.unobserve(entry.target);
        });
      },
      { threshold: 0.16, rootMargin: '0px 0px -40px 0px' }
    );

    items.forEach((el) => observer.observe(el));
  }

  function runTypewriter(el) {
    if (el.dataset.typedDone === '1') return;
    el.dataset.typedDone = '1';

    const fullText = el.dataset.typeText || '';
    const speed = Number(el.dataset.typeSpeed) || 26;
    const delay = Number(el.dataset.typeDelay) || 0;

    if (prefersReducedMotion || !fullText) {
      el.textContent = fullText;
      return;
    }

    const textSpan = document.createElement('span');
    const cursorSpan = document.createElement('span');
    cursorSpan.className = 'typewriter-cursor';
    cursorSpan.setAttribute('aria-hidden', 'true');

    el.textContent = '';
    el.append(textSpan, cursorSpan);

    let index = 0;
    const step = () => {
      index += 1;
      textSpan.textContent = fullText.slice(0, index);
      if (index < fullText.length) {
        window.setTimeout(step, speed);
      } else {
        cursorSpan.classList.add('done');
        el.style.minHeight = '';
      }
    };

    window.setTimeout(step, delay);
  }

  function setupTypewriterObserver() {
    const targets = document.querySelectorAll('[data-typewriter]');
    if (!targets.length) return;

    targets.forEach((el) => {
      const original = el.textContent.replace(/\s+/g, ' ').trim();
      el.dataset.typeText = original;
      el.classList.add('typewriter-target');

      if (!prefersReducedMotion) {
        // Reserve rendered height before clearing so layout does not jump during typing.
        const measuredHeight = el.getBoundingClientRect().height;
        if (measuredHeight > 0) {
          el.style.minHeight = `${Math.ceil(measuredHeight)}px`;
        }
        el.textContent = '';
      }
    });

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      targets.forEach((el) => {
        el.textContent = el.dataset.typeText || '';
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          runTypewriter(entry.target);
          obs.unobserve(entry.target);
        });
      },
      { threshold: 0.35 }
    );

    targets.forEach((el) => observer.observe(el));
  }

  async function handoffFileToWorkspace(file) {
    if (!file) return;
    const isCsv = /\.(csv|tsv)$/i.test(file.name || '') || file.type === 'text/csv' || file.type === 'application/vnd.ms-excel';
    if (!isCsv) {
      alert('Please select a valid .csv file.');
      return;
    }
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
  }

  function bindEvents() {
    if (landingCsvInput) {
      landingCsvInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) handoffFileToWorkspace(file);
      });
    }

    if (heroDropzone) {
      ['dragenter', 'dragover'].forEach((evt) => {
        heroDropzone.addEventListener(evt, (e) => {
          e.preventDefault();
          heroDropzone.classList.add('drag-over');
        });
      });
      ['dragleave', 'drop'].forEach((evt) => {
        heroDropzone.addEventListener(evt, (e) => {
          e.preventDefault();
          heroDropzone.classList.remove('drag-over');
        });
      });
      heroDropzone.addEventListener('drop', (e) => {
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) handoffFileToWorkspace(file);
      });
    }

    if (heroSection && heroSpotlight && !prefersReducedMotion) {
      heroSection.addEventListener('pointermove', (e) => {
        const rect = heroSection.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        heroSpotlight.style.setProperty('--mx', `${x.toFixed(1)}%`);
        heroSpotlight.style.setProperty('--my', `${y.toFixed(1)}%`);
      });
    }

    const onScroll = () => {
      const y = window.scrollY || 0;
      if (navbar) navbar.classList.toggle('scrolled', y > 12);

      if (!prefersReducedMotion && heroSection && heroParallax) {
        const h = heroSection.offsetHeight || 1;
        const progress = Math.min(Math.max(y / h, 0), 1);
        const scale = 1 - progress * 0.05;
        const opacity = 1 - progress * 0.65;
        const lift = progress * -28;
        heroParallax.style.transform = `translate3d(0, ${lift}px, 0) scale(${scale})`;
        heroParallax.style.opacity = String(opacity);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateStackStickyOffsets, { passive: true });
    onScroll();

    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(updateStackStickyOffsets);
      document.querySelectorAll('.stack-section').forEach((sec) => ro.observe(sec));
    }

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
  }

  function init() {
    updateStackStickyOffsets();
    setupTypewriterObserver();
    setupRevealObserver();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
