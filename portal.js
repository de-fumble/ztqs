/* ZAO The Quick Solution Ltd — Auth & Client Dashboard (Live Supabase) */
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

  const setBtnLoading = (btn, loading, labelText) => {
    if (!btn) return;
    btn.classList.toggle('is-loading', loading);
    if (loading) btn.classList.remove('is-done');
    btn.disabled = loading;
    const lbl = btn.querySelector('.btn__label');
    if (lbl && labelText) lbl.textContent = labelText;
  };

  const setBtnDone = (btn, labelText) => {
    if (!btn) return;
    btn.classList.remove('is-loading');
    btn.classList.add('is-done');
    const lbl = btn.querySelector('.btn__label');
    if (lbl && labelText) lbl.textContent = labelText;
  };

  const statusBadge = (status) => {
    const cls =
      status === 'Delivered' || status === 'Confirmed' || status === 'Completed'
        ? 'status-badge--delivered'
        : status === 'Warehoused' || status === 'Pending Approval'
        ? 'status-badge--warehouse'
        : status === 'In Transit'
        ? 'status-badge--transit'
        : 'status-badge--pending';
    return `<span class="status-badge ${cls}"><i></i>${escapeHTML(status)}</span>`;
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
    const resetSuccessTitle = resetSuccess?.querySelector('h3');
    const heading = $('#auth-heading');
    const sub = $('#auth-sub');
    const siErr = $('#si-error');
    const suErr = $('#su-error');
    const rsErr = $('#rs-error');
    const params = new URLSearchParams(window.location.search);
    const isAdminRoute = params.get('role') === 'admin';

    const showSuccessBox = (title, msg) => {
      signinForm.hidden = true;
      signupForm.hidden = true;
      resetForm.hidden = true;
      tabsWrap.hidden = true;
      if (resetSuccessTitle) resetSuccessTitle.textContent = title;
      $('#reset-sent-msg').textContent = msg;
      resetSuccess.hidden = false;
    };

    const setMode = (mode) => {
      signinForm.hidden = mode !== 'signin';
      signupForm.hidden = mode !== 'signup';
      resetForm.hidden = mode !== 'reset';
      resetSuccess.hidden = true;
      tabsWrap.hidden = mode === 'reset';
      if (siErr) siErr.hidden = true;
      if (suErr) suErr.hidden = true;
      if (rsErr) rsErr.hidden = true;

      if (mode === 'signin') {
        heading.textContent = isAdminRoute ? 'Admin Ops Sign in' : 'Sign in to ZAO';
        sub.textContent = isAdminRoute
          ? 'Manage dispatch, fleet, clients, consultations & revenue.'
          : 'Monitor shipments, consultations, and billing.';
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

    if (isAdminRoute) {
      $('#si-email').value = 'admin@zaothequicksolution.com';
      $('#si-password').value = 'ZaoAdmin2026!';
      heading.textContent = 'Admin Ops Sign in';
      sub.textContent = 'Manage dispatch, fleet, clients, consultations & revenue.';
    }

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

    const showErr = (el, msg) => {
      if (!el) return;
      el.textContent = msg;
      el.hidden = false;
    };

    const routeAfterSignIn = async (userId, btn, defaultLabel, forceAdminCheck) => {
      const { data: profile } = await sb
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .maybeSingle();

      const role = profile?.role || 'client';
      if (forceAdminCheck && role !== 'admin') {
        await sb.auth.signOut();
        setBtnLoading(btn, false, defaultLabel);
        showErr(siErr, 'This account does not have Admin Console access.');
        return;
      }

      const target = role === 'admin' ? 'admin.html' : 'dashboard.html';
      setBtnDone(btn, role === 'admin' ? 'Opening admin…' : 'Opening portal…');
      setTimeout(() => {
        window.location.href = target;
      }, 220);
    };

    const performSignIn = async (email, password, btn, loadingLabel, forceAdminCheck = false) => {
      const origLabel = btn.querySelector('.btn__label')?.textContent || 'Sign in to Dashboard';
      if (!sb) {
        showErr(siErr, 'Unable to initialize Supabase client. Check your connection and reload.');
        return;
      }
      siErr.hidden = true;
      setBtnLoading(btn, true, loadingLabel);
      try {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error || !data?.user) {
          setBtnLoading(btn, false, origLabel);
          showErr(siErr, error?.message || 'Sign in failed. Verify your credentials.');
          return;
        }
        await routeAfterSignIn(data.user.id, btn, origLabel, forceAdminCheck);
      } catch (err) {
        setBtnLoading(btn, false, origLabel);
        showErr(siErr, err?.message || 'Network error while signing in.');
      }
    };

    signinForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = $('#si-email').value.trim();
      const pass = $('#si-password').value;
      if (!email.includes('@') || pass.length < 4) {
        showErr(siErr, 'Please enter your email and password.');
        return;
      }
      await performSignIn(email, pass, $('#si-submit'), 'Signing in…', isAdminRoute);
    });

    $('#demo-enter').addEventListener('click', async () => {
      $('#si-email').value = 'amaka@zenithfoods.ng';
      $('#si-password').value = 'ZaoDemo2026!';
      await performSignIn('amaka@zenithfoods.ng', 'ZaoDemo2026!', $('#si-submit'), 'Loading demo…', false);
    });

    const adminEnterBtn = $('#admin-enter');
    if (adminEnterBtn) {
      adminEnterBtn.addEventListener('click', async () => {
        $('#si-email').value = 'admin@zaothequicksolution.com';
        $('#si-password').value = 'ZaoAdmin2026!';
        await performSignIn('admin@zaothequicksolution.com', 'ZaoAdmin2026!', $('#si-submit'), 'Opening admin…', true);
      });
    }

    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('#su-name').value.trim();
      const company = $('#su-company').value.trim();
      const email = $('#su-email').value.trim();
      const phone = $('#su-phone').value.trim();
      const corridor = $('#su-corridor').value;
      const pass = $('#su-password').value;
      if (!name || !company || !email.includes('@') || !phone || pass.length < 6) {
        showErr(suErr, 'Please complete all fields (password at least 6 characters).');
        return;
      }
      if (!sb) {
        showErr(suErr, 'Unable to initialize Supabase client. Check your connection and reload.');
        return;
      }

      const btn = $('#su-submit');
      suErr.hidden = true;
      setBtnLoading(btn, true, 'Creating account…');
      try {
        const { data, error } = await sb.auth.signUp({
          email,
          password: pass,
          options: {
            data: {
              full_name: name,
              company,
              phone,
              address: 'Lagos, Nigeria',
              primary_corridor: corridor
            }
          }
        });
        if (error) {
          setBtnLoading(btn, false, 'Create account');
          showErr(suErr, error.message);
          return;
        }
        if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setBtnLoading(btn, false, 'Create account');
          showErr(suErr, 'An account with this email already exists. Please sign in instead.');
          return;
        }
        if (data?.session) {
          setBtnDone(btn, 'Opening portal…');
          setTimeout(() => { window.location.href = 'dashboard.html'; }, 220);
          return;
        }
        setBtnLoading(btn, false, 'Create account');
        showSuccessBox(
          'Confirm your email',
          `We created your portal account for ${email}. Click the confirmation link sent to your inbox, then sign in.`
        );
      } catch (err) {
        setBtnLoading(btn, false, 'Create account');
        showErr(suErr, err?.message || 'Unable to create account right now.');
      }
    });

    resetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = $('#rs-email').value.trim();
      if (!email.includes('@')) {
        showErr(rsErr, 'Please enter a valid email address.');
        return;
      }
      if (!sb) {
        showErr(rsErr, 'Unable to initialize Supabase client.');
        return;
      }

      const btn = $('#rs-submit');
      rsErr.hidden = true;
      setBtnLoading(btn, true, 'Sending…');
      try {
        const { error } = await sb.auth.resetPasswordForEmail(email, {
          redirectTo: new URL('auth.html', window.location.href).href
        });
        setBtnLoading(btn, false, 'Send reset link');
        if (error) {
          showErr(rsErr, error.message);
          return;
        }
        showSuccessBox('Reset link sent', `Recovery instructions have been sent to ${email}.`);
      } catch (err) {
        setBtnLoading(btn, false, 'Send reset link');
        showErr(rsErr, err?.message || 'Unable to send reset link.');
      }
    });

    return;
  }

  /* =========================================================
     DASHBOARD PAGE (dashboard.html)
     ========================================================= */
  if (!document.body.classList.contains('portal-body')) return;

  const loader = $('#page-loader');
  const hideLoader = () => {
    if (!loader || loader.classList.contains('is-hidden')) return;
    loader.classList.add('is-hidden');
    loader.setAttribute('aria-hidden', 'true');
  };
  const loaderFallback = setTimeout(hideLoader, 2500);

  if (!sb) {
    hideLoader();
    window.location.replace('auth.html');
    return;
  }

  const toastEl = $('#portal-toast');
  let toastTimer = null;
  const showToast = (msg) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3000);
  };

  let authUser = null;
  let userRole = 'client';
  let realtimeChannel = null;
  let refreshTimer = null;

  let state = {
    user: { name: '', company: '', email: '', phone: '', address: '' },
    terms: { upfrontPct: 80, deliveryPct: 20, isCustom: false },
    shipments: [],
    addons: [],
    invoices: [],
    consultations: []
  };

  let currentView = 'overview';
  let currentFilter = 'all';
  let searchQuery = '';
  const cart = { addons: new Set(), invoices: new Set() };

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
    if (trigger && trigger.dataset.view) switchView(trigger.dataset.view);
    if (e.target.closest('[data-close-modal]')) closeAllModals();
  });

  $('#topbar-book-btn').addEventListener('click', () => switchView('consultations'));
  $('#signout-btn').addEventListener('click', async () => {
    if (realtimeChannel) sb.removeChannel(realtimeChannel);
    await sb.auth.signOut();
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

  const addonIcons = {
    warehouse: '<path d="M3 10.5 12 4l9 6.5V20H3z"/><path d="M9 20v-6h6v6"/>',
    gps: '<circle cx="12" cy="10" r="3"/><path d="M12 2a8 8 0 0 0-8 8c0 5.4 8 12 8 12s8-6.6 8-12a8 8 0 0 0-8-8Z"/>',
    shield: '<path d="M12 3 4.5 6v6c0 4.4 3.2 8 7.5 9 4.3-1 7.5-4.6 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'
  };

  /* ---------- Data Fetching ---------- */
  const fetchPortalData = async () => {
    if (!authUser) return;

    const [profileRes, shipRes, addonRes, userAddonRes, invRes, conRes, settingsRes, clientTermsRes] = await Promise.all([
      sb.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
      sb.from('shipments').select('*').order('created_at', { ascending: false }),
      sb.from('addons').select('*').order('sort_order', { ascending: true }),
      userRole === 'admin'
        ? sb.from('user_addons').select('addon_id')
        : sb.from('user_addons').select('addon_id').eq('user_id', authUser.id),
      sb.from('invoices').select('*').order('created_at', { ascending: false }),
      sb.from('consultations').select('*').order('created_at', { ascending: false }),
      sb.from('portal_settings').select('default_upfront_pct, payment_split').eq('id', 1).maybeSingle(),
      sb.from('clients').select('id, company, upfront_pct').limit(20)
    ]);

    if (profileRes.error) console.error('[ZAO] profile error:', profileRes.error);
    let profile = profileRes.data;
    if (!profile) {
      const meta = authUser.user_metadata || {};
      const fallbackProfile = {
        id: authUser.id,
        role: 'client',
        full_name: meta.full_name || authUser.email?.split('@')[0] || 'Client User',
        company: meta.company || '',
        email: authUser.email || '',
        phone: meta.phone || '',
        address: meta.address || 'Lagos, Nigeria'
      };
      const ins = await sb.from('profiles').upsert(fallbackProfile, { onConflict: 'id' }).select('*').maybeSingle();
      profile = ins.data || fallbackProfile;
    }

    userRole = profile.role || 'client';
    const backAdmin = $('#back-to-admin-link');
    if (backAdmin) backAdmin.hidden = userRole !== 'admin';

    const ownedSet = new Set((userAddonRes.data || []).map((x) => x.addon_id));
    const defaultUpfrontPct = clampPct(settingsRes.data?.default_upfront_pct ?? 80);
    const companyLower = String(profile.company || '').trim().toLowerCase();
    const clientRows = clientTermsRes.data || [];
    const clientRow = clientRows.find((c) => companyLower && String(c.company || '').trim().toLowerCase() === companyLower) || clientRows[0] || null;
    const isCustomTerms = Boolean(clientRow && clientRow.upfront_pct !== null && clientRow.upfront_pct !== undefined);
    const upfrontPct = isCustomTerms ? clampPct(clientRow.upfront_pct) : defaultUpfrontPct;

    state = {
      user: {
        name: profile.full_name || authUser.email?.split('@')[0] || 'Client User',
        company: profile.company || 'ZAO Client Account',
        email: profile.email || authUser.email || '',
        phone: profile.phone || '',
        address: profile.address || 'Lagos, Nigeria'
      },
      terms: {
        upfrontPct,
        deliveryPct: 100 - upfrontPct,
        isCustom: isCustomTerms
      },
      shipments: (shipRes.data || []).map((s) => ({
        id: s.id,
        clientName: s.client_name,
        origin: s.origin,
        destination: s.destination,
        cargo: s.cargo,
        weight: s.weight,
        status: s.status,
        stage: Number(s.stage) || 1,
        checkpoint: s.checkpoint || '',
        driver: s.driver || 'Assigning fleet lead',
        insured: Boolean(s.insured),
        paymentLabel: s.payment_label || `${upfrontPct}% upfront due`,
        balanceDue: Number(s.balance_due) || 0
      })),
      addons: (addonRes.data || [])
        .filter((a) => a.enabled || ownedSet.has(a.id))
        .map((a) => ({
          id: a.id,
          title: a.title,
          desc: a.description || '',
          price: Number(a.price) || 0,
          unit: a.unit || '/ mo',
          icon: a.icon || 'doc',
          enabled: Boolean(a.enabled),
          owned: ownedSet.has(a.id)
        })),
      invoices: (invRes.data || []).map((inv) => ({
        id: inv.id,
        title: inv.title,
        date: inv.due_label || 'Issued today',
        amount: Number(inv.amount) || 0,
        paid: Boolean(inv.paid),
        shipmentId: inv.shipment_id || null
      })),
      consultations: (conRes.data || []).map((c) => ({
        id: c.id,
        service: c.service,
        mode: c.mode,
        date: c.preferred_date,
        slot: c.slot,
        status: c.status,
        notes: c.notes || ''
      }))
    };

    const anyErr = shipRes.error || addonRes.error || invRes.error || conRes.error;
    if (anyErr) {
      console.error('[ZAO] fetch error:', anyErr);
      showToast('Some live records could not load. Please refresh.');
    }

    renderAll();
  };

  const scheduleRefresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => { fetchPortalData().catch(console.error); }, 250);
  };

  /* ---------- Render Functions ---------- */
  const renderUser = () => {
    const parts = (state.user.name || 'ZAO Client').trim().split(/\s+/);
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
    const el = $('#spotlight-container');
    if (!el) return;
    const active = state.shipments.find((s) => s.status === 'In Transit') || state.shipments[0];
    if (!active) {
      el.innerHTML = `<div class="tracker-card"><p style="font-size:14px;color:var(--ink-2);margin:0">No active shipments yet. Click <strong>Book New Haulage</strong> to schedule your first dispatch.</p></div>`;
      return;
    }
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
      ovBody.innerHTML = state.shipments.length
        ? state.shipments.slice(0, 4).map((s) => `
          <tr data-ship-id="${escapeHTML(s.id)}">
            <td class="td-mono">${escapeHTML(s.id)}</td>
            <td>${escapeHTML(s.origin)} → ${escapeHTML(s.destination)}</td>
            <td>${escapeHTML(s.cargo)}<span class="td-sub">${escapeHTML(s.weight)}</span></td>
            <td>${statusBadge(s.status)}</td>
          </tr>
        `).join('')
        : `<tr><td colspan="4" style="text-align:center;color:var(--ink-2);padding:24px">No shipments recorded yet.</td></tr>`;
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
    list.innerHTML = owned.length
      ? owned.map((a) => `
        <div class="consult-item">
          <div class="consult-item__top">
            <strong>${escapeHTML(a.title)}</strong>
            <span class="status-badge status-badge--delivered"><i></i>Active</span>
          </div>
          <p>${escapeHTML(a.desc)}</p>
        </div>
      `).join('')
      : '<p style="font-size:13px;color:var(--ink-2);margin:0">No add-on features active yet. Explore Billing &amp; Features to activate warehousing, GPS, or clearance.</p>';
  };

  const renderConsultations = () => {
    const list = $('#consult-list');
    if (!list) return;
    list.innerHTML = state.consultations.length
      ? state.consultations.map((c) => `
        <article class="consult-item">
          <div class="consult-item__top">
            <strong>${escapeHTML(c.service)}</strong>
            ${statusBadge(c.status)}
          </div>
          <p>${escapeHTML(c.date)} · ${escapeHTML(c.slot)} · ${escapeHTML(c.mode)}</p>
          ${c.notes ? `<p style="color:var(--ink)">“${escapeHTML(c.notes)}”</p>` : ''}
        </article>
      `).join('')
      : '<p style="font-size:13px;color:var(--ink-2);margin:0">No consultations scheduled yet.</p>';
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
      invList.innerHTML = state.invoices.length
        ? state.invoices.map((inv) => {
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
        }).join('')
        : '<p style="font-size:13px;color:var(--ink-2);margin:0">No invoices yet.</p>';
    }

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

  const renderTerms = () => {
    const u = clampPct(state.terms?.upfrontPct ?? 80);
    const isCustom = Boolean(state.terms?.isCustom);
    const balSub = $('#kpi-balance-sub');
    if (balSub) {
      balSub.textContent = u === 100
        ? '100% upfront terms'
        : u === 0
        ? '100% due on delivery'
        : `${100 - u}% delivery balance`;
    }
    const shipSub = $('#ship-monitor-sub');
    if (shipSub) {
      shipSub.textContent = `Click any waybill to inspect GPS checkpoints, cargo insurance, and ${formatSplitShort(u)} payment status.`;
    }
    const invSub = $('#billing-inv-sub');
    if (invSub) {
      invSub.textContent = `${formatSplitTitle(u)} payments and feature receipts`;
    }
    const nsNote = $('#ns-terms-note');
    if (nsNote) {
      nsNote.textContent = `Account payment terms: ${formatSplitTitle(u)}${isCustom ? ' (Custom Admin Terms)' : ''}.`;
    }
    const accTerms = $('#acc-terms-val');
    if (accTerms) {
      accTerms.textContent = `${formatSplitTitle(u)}${isCustom ? ' · Custom Account Rate' : ' · Standard Terms'}`;
    }
  };

  const renderAll = () => {
    renderUser();
    renderTerms();
    renderKPIs();
    renderSpotlight();
    renderShipments();
    renderOverviewFeatures();
    renderConsultations();
    renderBilling();
  };

  /* ---------- Event Wiring ---------- */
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

  $('#global-search').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    if (searchQuery && currentView !== 'shipments') switchView('shipments');
    renderShipments();
  });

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
    renderTerms();
    openModal('new-shipment-modal');
  };
  $('#open-new-shipment').addEventListener('click', openNewShip);
  $('#qa-new-shipment').addEventListener('click', openNewShip);

  $('#new-shipment-form').addEventListener('submit', async (e) => {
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
    setBtnLoading(btn, true, 'Creating waybill…');
    try {
      const code = Math.floor(4850 + Math.random() * 4900);
      const id = `ZAO-${code}`;
      const u = clampPct(state.terms?.upfrontPct ?? 80);
      const totalHaul = insured ? 350000 : 300000;
      const dueAmount = u > 0 ? Math.round(totalHaul * (u / 100)) : totalHaul;
      const paymentLabel = u === 0 ? '100% due on delivery' : `${u}% upfront due`;
      const invTitle = u === 0
        ? `Waybill ${id} · 100% Delivery Settlement`
        : u === 100
        ? `Waybill ${id} · 100% Upfront Settlement`
        : `Waybill ${id} · ${u}% Upfront Payment`;
      const dueLabel = u === 0 ? 'Due on delivery' : `Pickup ${date}`;
      const clientName = state.user.company || state.user.name;

      const shipIns = await sb.from('shipments').insert({
        id,
        user_id: authUser.id,
        client_name: clientName,
        origin: origin || 'Lagos HQ',
        destination: destination || 'Abuja FCT',
        cargo,
        weight,
        status: 'Warehoused',
        stage: 1,
        checkpoint: `Scheduled pickup ${date} · Lagos Dispatch`,
        driver: 'Assigning fleet lead',
        insured,
        payment_label: paymentLabel,
        balance_due: dueAmount
      });
      if (shipIns.error) throw shipIns.error;

      const invIns = await sb.from('invoices').insert({
        id: `INV-${code}`,
        user_id: authUser.id,
        client_name: clientName,
        title: invTitle,
        due_label: dueLabel,
        amount: dueAmount,
        paid: false,
        shipment_id: id
      });
      if (invIns.error) throw invIns.error;

      await fetchPortalData();
      $('#new-shipment-form').reset();
      closeAllModals();
      switchView('shipments');
      showToast(u === 0
        ? `Waybill #${id} created. 100% delivery invoice added to Billing.`
        : `Waybill #${id} created. ${u}% upfront invoice added to Billing.`);
    } catch (err) {
      console.error('[ZAO] new shipment error:', err);
      showToast(err?.message || 'Could not create waybill.');
    } finally {
      setBtnLoading(btn, false, 'Create Waybill & Dispatch');
    }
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

  $('#consult-form').addEventListener('submit', async (e) => {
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
    setBtnLoading(btn, true, 'Booking slot…');
    try {
      const id = 'CON-' + Math.floor(200 + Math.random() * 8700);
      const { error } = await sb.from('consultations').insert({
        id,
        user_id: authUser.id,
        client_name: state.user.company || state.user.name,
        service,
        mode,
        preferred_date: date,
        slot: selectedSlot,
        status: 'Pending Approval',
        notes
      });
      if (error) throw error;

      await fetchPortalData();
      setBtnDone(btn, 'Consultation Booked');
      $('#c-notes').value = '';
      showToast(`Requested ${date} at ${selectedSlot} — awaiting admin confirmation.`);
      setTimeout(() => {
        btn.classList.remove('is-done');
        btn.disabled = false;
        const lbl = btn.querySelector('.btn__label');
        if (lbl) lbl.textContent = 'Confirm Consultation';
      }, 1800);
    } catch (err) {
      console.error('[ZAO] consultation error:', err);
      setBtnLoading(btn, false, 'Confirm Consultation');
      showToast(err?.message || 'Could not book consultation.');
    }
  });

  // Checkout Modal
  const openCheckoutModal = () => {
    $('#pm-amount').textContent = $('#checkout-total').textContent;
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

  $('#pay-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#pm-submit');
    setBtnLoading(btn, true, 'Authorizing payment…');
    try {
      const todayStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const clientName = state.user.company || state.user.name;

      for (const id of cart.addons) {
        const addon = state.addons.find((x) => x.id === id);
        if (!addon || addon.owned) continue;
        const up = await sb.from('user_addons').upsert(
          { user_id: authUser.id, addon_id: id },
          { onConflict: 'user_id,addon_id' }
        );
        if (up.error) throw up.error;
        const rc = await sb.from('invoices').insert({
          id: 'RCT-' + Math.floor(1000 + Math.random() * 8999),
          user_id: authUser.id,
          client_name: clientName,
          title: `Feature Activated · ${addon.title}`,
          due_label: `Paid ${todayStr}`,
          amount: addon.price,
          paid: true
        });
        if (rc.error) throw rc.error;
      }

      for (const id of cart.invoices) {
        const inv = state.invoices.find((x) => x.id === id);
        if (!inv || inv.paid) continue;
        const invUp = await sb.from('invoices')
          .update({ paid: true, due_label: `Paid ${todayStr}` })
          .eq('id', inv.id);
        if (invUp.error) throw invUp.error;
        if (inv.shipmentId) {
          const shUp = await sb.from('shipments')
            .update({ payment_label: 'Paid in full', balance_due: 0 })
            .eq('id', inv.shipmentId);
          if (shUp.error) throw shUp.error;
        }
      }

      cart.addons.clear();
      cart.invoices.clear();
      await fetchPortalData();

      setBtnDone(btn, 'Payment Confirmed');
      showToast('Payment confirmed. Features & invoices updated live.');
      setTimeout(() => {
        closeAllModals();
        btn.classList.remove('is-done');
        btn.disabled = false;
        const lbl = btn.querySelector('.btn__label');
        if (lbl) lbl.textContent = 'Authorize Payment';
      }, 900);
    } catch (err) {
      console.error('[ZAO] payment error:', err);
      setBtnLoading(btn, false, 'Authorize Payment');
      showToast(err?.message || 'Payment update failed.');
    }
  });

  // Account Settings
  $('#account-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = $('#acc-save');
    const fullName = $('#acc-name').value.trim() || state.user.name;
    const company = $('#acc-company').value.trim() || state.user.company;
    const email = $('#acc-email').value.trim() || state.user.email;
    const phone = $('#acc-phone').value.trim() || state.user.phone;
    const address = $('#acc-address').value.trim();

    saveBtn.disabled = true;
    try {
      const { error } = await sb.from('profiles')
        .update({ full_name: fullName, company, email, phone, address })
        .eq('id', authUser.id);
      if (error) throw error;

      // Best-effort sync to linked client directory row
      await sb.from('clients')
        .update({ company, contact: fullName, email, phone })
        .eq('user_id', authUser.id);

      await fetchPortalData();
      showToast('Company profile saved.');
    } catch (err) {
      console.error('[ZAO] profile save error:', err);
      showToast(err?.message || 'Could not save profile.');
    } finally {
      saveBtn.disabled = false;
    }
  });

  // Reset Demo Data
  $('#reset-demo-btn').addEventListener('click', async () => {
    try {
      const { error } = await sb.rpc('reset_client_demo_data');
      if (error) throw error;
      cart.addons.clear();
      cart.invoices.clear();
      await fetchPortalData();
      showToast('Demo data restored in Supabase.');
    } catch (err) {
      console.error('[ZAO] reset error:', err);
      showToast(err?.message || 'Could not reset demo data.');
    }
  });

  /* ---------- Bootstrap ---------- */
  const initDashboard = async () => {
    try {
      const { data: sessionData, error } = await sb.auth.getSession();
      if (error || !sessionData?.session?.user) {
        window.location.replace('auth.html');
        return;
      }
      authUser = sessionData.session.user;

      await fetchPortalData();

      realtimeChannel = sb
        .channel('zao-client-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'shipments' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'invoices' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'consultations' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'addons' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'user_addons' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'clients' }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'portal_settings' }, scheduleRefresh)
        .subscribe();

      sb.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') window.location.replace('auth.html');
      });
    } catch (err) {
      console.error('[ZAO] dashboard init error:', err);
      showToast('Unable to load live dashboard data.');
    } finally {
      clearTimeout(loaderFallback);
      hideLoader();
    }
  };

  initDashboard();
})();
