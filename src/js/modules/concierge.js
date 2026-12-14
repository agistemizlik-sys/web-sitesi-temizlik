// ============================================================================
// RELAXAX — Dijital Concierge Konsolu, Canlı Sipariş Takip Paneli & 48 Nokta
// ============================================================================

import { INSPECTION_ROOMS } from '../data/cities.js';
import { escapeHTML } from './ui.js';

export function initConcierge({ getDict, getLang }) {
  const stepTabsWrap = document.getElementById('consoleStepTabs');
  const progressFill = document.getElementById('consoleProgressFill');
  const stepLabelEl = document.getElementById('consoleStepLabel');
  const headingEl = document.getElementById('consoleHeading');
  const subEl = document.getElementById('consoleSub');
  const bodyEl = document.getElementById('consoleBody');
  const nextStepBtn = document.getElementById('consoleNextStepBtn');

  const dashDateLabel = document.getElementById('dashDateLabel');
  const kpiGrid = document.getElementById('kpiGrid');
  const trackForm = document.getElementById('orderTrackForm');
  const trackInput = document.getElementById('orderTrackInput');
  const trackDemoBtn = document.getElementById('trackDemoBtn');
  const trackResult = document.getElementById('orderTrackResult');

  const roomTabsWrap = document.getElementById('inspectionRoomTabs');
  const roomPanel = document.getElementById('inspectionRoomPanel');

  const baRange = document.getElementById('baRange');
  const baBeforeWrap = document.getElementById('baBeforeWrap');
  const baHandle = document.getElementById('baHandle');

  let activeStep = 0;
  let activeRoomId = INSPECTION_ROOMS[0].id;

  // --- 1. Interactive Concierge Console ---
  function renderConsole() {
    const dict = getDict();
    const steps = dict.concierge.steps;
    const step = steps[activeStep] || steps[0];

    if (stepTabsWrap) {
      stepTabsWrap.innerHTML = steps
        .map(
          (s, idx) => `
          <button type="button" class="rx-console-tab${idx === activeStep ? ' is-active' : ''}" role="tab" aria-selected="${idx === activeStep}" data-cstep="${idx}">
            ${escapeHTML(s.tab)}
          </button>`,
        )
        .join('');
    }

    if (progressFill) progressFill.style.width = `${((activeStep + 1) / steps.length) * 100}%`;
    if (stepLabelEl) stepLabelEl.textContent = step.stepLabel;
    if (headingEl) headingEl.textContent = step.heading;
    if (subEl) subEl.textContent = step.sub;

    if (bodyEl) {
      const stepVisuals = [
        '/images/card_standart_bg.webp',
        '/images/izmir_landmark.webp',
        '/images/card_detayli_bg.webp',
        '/videos/journey_hd/f_040.webp',
      ];
      const highlightsHtml = [
        ...(step.tools || []).map(
          (t) => `<div class="rx-ops-item"><span class="rx-ops-item__icon" aria-hidden="true">✦</span><span>${escapeHTML(t.arg)}</span></div>`,
        ),
        ...(step.badges || []).map(
          (b) => `<div class="rx-ops-item rx-ops-item--sage"><span class="rx-ops-item__icon" aria-hidden="true">✓</span><span>${escapeHTML(b)}</span></div>`,
        ),
      ].join('');

      bodyEl.innerHTML = `
        <div class="rx-console-stage-media">
          <img src="${stepVisuals[activeStep] || stepVisuals[0]}" alt="${escapeHTML(step.heading)}" loading="lazy" />
          <span class="rx-console-stage-pill">${escapeHTML(step.stepLabel)}</span>
        </div>
        <div class="rx-ops-list">${highlightsHtml}</div>
        <blockquote class="rx-ops-quote">“${escapeHTML(step.agentMsg)}”</blockquote>
      `;
    }
  }

  stepTabsWrap?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cstep]');
    if (!btn) return;
    activeStep = Number(btn.dataset.cstep) || 0;
    renderConsole();
  });

  nextStepBtn?.addEventListener('click', () => {
    const count = getDict().concierge.steps.length;
    activeStep = (activeStep + 1) % count;
    renderConsole();
  });

  // --- 2. Dashboard KPIs & Real Order Tracker ---
  function renderDashboardMeta() {
    const dict = getDict();
    const lang = getLang();
    const locale = lang === 'pl' ? 'pl-PL' : lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-US' : 'tr-TR';

    if (dashDateLabel) {
      dashDateLabel.textContent = new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'long',
        weekday: 'long',
      }).format(new Date());
    }

    if (trackInput) {
      trackInput.placeholder = dict.concierge.trackPlaceholder;
    }

    if (kpiGrid) {
      kpiGrid.innerHTML = dict.concierge.kpis
        .map(
          (k) => `
          <div class="rx-kpi">
            <span class="rx-kpi__lbl">${escapeHTML(k.label)}</span>
            <strong class="rx-kpi__val">${escapeHTML(k.val)}</strong>
            <span class="rx-kpi__sub">${escapeHTML(k.sub)}</span>
          </div>`,
        )
        .join('');
    }
  }

  function normalizeOrderStage(statusStr) {
    const s = String(statusStr || '').toLowerCase();
    if (s.includes('tamam') || s.includes('complet') || s.includes('done')) return 3;
    if (s.includes('temiz') || s.includes('progress') || s.includes('aktif')) return 2;
    if (s.includes('yol') || s.includes('onay') || s.includes('confirm') || s.includes('enroute')) return 1;
    return 0;
  }

  function renderTrackedOrder(order, isDemo = false) {
    if (!trackResult) return;
    const dict = getDict();
    const stageIdx = normalizeOrderStage(order.status);
    const stepLabels = dict.concierge.trackStages || ['Alındı', 'Yolda', 'Uygulama', 'Teslim'];

    const stepsHtml = stepLabels
      .map((lbl, idx) => {
        const cls = idx < stageIdx ? 'is-done' : idx === stageIdx ? 'is-active' : '';
        return `<div class="rx-track-step ${cls}">${escapeHTML(lbl)}</div>`;
      })
      .join('');

    trackResult.innerHTML = `
      <div class="rx-track-live">
        <div class="rx-track-live__top">
          <div>
            <strong class="rx-mono rx-text-gold">${escapeHTML(order.orderCode || order.code || '—')}</strong>
            <div class="rx-muted">${escapeHTML(order.service || dict.services.items.standart.title)} · ${escapeHTML(order.city || 'İzmir')}</div>
          </div>
          <span class="rx-badge ${isDemo ? 'rx-badge--gold' : 'rx-badge--sage'}">${escapeHTML(isDemo ? dict.concierge.demoBadge : order.status || stepLabels[0])}</span>
        </div>
        <div class="rx-track-steps">${stepsHtml}</div>
        <div class="rx-muted" style="font-size:12.5px">
          ${escapeHTML(order.date || '')} ${escapeHTML(order.time || '')}${order.staff ? ` · ${escapeHTML(dict.concierge.teamPrefix)}: ${escapeHTML(order.staff)}` : ''}
        </div>
        ${isDemo ? `<div class="rx-mono rx-text-dim" style="font-size:10px">${escapeHTML(dict.concierge.trackDemoNotice)}</div>` : ''}
      </div>
    `;
  }

  async function lookupOrder(rawCode) {
    if (!trackResult) return;
    const code = String(rawCode || '').trim().toUpperCase();
    const dict = getDict();

    if (!code || code.length < 5) {
      trackResult.innerHTML = `<p class="rx-muted rx-track-empty">${escapeHTML(dict.concierge.trackEmptyHint)}</p>`;
      return;
    }

    // 1. Check locally saved recent orders from this browser first
    try {
      const localOrders = JSON.parse(localStorage.getItem('relaxax_orders') || '[]');
      const localMatch = Array.isArray(localOrders)
        ? localOrders.find((o) => String(o.orderCode || '').toUpperCase() === code)
        : null;
      if (localMatch) {
        renderTrackedOrder(localMatch, false);
      }
    } catch {
      // Safe ignore
    }

    // 2. Query authoritative backend /api/orders?code=...
    try {
      const res = await fetch(`/api/orders?code=${encodeURIComponent(code)}`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = await res.json();
        const found = data?.order || (Array.isArray(data?.orders) ? data.orders[0] : null);
        if (found) {
          renderTrackedOrder(
            {
              orderCode: found.orderCode || code,
              service: found.service || found.serviceType,
              city: found.city,
              date: found.date,
              time: found.time,
              status: found.status,
              staff: typeof found.assignedStaff === 'object' ? found.assignedStaff?.name : found.assignedStaff,
            },
            false,
          );
          return;
        }
      }
    } catch {
      // Network error handled gracefully below
    }

    // Never fabricate a fake real order! If not in localStorage either, tell the user truthfully.
    try {
      const localOrders = JSON.parse(localStorage.getItem('relaxax_orders') || '[]');
      const localMatch = Array.isArray(localOrders)
        ? localOrders.find((o) => String(o.orderCode || '').toUpperCase() === code)
        : null;
      if (localMatch) return;
    } catch {
      // ignore
    }

    trackResult.innerHTML = `<p class="rx-muted rx-track-empty" style="color:var(--ember)">${escapeHTML(dict.concierge.trackNotFound)}</p>`;
  }

  trackForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    lookupOrder(trackInput?.value || '');
  });

  trackDemoBtn?.addEventListener('click', () => {
    const dict = getDict();
    if (trackInput) trackInput.value = 'RLX-DEMO-2026';
    renderTrackedOrder(
      {
        orderCode: 'RLX-DEMO-2026',
        service: dict.concierge.demoService,
        city: dict.concierge.demoCity,
        date: dict.concierge.demoDate,
        time: '10:30',
        status: dict.concierge.demoStatus,
        staff: 'Zeliha K. & Emine D.',
      },
      true,
    );
  });

  // --- 3. 48-Point Room-by-Room Inspection ---
  function renderInspection() {
    const dict = getDict();
    if (roomTabsWrap) {
      roomTabsWrap.innerHTML = INSPECTION_ROOMS.map((r) => {
        const roomCopy = dict.concierge.rooms[r.id];
        const active = r.id === activeRoomId;
        return `
          <button type="button" class="rx-chip rx-chip--sm${active ? ' is-active' : ''}" role="tab" aria-selected="${active}" data-room-id="${r.id}">
            <span>${r.index}</span>
            <span>${escapeHTML(roomCopy.title)}</span>
          </button>`;
      }).join('');
    }

    const room = INSPECTION_ROOMS.find((r) => r.id === activeRoomId) || INSPECTION_ROOMS[0];
    const roomCopy = dict.concierge.rooms[room.id];

    if (roomPanel && roomCopy) {
      roomPanel.innerHTML = `
        <div class="rx-room-panel__media">
          <img src="${room.image}" alt="${escapeHTML(roomCopy.title)}" loading="lazy" />
          <span class="rx-badge rx-badge--gold rx-room-panel__badge">${escapeHTML(roomCopy.pointsLabel)}</span>
        </div>
        <div>
          <span class="rx-mono rx-text-gold">${room.index} / 04</span>
          <h4 class="rx-h3">${escapeHTML(roomCopy.title)}</h4>
          <ul class="rx-room-checklist">
            ${roomCopy.items.map((item) => `<li>${escapeHTML(item)}</li>`).join('')}
          </ul>
        </div>
      `;
    }
  }

  roomTabsWrap?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-room-id]');
    if (!btn) return;
    activeRoomId = btn.dataset.roomId;
    renderInspection();
  });

  // --- 4. Interactive Before / After Slider ---
  const syncBeforeAfter = (val) => {
    const pct = Math.min(95, Math.max(5, Number(val) || 50));
    if (baBeforeWrap) baBeforeWrap.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
    if (baHandle) baHandle.style.left = `${pct}%`;
  };

  baRange?.addEventListener('input', (e) => {
    syncBeforeAfter(e.target.value);
  });
  syncBeforeAfter(50);

  function renderAll() {
    renderConsole();
    renderDashboardMeta();
    renderInspection();
  }

  renderAll();

  return {
    renderAll,
    trackOrderCode(code) {
      if (trackInput) trackInput.value = code;
      lookupOrder(code);
      document.getElementById('canli-akis')?.scrollIntoView({ behavior: 'smooth' });
    },
  };
}
