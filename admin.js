/* ZAO The Quick Solution Ltd — Admin Operations Console Logic */
(() => {
  'use strict';

  const ADMIN_STATE_KEY = 'zao_admin_state_v1';
  const ADMIN_SESSION_KEY = 'zao_admin_session_v1';
  const CLIENT_STATE_KEY = 'zao_portal_state_v1';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const fmtNGN = (n) => '₦' + new Intl.NumberFormat('en-NG').format(Number(n) || 0);

  const escapeHTML = (str) =>
    String(str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  // Auth gate: redirect to auth.html?role=admin if no admin session
  const getAdminSession = () => {
    try { return JSON.parse(localStorage.getItem(ADMIN_SESSION_KEY) || 'null'); } catch { return null; }
  };
  if (!getAdminSession()) {
    window.location.replace('auth.html?role=admin');
    return;
  }

  // Dismiss page loader
  const loader = $('#page-loader');
  if (loader) {
    setTimeout(() => {
      loader.classList.add('is-hidden');
      loader.setAttribute('aria-hidden', 'true');
    }, 120);
  }

  const defaultAdminState = () => ({
    policy: {
      hq: 'A3 551 HFP Complex, opp. Abraham Adesanya Estate, Lagos State',
      retainerTons: 200,
      paymentSplit: '60% Advance / 40% On Delivery'
    },
    shipments: [
      { id: 'ZAO-4821', client: 'Zenith Foods Lagos', origin: 'Lagos HQ', destination: 'Abuja FCT', cargo: 'Packaged Grains', weight: '18 Tons', status: 'In Transit', stage: 3, checkpoint: 'Passed Lokoja Bridge · ETA 4h 20m', driver: 'Sadiq Musa · Truck KTU-412XA', insured: true, paymentLabel: '40% balance due' },
      { id: 'ZAO-4795', client: 'Zenith Foods Lagos', origin: 'Lagos HQ', destination: 'Accra, Ghana', cargo: 'FMCG Cartons', weight: '12 Tons', status: 'In Transit', stage: 2, checkpoint: 'Seme border customs cleared · En route Accra', driver: 'Chidi Nwosu · Truck LSR-889KM', insured: true, paymentLabel: '60% advance paid' },
      { id: 'ZAO-4834', client: 'Doğtaş Exclusive', origin: 'Lagos HQ', destination: 'Port Harcourt', cargo: 'Flat-pack Furniture', weight: '14 Tons', status: 'In Transit', stage: 2, checkpoint: 'Passed Benin Bypass · GPS Active', driver: 'Kunle Adeyemi · Truck APP-204XY', insured: true, paymentLabel: '60% advance paid' },
      { id: 'ZAO-4839', client: 'Imperial Beverages (IBL)', origin: 'Lagos HQ', destination: 'Kano', cargo: 'Palletized Beverages', weight: '26 Tons', status: 'Warehoused', stage: 1, checkpoint: 'Staged at Bay A1 · Ready for West–North haul', driver: 'Tunde Bakare · Truck EKY-510BD', insured: true, paymentLabel: '60% advance due' },
      { id: 'ZAO-4760', client: 'Zenith Foods Lagos', origin: 'Lagos HQ', destination: 'Port Harcourt', cargo: '2026 BYD Seal EV (1 Unit)', weight: '2.1 Tons', status: 'Warehoused', stage: 2, checkpoint: 'Climate-controlled Bay B3, Abraham Adesanya HQ', driver: 'Assigned on dispatch', insured: true, paymentLabel: 'Paid in full' },
      { id: 'ZAO-4712', client: 'Zenith Foods Lagos', origin: 'Lagos HQ', destination: 'Kano', cargo: 'CPO Drums', weight: '24 Tons', status: 'Delivered', stage: 4, checkpoint: 'Signed by Kano Warehouse Lead', driver: 'Ibrahim Bello · Truck KTU-901QA', insured: true, paymentLabel: 'Paid in full' }
    ],
    bays: [
      { id: 'Bay A1', name: 'FMCG & Grains Storage', specs: 'Guarded · Climate-monitored', usedPct: 82, tons: '164 / 200T', status: 'Operational' },
      { id: 'Bay B3', name: 'EV Holding & Delicate Cargo', specs: 'Climate-controlled · CCTV 24/7', usedPct: 54, tons: '13 / 24 Units', status: 'Operational' },
      { id: 'Bay C2', name: 'Industrial & Construction', specs: 'Heavy pallet racking · Forklift bay', usedPct: 71, tons: '215 / 300T', status: 'Operational' },
      { id: 'Bay D1', name: 'Ghana / West Africa Staging', specs: 'Customs-sealed export zone', usedPct: 45, tons: '68 / 150T', status: 'Operational' }
    ],
    fleet: [
      { unit: 'KTU-412XA', driver: 'Sadiq Musa', phone: '0807 787 9886', capacity: '30 Tons', corridor: 'Lagos → Abuja / Kano', ping: '2m ago · Lokoja', status: 'On Route' },
      { unit: 'LSR-889KM', driver: 'Chidi Nwosu', phone: '0916 531 4872', capacity: '20 Tons', corridor: 'Lagos → Accra, Ghana', ping: '4m ago · Seme', status: 'On Route' },
      { unit: 'APP-204XY', driver: 'Kunle Adeyemi', phone: '0905 308 0810', capacity: '20 Tons', corridor: 'Lagos → Benin / PHC', ping: '1m ago · Ore', status: 'On Route' },
      { unit: 'EKY-510BD', driver: 'Tunde Bakare', phone: '0803 442 1180', capacity: '30 Tons', corridor: 'Lagos → Kano (West–North)', ping: 'HQ Bay A1', status: 'Loading at HQ' },
      { unit: 'KTU-901QA', driver: 'Ibrahim Bello', phone: '0809 211 9044', capacity: '25 Tons', corridor: 'Ogun / Osun Shuttle', ping: 'HQ Yard', status: 'Available' }
    ],
    clients: [
      { id: 'CL-01', company: 'Zenith Foods Lagos', contact: 'Amaka Okafor', phone: '0807 787 9886', industry: 'FMCG', corridor: 'West–North & Ghana', tons: 220, status: 'Active' },
      { id: 'CL-02', company: 'Doğtaş Exclusive', contact: 'Musa Aliyu', phone: '0805 118 2209', industry: 'Retail / Furniture', corridor: 'Lagos → PHC & Abuja', tons: 95, status: 'Active' },
      { id: 'CL-03', company: 'Imperial Beverages (IBL)', contact: 'Chinedu Eze', phone: '0809 302 4412', industry: 'FMCG', corridor: 'West–North (Kano)', tons: 260, status: 'Active' },
      { id: 'CL-04', company: 'ORCA', contact: 'Femi Adeola', phone: '0812 880 3100', industry: 'Manufacturing', corridor: 'Ogun, Osun & Benin', tons: 145, status: 'Active' },
      { id: 'CL-05', company: 'VICA Golden Construction', contact: 'Kelechi Obi', phone: '0806 551 7740', industry: 'Construction', corridor: 'Delta & Calabar', tons: 180, status: 'Audit Week 1' },
      { id: 'CL-06', company: 'Bedmate Furniture', contact: 'Tola Williams', phone: '0803 910 2255', industry: 'Manufacturing', corridor: 'Lagos → Abuja', tons: 75, status: 'Active' }
    ],
    consultations: [
      { id: 'CON-104', client: 'Zenith Foods Lagos', service: 'Week 1 Free Supply Chain & Cost Audit', mode: 'Virtual / WhatsApp Call', date: '2026-12-18', slot: '11:30 WAT', status: 'Pending Approval', notes: 'Reviewing 200+ tons/month retainer discount.' },
      { id: 'CON-102', client: 'VICA Golden Construction', service: 'Interstate & West African Haulage Plan', mode: 'Lagos HQ (Abraham Adesanya)', date: '2026-12-19', slot: '14:30 WAT', status: 'Confirmed', notes: 'Delta & Calabar steel haulage scheduling.' }
    ],
    features: [
      { id: 'feat-warehouse', title: 'Smart Lagos Warehousing', unit: '/ mo', price: 185000, enabled: true },
      { id: 'feat-gps', title: 'Dedicated GPS Telemetry', unit: '/ mo', price: 35000, enabled: true },
      { id: 'feat-insurance', title: '100% Cargo Insurance Upgrade', unit: '/ haul', price: 45000, enabled: true },
      { id: 'feat-customs', title: 'Priority Ghana / ECOWAS Clearance', unit: '/ shipment', price: 120000, enabled: true },
      { id: 'feat-audit', title: 'Express Cost Audit Report', unit: 'one-time', price: 75000, enabled: true },
      { id: 'feat-ev-pack', title: 'EV Port Clearing & Home Charger', unit: 'one-time', price: 250000, enabled: true }
    ],
    invoices: [
      { id: 'INV-4839', client: 'Imperial Beverages (IBL)', title: 'Waybill ZAO-4839 · 60% Dispatch Advance', date: 'Pending transfer check', amount: 1480000, paid: false },
      { id: 'INV-4821', client: 'Zenith Foods Lagos', title: 'Waybill ZAO-4821 · 40% Delivery Balance', date: 'Due on arrival', amount: 340000, paid: false, shipmentId: 'ZAO-4821' },
      { id: 'INV-4834', client: 'Doğtaş Exclusive', title: 'Waybill ZAO-4834 · 60% Dispatch Advance', date: 'Paid Dec 15, 2026', amount: 890000, paid: true },
      { id: 'INV-4712', client: 'Zenith Foods Lagos', title: 'Waybill ZAO-4712 · Kano Settlement', date: 'Paid Dec 10, 2026', amount: 620000, paid: true }
    ],
    baseRevenue: 13310000
  });

  const loadClientState = () => {
    try { return JSON.parse(localStorage.getItem(CLIENT_STATE_KEY) || 'null'); } catch { return null; }
  };

  const loadAdminState = () => {
    let adm;
    try {
      const raw = localStorage.getItem(ADMIN_STATE_KEY);
      adm = raw ? JSON.parse(raw) : defaultAdminState();
    } catch {
      adm = defaultAdminState();
    }

    // Merge any new consultations or shipments created in Client Portal
    const cs = loadClientState();
    if (cs) {
      (cs.consultations || []).forEach((c) => {
        if (!adm.consultations.some((x) => x.id === c.id)) {
          adm.consultations.unshift({
            id: c.id,
            client: cs.user?.company || 'Client Account',
            service: c.service,
            mode: c.mode,
            date: c.date,
            slot: c.slot,
            status: c.status === 'Confirmed' ? 'Pending Approval' : c.status,
            notes: c.notes || ''
          });
        }
      });
      (cs.shipments || []).forEach((s) => {
        if (!adm.shipments.some((x) => x.id === s.id)) {
          adm.shipments.unshift({ ...s, client: cs.user?.company || 'Client Account' });
        }
      });
      (cs.invoices || []).forEach((inv) => {
        const existing = adm.invoices.find((x) => x.id === inv.id);
        if (!existing) {
          adm.invoices.unshift({ ...inv, client: cs.user?.company || 'Client Account' });
        } else if (inv.paid && !existing.paid) {
          existing.paid = true;
          existing.date = inv.date;
        }
      });
    }
    return adm;
  };

  const syncToClientState = (adm) => {
    const cs = loadClientState();
    if (!cs) return;
    try {
      // Sync feature prices
      (cs.addons || []).forEach((a) => {
        const f = adm.features.find((x) => x.id === a.id);
        if (f) a.price = f.price;
      });
      // Sync matching Zenith/client shipments & invoices
      (cs.shipments || []).forEach((s) => {
        const as = adm.shipments.find((x) => x.id === s.id);
        if (as) {
          s.status = as.status;
          s.stage = as.stage;
          s.checkpoint = as.checkpoint;
          s.driver = as.driver;
          s.insured = as.insured;
          s.paymentLabel = as.paymentLabel;
        }
      });
      (cs.invoices || []).forEach((inv) => {
        const ai = adm.invoices.find((x) => x.id === inv.id);
        if (ai) {
          inv.paid = ai.paid;
          inv.date = ai.date;
        }
      });
      (cs.consultations || []).forEach((c) => {
        const ac = adm.consultations.find((x) => x.id === c.id);
        if (ac) c.status = ac.status;
      });
      localStorage.setItem(CLIENT_STATE_KEY, JSON.stringify(cs));
    } catch {}
  };

  let state = loadAdminState();
  const saveAdminState = () => {
    try { localStorage.setItem(ADMIN_STATE_KEY, JSON.stringify(state)); } catch {}
    syncToClientState(state);
  };
  saveAdminState();

  /* ---------- Toast ---------- */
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

  $('#adm-signout-btn').addEventListener('click', () => {
    try { localStorage.removeItem(ADMIN_SESSION_KEY); } catch {}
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
        : status === 'Warehoused' || status === 'Loading at HQ'
        ? 'status-badge--warehouse'
        : status === 'Maintenance' || status === 'Suspended'
        ? 'status-badge--danger'
        : 'status-badge--transit';
    return `<span class="status-badge ${cls}"><i></i>${escapeHTML(status)}</span>`;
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

    // Action & Approval Queue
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

    // Corridor Meters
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

    // Warehouse bay summary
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
    const q = searchQuery.trim().toLowerCase();
    const list = state.clients.filter((c) => !q || c.company.toLowerCase().includes(q) || c.contact.toLowerCase().includes(q));

    $('#adm-clients-body').innerHTML = list.map((c) => {
      const discount = c.tons >= threshold;
      return `
        <tr>
          <td><strong>${escapeHTML(c.company)}</strong><span class="td-sub">${escapeHTML(c.contact)} · ${escapeHTML(c.phone)}</span></td>
          <td>${escapeHTML(c.industry)}</td>
          <td>${escapeHTML(c.corridor)}</td>
          <td class="td-mono">${c.tons} T/mo</td>
          <td>${discount ? '<span class="status-badge status-badge--delivered"><i></i>200+T Retainer Discount</span>' : '<span class="status-badge status-badge--pending">Standard Per-Ton</span>'}</td>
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
    $('#adm-consult-list').innerHTML = state.consultations.map((c) => `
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
    `).join('');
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
    $('#set-split').value = state.policy.paymentSplit;

    const sel = $('#acs-client');
    if (sel) {
      sel.innerHTML = state.clients.map((c) => `<option value="${escapeHTML(c.company)}">${escapeHTML(c.company)}</option>`).join('');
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
    $('#asm-payment').value = s.paymentLabel;
    $('#asm-insured').checked = Boolean(s.insured);
    openModal('adm-ship-modal');
  };

  $('#adm-ship-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = $('#asm-hidden-id').value;
    const s = state.shipments.find((x) => x.id === id);
    if (!s) return;
    s.status = $('#asm-status').value;
    s.stage = Number($('#asm-stage').value);
    s.checkpoint = $('#asm-checkpoint').value.trim() || s.checkpoint;
    s.driver = $('#asm-driver').value.trim() || s.driver;
    s.paymentLabel = $('#asm-payment').value;
    s.insured = $('#asm-insured').checked;

    saveAdminState();
    renderAll();
    closeAllModals();
    showToast(`Waybill #${s.id} updated.`);
  });

  // Create waybill
  const openCreateShip = () => openModal('adm-create-ship-modal');
  $('#topbar-dispatch-btn').addEventListener('click', openCreateShip);
  $('#qa-adm-dispatch').addEventListener('click', openCreateShip);
  $('#adm-new-ship-btn').addEventListener('click', openCreateShip);

  $('#adm-create-ship-form').addEventListener('submit', (e) => {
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
    const code = Math.floor(4845 + Math.random() * 900);
    const id = `ZAO-${code}`;
    state.shipments.unshift({
      id,
      client,
      origin,
      destination,
      cargo,
      weight,
      status: 'In Transit',
      stage: 1,
      checkpoint: 'Dispatched from Abraham Adesanya HQ · GPS Active',
      driver,
      insured: true,
      paymentLabel: '60% advance due'
    });
    state.invoices.unshift({
      id: `INV-${code}`,
      client,
      title: `Waybill ${id} · 60% Dispatch Advance`,
      date: 'Issued today',
      amount: 420000,
      paid: false,
      shipmentId: id
    });
    saveAdminState();
    renderAll();
    $('#adm-create-ship-form').reset();
    closeAllModals();
    switchView('shipments');
    showToast(`Dispatched Waybill #${id} for ${client}.`);
  });

  // Onboard client
  $('#adm-new-client-btn').addEventListener('click', () => openModal('adm-client-modal'));
  $('#adm-client-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const company = $('#ac-company').value.trim();
    const contact = $('#ac-contact').value.trim();
    const phone = $('#ac-phone').value.trim();
    const industry = $('#ac-industry').value;
    const tons = Number($('#ac-tons').value) || 80;
    if (!company || !contact || !phone) {
      showToast('Complete company, contact, and phone.');
      return;
    }
    state.clients.unshift({
      id: 'CL-' + Math.floor(10 + Math.random() * 89),
      company,
      contact,
      phone,
      industry,
      corridor: 'Interstate Nigeria',
      tons,
      status: 'Active'
    });
    saveAdminState();
    renderAll();
    $('#adm-client-form').reset();
    closeAllModals();
    showToast(`${company} onboarded.`);
  });

  // Issue invoice
  $('#adm-new-inv-btn').addEventListener('click', () => openModal('adm-inv-modal'));
  $('#adm-inv-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = $('#ai-title').value.trim();
    const client = $('#ai-client').value.trim();
    const amount = Number($('#ai-amount').value);
    if (!title || !client || !amount) {
      showToast('Enter description, client, and NGN amount.');
      return;
    }
    const id = 'INV-' + Math.floor(5000 + Math.random() * 4000);
    state.invoices.unshift({ id, client, title, date: 'Issued today', amount, paid: false });
    saveAdminState();
    renderAll();
    $('#adm-inv-form').reset();
    closeAllModals();
    showToast(`Issued ${id} (${fmtNGN(amount)}).`);
  });

  // Delegated click & change events
  document.addEventListener('click', (e) => {
    const manageTrigger = e.target.closest('[data-adm-manage-ship]');
    if (manageTrigger) openManageShip(manageTrigger.dataset.admManageShip);

    const dispatchNow = e.target.closest('[data-adm-dispatch-now]');
    if (dispatchNow) {
      const s = state.shipments.find((x) => x.id === dispatchNow.dataset.admDispatchNow);
      if (s) {
        s.status = 'In Transit';
        s.stage = 2;
        s.checkpoint = 'Departed Lagos HQ · Corridor Transit Active';
        saveAdminState();
        renderAll();
        showToast(`Waybill #${s.id} dispatched.`);
      }
    }

    const verifyInv = e.target.closest('[data-adm-verify-inv]');
    if (verifyInv) {
      const inv = state.invoices.find((x) => x.id === verifyInv.dataset.admVerifyInv);
      if (inv) {
        inv.paid = true;
        inv.date = 'Verified by Admin';
        if (inv.shipmentId) {
          const s = state.shipments.find((x) => x.id === inv.shipmentId);
          if (s) s.paymentLabel = 'Paid in full';
        }
        saveAdminState();
        renderAll();
        showToast(`${inv.id} verified and marked Paid.`);
      }
    }

    const confirmCon = e.target.closest('[data-adm-confirm-con]');
    if (confirmCon) {
      const c = state.consultations.find((x) => x.id === confirmCon.dataset.admConfirmCon);
      if (c) {
        c.status = 'Confirmed';
        saveAdminState();
        renderAll();
        showToast(`Consultation with ${c.client} confirmed.`);
      }
    }

    const completeCon = e.target.closest('[data-adm-complete-con]');
    if (completeCon) {
      const c = state.consultations.find((x) => x.id === completeCon.dataset.admCompleteCon);
      if (c) {
        c.status = 'Completed';
        saveAdminState();
        renderAll();
        showToast(`Consultation marked Completed.`);
      }
    }

    const bayBtn = e.target.closest('[data-toggle-bay]');
    if (bayBtn) {
      const b = state.bays.find((x) => x.id === bayBtn.dataset.toggleBay);
      if (b) {
        b.status = b.status === 'Operational' ? 'Maintenance' : 'Operational';
        saveAdminState();
        renderAll();
        showToast(`${b.id} set to ${b.status}.`);
      }
    }

    const clientBtn = e.target.closest('[data-toggle-client]');
    if (clientBtn) {
      const c = state.clients.find((x) => x.id === clientBtn.dataset.toggleClient);
      if (c) {
        c.status = c.status === 'Active' ? 'Suspended' : 'Active';
        saveAdminState();
        renderAll();
        showToast(`${c.company} is now ${c.status}.`);
      }
    }

    const savePriceBtn = e.target.closest('[data-save-price]');
    if (savePriceBtn) {
      const id = savePriceBtn.dataset.savePrice;
      const input = $(`[data-price-input="${id}"]`);
      const f = state.features.find((x) => x.id === id);
      if (f && input) {
        const val = Number(input.value);
        if (val > 0) {
          f.price = val;
          saveAdminState();
          renderAll();
          showToast(`Updated ${f.title} to ${fmtNGN(val)} (synced to Client Portal).`);
        }
      }
    }
  });

  document.addEventListener('change', (e) => {
    const fleetSel = e.target.closest('[data-fleet-unit]');
    if (fleetSel) {
      const f = state.fleet.find((x) => x.unit === fleetSel.dataset.fleetUnit);
      if (f) {
        f.status = fleetSel.value;
        saveAdminState();
        showToast(`Truck ${f.unit} set to ${f.status}.`);
      }
    }

    const featSwitch = e.target.closest('[data-toggle-feat]');
    if (featSwitch) {
      const f = state.features.find((x) => x.id === featSwitch.dataset.toggleFeat);
      if (f) {
        f.enabled = featSwitch.checked;
        saveAdminState();
        renderBilling();
        showToast(`${f.title} ${f.enabled ? 'enabled' : 'paused'}.`);
      }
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

  // Settings form + Switch to Client Portal + Reset
  $('#adm-settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    state.policy.hq = $('#set-hq').value.trim() || state.policy.hq;
    state.policy.retainerTons = Number($('#set-retainer').value) || 200;
    state.policy.paymentSplit = $('#set-split').value.trim() || state.policy.paymentSplit;
    saveAdminState();
    renderClients();
    showToast('Policy defaults updated.');
  });

  $('#switch-client-portal').addEventListener('click', () => {
    try { localStorage.setItem('zao_portal_session_v1', JSON.stringify({ email: 'amaka@zenithfoods.ng', ts: Date.now() })); } catch {}
  });
  $('#adm-to-client-btn').addEventListener('click', () => {
    try { localStorage.setItem('zao_portal_session_v1', JSON.stringify({ email: 'amaka@zenithfoods.ng', ts: Date.now() })); } catch {}
  });

  $('#adm-reset-btn').addEventListener('click', () => {
    state = defaultAdminState();
    saveAdminState();
    renderAll();
    showToast('Admin demo data restored.');
  });

  renderAll();
})();
