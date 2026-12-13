/**
 * Grafi — Landing Page
 * Scroll reveals, accessible navigation, and CSV handoff to workspace.
 */
(() => {
  'use strict';

  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');
  const landingCsvInput = document.getElementById('landingCsvInput');
  const heroDropzone = document.getElementById('heroDropzone');

  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setupPageLoader() {
    const loader = document.getElementById('siteLoader');
    if (!loader) return;
    const letters = Array.from(loader.querySelectorAll('.loader-letter'));
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const reducedMotion = prefersReducedMotion;
    const timers = letters.map((letter, index) => window.setInterval(() => {
      letter.textContent = alphabet[Math.floor(Math.random() * alphabet.length)];
    }, reducedMotion ? 180 : 72 + index * 9));
    const loaded = document.readyState === 'complete'
      ? Promise.resolve()
      : Promise.race([
          new Promise((resolve) => window.addEventListener('load', resolve, { once: true })),
          new Promise((resolve) => window.setTimeout(resolve, 10000)),
        ]);
    const fonts = document.fonts && document.fonts.ready
      ? Promise.race([document.fonts.ready.catch(() => {}), new Promise((resolve) => window.setTimeout(resolve, 1400))])
      : Promise.resolve();
    const images = Promise.all(Array.from(document.images).map((image) => {
      if (image.complete && image.naturalWidth) return Promise.resolve();
      if (typeof image.decode === 'function') return image.decode().catch(() => {});
      return new Promise((resolve) => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', resolve, { once: true });
      });
    }));
    const imagesReady = Promise.race([images, new Promise((resolve) => window.setTimeout(resolve, 5000))]);
    const minimum = new Promise((resolve) => window.setTimeout(resolve, reducedMotion ? 500 : 1900));

    Promise.all([loaded, fonts, imagesReady, minimum]).then(() => {
      letters.forEach((letter, index) => {
        window.clearInterval(timers[index]);
        letter.textContent = letter.dataset.final || 'GRAFI'[index];
        letter.classList.add('is-locked');
      });
      document.documentElement.classList.add('loader-ready');
      const settle = reducedMotion ? 0 : 180;
      window.setTimeout(() => {
        document.documentElement.classList.add('loader-opening');
        window.setTimeout(() => {
          document.documentElement.classList.remove('site-loading', 'loader-opening', 'loader-ready');
          document.documentElement.classList.add('site-loaded');
          loader.setAttribute('aria-hidden', 'true');
          setupChartStory();
        }, reducedMotion ? 20 : 880);
      }, settle * letters.length + 220);
    }).catch(() => {
      timers.forEach(window.clearInterval);
      document.documentElement.classList.remove('site-loading');
      document.documentElement.classList.add('site-loaded');
      setupChartStory();
    });
  }

  function setupFooterReveal() {
    const footer = document.getElementById('siteFooter');
    if (!footer || prefersReducedMotion || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('footer-reveal-enabled');
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      footer.classList.add('is-visible');
      observer.disconnect();
    }, { threshold: 0.04, rootMargin: '0px 0px -4% 0px' });
    observer.observe(footer);
  }

  function setupTypingAnimation() {
    const phrase = document.querySelector('#chart-story-title em');
    if (!phrase || prefersReducedMotion) return;
    phrase.classList.add('is-typing-watched');
    if (!('IntersectionObserver' in window)) {
      window.setTimeout(() => phrase.classList.add('is-typing'), 450);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        phrase.classList.toggle('is-typing', entry.isIntersecting);
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
    observer.observe(phrase);
  }

  function setupRevealObserver() {
    const items = document.querySelectorAll('[data-reveal]');
    if (!items.length) return;
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    document.documentElement.classList.add('reveal-enabled');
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

  function setupChartStory() {
    const section = document.querySelector('.chart-story');
    const sheets = Array.from(document.querySelectorAll('[data-story-chart]'));
    if (!section || !sheets.length || prefersReducedMotion) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      const travel = Math.max(1, rect.height - window.innerHeight);
      const progress = Math.max(0, Math.min(1, -rect.top / travel));
      section.style.setProperty('--story-progress', progress.toFixed(4));
      section.style.setProperty('--story-title-opacity', Math.max(0, Math.min(1, (progress - 0.58) / 0.28)).toFixed(3));
      sheets.forEach((sheet) => {
        const drop = Number(sheet.dataset.drop) || 12;
        const shift = -drop * window.innerHeight / 100 * (1 - progress);
        sheet.style.setProperty('--sheet-shift', `${shift.toFixed(1)}px`);
      });
    };
    const requestUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    section.classList.add('is-active');
    if (typeof Element.prototype.animate === 'function') {
      sheets.forEach((sheet, index) => {
        const shift = sheet.style.getPropertyValue('--sheet-shift') || '-90px';
        const tilt = getComputedStyle(sheet).getPropertyValue('--sheet-tilt').trim() || '0deg';
        sheet.animate(
          [
            { opacity: 0, transform: `translate3d(0, ${Math.round(window.innerHeight * 1.05)}px, 0) rotate(${tilt})` },
            { opacity: 1, transform: `translate3d(0, ${shift}, 0) rotate(${tilt})` },
          ],
          { duration: 980, delay: index * 90, easing: 'cubic-bezier(.18,.72,.25,1)' }
        );
      });
    }
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
  }

  function openFilePicker() {
    if (landingCsvInput) landingCsvInput.click();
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

    document.querySelectorAll('[data-upload-trigger]').forEach((trigger) => {
      trigger.addEventListener('click', openFilePicker);
    });

    if (heroDropzone) {
      heroDropzone.addEventListener('click', openFilePicker);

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

    document.querySelectorAll('a[href="#chart-showcase"]').forEach((chartLink) => {
      chartLink.addEventListener('click', (event) => {
        event.preventDefault();
        window.scrollTo({
          top: Math.round(window.innerHeight * 0.76),
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
        });
      });
    });

    const onScroll = () => {
      if (navbar) navbar.classList.toggle('scrolled', (window.scrollY || 0) > 12);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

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
    setupPageLoader();
    setupFooterReveal();
    setupTypingAnimation();
    setupRevealObserver();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
