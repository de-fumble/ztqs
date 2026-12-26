/* ZAO The Quick Solution Ltd — Minimalist Light Interactions */
(() => {
  'use strict';

  const WHATSAPP = '2348077879886';
  const EMAIL = 'zaothequicksolution@gmail.com';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* ---------- Year ---------- */
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Page Loader ---------- */
  const loader = $('#page-loader');
  const loaderBar = $('#loader-bar');
  if (loader) {
    const dismissLoader = () => {
      if (loader.classList.contains('is-hidden')) return;
      if (loaderBar) loaderBar.style.width = '100%';
      setTimeout(() => {
        loader.classList.add('is-hidden');
        loader.setAttribute('aria-hidden', 'true');
      }, reduceMotion ? 0 : 180);
    };

    if (reduceMotion) {
      dismissLoader();
    } else {
      if (loaderBar) {
        requestAnimationFrame(() => {
          loaderBar.style.width = '78%';
        });
      }
      if (document.readyState === 'interactive' || document.readyState === 'complete') {
        setTimeout(dismissLoader, 160);
      } else {
        document.addEventListener('DOMContentLoaded', () => setTimeout(dismissLoader, 160), { once: true });
        setTimeout(dismissLoader, 380);
      }
    }
  }

  /* ---------- Image Skeleton Loading States ---------- */
  $$('.media-skeleton img').forEach((img) => {
    const wrap = img.closest('.media-skeleton');
    const markLoaded = () => {
      img.classList.add('is-loaded');
      if (wrap) wrap.classList.remove('is-loading');
    };
    if (img.complete && img.naturalWidth > 0) {
      markLoaded();
    } else {
      img.addEventListener('load', markLoaded, { once: true });
      img.addEventListener('error', markLoaded, { once: true });
    }
  });

  /* ---------- Nav ---------- */
  const nav = $('#nav');
  const toggle = $('#nav-toggle');
  const links = $('#nav-links');
  const scrollBar = $('#scroll-progress');

  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  links.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  window.matchMedia('(min-width: 1069px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  /* Active section highlighting */
  const navAnchors = $$('.nav__links a');
  const sections = navAnchors.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navAnchors.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + entry.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => sectionObserver.observe(s));

  /* ---------- Reveal on scroll ---------- */
  const heroReveals = $$('.hero .reveal');
  requestAnimationFrame(() => heroReveals.forEach((el) => el.classList.add('is-in')));

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-in');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: '40px 0px -4% 0px', threshold: 0.01 });
  $$('.reveal:not(.hero .reveal)').forEach((el) => revealObserver.observe(el));

  /* ---------- Count-up numbers ---------- */
  const fmt = new Intl.NumberFormat('en-NG');
  const countObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      countObserver.unobserve(el);
      const target = Number(el.dataset.count);
      const useFormat = el.hasAttribute('data-format');
      if (reduceMotion) return;
      const duration = 1200;
      const start = performance.now();
      const tick = (now) => {
        const p = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 4);
        const val = Math.round(target * eased);
        el.textContent = useFormat ? fmt.format(val) : String(val);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.5 });
  $$('[data-count]').forEach((el) => countObserver.observe(el));

  /* ---------- Statement: words light up as you scroll ---------- */
  const statement = $('#statement');
  let words = [];
  if (statement) {
    const accent = new Set(['logistics', 'easy.', 'Nigeria', 'West', 'Africa']);
    const text = statement.textContent.trim().replace(/\s+/g, ' ');
    statement.setAttribute('aria-label', text);
    statement.innerHTML = text.split(' ').map((w) =>
      `<span class="w${accent.has(w) ? ' is-accent' : ''}" aria-hidden="true">${w}</span>`
    ).join(' ');
    words = $$('.w', statement);
    if (reduceMotion) words.forEach((w) => w.classList.add('is-lit'));
  }

  /* ---------- Process steps + scroll progress ---------- */
  const steps = $('#steps');
  const stepItems = steps ? $$('.step', steps) : [];
  let ticking = false;
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

  const onScroll = () => {
    const vh = window.innerHeight;
    const y = window.scrollY;
    const maxScroll = Math.max(document.documentElement.scrollHeight - vh, 1);

    nav.classList.toggle('is-scrolled', y > 8);
    if (scrollBar) scrollBar.style.width = `${clamp((y / maxScroll) * 100, 0, 100).toFixed(2)}%`;

    if (!reduceMotion && words.length) {
      const r = statement.getBoundingClientRect();
      const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
      const lit = Math.round(p * words.length);
      for (let i = 0; i < words.length; i++) words[i].classList.toggle('is-lit', i < lit);
    }

    if (steps) {
      const r = steps.getBoundingClientRect();
      const anchor = vh * 0.58;
      const p = clamp((anchor - r.top) / r.height, 0, 1);
      steps.style.setProperty('--progress', p.toFixed(4));
      stepItems.forEach((s) => {
        const sr = s.getBoundingClientRect();
        s.classList.toggle('is-active', sr.top < anchor);
      });
    }

    ticking = false;
  };

  /* ---------- Floating WhatsApp Concierge ---------- */
  const fabWrap = $('#fab-wrap');
  const fabToggle = $('#fab-toggle');
  const fabMenu = $('#fab-menu');
  const fabClose = $('#fab-close');

  if (fabWrap && fabToggle && fabMenu) {
    const setFabOpen = (open) => {
      fabMenu.hidden = !open;
      fabToggle.setAttribute('aria-expanded', String(open));
    };
    fabToggle.addEventListener('click', () => setFabOpen(fabMenu.hidden));
    if (fabClose) fabClose.addEventListener('click', () => setFabOpen(false));
    document.addEventListener('click', (e) => {
      if (!fabMenu.hidden && !fabWrap.contains(e.target)) setFabOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !fabMenu.hidden) setFabOpen(false);
    });
  }

  const requestTick = () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  };
  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', requestTick);
  onScroll();

  /* ---------- Interactive Route Explorer ---------- */
  const routePills = $$('.route-pill');
  const routeSummary = $('#route-summary');
  const routeCta = $('#route-cta');
  const routeDescriptions = {
    'Ghana & West Africa': 'Our flagship regional corridor — smooth cross-border movement with zero failed deliveries.',
    'Abuja & North': 'Direct West–North bulk haulage linking Lagos to Abuja and Kano on schedule.',
    'Port Harcourt & Calabar': 'Reliable South–South freight corridors with GPS tracking and full cargo insurance.',
    'Ogun, Osun, Benin & Delta': 'Fast Southwest and Edo/Delta trucking for manufacturing, FMCG, and construction.'
  };
  let selectedRoute = 'Ghana & West Africa';

  routePills.forEach((pill) => {
    pill.addEventListener('click', () => {
      selectedRoute = pill.dataset.route;
      routePills.forEach((p) => {
        const active = p === pill;
        p.classList.toggle('is-selected', active);
        p.setAttribute('aria-selected', String(active));
      });
      if (routeSummary) {
        routeSummary.innerHTML = `<strong>Lagos → ${selectedRoute}:</strong> ${routeDescriptions[selectedRoute]}`;
      }
      if (routeCta) {
        routeCta.textContent = `Quote Lagos → ${selectedRoute}`;
      }
    });
  });

  /* ---------- Gallery buttons ---------- */
  const track = $('#gallery-track');
  if (track) {
    const prev = $('[data-gallery="prev"]');
    const next = $('[data-gallery="next"]');
    const step = () => {
      const item = track.querySelector('.gallery__item');
      return item ? item.getBoundingClientRect().width + 20 : 320;
    };
    const update = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max;
    };
    prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
    next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------- Quote form → WhatsApp with loading state ---------- */
  const form = $('#quote-form');
  if (form) {
    const detailsLabel = $('#details-label');
    const detailsInput = $('#f-details');
    const errorEl = $('#quote-error');
    const statusEl = $('#quote-status');
    const submitBtn = $('#quote-submit');
    const submitLabel = submitBtn ? submitBtn.querySelector('.btn__label') : null;
    const mailLink = $('#quote-mail');

    const prompts = {
      'Interstate & West African Logistics': 'Describe your route, cargo type, or monthly tonnage',
      'Procurement & Supply Chain': 'What commodities or goods do you need sourced & distributed?',
      'Smart Warehousing': 'Tell us your storage volume, climate needs, and duration',
      'EV Import': 'Which model, budget, and delivery timeline?'
    };

    const setService = (value) => {
      const radio = form.querySelector(`input[name="service"][value="${value}"]`);
      if (radio) {
        radio.checked = true;
        detailsLabel.textContent = prompts[value] || prompts['Interstate & West African Logistics'];
      }
    };

    form.addEventListener('change', (e) => {
      if (e.target.name === 'service') detailsLabel.textContent = prompts[e.target.value];
    });

    $$('[data-service]').forEach((btn) => {
      btn.addEventListener('click', () => setService(btn.dataset.service));
    });

    if (routeCta) {
      routeCta.addEventListener('click', () => {
        setService('Interstate & West African Logistics');
        if (detailsInput && !detailsInput.value.trim()) {
          detailsInput.value = `Haulage / logistics from Lagos to ${selectedRoute} — `;
        }
      });
    }

    const buildMessage = () => {
      const data = new FormData(form);
      const name = (data.get('name') || '').toString().trim();
      const phone = (data.get('phone') || '').toString().trim();
      const details = (data.get('details') || '').toString().trim();
      const service = data.get('service');
      const lines = [
        `Hello ZAO, I'd like to schedule a consultation.`,
        ``,
        `Service: ${service}`,
        `Name: ${name}`,
        phone ? `Phone: ${phone}` : null,
        ``,
        details
      ].filter((l) => l !== null);
      return { name, details, service, text: lines.join('\n') };
    };

    const validate = () => {
      const { name, details } = buildMessage();
      const nameField = $('#f-name').parentElement;
      const detailField = detailsInput.parentElement;
      nameField.classList.toggle('is-invalid', !name);
      detailField.classList.toggle('is-invalid', !details);
      const ok = Boolean(name && details);
      errorEl.hidden = ok;
      if (!ok) (name ? detailsInput : $('#f-name')).focus();
      return ok;
    };

    form.addEventListener('input', (e) => {
      const f = e.target.closest('.field');
      if (f && e.target.value.trim()) f.classList.remove('is-invalid');
      if (statusEl) statusEl.hidden = true;
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validate() || !submitBtn) return;

      const { text } = buildMessage();
      const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;

      submitBtn.classList.add('is-loading');
      submitBtn.disabled = true;
      if (submitLabel) submitLabel.textContent = 'Preparing message…';

      setTimeout(() => {
        submitBtn.classList.remove('is-loading');
        submitBtn.classList.add('is-done');
        if (submitLabel) submitLabel.textContent = 'Opening WhatsApp…';

        window.open(url, '_blank', 'noopener');

        if (statusEl) {
          statusEl.innerHTML = `Quote ready. If WhatsApp didn’t open, <a href="${url}" target="_blank" rel="noopener">tap here to open it</a>.`;
          statusEl.hidden = false;
        }

        setTimeout(() => {
          submitBtn.classList.remove('is-done');
          submitBtn.disabled = false;
          if (submitLabel) submitLabel.textContent = 'Send via WhatsApp';
        }, 2200);
      }, reduceMotion ? 0 : 420);
    });

    mailLink.addEventListener('click', (e) => {
      e.preventDefault();
      if (!validate()) return;
      const { text, service } = buildMessage();
      const mailUrl = `mailto:${EMAIL}?subject=${encodeURIComponent('Quote request — ' + service)}&body=${encodeURIComponent(text)}`;
      if (statusEl) {
        statusEl.innerHTML = `Opening your email app… <a href="${mailUrl}">Click here if it doesn’t open</a>.`;
        statusEl.hidden = false;
      }
      window.location.href = mailUrl;
    });
  }
})();
