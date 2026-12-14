// ============================================================================
// RELAXAX — Booking Utilities: Dates, ICS Export, Audio Chime, Video Observer & API
// ============================================================================

import { PROMO_CODES } from '../data/pricing.js';

export const DEFAULT_SLOTS = ['09:00', '10:30', '13:00', '15:30', '17:00'];

export function formatDateISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDefaultDateISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatDateISO(d);
}

export function generateOrderCode() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RLX-${year}-${rand}`;
}

export function downloadOrderIcs({ code, serviceTitle, city, district, address, dateStr, timeStr, durationHours }) {
  const [y, m, d] = (dateStr || getDefaultDateISO()).split('-').map(Number);
  const [hh, mm] = (timeStr || '10:30').split(':').map(Number);
  const start = new Date(y, (m || 1) - 1, d || 1, hh || 10, mm || 30, 0);
  const end = new Date(start.getTime() + Math.max(2, Number(durationHours) || 3) * 3600 * 1000);

  const fmt = (dt) =>
    `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}T${String(
      dt.getHours(),
    ).padStart(2, '0')}${String(dt.getMinutes()).padStart(2, '0')}00`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RELAXAX//Booking//TR',
    'BEGIN:VEVENT',
    `UID:${code}@relaxax.com`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:RELAXAX — ${serviceTitle} (${code})`,
    `LOCATION:${[address, district, city].filter(Boolean).join(', ')}`,
    `DESCRIPTION:Order: ${code} | RELAXAX +90 546 647 90 04`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${code}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function createTickAudio() {
  let enabled = true;
  let audioCtx = null;

  function play() {
    if (!enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.032, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0008, audioCtx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.065);
    } catch {
      // Safe ignore before gesture
    }
  }

  return {
    play,
    isEnabled: () => enabled,
    toggle() {
      enabled = !enabled;
      if (enabled) play();
      return enabled;
    },
  };
}

export function initLivingCardVideos() {
  const videos = document.querySelectorAll('.rx-calc-bg-video, .rx-svc-card__video');
  if (videos.length === 0) return;

  const ensurePlay = (vid) => {
    vid.muted = true;
    vid.defaultMuted = true;
    if (!vid.getAttribute('src') && vid.dataset.src) {
      vid.src = vid.dataset.src;
    }
    vid.play?.().catch(() => {});
  };

  if (!('IntersectionObserver' in window)) {
    videos.forEach(ensurePlay);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const vid = entry.target;
        if (entry.isIntersecting) {
          ensurePlay(vid);
        } else if (!vid.paused) {
          vid.pause();
        }
      });
    },
    { rootMargin: '240px 0px' },
  );

  videos.forEach((v) => {
    v.muted = true;
    observer.observe(v);
  });
}

export async function fetchAvailabilitySlots(city, date, lang) {
  try {
    const url = `/api/availability?city=${encodeURIComponent(city)}&date=${encodeURIComponent(date)}&lang=${encodeURIComponent(lang)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data?.slots) || data.slots.length === 0) return null;
    return data.slots.map((s) => ({
      time: s.time,
      available: s.available !== false,
      capacityLeft: s.capacityLeft ?? 2,
    }));
  } catch {
    return null;
  }
}

function normalizePromo(raw) {
  return String(raw || '')
    .trim()
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ş/gi, 'S')
    .replace(/ğ/gi, 'G')
    .replace(/ü/gi, 'U')
    .replace(/ö/gi, 'O')
    .replace(/ç/gi, 'C')
    .toUpperCase();
}

export async function evaluatePromoCode(rawCode, currency, lang, subtotal) {
  const code = normalizePromo(rawCode);
  if (!code) return null;

  try {
    const res = await fetch('/api/promo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, currency, lang, subtotal }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.valid) {
        const localFallback = PROMO_CODES[code];
        const parsedVal = Number(data.discountValue ?? data.value ?? data.discountPercent ?? 0);
        if (parsedVal > 0) {
          return {
            valid: true,
            code,
            type: data.type === 'fixed' ? 'fixed' : 'percent',
            value: parsedVal,
            maxDiscount: data.maxDiscount ? Number(data.maxDiscount) : localFallback?.maxDiscount?.[currency],
          };
        }
      }
    }
  } catch {
    // Fall through to synced local evaluator below
  }

  const local = PROMO_CODES[code];
  if (local && subtotal >= (local.minAmount?.[currency] || 0)) {
    return {
      valid: true,
      code,
      type: local.type,
      value: local.type === 'fixed' ? local.value[currency] : local.value,
      maxDiscount: local.maxDiscount?.[currency],
    };
  }
  return null;
}

export async function dispatchReservation(payload) {
  const [leadResult, orderResult] = await Promise.allSettled([
    fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then((r) => (r.ok ? r.json() : null)),
    fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then((r) => (r.ok ? r.json() : null)),
  ]);

  const leadData = leadResult.status === 'fulfilled' ? leadResult.value : null;
  const orderData = orderResult.status === 'fulfilled' ? orderResult.value : null;

  return {
    synced: Boolean(leadData?.success || orderData?.success),
    orderCode: orderData?.orderCode || leadData?.orderCode || payload.orderCode,
    zoneStatus: leadData?.zoneStatus || null,
  };
}
