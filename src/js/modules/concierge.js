// ============================================================================
// RELAXAX — Canlı Sipariş Takibi (Sade & Gerçek Sorgulama)
// ============================================================================

import { escapeHTML } from './ui.js';
import { getClientIntegrityHeaders, isFortressLocked } from '../security/fortress.js';

export function initConcierge({ getDict, getLang }) {
  const dashDateLabel = document.getElementById('dashDateLabel');
  const trackForm = document.getElementById('orderTrackForm');
  const trackInput = document.getElementById('orderTrackInput');
  const trackResult = document.getElementById('orderTrackResult');
  const bgVideo = document.getElementById('liveTrackBgVideo');

  if (bgVideo) {
    bgVideo.muted = true;
    bgVideo.defaultMuted = true;
    bgVideo.play?.().catch(() => {});
  }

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
  }

  function normalizeOrderStage(statusStr) {
    const s = String(statusStr || '').toLowerCase();
    if (s.includes('tamam') || s.includes('complet') || s.includes('done') || s.includes('teslim')) return 3;
    if (s.includes('temiz') || s.includes('progress') || s.includes('aktif') || s.includes('uygulama')) return 2;
    if (s.includes('yol') || s.includes('onay') || s.includes('confirm') || s.includes('enroute')) return 1;
    return 0;
  }

  function renderTrackedOrder(order) {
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
            <strong class="rx-mono rx-track-code">${escapeHTML(order.orderCode || order.code || '—')}</strong>
            <div class="rx-track-sub">${escapeHTML(order.service || dict.services.items.standart.title)} · ${escapeHTML(order.city || 'İzmir')}</div>
          </div>
          <span class="rx-badge rx-badge--sage">${escapeHTML(order.status || stepLabels[0])}</span>
        </div>
        <div class="rx-track-steps">${stepsHtml}</div>
        <div class="rx-track-meta">
          ${escapeHTML(order.date || '')} ${escapeHTML(order.time || '')}${order.staff ? ` · ${escapeHTML(dict.concierge.teamPrefix)}: ${escapeHTML(order.staff)}` : ''}
        </div>
      </div>
    `;
  }

  async function lookupOrder(rawCode) {
    if (!trackResult || isFortressLocked()) return;
    const code = String(rawCode || '').trim().toUpperCase();
    const dict = getDict();

    if (!code || code.length < 5) {
      trackResult.innerHTML = `<p class="rx-track-empty">${escapeHTML(dict.concierge.trackEmptyHint)}</p>`;
      return;
    }

    if (!/^[A-Z0-9-]{4,32}$/.test(code)) {
      trackResult.innerHTML = `<p class="rx-track-empty rx-track-empty--err">${escapeHTML(dict.concierge.trackNotFound)}</p>`;
      return;
    }

    // 1. Check locally saved recent orders from this browser first
    try {
      const localOrders = JSON.parse(localStorage.getItem('relaxax_orders') || '[]');
      const localMatch = Array.isArray(localOrders)
        ? localOrders.find((o) => String(o.orderCode || '').toUpperCase() === code)
        : null;
      if (localMatch) {
        renderTrackedOrder(localMatch);
      }
    } catch {
      // Safe ignore
    }

    // 2. Query authoritative backend /api/orders?code=...
    try {
      const res = await fetch('/api/orders?code=' + encodeURIComponent(code), {
        headers: getClientIntegrityHeaders({ Accept: 'application/json' }),
      });
      if (res.ok) {
        const data = await res.json();
        const found = data?.order || (Array.isArray(data?.orders) ? data.orders[0] : null);
        if (found) {
          renderTrackedOrder({
            orderCode: found.orderCode || code,
            service: found.service || found.serviceType,
            city: found.city,
            date: found.date,
            time: found.time,
            status: found.status,
            staff: typeof found.assignedStaff === 'object' ? found.assignedStaff?.name : found.assignedStaff,
          });
          return;
        }
      }
    } catch {
      // Network error handled gracefully below
    }

    try {
      const localOrders = JSON.parse(localStorage.getItem('relaxax_orders') || '[]');
      const localMatch = Array.isArray(localOrders)
        ? localOrders.find((o) => String(o.orderCode || '').toUpperCase() === code)
        : null;
      if (localMatch) return;
    } catch {
      // ignore
    }

    trackResult.innerHTML = `<p class="rx-track-empty rx-track-empty--err">${escapeHTML(dict.concierge.trackNotFound)}</p>`;
  }

  trackForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    lookupOrder(trackInput?.value || '');
  });

  function renderAll() {
    renderDashboardMeta();
  }

  renderAll();

  return {
    renderAll,
    lookupOrder(code) {
      if (trackInput) trackInput.value = code;
      lookupOrder(code);
    },
    trackOrderCode(code) {
      if (trackInput) trackInput.value = code;
      lookupOrder(code);
      document.getElementById('canli-akis')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
  };
}
