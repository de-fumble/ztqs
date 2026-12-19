/* ZAO The Quick Solution Ltd — Auth & Client Dashboard Logic */
(() => {
  'use strict';

  const STORAGE_KEY = 'zao_portal_state_v1';
  const SESSION_KEY = 'zao_portal_session_v1';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const fmtNGN = (n) => '₦' + new Intl.NumberFormat('en-NG').format(n);

  const escapeHTML = (str) =>
    String(str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  const defaultState = () => ({
    user: {
      name: 'Amaka Okafor',
      company: 'Zenith Foods Lagos',
      email: 'amaka@zenithfoods.ng',
      phone: '0807 787 9886',
      address: 'Plot 14, Ikeja Industrial Estate, Lagos'
    },
    shipments: [
      {
        id: 'ZAO-4821',
        origin: 'Lagos HQ',
        destination: 'Abuja FCT',
        cargo: 'Packaged Grains',
        weight: '18 Tons',
        status: 'In Transit',
        stage: 3,
        checkpoint: 'Passed Lokoja Bridge · ETA 4h 20m',
        driver: 'Sadiq Musa · +234 807 787 9886',
        insured: true,
        paymentLabel: '40% balance due',
        balanceDue: 340000
      },
      {
        id: 'ZAO-4795',
        origin: 'Lagos HQ',
        destination: 'Accra, Ghana',
        cargo: 'FMCG Cartons',
        weight: '12 Tons',
        status: 'In Transit',
        stage: 2,
        checkpoint: 'Seme border customs cleared · En route Accra',
        driver: 'Chidi Nwosu · +234 916 531 4872',
        insured: true,
        paymentLabel: '60% advance paid',
        balanceDue: 0
      },
      {
        id: 'ZAO-4760',
        origin: 'Lagos HQ',
        destination: 'Port Harcourt',
        cargo: '2026 BYD Seal EV (1 Unit)',
        weight: '2.1 Tons',
        status: 'Warehoused',
        stage: 2,
        checkpoint: 'Climate-controlled Bay B3, Abraham Adesanya HQ',
        driver: 'Assigned on dispatch',
        insured: true,
        paymentLabel: 'Paid in full',
        balanceDue: 0
      },
      {
        id: 'ZAO-4712',
        origin: 'Lagos HQ',
        destination: 'Kano',
        cargo: 'CPO Drums',
        weight: '24 Tons',
        status: 'Delivered',
        stage: 4,
        checkpoint: 'Signed by Kano Warehouse Lead',
        driver: 'Ibrahim Bello',
        insured: true,
        paymentLabel: 'Paid in full',
        balanceDue: 0
      }
    ],
    addons: [
      {
        id: 'feat-warehouse',
        title: 'Smart Lagos Warehousing',
        desc: 'Guarded, climate-controlled storage bay with live inventory tracking.',
        price: 185000,
        unit: '/ mo',
        icon: 'warehouse',
        owned: true
      },
      {
        id: 'feat-gps',
        title: 'Dedicated GPS Telemetry',
        desc: 'Live route coordinates and milestone alerts across every Nigerian corridor.',
        price: 35000,
        unit: '/ mo',
        icon: 'gps',
        owned: true
      },
      {
        id: 'feat-insurance',
        title: '100% Cargo Insurance Upgrade',
        desc: 'Full replacement value cover for sensitive FMCG, pharma, or bulk goods.',
        price: 45000,
        unit: '/ haul',
        icon: 'shield',
        owned: false
      },
      {
        id: 'feat-customs',
        title: 'Priority Ghana / ECOWAS Clearance',
        desc: 'Fast-tracked Seme border documentation and customs escort.',
        price: 120000,
        unit: '/ shipment',
        icon: 'globe',
        owned: false
      },
      {
        id: 'feat-audit',
        title: 'Express Cost Audit Report',
        desc: 'Full 12-month savings & margin model by ZAO senior analysts.',
        price: 75000,
        unit: 'one-time',
        icon: 'doc',
        owned: false
      },
      {
        id: 'feat-ev-pack',
        title: 'EV Port Clearing & Home Charger',
        desc: 'Lagos customs VAT-exemption filing plus home charger installation.',
        price: 250000,
        unit: 'one-time',
        icon: 'bolt',
        owned: false
      }
    ],
    invoices: [
      {
        id: 'INV-4821',
        title: 'Waybill ZAO-4821 · 40% Delivery Balance',
        date: 'Due on arrival',
        amount: 340000,
        paid: false,
        shipmentId: 'ZAO-4821'
      },
      {
        id: 'INV-4712',
        title: 'Waybill ZAO-4712 · Kano Haulage Settlement',
        date: 'Settled Dec 10, 2026',
        amount: 620000,
        paid: true,
        shipmentId: 'ZAO-4712'
      }
    ],
    consultations: [
      {
        id: 'CON-104',
        service: 'Week 1 Free Supply Chain & Cost Audit',
        mode: 'Virtual / WhatsApp Call',
        date: '2026-12-18',
        slot: '11:30 WAT',
        status: 'Confirmed',
        notes: 'Reviewing West–North 200+ tons/month retainer discount.'
      }
    ]
  });

  const loadState = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = defaultState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }
      return JSON.parse(raw);
    } catch {
      return defaultState();
    }
  };

  const saveState = (state) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  };

  const setSession = (email) => {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ email, ts: Date.now() }));
    } catch {}
  };

  const getSession = () => {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch {
      return null;
    }
  };

  const clearSession = () => {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {}
  };

  /* =========================================================
     AUTH PAGE (auth.html)
     ========================================================= */
  if (document.body.classList.contains('auth-body')) {
    const tabsWrap = $('#auth-tabs');
    const signinForm = $('#signin-form');
    const signupForm = $('#signup-form');
    const resetForm = $('#reset-form');
    const resetSuccess = $('#reset-success');
    const heading = $('#auth-heading');
    const sub = $('#auth-sub');

    const setMode = (mode) => {
      signinForm.hidden = mode !== 'signin';
      signupForm.hidden = mode !== 'signup';
      resetForm.hidden = mode !== 'reset';
      resetSuccess.hidden = true;
      tabsWrap.hidden = mode === 'reset';

      if (mode === 'signin') {
        heading.textContent = 'Sign in to ZAO';
        sub.textContent = 'Monitor shipments, consultations, and billing.';
        const r = tabsWrap.querySelector('input[value="signin"]');
        if (r) r.checked = true;
      } else if (mode === 'signup') {
        heading.textContent = 'Create client account';
        sub.textContent = 'Set up your Lagos & West Africa supply chain portal.';
        const r = tabsWrap.querySelector('input[value="signup"]');
        if (r) r.checked = true;
      } else {
        heading.textContent = 'Reset password';
        sub.textContent = 'Enter your registered email to receive recovery instructions.';
      }
    };

    const params = new URLSearchParams(window.location.search);
    const initialMode = params.get('mode');
    if (initialMode === 'signup' || initialMode === 'reset') setMode(initialMode);

    tabsWrap.addEventListener('change', (e) => {
      if (e.target.name === 'auth-mode') setMode(e.target.value);
    });
    $('#go-reset').addEventListener('click', () => setMode('reset'));
    $('#back-signin').addEventListener('click', () => setMode('signin'));
    $('#reset-done-signin').addEventListener('click', () => setMode('signin'));

    $$('[data-toggle-pass]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.togglePass);
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      });
    });

    const enterDashboard = (btn, labelText, target = 'dashboard.html') => {
      const lbl = btn.querySelector('.btn__label');
      btn.classList.add('is-loading');
      btn.disabled = true;
      if (lbl) lbl.textContent = labelText;
      setTimeout(() => {
        btn.classList.remove('is-loading');
        btn.classList.add('is-done');
        if (lbl) lbl.textContent = 'Opening portal…';
        setTimeout(() => {
          window.location.href = target;
        }, 280);
      }, 420);
    };

    signinForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = $('#si-email').value.trim();
      const pass = $('#si-password').value;
      const err = $('#si-error');
      const ok = email.includes('@') && pass.length >= 4;
      err.hidden = ok;
      if (!ok) return;

      if (email.toLowerCase().startsWith('admin@')) {
        try { localStorage.setItem('zao_admin_session_v1', JSON.stringify({ email, ts: Date.now() })); } catch {}
        enterDashboard($('#si-submit'), 'Signing in…', 'admin.html');
        return;
      }

      const state = loadState();
      if (email !== state.user.email) {
        state.user.email = email;
        saveState(state);
      }
      setSession(email);
      enterDashboard($('#si-submit'), 'Signing in…');
    });

    $('#demo-enter').addEventListener('click', () => {
      const state = loadState();
      setSession(state.user.email);
      enterDashboard($('#si-submit'), 'Loading demo…');
    });

    const adminEnterBtn = $('#admin-enter');
    if (adminEnterBtn) {
      adminEnterBtn.addEventListener('click', () => {
        try { localStorage.setItem('zao_admin_session_v1', JSON.stringify({ email: 'admin@zaothequicksolution.com', ts: Date.now() })); } catch {}
        enterDashboard($('#si-submit'), 'Opening admin…', 'admin.html');
      });
    }

    if (params.get('role') === 'admin') {
      $('#si-email').value = 'admin@zaothequicksolution.com';
      heading.textContent = 'Admin Ops Sign in';
      sub.textContent = 'Manage dispatch, fleet, clients, consultations & revenue.';
    }

    signupForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#su-name').value.trim();
      const company = $('#su-company').value.trim();
      const email = $('#su-email').value.trim();
      const phone = $('#su-phone').value.trim();
      const pass = $('#su-password').value;
      const err = $('#su-error');
      const ok = Boolean(name && company && email.includes('@') && phone && pass.length >= 6);
      err.hidden = ok;
      if (!ok) return;

      const state = loadState();
      state.user = {
        name,
        company,
        email,
        phone,
        address: 'Lagos, Nigeria'
      };
      saveState(state);
      setSession(email);
      enterDashboard($('#su-submit'), 'Creating account…');
    });

    resetForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = $('#rs-email').value.trim();
      const err = $('#rs-error');
      const ok = email.includes('@');
      err.hidden = ok;
      if (!ok) return;

      const btn = $('#rs-submit');
      btn.classList.add('is-loading');
      btn.disabled = true;
      setTimeout(() => {
        btn.classList.remove('is-loading');
        btn.disabled = false;
        resetForm.hidden = true;
        $('#reset-sent-msg').textContent = `Recovery instructions have been sent to ${email}.`;
        resetSuccess.hidden = false;
      }, 450);
    });

    return;
  }

  /* =========================================================
     DASHBOARD PAGE (dashboard.html)
     ========================================================= */
  if (!document.body.classList.contains('portal-body')) return;

  // Auth gate: redirect to auth.html if no active session
  if (!getSession()) {
    window.location.replace('auth.html');
    return;
  }

  // Dismiss loader quickly
  const loader = $('#page-loader');
  if (loader) {
    setTimeout(() => {
      loader.classList.add('is-hidden');
      loader.setAttribute('aria-hidden', 'true');
    }, 150);
  }

  let state = loadState();
  let currentView = 'overview';
  let currentFilter = 'all';
  let searchQuery = '';
  const cart = { addons: new Set(), invoices: new Set() };

  const toastEl = $('#portal-toast');
  let toastTimer = null;
  const showToast = (msg) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2800);
  };

  /* ---------- Sidebar & View Switching ---------- */
  const sidebar = $('#sidebar');
  const scrim = $('#sidebar-scrim');
  const toggleSidebar = (open) => {
    sidebar.classList.toggle('is-open', open);
    scrim.classList.toggle('is-open', open);
  };
  $('#sidebar-open').addEventListener('click', () => toggleSidebar(true));
  scrim.addEventListener('click', () => toggleSidebar(false));

  const viewTitles = {
    overview: 'Overview',
    shipments: 'Shipments',
    consultations: 'Consultations',
    billing: 'Billing & Features',
    account: 'Account'
  };

  const switchView = (name) => {
    if (!viewTitles[name]) return;
    currentView = name;
    $$('.view').forEach((v) => { v.hidden = v.id !== `view-${name}`; });
    $$('.sidebar__link[data-view]').forEach((b) => b.classList.toggle('is-active', b.dataset.view === name));
    $('#topbar-title').textContent = viewTitles[name];
    toggleSidebar(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-view]');
    if (trigger && trigger.dataset.view) {
      switchView(trigger.dataset.view);
    }
    if (e.target.closest('[data-close-modal]')) {
      closeAllModals();
    }
  });

  $('#topbar-book-btn').addEventListener('click', () => switchView('consultations'));
  $('#signout-btn').addEventListener('click', () => {
    clearSession();
    window.location.href = 'auth.html';
  });

  /* ---------- Modals ---------- */
  const openModal = (id) => {
    const m = document.getElementById(id);
    if (!m) return;
    m.classList.add('is-open');
    m.setAttribute('aria-hidden', 'false');
  };
  const closeAllModals = () => {
    $$('.modal-backdrop.is-open').forEach((m) => {
      m.classList.remove('is-open');
      m.setAttribute('aria-hidden', 'true');
    });
  };
  $$('.modal-backdrop').forEach((m) => {
    m.addEventListener('click', (e) => { if (e.target === m) closeAllModals(); });
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAllModals(); });

  /* ---------- Helpers ---------- */
  const statusBadge = (status) => {
    const cls =
      status === 'Delivered' ? 'status-badge--delivered' :
      status === 'Warehoused' ? 'status-badge--warehouse' :
      status === 'In Transit' ? 'status-badge--transit' : 'status-badge--pending';
    return `<span class="status-badge ${cls}"><i></i>${escapeHTML(status)}</span>`;
  };

  const addonIcons = {
    warehouse: '<path d="M3 10.5 12 4l9 6.5V20H3z"/><path d="M9 20v-6h6v6"/>',
    gps: '<circle cx="12" cy="10" r="3"/><path d="M12 2a8 8 0 0 0-8 8c0 5.4 8 12 8 12s8-6.6 8-12a8 8 0 0 0-8-8Z"/>',
    shield: '<path d="M12 3 4.5 6v6c0 4.4 3.2 8 7.5 9 4.3-1 7.5-4.6 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'
  };

  /* ---------- Render Functions ---------- */
  const renderUser = () => {
    const parts = state.user.name.trim().split(/\s+/);
    const initials = ((parts[0]?.[0] || 'Z') + (parts[1]?.[0] || '')).toUpperCase();
    const shortName = parts[0] + (parts[1] ? ` ${parts[1][0]}.` : '');
    $('#user-initials').textContent = initials;
    $('#user-short-name').textContent = shortName;

    $('#acc-name').value = state.user.name;
    $('#acc-company').value = state.user.company;
    $('#acc-email').value = state.user.email;
    $('#acc-phone').value = state.user.phone;
    $('#acc-address').value = state.user.address || '';
  };

  const renderKPIs = () => {
    const activeShips = state.shipments.filter((s) => s.status !== 'Delivered').length;
    const ownedFeatures = state.addons.filter((a) => a.owned).length;
    const unpaidTotal = state.invoices.filter((i) => !i.paid).reduce((sum, i) => sum + i.amount, 0);

    $('#kpi-active').textContent = String(activeShips);
    $('#kpi-features').textContent = String(ownedFeatures);
    $('#kpi-balance').textContent = fmtNGN(unpaidTotal);
    $('#nav-ship-count').textContent = String(state.shipments.length);
    $('#nav-consult-count').textContent = String(state.consultations.length);

    const cartCount = cart.addons.size + cart.invoices.size;
    const cartBadge = $('#nav-cart-count');
    cartBadge.hidden = cartCount === 0;
    cartBadge.textContent = String(cartCount);
  };

  const renderSpotlight = () => {
    const active = state.shipments.find((s) => s.status === 'In Transit') || state.shipments[0];
    const el = $('#spotlight-container');
    if (!active || !el) return;
    const stages = ['Dispatched', 'Corridor Transit', 'Checkpoint Cleared', 'Delivered'];
    el.innerHTML = `
      <div class="tracker-card">
        <div class="tracker-card__top">
          <div>
            <span class="tracker-card__id">Waybill #${escapeHTML(active.id)} · ${escapeHTML(active.weight)}</span>
            <h3 class="tracker-card__route">${escapeHTML(active.origin)} → ${escapeHTML(active.destination)}</h3>
          </div>
          ${statusBadge(active.status)}
        </div>
        <div class="tracker-steps">
          ${stages.map((label, idx) => {
            const stepNum = idx + 1;
            const cls = stepNum < active.stage ? 'is-done' : stepNum === active.stage ? 'is-current' : '';
            return `<div class="tracker-step ${cls}"><span class="tracker-step__bar"></span><span>${label}</span></div>`;
          }).join('')}
        </div>
        <div class="tracker-card__meta">
          <span><strong>Checkpoint:</strong> ${escapeHTML(active.checkpoint)}</span>
          <span><strong>Cargo:</strong> ${escapeHTML(active.cargo)}</span>
          <span><strong>Coverage:</strong> ${active.insured ? 'Insured + GPS' : 'Standard'}</span>
        </div>
      </div>
    `;
  };

  const renderShipments = () => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = state.shipments.filter((s) => {
      const matchFilter = currentFilter === 'all' || s.status === currentFilter;
      const matchSearch = !q ||
        s.id.toLowerCase().includes(q) ||
        s.destination.toLowerCase().includes(q) ||
        s.cargo.toLowerCase().includes(q);
      return matchFilter && matchSearch;
    });

    const ovBody = $('#overview-shipments-body');
    if (ovBody) {
      ovBody.innerHTML = state.shipments.slice(0, 4).map((s) => `
        <tr data-ship-id="${escapeHTML(s.id)}">
          <td class="td-mono">${escapeHTML(s.id)}</td>
          <td>${escapeHTML(s.origin)} → ${escapeHTML(s.destination)}</td>
          <td>${escapeHTML(s.cargo)}<span class="td-sub">${escapeHTML(s.weight)}</span></td>
          <td>${statusBadge(s.status)}</td>
        </tr>
      `).join('');
    }

    const fullBody = $('#shipments-table-body');
    if (fullBody) {
      fullBody.innerHTML = filtered.length
        ? filtered.map((s) => `
          <tr data-ship-id="${escapeHTML(s.id)}">
            <td class="td-mono">${escapeHTML(s.id)}</td>
            <td><strong>${escapeHTML(s.origin)} → ${escapeHTML(s.destination)}</strong><span class="td-sub">${s.insured ? 'Cargo Insured · GPS' : 'Standard Haul'}</span></td>
            <td>${escapeHTML(s.cargo)}<span class="td-sub">${escapeHTML(s.weight)}</span></td>
            <td>${escapeHTML(s.checkpoint)}</td>
            <td>${statusBadge(s.status)}</td>
            <td>${escapeHTML(s.paymentLabel)}</td>
          </tr>
        `).join('')
        : `<tr><td colspan="6" style="text-align:center;color:var(--ink-2);padding:32px">No shipments match your filter.</td></tr>`;
    }
  };

  const openShipmentDetail = (id) => {
    const s = state.shipments.find((x) => x.id === id);
    if (!s) return;
    $('#sm-id').textContent = `Waybill #${s.id}`;
    $('#sm-title').textContent = `${s.origin} → ${s.destination}`;
    const stages = ['Dispatched', 'In Corridor', 'Arriving', 'Delivered'];
    const inv = state.invoices.find((i) => i.shipmentId === s.id && !i.paid);
    $('#sm-body').innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
        ${statusBadge(s.status)}
        <span style="font-size:13px;color:var(--ink-2)">${escapeHTML(s.weight)} · ${escapeHTML(s.cargo)}</span>
      </div>
      <div class="tracker-steps" style="margin:12px 0 18px">
        ${stages.map((label, idx) => {
          const n = idx + 1;
          const cls = n < s.stage ? 'is-done' : n === s.stage ? 'is-current' : '';
          return `<div class="tracker-step ${cls}"><span class="tracker-step__bar"></span><span>${label}</span></div>`;
        }).join('')}
      </div>
      <div class="bank-box">
        <div><span>Latest GPS Checkpoint</span><strong>${escapeHTML(s.checkpoint)}</strong></div>
        <div><span>Assigned Lead</span><strong>${escapeHTML(s.driver)}</strong></div>
        <div><span>Cargo Insurance</span><strong>${s.insured ? 'Active (Full Cover)' : 'Not Selected'}</strong></div>
        <div><span>Billing Status</span><strong>${escapeHTML(s.paymentLabel)}</strong></div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        ${inv ? `<button type="button" class="btn btn--primary btn--sm" id="sm-pay-btn" data-inv-id="${escapeHTML(inv.id)}">Pay ${fmtNGN(inv.amount)} Balance</button>` : ''}
        <a href="https://wa.me/2348077879886?text=${encodeURIComponent(`Hello ZAO dispatch, checking status on Waybill #${s.id} (${s.origin} -> ${s.destination}).`)}" target="_blank" rel="noopener" class="btn btn--secondary btn--sm">Message Dispatch ↗</a>
      </div>
    `;
    const payShortcut = $('#sm-pay-btn');
    if (payShortcut) {
      payShortcut.addEventListener('click', () => {
        cart.invoices.add(inv.id);
        closeAllModals();
        switchView('billing');
        renderBilling();
        renderKPIs();
        openCheckoutModal();
      });
    }
    openModal('shipment-modal');
  };

  const renderOverviewFeatures = () => {
    const list = $('#overview-features-list');
    if (!list) return;
    const owned = state.addons.filter((a) => a.owned);
    list.innerHTML = owned.map((a) => `
      <div class="consult-item">
        <div class="consult-item__top">
          <strong>${escapeHTML(a.title)}</strong>
          <span class="status-badge status-badge--delivered"><i></i>Active</span>
        </div>
        <p>${escapeHTML(a.desc)}</p>
      </div>
    `).join('');
  };

  const renderConsultations = () => {
    const list = $('#consult-list');
    if (!list) return;
    list.innerHTML = state.consultations.map((c) => `
      <article class="consult-item">
        <div class="consult-item__top">
          <strong>${escapeHTML(c.service)}</strong>
          <span class="status-badge status-badge--delivered"><i></i>${escapeHTML(c.status)}</span>
        </div>
        <p>${escapeHTML(c.date)} · ${escapeHTML(c.slot)} · ${escapeHTML(c.mode)}</p>
        ${c.notes ? `<p style="color:var(--ink)">“${escapeHTML(c.notes)}”</p>` : ''}
      </article>
    `).join('');
  };

  const renderBilling = () => {
    const grid = $('#addon-grid');
    if (grid) {
      grid.innerHTML = state.addons.map((a) => {
        const selected = cart.addons.has(a.id);
        const cls = a.owned ? 'is-owned' : selected ? 'is-selected' : '';
        return `
          <article class="addon-card ${cls}">
            <div>
              <div class="addon-card__head">
                <span class="addon-card__icon"><svg viewBox="0 0 24 24">${addonIcons[a.icon] || addonIcons.doc}</svg></span>
                ${a.owned
                  ? '<span class="status-badge status-badge--delivered"><i></i>Active</span>'
                  : selected
                  ? '<span class="status-badge status-badge--transit">Selected</span>'
                  : ''}
              </div>
              <h4>${escapeHTML(a.title)}</h4>
              <p>${escapeHTML(a.desc)}</p>
            </div>
            <div class="addon-card__foot">
              <div class="addon-card__price">${fmtNGN(a.price)} <span>${escapeHTML(a.unit)}</span></div>
              ${a.owned
                ? '<span style="font-size:12px;font-weight:600;color:var(--ink-2)">Enabled</span>'
                : `<button type="button" class="btn btn--sm ${selected ? 'btn--primary' : 'btn--secondary'}" data-toggle-addon="${escapeHTML(a.id)}">${selected ? 'Added ✓' : 'Add to pay'}</button>`
              }
            </div>
          </article>
        `;
      }).join('');
    }

    const invList = $('#invoice-list');
    if (invList) {
      invList.innerHTML = state.invoices.map((inv) => {
        const selected = cart.invoices.has(inv.id);
        return `
          <div class="invoice-row">
            <div>
              <strong>${escapeHTML(inv.title)}</strong>
              <span>${escapeHTML(inv.id)} · ${escapeHTML(inv.date)}</span>
            </div>
            <div style="display:flex;align-items:center;gap:12px">
              <strong style="font-variant-numeric:tabular-nums">${fmtNGN(inv.amount)}</strong>
              ${inv.paid
                ? '<span class="status-badge status-badge--delivered"><i></i>Paid</span>'
                : `<button type="button" class="btn btn--sm ${selected ? 'btn--primary' : 'btn--secondary'}" data-toggle-inv="${escapeHTML(inv.id)}">${selected ? 'Selected ✓' : 'Select'}</button>`
              }
            </div>
          </div>
        `;
      }).join('');
    }

    // Checkout summary
    const itemsEl = $('#checkout-items');
    const selectedItems = [];
    cart.addons.forEach((id) => {
      const a = state.addons.find((x) => x.id === id && !x.owned);
      if (a) selectedItems.push({ label: a.title, amount: a.price });
    });
    cart.invoices.forEach((id) => {
      const inv = state.invoices.find((x) => x.id === id && !x.paid);
      if (inv) selectedItems.push({ label: inv.title, amount: inv.amount });
    });

    const total = selectedItems.reduce((sum, i) => sum + i.amount, 0);
    itemsEl.innerHTML = selectedItems.length
      ? selectedItems.map((i) => `<div class="checkout-item"><span>${escapeHTML(i.label)}</span><strong>${fmtNGN(i.amount)}</strong></div>`).join('')
      : '<p style="font-size:13px;color:var(--ink-2);margin:0">No features or invoices selected yet.</p>';

    $('#checkout-total').textContent = fmtNGN(total);
    $('#open-checkout-btn').disabled = total === 0;
  };

  const renderAll = () => {
    renderUser();
    renderKPIs();
    renderSpotlight();
    renderShipments();
    renderOverviewFeatures();
    renderConsultations();
    renderBilling();
  };

  /* ---------- Event Wiring ---------- */
  // Table row click -> Shipment Detail Modal
  document.addEventListener('click', (e) => {
    const row = e.target.closest('tr[data-ship-id]');
    if (row) openShipmentDetail(row.dataset.shipId);

    const addonBtn = e.target.closest('[data-toggle-addon]');
    if (addonBtn) {
      const id = addonBtn.dataset.toggleAddon;
      if (cart.addons.has(id)) cart.addons.delete(id);
      else cart.addons.add(id);
      renderBilling();
      renderKPIs();
    }

    const invBtn = e.target.closest('[data-toggle-inv]');
    if (invBtn) {
      const id = invBtn.dataset.toggleInv;
      if (cart.invoices.has(id)) cart.invoices.delete(id);
      else cart.invoices.add(id);
      renderBilling();
      renderKPIs();
    }
  });

  // Global search
  $('#global-search').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    if (searchQuery && currentView !== 'shipments') switchView('shipments');
    renderShipments();
  });

  // Shipment filters
  $('#ship-filters').addEventListener('click', (e) => {
    const pill = e.target.closest('[data-filter]');
    if (!pill) return;
    currentFilter = pill.dataset.filter;
    $$('.filter-pill', $('#ship-filters')).forEach((p) => p.classList.toggle('is-active', p === pill));
    renderShipments();
  });

  // Book New Shipment Modal
  const openNewShip = () => {
    const d = new Date(Date.now() + 86400000);
    $('#ns-date').value = d.toISOString().split('T')[0];
    openModal('new-shipment-modal');
  };
  $('#open-new-shipment').addEventListener('click', openNewShip);
  $('#qa-new-shipment').addEventListener('click', openNewShip);

  $('#new-shipment-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const corridor = $('#ns-corridor').value;
    const [origin, destination] = corridor.split(' → ');
    const cargo = $('#ns-cargo').value.trim();
    const weight = $('#ns-tonnage').value.trim();
    const date = $('#ns-date').value;
    const insured = $('#ns-insured').checked;
    if (!cargo || !weight || !date) {
      showToast('Please fill cargo description, weight, and date.');
      return;
    }

    const btn = $('#ns-submit');
    btn.classList.add('is-loading');
    btn.disabled = true;

    setTimeout(() => {
      const code = Math.floor(4830 + Math.random() * 900);
      const id = `ZAO-${code}`;
      const advAmount = insured ? 245000 : 210000;

      state.shipments.unshift({
        id,
        origin: origin || 'Lagos HQ',
        destination: destination || 'Abuja FCT',
        cargo,
        weight,
        status: 'Warehoused',
        stage: 1,
        checkpoint: `Scheduled pickup ${date} · Lagos Dispatch`,
        driver: 'Assigning fleet lead',
        insured,
        paymentLabel: '60% advance due',
        balanceDue: advAmount
      });
      state.invoices.unshift({
        id: `INV-${code}`,
        title: `Waybill ${id} · 60% Dispatch Advance`,
        date: `Pickup ${date}`,
        amount: advAmount,
        paid: false,
        shipmentId: id
      });

      saveState(state);
      renderAll();
      btn.classList.remove('is-loading');
      btn.disabled = false;
      $('#new-shipment-form').reset();
      closeAllModals();
      switchView('shipments');
      showToast(`Waybill #${id} created. 60% advance invoice added to Billing.`);
    }, 450);
  });

  // Consultations
  const cDate = $('#c-date');
  if (cDate) {
    const tmr = new Date(Date.now() + 86400000);
    cDate.value = tmr.toISOString().split('T')[0];
  }
  let selectedSlot = '09:30 WAT';
  $('#c-slots').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-slot]');
    if (!btn) return;
    selectedSlot = btn.dataset.slot;
    $$('.slot-btn', $('#c-slots')).forEach((b) => b.classList.toggle('is-selected', b === btn));
  });

  $('#consult-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const service = $('#c-service').value;
    const mode = $('input[name="c-mode"]:checked').value;
    const date = $('#c-date').value;
    const notes = $('#c-notes').value.trim();
    if (!date) {
      showToast('Please select a consultation date.');
      return;
    }

    const btn = $('#c-submit');
    const lbl = btn.querySelector('.btn__label');
    btn.classList.add('is-loading');
    btn.disabled = true;
    lbl.textContent = 'Booking slot…';

    setTimeout(() => {
      state.consultations.unshift({
        id: 'CON-' + Math.floor(200 + Math.random() * 700),
        service,
        mode,
        date,
        slot: selectedSlot,
        status: 'Confirmed',
        notes
      });
      saveState(state);
      renderConsultations();
      renderKPIs();

      btn.classList.remove('is-loading');
      btn.classList.add('is-done');
      lbl.textContent = 'Consultation Booked';
      $('#c-notes').value = '';
      showToast(`Confirmed for ${date} at ${selectedSlot}.`);

      setTimeout(() => {
        btn.classList.remove('is-done');
        btn.disabled = false;
        lbl.textContent = 'Confirm Consultation';
      }, 1800);
    }, 450);
  });

  // Checkout Modal
  const openCheckoutModal = () => {
    const total = $('#checkout-total').textContent;
    $('#pm-amount').textContent = total;
    openModal('pay-modal');
  };
  $('#open-checkout-btn').addEventListener('click', openCheckoutModal);

  $('#pay-methods').addEventListener('change', (e) => {
    if (e.target.name !== 'pay-method') return;
    const val = e.target.value;
    $('#pay-pane-card').hidden = val !== 'card';
    $('#pay-pane-transfer').hidden = val !== 'transfer';
    $('#pay-pane-ussd').hidden = val !== 'ussd';
  });

  $('#copy-acct-btn').addEventListener('click', () => {
    navigator.clipboard?.writeText('9904281755').catch(() => {});
    showToast('Virtual account 9904281755 copied.');
  });

  $('#pay-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = $('#pm-submit');
    const lbl = btn.querySelector('.btn__label');
    btn.classList.add('is-loading');
    btn.disabled = true;
    lbl.textContent = 'Authorizing payment…';

    setTimeout(() => {
      const todayStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      cart.addons.forEach((id) => {
        const addon = state.addons.find((x) => x.id === id);
        if (addon && !addon.owned) {
          addon.owned = true;
          state.invoices.unshift({
            id: 'RCT-' + Math.floor(1000 + Math.random() * 8999),
            title: `Feature Activated · ${addon.title}`,
            date: `Paid ${todayStr}`,
            amount: addon.price,
            paid: true
          });
        }
      });

      cart.invoices.forEach((id) => {
        const inv = state.invoices.find((x) => x.id === id);
        if (inv && !inv.paid) {
          inv.paid = true;
          inv.date = `Paid ${todayStr}`;
          if (inv.shipmentId) {
            const sh = state.shipments.find((s) => s.id === inv.shipmentId);
            if (sh) {
              sh.paymentLabel = 'Paid in full';
              sh.balanceDue = 0;
            }
          }
        }
      });

      cart.addons.clear();
      cart.invoices.clear();
      saveState(state);
      renderAll();

      btn.classList.remove('is-loading');
      btn.classList.add('is-done');
      lbl.textContent = 'Payment Confirmed';
      showToast('Payment confirmed. Features & invoices updated.');

      setTimeout(() => {
        closeAllModals();
        btn.classList.remove('is-done');
        btn.disabled = false;
        lbl.textContent = 'Authorize Payment';
      }, 950);
    }, 650);
  });

  // Account Settings
  $('#account-form').addEventListener('submit', (e) => {
    e.preventDefault();
    state.user.name = $('#acc-name').value.trim() || state.user.name;
    state.user.company = $('#acc-company').value.trim() || state.user.company;
    state.user.email = $('#acc-email').value.trim() || state.user.email;
    state.user.phone = $('#acc-phone').value.trim() || state.user.phone;
    state.user.address = $('#acc-address').value.trim();
    saveState(state);
    renderUser();
    showToast('Company profile saved.');
  });

  $('#reset-demo-btn').addEventListener('click', () => {
    state = defaultState();
    cart.addons.clear();
    cart.invoices.clear();
    saveState(state);
    renderAll();
    showToast('Demo data restored.');
  });

  renderAll();
})();
