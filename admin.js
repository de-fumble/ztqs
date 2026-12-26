/* ZAO The Quick Solution Ltd — Admin Operations Console (Live Supabase) */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const fmtNGN = (n) => '₦' + new Intl.NumberFormat('en-NG').format(Number(n) || 0);

  const escapeHTML = (str) =>
    String(str ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  const clampPct = (n) => {
    const v = Math.round(Number(n));
    return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 80;
  };
  const formatSplitTitle = (upfront) => {
    const u = clampPct(upfront);
    if (u === 100) return '100% Upfront';
    if (u === 0) return '100% On Delivery';
    return `${u}% Upfront / ${100 - u}% On Delivery`;
  };
  const formatSplitShort = (upfront) => {
    const u = clampPct(upfront);
    if (u === 100) return '100% Upfront';
    if (u === 0) return '100% Delivery';
    return `${u}% / ${100 - u}%`;
  };

  const sb = window.ZAO_SUPABASE?.client || null;

  const loader = $('#page-loader');
  const hideLoader = () => {
    if (!loader || loader.classList.contains('is-hidden')) return;
    loader.classList.add('is-hidden');
    loader.setAttribute('aria-hidden', 'true');
  };
  const loaderFallback = setTimeout(hideLoader, 2500);

  if (!sb) {
    hideLoader();
    window.location.replace('auth.html?role=admin');
    return;
  }

  /* ---------- Toast ---------- */
  const toastEl = $('#portal-toast');
  let toastTimer = null;
  const showToast = (msg) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3000);
  };

  let realtimeChannel = null;
  let refreshTimer = null;

  let state = {
    policy: {
      hq: 'A3 551 HFP Complex, opp. Abraham Adesanya Estate, Lagos State',
      retainerTons: 200,
      defaultUpfrontPct: 80,
      paymentSplit: '80% Upfront / 20% On Delivery'
    },
    baseRevenue: 13310000,
    shipments: [],
    bays: [],
    fleet: [],
    clients: [],
    consultations: [],
    features: [],
    invoices: []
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
    shipments: 'Dispatch & Shipments',
    fleet: 'Fleet & Bays',
    clients: 'Clients & Retainers',
    consultations: 'Consultations',
    billing: 'Revenue & Pricing',
    settings: 'Settings'
  };

  let currentView = 'overview';
  let shipFilter = 'all';
  let searchQuery = '';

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
    if (trigger && trigger.dataset.view) switchView(trigger.dataset.view);
    if (e.target.closest('[data-close-modal]')) closeAllModals();
  });

  $('#adm-signout-btn').addEventListener('click', async () => {
    if (realtimeChannel) sb.removeChannel(realtimeChannel);
    await sb.auth.signOut();
    window.location.href = 'auth.html?role=admin';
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
  $$('.modal-backdrop').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) closeAllModals(); }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAllModals(); });

  const statusBadge = (status) => {
    const cls =
      status === 'Delivered' || status === 'Confirmed' || status === 'Operational' || status === 'Active' || status === 'Completed' || status === 'Available'
        ? 'status-badge--delivered'
        : status === 'Warehoused' || status === 'Loading at HQ' || status === 'Pending Approval' || status === 'Audit Week 1'
        ? 'status-badge--warehouse'
        : status === 'Maintenance' || status === 'Suspended'
        ? 'status-badge--danger'
        : 'status-badge--transit';
    return `<span class="status-badge ${cls}"><i></i>${escapeHTML(status)}</span>`;
  };

  /* ---------- Live Data Fetch ---------- */
  const refreshAdminData = async () => {
    const [settingsRes, shipRes, bayRes, fleetRes, clientRes, conRes, addonRes, invRes] = await Promise.all([
      sb.from('portal_settings').select('*').eq('id', 1).maybeSingle(),
      sb.from('shipments').select('*').order('created_at', { ascending: false }),
      sb.from('warehouse_bays').select('*').order('sort_order', { ascending: true }),
      sb.from('fleet_units').select('*').order('sort_order', { ascending: true }),
      sb.from('clients').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false }),
      sb.from('consultations').select('*').order('created_at', { ascending: false }),
      sb.from('addons').select('*').order('sort_order', { ascending: true }),
      sb.from('invoices').select('*').order('created_at', { ascending: false })
    ]);

    const firstErr = settingsRes.error || shipRes.error || bayRes.error || fleetRes.error || clientRes.error || conRes.error || addonRes.error || invRes.error;
    if (firstErr) {
      console.error('[ZAO Admin] fetch error:', firstErr);
      showToast('Some live records could not load. Please refresh.');
    }

    const s = settingsRes.data;
    const defaultUpfrontPct = clampPct(s?.default_upfront_pct ?? 80);
    state = {
      policy: {
        hq: s?.hq_address || 'A3 551 HFP Complex, opp. Abraham Adesanya Estate, Lagos State',
        retainerTons: Number(s?.retainer_tons) || 200,
        defaultUpfrontPct,
        paymentSplit: s?.payment_split || formatSplitTitle(defaultUpfrontPct)
      },
      baseRevenue: Number(s?.base_revenue ?? 13310000),
      shipments: (shipRes.data || []).map((x) => ({
        id: x.id,
        userId: x.user_id || null,
        client: x.client_name,
        origin: x.origin,
        destination: x.destination,
        cargo: x.cargo,
        weight: x.weight,
        status: x.status,
        stage: Number(x.stage) || 1,
        checkpoint: x.checkpoint || '',
        driver: x.driver || '',
        insured: Boolean(x.insured),
        paymentLabel: x.payment_label || `${defaultUpfrontPct}% upfront due`,
        balanceDue: Number(x.balance_due) || 0
      })),
      bays: (bayRes.data || []).map((b) => ({
        id: b.id,
        name: b.name,
        specs: b.specs,
        usedPct: Number(b.used_pct) || 0,
        tons: b.tons_label,
        status: b.status
      })),
      fleet: (fleetRes.data || []).map((f) => ({
        unit: f.unit,
        driver: f.driver,
        phone: f.phone,
        capacity: f.capacity,
        corridor: f.corridor,
        ping: f.ping,
        status: f.status
      })),
      clients: (clientRes.data || []).map((c) => ({
        id: c.id,
        userId: c.user_id || null,
        company: c.company,
        contact: c.contact,
        email: c.email || '',
        phone: c.phone,
        industry: c.industry,
        corridor: c.corridor,
        tons: Number(c.tons) || 0,
        upfrontPct: c.upfront_pct === null || c.upfront_pct === undefined ? null : clampPct(c.upfront_pct),
        status: c.status
      })),
      consultations: (conRes.data || []).map((c) => ({
        id: c.id,
        userId: c.user_id || null,
        client: c.client_name,
        service: c.service,
        mode: c.mode,
        date: c.preferred_date,
        slot: c.slot,
        status: c.status,
        notes: c.notes || ''
      })),
      features: (addonRes.data || []).map((a) => ({
        id: a.id,
        title: a.title,
        unit: a.unit,
        price: Number(a.price) || 0,
        enabled: Boolean(a.enabled)
      })),
      invoices: (invRes.data || []).map((i) => ({
        id: i.id,
        userId: i.user_id || null,
        client: i.client_name,
        title: i.title,
        date: i.due_label || 'Issued today',
        amount: Number(i.amount) || 0,
        paid: Boolean(i.paid),
        shipmentId: i.shipment_id || null
      }))
    };

    renderAll();
  };

  const scheduleRefresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => { refreshAdminData().catch(console.error); }, 250);
  };

  const findClientUserId = (companyName) => {
    const target = String(companyName || '').trim().toLowerCase();
    const match = state.clients.find((c) => c.company.trim().toLowerCase() === target && c.userId);
    return match ? match.userId : null;
  };

  const getEffectiveUpfront = (clientObjOrName) => {
    const client = typeof clientObjOrName === 'string'
      ? state.clients.find((c) => c.company.trim().toLowerCase() === clientObjOrName.trim().toLowerCase())
      : clientObjOrName;
    if (client && client.upfrontPct !== null && client.upfrontPct !== undefined) {
      return clampPct(client.upfrontPct);
    }
    return clampPct(state.policy.defaultUpfrontPct ?? 80);
  };

  const updateCreateShipTermsPreview = () => {
    const preview = $('#acs-terms-preview');
    const sel = $('#acs-client');
    if (!preview || !sel) return;
    const eff = getEffectiveUpfront(sel.value);
    preview.textContent = `Client terms: ${formatSplitTitle(eff)}`;
  };

  /* ---------- Renderers ---------- */
  const renderOverview = () => {
    const paidInvoices = state.invoices.filter((i) => i.paid).reduce((s, i) => s + i.amount, 0);
    const activeShips = state.shipments.filter((s) => s.status !== 'Delivered').length;
    const unpaidCount = state.invoices.filter((i) => !i.paid).length;
    const pendingConsults = state.consultations.filter((c) => c.status === 'Pending Approval').length;
    const stagedShips = state.shipments.filter((s) => s.status === 'Warehoused').length;

    $('#adm-kpi-rev').textContent = fmtNGN(state.baseRevenue + paidInvoices);
    $('#adm-kpi-active').textContent = String(activeShips);
    $('#adm-kpi-pending').textContent = String(unpaidCount + pendingConsults + stagedShips);
    $('#adm-ship-badge').textContent = String(state.shipments.length);

    const consultBadge = $('#adm-consult-badge');
    consultBadge.textContent = String(pendingConsults);
    consultBadge.hidden = pendingConsults === 0;

    const q = [];
    state.invoices.filter((i) => !i.paid).slice(0, 2).forEach((inv) => {
      q.push(`
        <div class="consult-item">
          <div class="consult-item__top">
            <strong>Verify Transfer · ${escapeHTML(inv.client)}</strong>
            <span class="status-badge status-badge--transit">${fmtNGN(inv.amount)}</span>
          </div>
          <p>${escapeHTML(inv.title)} (${escapeHTML(inv.id)})</p>
          <div class="action-row">
            <button type="button" class="btn btn--primary btn--xs" data-adm-verify-inv="${escapeHTML(inv.id)}">Confirm Paid</button>
            <button type="button" class="btn btn--secondary btn--xs" data-view="billing">Open Billing</button>
          </div>
        </div>
      `);
    });
    state.consultations.filter((c) => c.status === 'Pending Approval').slice(0, 2).forEach((c) => {
      q.push(`
        <div class="consult-item">
          <div class="consult-item__top">
            <strong>Consultation Request · ${escapeHTML(c.client)}</strong>
            <span class="status-badge status-badge--warehouse">${escapeHTML(c.date)}</span>
          </div>
          <p>${escapeHTML(c.service)} · ${escapeHTML(c.slot)}</p>
          <div class="action-row">
            <button type="button" class="btn btn--primary btn--xs" data-adm-confirm-con="${escapeHTML(c.id)}">Approve Slot</button>
          </div>
        </div>
      `);
    });
    state.shipments.filter((s) => s.status === 'Warehoused').slice(0, 1).forEach((s) => {
      q.push(`
        <div class="consult-item">
          <div class="consult-item__top">
            <strong>Ready to Dispatch · #${escapeHTML(s.id)}</strong>
            <span class="status-badge status-badge--warehouse">${escapeHTML(s.weight)}</span>
          </div>
          <p>${escapeHTML(s.client)} · ${escapeHTML(s.origin)} → ${escapeHTML(s.destination)}</p>
          <div class="action-row">
            <button type="button" class="btn btn--primary btn--xs" data-adm-dispatch-now="${escapeHTML(s.id)}">Dispatch Now</button>
            <button type="button" class="btn btn--secondary btn--xs" data-adm-manage-ship="${escapeHTML(s.id)}">Edit Waybill</button>
          </div>
        </div>
      `);
    });

    $('#adm-action-queue').innerHTML = q.length
      ? q.join('')
      : '<p style="font-size:13px;color:var(--ink-2)">All pending approvals, transfers, and dispatches are clear.</p>';

    const corridors = [
      { label: 'Lagos → Abuja & Kano (West–North)', val: '42%', pct: 84, accent: true },
      { label: 'Lagos → Accra, Ghana (West Africa)', val: '26%', pct: 62, accent: false },
      { label: 'Lagos → Port Harcourt & Calabar', val: '20%', pct: 48, accent: false },
      { label: 'Ogun, Osun, Benin & Delta', val: '12%', pct: 34, accent: false }
    ];
    $('#adm-corridor-meters').innerHTML = corridors.map((c) => `
      <div class="meter-row">
        <div class="meter-row__top"><strong>${c.label}</strong><span>${c.val} share</span></div>
        <div class="meter-track"><span class="meter-fill ${c.accent ? 'meter-fill--accent' : ''}" style="width:${c.pct}%"></span></div>
      </div>
    `).join('');

    $('#adm-overview-bays').innerHTML = state.bays.map((b) => `
      <div class="meter-row">
        <div class="meter-row__top"><strong>${escapeHTML(b.id)} · ${escapeHTML(b.name)}</strong><span>${escapeHTML(b.tons)} (${b.usedPct}%)</span></div>
        <div class="meter-track"><span class="meter-fill ${b.usedPct > 78 ? 'meter-fill--accent' : ''}" style="width:${b.usedPct}%"></span></div>
      </div>
    `).join('');
  };

  const renderShipments = () => {
    const q = searchQuery.trim().toLowerCase();
    const list = state.shipments.filter((s) => {
      const f = shipFilter === 'all' || s.status === shipFilter;
      const m = !q || s.id.toLowerCase().includes(q) || s.client.toLowerCase().includes(q) || s.destination.toLowerCase().includes(q) || s.cargo.toLowerCase().includes(q);
      return f && m;
    });

    $('#adm-shipments-body').innerHTML = list.length
      ? list.map((s) => `
        <tr data-adm-manage-ship="${escapeHTML(s.id)}">
          <td class="td-mono">${escapeHTML(s.id)}</td>
          <td><strong>${escapeHTML(s.client)}</strong><span class="td-sub">${s.insured ? 'Insured · GPS' : 'Standard'}</span></td>
          <td>${escapeHTML(s.origin)} → ${escapeHTML(s.destination)}<span class="td-sub">${escapeHTML(s.cargo)} · ${escapeHTML(s.weight)}</span></td>
          <td>${escapeHTML(s.driver)}</td>
          <td>${escapeHTML(s.checkpoint)}</td>
          <td>${statusBadge(s.status)}</td>
          <td>${escapeHTML(s.paymentLabel)}</td>
        </tr>
      `).join('')
      : `<tr><td colspan="7" style="text-align:center;color:var(--ink-2);padding:28px">No shipments match your filter.</td></tr>`;
  };

  const renderFleet = () => {
    $('#adm-bay-grid').innerHTML = state.bays.map((b) => `
      <article class="bay-card">
        <div class="bay-card__top">
          <div>
            <h4>${escapeHTML(b.id)} · ${escapeHTML(b.name)}</h4>
            <p>${escapeHTML(b.specs)}</p>
          </div>
          ${statusBadge(b.status)}
        </div>
        <div class="meter-track"><span class="meter-fill ${b.usedPct > 78 ? 'meter-fill--accent' : ''}" style="width:${b.usedPct}%"></span></div>
        <div class="bay-card__foot">
          <span>Occupancy: <strong>${escapeHTML(b.tons)}</strong></span>
          <button type="button" class="btn btn--secondary btn--xs" data-toggle-bay="${escapeHTML(b.id)}">
            ${b.status === 'Operational' ? 'Set Maintenance' : 'Set Operational'}
          </button>
        </div>
      </article>
    `).join('');

    $('#adm-fleet-body').innerHTML = state.fleet.map((f) => `
      <tr>
        <td class="td-mono">${escapeHTML(f.unit)}</td>
        <td><strong>${escapeHTML(f.driver)}</strong><span class="td-sub">${escapeHTML(f.phone)}</span></td>
        <td>${escapeHTML(f.capacity)}</td>
        <td>${escapeHTML(f.corridor)}</td>
        <td>${escapeHTML(f.ping)}</td>
        <td>
          <select class="select-field" style="height:34px;margin:0;min-width:140px;font-size:13px" data-fleet-unit="${escapeHTML(f.unit)}" aria-label="Status for ${escapeHTML(f.unit)}">
            ${['On Route', 'Loading at HQ', 'Available', 'Maintenance'].map((opt) =>
              `<option value="${opt}" ${f.status === opt ? 'selected' : ''}>${opt}</option>`
            ).join('')}
          </select>
        </td>
      </tr>
    `).join('');
  };

  const renderClients = () => {
    const threshold = Number(state.policy.retainerTons) || 200;
    const defPct = clampPct(state.policy.defaultUpfrontPct ?? 80);
    const q = searchQuery.trim().toLowerCase();
    const list = state.clients.filter((c) => !q || c.company.toLowerCase().includes(q) || c.contact.toLowerCase().includes(q));

    $('#adm-clients-body').innerHTML = list.map((c) => {
      const discount = c.tons >= threshold;
      const eff = getEffectiveUpfront(c);
      const isCustom = c.upfrontPct !== null && c.upfrontPct !== undefined;
      return `
        <tr>
          <td><strong>${escapeHTML(c.company)}</strong><span class="td-sub">${escapeHTML(c.contact)} · ${escapeHTML(c.phone)}</span></td>
          <td>${escapeHTML(c.corridor)}<span class="td-sub">${escapeHTML(c.industry)}</span></td>
          <td class="td-mono">${c.tons} T/mo</td>
          <td>${discount ? `<span class="status-badge status-badge--delivered"><i></i>${threshold}+T Retainer Discount</span>` : '<span class="status-badge status-badge--pending">Standard Per-Ton</span>'}</td>
          <td>
            <div class="split-control">
              <div class="split-control__inputs">
                <input type="number" min="0" max="100" step="1" class="inline-price inline-price--pct" value="${eff}" data-client-upfront="${escapeHTML(c.id)}" aria-label="Upfront percentage for ${escapeHTML(c.company)}" />
                <span style="font-size:12px;color:var(--ink-2);font-variant-numeric:tabular-nums">% / <strong style="color:var(--ink)" data-client-deliv="${escapeHTML(c.id)}">${100 - eff}%</strong></span>
                <button type="button" class="btn btn--secondary btn--xs" data-save-client-split="${escapeHTML(c.id)}">Save</button>
              </div>
              <span class="td-sub">${isCustom
                ? `Custom split · <button type="button" class="text-link" style="font-size:11px" data-reset-client-split="${escapeHTML(c.id)}">Reset (${defPct}/${100 - defPct})</button>`
                : `Default (${defPct}% / ${100 - defPct}%)`}</span>
            </div>
          </td>
          <td>${statusBadge(c.status)}</td>
          <td>
            <button type="button" class="btn btn--secondary btn--xs" data-toggle-client="${escapeHTML(c.id)}">
              ${c.status === 'Suspended' ? 'Reactivate' : c.status === 'Audit Week 1' ? 'Activate' : 'Suspend'}
            </button>
          </td>
        </tr>
      `;
    }).join('');
  };

  const renderConsultations = () => {
    $('#adm-consult-list').innerHTML = state.consultations.length
      ? state.consultations.map((c) => `
        <article class="consult-item">
          <div class="consult-item__top">
            <div>
              <strong>${escapeHTML(c.client)} — ${escapeHTML(c.service)}</strong>
              <p>${escapeHTML(c.date)} · ${escapeHTML(c.slot)} · ${escapeHTML(c.mode)}</p>
            </div>
            ${statusBadge(c.status)}
          </div>
          ${c.notes ? `<p style="color:var(--ink)">“${escapeHTML(c.notes)}”</p>` : ''}
          <div class="action-row">
            ${c.status === 'Pending Approval' ? `<button type="button" class="btn btn--primary btn--xs" data-adm-confirm-con="${escapeHTML(c.id)}">Confirm Slot</button>` : ''}
            ${c.status !== 'Completed' ? `<button type="button" class="btn btn--secondary btn--xs" data-adm-complete-con="${escapeHTML(c.id)}">Mark Completed</button>` : ''}
          </div>
        </article>
      `).join('')
      : '<p style="font-size:13px;color:var(--ink-2)">No consultations in queue.</p>';
  };

  const renderBilling = () => {
    $('#adm-pricing-list').innerHTML = state.features.map((f) => `
      <div class="consult-item">
        <div class="consult-item__top">
          <div>
            <strong>${escapeHTML(f.title)}</strong>
            <p>Billing unit: ${escapeHTML(f.unit)}</p>
          </div>
          <label class="switch">
            <input type="checkbox" data-toggle-feat="${escapeHTML(f.id)}" ${f.enabled ? 'checked' : ''} />
            <span>${f.enabled ? 'Active' : 'Paused'}</span>
          </label>
        </div>
        <div class="action-row" style="justify-content:space-between;margin-top:4px">
          <div style="display:flex;align-items:center;gap:8px">
            <span style="font-size:13px;color:var(--ink-2)">₦</span>
            <input type="number" class="inline-price" value="${f.price}" data-price-input="${escapeHTML(f.id)}" aria-label="Price for ${escapeHTML(f.title)}" />
          </div>
          <button type="button" class="btn btn--secondary btn--xs" data-save-price="${escapeHTML(f.id)}">Update Rate</button>
        </div>
      </div>
    `).join('');

    $('#adm-invoice-list').innerHTML = state.invoices.map((inv) => `
      <div class="invoice-row">
        <div>
          <strong>${escapeHTML(inv.client)} · ${escapeHTML(inv.title)}</strong>
          <span>${escapeHTML(inv.id)} · ${escapeHTML(inv.date)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px">
          <strong style="font-variant-numeric:tabular-nums">${fmtNGN(inv.amount)}</strong>
          ${inv.paid
            ? '<span class="status-badge status-badge--delivered"><i></i>Paid</span>'
            : `<button type="button" class="btn btn--primary btn--xs" data-adm-verify-inv="${escapeHTML(inv.id)}">Mark Paid</button>`
          }
        </div>
      </div>
    `).join('');
  };

  const renderSettings = () => {
    $('#set-hq').value = state.policy.hq;
    $('#set-retainer').value = String(state.policy.retainerTons);
    const setUpfront = $('#set-upfront');
    if (setUpfront) setUpfront.value = String(state.policy.defaultUpfrontPct);
    const setPreview = $('#set-split-preview');
    if (setPreview) {
      setPreview.textContent = `Global default: ${formatSplitTitle(state.policy.defaultUpfrontPct)} (applies unless overridden per client).`;
    }

    const sel = $('#acs-client');
    if (sel) {
      const prevVal = sel.value;
      sel.innerHTML = state.clients.map((c) => `<option value="${escapeHTML(c.company)}">${escapeHTML(c.company)}</option>`).join('');
      if (prevVal && state.clients.some((c) => c.company === prevVal)) sel.value = prevVal;
      updateCreateShipTermsPreview();
    }
  };

  const renderAll = () => {
    renderOverview();
    renderShipments();
    renderFleet();
    renderClients();
    renderConsultations();
    renderBilling();
    renderSettings();
  };

  /* ---------- Interactive Admin Controls ---------- */
  const openManageShip = (id) => {
    const s = state.shipments.find((x) => x.id === id);
    if (!s) return;
    $('#asm-hidden-id').value = s.id;
    $('#asm-id').textContent = `Waybill #${s.id}`;
    $('#asm-title').textContent = `${s.origin} → ${s.destination}`;
    $('#asm-client-meta').textContent = `Client: ${s.client} · ${s.cargo} (${s.weight})`;
    $('#asm-status').value = s.status;
    $('#asm-stage').value = String(s.stage);
    $('#asm-checkpoint').value = s.checkpoint;
    $('#asm-driver').value = s.driver;

    const eff = getEffectiveUpfront(s.client);
    const opts = eff === 100
      ? ['100% upfront due', 'Paid in full']
      : eff === 0
      ? ['100% due on delivery', 'Paid in full']
      : [`${eff}% upfront due`, `${eff}% upfront paid`, `${100 - eff}% balance due`, 'Paid in full'];
    if (s.paymentLabel && !opts.includes(s.paymentLabel)) opts.unshift(s.paymentLabel);
    const paySel = $('#asm-payment');
    paySel.innerHTML = opts.map((o) => `<option value="${escapeHTML(o)}">${escapeHTML(o)}</option>`).join('');
    paySel.value = s.paymentLabel;

    $('#asm-insured').checked = Boolean(s.insured);
    openModal('adm-ship-modal');
  };

  $('#adm-ship-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('#asm-hidden-id').value;
    const s = state.shipments.find((x) => x.id === id);
    if (!s) return;

    const paymentLabel = $('#asm-payment').value;
    const payload = {
      status: $('#asm-status').value,
      stage: Number($('#asm-stage').value),
      checkpoint: $('#asm-checkpoint').value.trim() || s.checkpoint,
      driver: $('#asm-driver').value.trim() || s.driver,
      payment_label: paymentLabel,
      insured: $('#asm-insured').checked,
      balance_due: paymentLabel === 'Paid in full' ? 0 : s.balanceDue
    };

    try {
      const { error } = await sb.from('shipments').update(payload).eq('id', id);
      if (error) throw error;
      await refreshAdminData();
      closeAllModals();
      showToast(`Waybill #${id} updated live.`);
    } catch (err) {
      console.error('[ZAO Admin] shipment update error:', err);
      showToast(err?.message || 'Could not update waybill.');
    }
  });

  // Create waybill
  const openCreateShip = () => {
    updateCreateShipTermsPreview();
    openModal('adm-create-ship-modal');
  };
  $('#acs-client')?.addEventListener('change', updateCreateShipTermsPreview);
  $('#topbar-dispatch-btn').addEventListener('click', openCreateShip);
  $('#qa-adm-dispatch').addEventListener('click', openCreateShip);
  $('#adm-new-ship-btn').addEventListener('click', openCreateShip);

  $('#adm-create-ship-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const client = $('#acs-client').value;
    const [origin, destination] = $('#acs-corridor').value.split(' → ');
    const cargo = $('#acs-cargo').value.trim();
    const weight = $('#acs-weight').value.trim();
    const driver = $('#acs-driver').value.trim();
    if (!cargo || !weight) {
      showToast('Enter cargo description and tonnage.');
      return;
    }

    const code = Math.floor(4850 + Math.random() * 4900);
    const id = `ZAO-${code}`;
    const targetUserId = findClientUserId(client);
    const effPct = getEffectiveUpfront(client);
    const totalHaul = 525000;
    const invAmount = effPct > 0 ? Math.round(totalHaul * (effPct / 100)) : totalHaul;
    const paymentLabel = effPct === 0 ? '100% due on delivery' : `${effPct}% upfront due`;
    const invTitle = effPct === 0
      ? `Waybill ${id} · 100% Delivery Settlement`
      : effPct === 100
      ? `Waybill ${id} · 100% Upfront Settlement`
      : `Waybill ${id} · ${effPct}% Upfront Payment`;
    const dueLabel = effPct === 0 ? 'Due on delivery' : 'Issued today';

    try {
      const sh = await sb.from('shipments').insert({
        id,
        user_id: targetUserId,
        client_name: client,
        origin,
        destination,
        cargo,
        weight,
        status: 'In Transit',
        stage: 1,
        checkpoint: 'Dispatched from Abraham Adesanya HQ · GPS Active',
        driver,
        insured: true,
        payment_label: paymentLabel,
        balance_due: invAmount
      });
      if (sh.error) throw sh.error;

      const inv = await sb.from('invoices').insert({
        id: `INV-${code}`,
        user_id: targetUserId,
        client_name: client,
        title: invTitle,
        due_label: dueLabel,
        amount: invAmount,
        paid: false,
        shipment_id: id
      });
      if (inv.error) throw inv.error;

      await refreshAdminData();
      $('#adm-create-ship-form').reset();
      closeAllModals();
      switchView('shipments');
      showToast(`Dispatched Waybill #${id} (${formatSplitShort(effPct)}) for ${client}.`);
    } catch (err) {
      console.error('[ZAO Admin] create waybill error:', err);
      showToast(err?.message || 'Could not dispatch waybill.');
    }
  });

  // Onboard client
  $('#adm-new-client-btn').addEventListener('click', () => {
    const def = clampPct(state.policy.defaultUpfrontPct ?? 80);
    const acUp = $('#ac-upfront');
    if (acUp) acUp.value = String(def);
    const acPrev = $('#ac-split-preview');
    if (acPrev) acPrev.textContent = `Terms: ${formatSplitTitle(def)}`;
    openModal('adm-client-modal');
  });
  $('#ac-upfront')?.addEventListener('input', (e) => {
    const p = clampPct(e.target.value);
    const prev = $('#ac-split-preview');
    if (prev) prev.textContent = `Terms: ${formatSplitTitle(p)}`;
  });
  $('#adm-client-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const company = $('#ac-company').value.trim();
    const contact = $('#ac-contact').value.trim();
    const phone = $('#ac-phone').value.trim();
    const industry = $('#ac-industry').value;
    const tons = Number($('#ac-tons').value) || 80;
    const rawUpfront = $('#ac-upfront')?.value;
    const upfrontVal = clampPct(rawUpfront === '' || rawUpfront === undefined ? state.policy.defaultUpfrontPct : rawUpfront);
    if (!company || !contact || !phone) {
      showToast('Complete company, contact, and phone.');
      return;
    }

    try {
      const id = 'CL-' + Math.floor(100 + Math.random() * 899);
      const { error } = await sb.from('clients').insert({
        id,
        company,
        contact,
        phone,
        industry,
        corridor: 'Interstate Nigeria',
        tons,
        upfront_pct: upfrontVal === state.policy.defaultUpfrontPct ? null : upfrontVal,
        status: 'Active',
        sort_order: 100
      });
      if (error) throw error;
      await refreshAdminData();
      $('#adm-client-form').reset();
      closeAllModals();
      showToast(`${company} onboarded (${formatSplitShort(upfrontVal)} terms).`);
    } catch (err) {
      console.error('[ZAO Admin] onboard client error:', err);
      showToast(err?.message || 'Could not onboard client.');
    }
  });

  // Issue invoice
  $('#adm-new-inv-btn').addEventListener('click', () => openModal('adm-inv-modal'));
  $('#adm-inv-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = $('#ai-title').value.trim();
    const client = $('#ai-client').value.trim();
    const amount = Number($('#ai-amount').value);
    if (!title || !client || !amount) {
      showToast('Enter description, client, and NGN amount.');
      return;
    }

    try {
      const id = 'INV-' + Math.floor(5000 + Math.random() * 4900);
      const { error } = await sb.from('invoices').insert({
        id,
        user_id: findClientUserId(client),
        client_name: client,
        title,
        due_label: 'Issued today',
        amount,
        paid: false
      });
      if (error) throw error;
      await refreshAdminData();
      $('#adm-inv-form').reset();
      closeAllModals();
      showToast(`Issued ${id} (${fmtNGN(amount)}).`);
    } catch (err) {
      console.error('[ZAO Admin] issue invoice error:', err);
      showToast(err?.message || 'Could not issue invoice.');
    }
  });

  // Delegated click & change events
  document.addEventListener('click', async (e) => {
    const manageTrigger = e.target.closest('[data-adm-manage-ship]');
    if (manageTrigger) {
      openManageShip(manageTrigger.dataset.admManageShip);
      return;
    }

    const dispatchNow = e.target.closest('[data-adm-dispatch-now]');
    if (dispatchNow) {
      const id = dispatchNow.dataset.admDispatchNow;
      try {
        const { error } = await sb.from('shipments')
          .update({
            status: 'In Transit',
            stage: 2,
            checkpoint: 'Departed Lagos HQ · Corridor Transit Active'
          })
          .eq('id', id);
        if (error) throw error;
        await refreshAdminData();
        showToast(`Waybill #${id} dispatched.`);
      } catch (err) {
        showToast(err?.message || 'Dispatch update failed.');
      }
      return;
    }

    const verifyInv = e.target.closest('[data-adm-verify-inv]');
    if (verifyInv) {
      const inv = state.invoices.find((x) => x.id === verifyInv.dataset.admVerifyInv);
      if (!inv) return;
      try {
        const { error } = await sb.from('invoices')
          .update({ paid: true, due_label: 'Verified by Admin' })
          .eq('id', inv.id);
        if (error) throw error;
        if (inv.shipmentId) {
          await sb.from('shipments')
            .update({ payment_label: 'Paid in full', balance_due: 0 })
            .eq('id', inv.shipmentId);
        }
        await refreshAdminData();
        showToast(`${inv.id} verified and marked Paid.`);
      } catch (err) {
        showToast(err?.message || 'Invoice verification failed.');
      }
      return;
    }

    const confirmCon = e.target.closest('[data-adm-confirm-con]');
    if (confirmCon) {
      const id = confirmCon.dataset.admConfirmCon;
      const c = state.consultations.find((x) => x.id === id);
      try {
        const { error } = await sb.from('consultations').update({ status: 'Confirmed' }).eq('id', id);
        if (error) throw error;
        await refreshAdminData();
        showToast(`Consultation with ${c?.client || 'client'} confirmed.`);
      } catch (err) {
        showToast(err?.message || 'Could not confirm consultation.');
      }
      return;
    }

    const completeCon = e.target.closest('[data-adm-complete-con]');
    if (completeCon) {
      const id = completeCon.dataset.admCompleteCon;
      try {
        const { error } = await sb.from('consultations').update({ status: 'Completed' }).eq('id', id);
        if (error) throw error;
        await refreshAdminData();
        showToast('Consultation marked Completed.');
      } catch (err) {
        showToast(err?.message || 'Could not update consultation.');
      }
      return;
    }

    const bayBtn = e.target.closest('[data-toggle-bay]');
    if (bayBtn) {
      const b = state.bays.find((x) => x.id === bayBtn.dataset.toggleBay);
      if (!b) return;
      const next = b.status === 'Operational' ? 'Maintenance' : 'Operational';
      try {
        const { error } = await sb.from('warehouse_bays').update({ status: next }).eq('id', b.id);
        if (error) throw error;
        await refreshAdminData();
        showToast(`${b.id} set to ${next}.`);
      } catch (err) {
        showToast(err?.message || 'Could not update bay status.');
      }
      return;
    }

    const clientSplitSave = e.target.closest('[data-save-client-split]');
    if (clientSplitSave) {
      const id = clientSplitSave.dataset.saveClientSplit;
      const c = state.clients.find((x) => x.id === id);
      const input = $(`[data-client-upfront="${id}"]`);
      if (!c || !input) return;
      const parsed = Math.round(Number(input.value));
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
        showToast('Enter an upfront percentage between 0 and 100.');
        return;
      }
      try {
        const { error } = await sb.from('clients').update({ upfront_pct: parsed }).eq('id', id);
        if (error) throw error;
        await refreshAdminData();
        showToast(`${c.company} terms updated to ${formatSplitTitle(parsed)}.`);
      } catch (err) {
        showToast(err?.message || 'Could not update client payment terms.');
      }
      return;
    }

    const clientSplitReset = e.target.closest('[data-reset-client-split]');
    if (clientSplitReset) {
      const id = clientSplitReset.dataset.resetClientSplit;
      const c = state.clients.find((x) => x.id === id);
      if (!c) return;
      try {
        const { error } = await sb.from('clients').update({ upfront_pct: null }).eq('id', id);
        if (error) throw error;
        await refreshAdminData();
        showToast(`${c.company} restored to default ${formatSplitShort(state.policy.defaultUpfrontPct)} terms.`);
      } catch (err) {
        showToast(err?.message || 'Could not reset client payment terms.');
      }
      return;
    }

    const clientBtn = e.target.closest('[data-toggle-client]');
    if (clientBtn) {
      const c = state.clients.find((x) => x.id === clientBtn.dataset.toggleClient);
      if (!c) return;
      const next = c.status === 'Active' ? 'Suspended' : 'Active';
      try {
        const { error } = await sb.from('clients').update({ status: next }).eq('id', c.id);
        if (error) throw error;
        await refreshAdminData();
        showToast(`${c.company} is now ${next}.`);
      } catch (err) {
        showToast(err?.message || 'Could not update client.');
      }
      return;
    }

    const savePriceBtn = e.target.closest('[data-save-price]');
    if (savePriceBtn) {
      const id = savePriceBtn.dataset.savePrice;
      const input = $(`[data-price-input="${id}"]`);
      const f = state.features.find((x) => x.id === id);
      const val = Number(input?.value);
      if (!f || !val || val <= 0) {
        showToast('Enter a valid positive NGN rate.');
        return;
      }
      try {
        const { error } = await sb.from('addons').update({ price: val }).eq('id', id);
        if (error) throw error;
        await refreshAdminData();
        showToast(`Updated ${f.title} to ${fmtNGN(val)} (synced live).`);
      } catch (err) {
        showToast(err?.message || 'Could not update rate.');
      }
    }
  });

  document.addEventListener('change', async (e) => {
    const fleetSel = e.target.closest('[data-fleet-unit]');
    if (fleetSel) {
      const unit = fleetSel.dataset.fleetUnit;
      const next = fleetSel.value;
      try {
        const { error } = await sb.from('fleet_units').update({ status: next }).eq('unit', unit);
        if (error) throw error;
        showToast(`Truck ${unit} set to ${next}.`);
      } catch (err) {
        showToast(err?.message || 'Could not update truck status.');
      }
      return;
    }

    const featSwitch = e.target.closest('[data-toggle-feat]');
    if (featSwitch) {
      const id = featSwitch.dataset.toggleFeat;
      const f = state.features.find((x) => x.id === id);
      const enabled = featSwitch.checked;
      try {
        const { error } = await sb.from('addons').update({ enabled }).eq('id', id);
        if (error) throw error;
        await refreshAdminData();
        showToast(`${f?.title || 'Feature'} ${enabled ? 'enabled' : 'paused'}.`);
      } catch (err) {
        showToast(err?.message || 'Could not toggle feature.');
      }
    }
  });

  document.addEventListener('input', (e) => {
    const upInput = e.target.closest('[data-client-upfront]');
    if (upInput) {
      const id = upInput.dataset.clientUpfront;
      const deliv = $(`[data-client-deliv="${id}"]`);
      if (deliv) deliv.textContent = `${100 - clampPct(upInput.value)}%`;
    }
  });

  // Search & filters
  $('#adm-search').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    if (searchQuery && currentView !== 'shipments' && currentView !== 'clients') switchView('shipments');
    renderShipments();
    renderClients();
  });

  $('#adm-ship-filters').addEventListener('click', (e) => {
    const pill = e.target.closest('[data-filter]');
    if (!pill) return;
    shipFilter = pill.dataset.filter;
    $$('.filter-pill', $('#adm-ship-filters')).forEach((p) => p.classList.toggle('is-active', p === pill));
    renderShipments();
  });

  // Settings form + Reset
  $('#set-upfront')?.addEventListener('input', (e) => {
    const pct = clampPct(e.target.value);
    const preview = $('#set-split-preview');
    if (preview) {
      preview.textContent = `Global default: ${formatSplitTitle(pct)} (applies unless overridden per client).`;
    }
  });

  $('#adm-settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const hq_address = $('#set-hq').value.trim() || state.policy.hq;
    const retainer_tons = Number($('#set-retainer').value) || 200;
    const rawPct = Math.round(Number($('#set-upfront')?.value));
    if (!Number.isFinite(rawPct) || rawPct < 0 || rawPct > 100) {
      showToast('Enter a default upfront percentage between 0 and 100.');
      return;
    }
    const default_upfront_pct = rawPct;
    const payment_split = formatSplitTitle(default_upfront_pct);

    try {
      const { error } = await sb.from('portal_settings').upsert(
        { id: 1, hq_address, retainer_tons, default_upfront_pct, payment_split },
        { onConflict: 'id' }
      );
      if (error) throw error;
      await refreshAdminData();
      showToast(`Policy defaults updated (${formatSplitShort(default_upfront_pct)}).`);
    } catch (err) {
      showToast(err?.message || 'Could not save policy settings.');
    }
  });

  $('#adm-reset-btn').addEventListener('click', async () => {
    try {
      const { error } = await sb.rpc('reset_admin_demo_data');
      if (error) throw error;
      await refreshAdminData();
      showToast('Admin demo data restored in Supabase.');
    } catch (err) {
      console.error('[ZAO Admin] reset error:', err);
      showToast(err?.message || 'Could not reset demo data.');
    }
  });

  /* ---------- Bootstrap with Admin Role Gate ---------- */
  const initAdmin = async () => {
    try {
      const { data: sessionData, error } = await sb.auth.getSession();
      if (error || !sessionData?.session?.user) {
        window.location.replace('auth.html?role=admin');
        return;
      }

      const { data: profile, error: profErr } = await sb
        .from('profiles')
        .select('*')
        .eq('id', sessionData.session.user.id)
        .maybeSingle();

      if (profErr || !profile || profile.role !== 'admin') {
        window.location.replace('auth.html?role=admin');
        return;
      }

      const displayName = profile.full_name || 'ZAO Ops';
      const parts = displayName.trim().split(/\s+/);
      const initials = ((parts[0]?.[0] || 'Z') + (parts[1]?.[0] || 'O')).toUpperCase();
      const avatarEl = $('.user-chip__avatar');
      const nameEl = $('.user-chip__name');
      if (avatarEl) avatarEl.textContent = initials;
      if (nameEl) nameEl.textContent = displayName;

      await refreshAdminData();

      realtimeChannel = sb
        .channel('zao-admin-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'shipments' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'invoices' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'consultations' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'clients' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'addons' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'warehouse_bays' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'fleet_units' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'portal_settings' }, scheduleRefresh)
        .subscribe();

      sb.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') window.location.replace('auth.html?role=admin');
      });
    } catch (err) {
      console.error('[ZAO Admin] init error:', err);
      showToast('Unable to initialize Admin Console.');
    } finally {
      clearTimeout(loaderFallback);
      hideLoader();
    }
  };

  initAdmin();
})();
