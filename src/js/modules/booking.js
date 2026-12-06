// ============================================================================
// RELAXAX — Canlı Fiyat Hesaplama, Rezervasyon, Müsaitlik & Kupon Motoru
// Tek kaynak fiyatlandırma, sıfır gizli ücret, sıfır VDS IP/API anahtarı sızıntısı.
// ============================================================================

import {
  SERVICES,
  FREQUENCIES,
  EXTRAS,
  ROOM_PRESETS,
  PROMO_CODES,
  calculateQuote,
  formatMoney,
  normalizeServiceKey,
} from '../data/pricing.js';
import { CITIES, getCityById, buildWhatsAppUrl } from '../data/cities.js';
import { escapeHTML, showToast, copyToClipboard } from './ui.js';
import { trackConversion } from '../tracking.js';

const DRAFT_KEY = 'relaxax_booking_draft_v2';
const ORDERS_KEY = 'relaxax_orders';
const DEFAULT_SLOTS = ['09:00', '10:30', '13:00', '15:30', '17:00'];

function formatDateISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultDateISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatDateISO(d);
}

function generateOrderCode() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RLX-${year}-${rand}`;
}

function buildIcsContent({ code, serviceTitle, city, district, address, dateStr, timeStr, durationHours }) {
  const [y, m, d] = (dateStr || getDefaultDateISO()).split('-').map(Number);
  const [hh, mm] = (timeStr || '10:30').split(':').map(Number);
  const start = new Date(y, (m || 1) - 1, d || 1, hh || 10, mm || 30, 0);
  const end = new Date(start.getTime() + Math.max(2, Number(durationHours) || 3) * 3600 * 1000);

  const fmt = (dt) =>
    `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}T${String(
      dt.getHours(),
    ).padStart(2, '0')}${String(dt.getMinutes()).padStart(2, '0')}00`;

  const lines = [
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
    `DESCRIPTION:Siparis Kodu: ${code} | RELAXAX +90 546 647 90 04`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n');
}

export function initBooking({ getDict, getLang, onTrackOrder, onOrderSaved }) {
  const form = document.getElementById('bookingForm');
  const layout = document.getElementById('bookingLayout');
  const successCard = document.getElementById('bookingSuccessCard');
  if (!form) return { renderAll() {}, selectService() {}, selectFrequency() {}, selectCity() {}, prefillUser() {} };

  const state = {
    customerType: 'personal',
    service: 'standart',
    rooms: 2,
    baths: 1,
    sqm: 105,
    villa: false,
    frequency: 'once',
    extras: new Set(),
    scent: 'white_tea',
    petCare: false,
    babyCare: false,
    city: 'Istanbul',
    district: 'Kadıköy',
    date: getDefaultDateISO(),
    time: '10:30',
    promo: null,
    slots: DEFAULT_SLOTS.map((t) => ({ time: t, available: true, capacityLeft: 3 })),
    lastOrder: null,
  };

  // Restore saved draft safely
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved.service && SERVICES[saved.service]) state.service = saved.service;
      if (Number.isFinite(saved.rooms)) state.rooms = Math.min(12, Math.max(1, saved.rooms));
      if (Number.isFinite(saved.baths)) state.baths = Math.min(8, Math.max(1, saved.baths));
      if (Number.isFinite(saved.sqm)) state.sqm = Math.min(450, Math.max(40, saved.sqm));
      if (typeof saved.villa === 'boolean') state.villa = saved.villa;
      if (saved.frequency && FREQUENCIES[saved.frequency]) state.frequency = saved.frequency;
      if (Array.isArray(saved.extras)) state.extras = new Set(saved.extras);
      if (saved.city) state.city = getCityById(saved.city).id;
      if (saved.district) state.district = saved.district;
    }
  } catch {
    // Ignore malformed draft
  }

  // Element references
  const serviceChipsWrap = document.getElementById('bookingServiceChips');
  const presetChipsWrap = document.getElementById('roomPresetChips');
  const roomsValEl = document.getElementById('roomsValue');
  const bathsValEl = document.getElementById('bathsValue');
  const sqmRange = document.getElementById('sqmRange');
  const sqmValEl = document.getElementById('sqmValue');
  const chkVilla = document.getElementById('chkVilla');
  const freqGrid = document.getElementById('frequencyGrid');
  const extrasGrid = document.getElementById('extrasGrid');
  const scentChips = document.getElementById('scentChips');
  const chkPet = document.getElementById('chkPetCare');
  const chkBaby = document.getElementById('chkBabyCare');
  const citySelect = document.getElementById('bookingCity');
  const districtSelect = document.getElementById('bookingDistrict');
  const dateInput = document.getElementById('bookingDate');
  const slotGrid = document.getElementById('timeSlotGrid');
  const corpFields = document.getElementById('corporateFields');
  const promoInput = document.getElementById('promoInput');
  const promoBtn = document.getElementById('applyPromoBtn');
  const promoFeedback = document.getElementById('promoFeedback');
  const submitBtn = document.getElementById('submitBookingBtn');

  function getActiveCurrency() {
    const cityObj = getCityById(state.city);
    return cityObj.currency === 'PLN' ? 'PLN' : 'TRY';
  }

  function saveDraft() {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          service: state.service,
          rooms: state.rooms,
          baths: state.baths,
          sqm: state.sqm,
          villa: state.villa,
          frequency: state.frequency,
          extras: Array.from(state.extras),
          city: state.city,
          district: state.district,
        }),
      );
    } catch {
      // Safe ignore in private browsing
    }
  }

  function getCurrentQuote() {
    return calculateQuote({
      service: state.service,
      rooms: state.rooms,
      baths: state.baths,
      sqm: state.sqm,
      villa: state.villa,
      frequency: state.frequency,
      extras: Array.from(state.extras),
      currency: getActiveCurrency(),
      promo: state.promo,
    });
  }

  function renderCitiesAndDistricts() {
    const lang = getLang();
    const cityObj = getCityById(state.city);
    state.city = cityObj.id;

    if (citySelect) {
      citySelect.innerHTML = CITIES.map(
        (c) => `<option value="${c.id}"${c.id === state.city ? ' selected' : ''}>${escapeHTML(c.name[lang] || c.name.tr)}</option>`,
      ).join('');
    }

    if (districtSelect) {
      if (!cityObj.districts.includes(state.district)) {
        state.district = cityObj.districts[0];
      }
      districtSelect.innerHTML = cityObj.districts
        .map((d) => `<option value="${escapeHTML(d)}"${d === state.district ? ' selected' : ''}>${escapeHTML(d)}</option>`)
        .join('');
    }
  }

  function renderServiceChips() {
    if (!serviceChipsWrap) return;
    const dict = getDict();
    serviceChipsWrap.innerHTML = Object.values(SERVICES)
      .map((svc) => {
        const title = dict.services.items[svc.id]?.title || svc.id;
        const active = state.service === svc.id;
        return `
          <button type="button" class="rx-chip rx-chip--sm${active ? ' is-active' : ''}" role="radio" aria-checked="${active}" data-booking-service="${svc.id}">
            ${escapeHTML(title)}
          </button>`;
      })
      .join('');
  }

  function renderPresets() {
    if (!presetChipsWrap) return;
    presetChipsWrap.innerHTML = ROOM_PRESETS.map((p) => {
      const active =
        state.rooms === p.rooms && state.baths === p.baths && state.villa === p.villa;
      return `
        <button type="button" class="rx-chip rx-chip--sm${active ? ' is-active' : ''}" data-preset="${p.id}">
          ${escapeHTML(p.id.toUpperCase())} · ${p.sqm} m²
        </button>`;
    }).join('');
  }

  function renderFrequencies() {
    if (!freqGrid) return;
    const dict = getDict();
    freqGrid.innerHTML = Object.values(FREQUENCIES)
      .map((f) => {
        const copy = dict.booking.freqs[f.id];
        const active = state.frequency === f.id;
        return `
          <button type="button" class="rx-freq-card${active ? ' is-active' : ''}" role="radio" aria-checked="${active}" data-freq="${f.id}">
            <strong>${escapeHTML(copy.title)}</strong>
            <span>${escapeHTML(copy.badge)}</span>
          </button>`;
      })
      .join('');
  }

  function renderExtras() {
    if (!extrasGrid) return;
    const dict = getDict();
    const cur = getActiveCurrency();
    extrasGrid.innerHTML = EXTRAS.map((ex) => {
      const active = state.extras.has(ex.id);
      const name = dict.booking.extras[ex.id] || ex.id;
      return `
        <button type="button" class="rx-extra-item${active ? ' is-active' : ''}" aria-pressed="${active}" data-extra-id="${ex.id}">
          <span class="rx-extra-item__name">${escapeHTML(name)}</span>
          <span class="rx-extra-item__price rx-tabular">+${formatMoney(ex.price[cur], cur)}</span>
        </button>`;
    }).join('');
  }

  function renderScents() {
    if (!scentChips) return;
    const dict = getDict();
    scentChips.innerHTML = dict.booking.scents
      .map((sc) => {
        const active = state.scent === sc.id;
        return `
          <button type="button" class="rx-chip rx-chip--sm${active ? ' is-active' : ''}" data-scent="${sc.id}">
            ${escapeHTML(sc.label)}
          </button>`;
      })
      .join('');
  }

  function renderSlots() {
    if (!slotGrid) return;
    const dict = getDict();
    slotGrid.innerHTML = state.slots
      .map((slot) => {
        const active = state.time === slot.time && slot.available;
        return `
          <button type="button" class="rx-slot-btn${active ? ' is-active' : ''}" role="radio" aria-checked="${active}" data-slot-time="${slot.time}" ${slot.available ? '' : 'disabled'}>
            <strong>${escapeHTML(slot.time)}</strong>
            <span>${slot.available ? `${slot.capacityLeft || 2} ${escapeHTML(dict.booking.slotsAvailable)}` : 'Dolu'}</span>
          </button>`;
      })
      .join('');
  }

  async function refreshAvailability() {
    try {
      const url = `/api/availability?city=${encodeURIComponent(state.city)}&date=${encodeURIComponent(state.date)}&lang=${encodeURIComponent(getLang())}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.slots) && data.slots.length > 0) {
        state.slots = data.slots.map((s) => ({
          time: s.time,
          available: s.available !== false,
          capacityLeft: s.capacityLeft ?? 2,
        }));
        const currentOk = state.slots.some((s) => s.time === state.time && s.available);
        if (!currentOk) {
          const firstOpen = state.slots.find((s) => s.available);
          if (firstOpen) state.time = firstOpen.time;
        }
        renderSlots();
      }
    } catch {
      // Keep default slots smoothly if offline
    }
  }

  function updateSummary() {
    const dict = getDict();
    const lang = getLang();
    const q = getCurrentQuote();
    const cityObj = getCityById(state.city);

    if (roomsValEl) roomsValEl.textContent = String(state.rooms);
    if (bathsValEl) bathsValEl.textContent = String(state.baths);
    if (sqmRange) sqmRange.value = String(state.sqm);
    if (sqmValEl) sqmValEl.textContent = `${state.sqm} m²`;
    if (chkVilla) chkVilla.checked = state.villa;
    if (chkPet) chkPet.checked = state.petCare;
    if (chkBaby) chkBaby.checked = state.babyCare;

    const cityBadge = document.getElementById('summaryCityBadge');
    const serviceTitleEl = document.getElementById('summaryServiceTitle');
    const metaLineEl = document.getElementById('summaryMetaLine');

    if (cityBadge) cityBadge.textContent = `${cityObj.name[lang] || cityObj.name.tr} · ${state.district}`;
    if (serviceTitleEl) serviceTitleEl.textContent = dict.services.items[q.service]?.title || q.service;
    if (metaLineEl) {
      const freqTitle = dict.booking.freqs[state.frequency]?.title || '';
      const roomUnit = lang === 'tr' ? 'Oda' : lang === 'pl' ? 'Pok.' : lang === 'de' ? 'Zi.' : 'Rooms';
      const bathUnit = lang === 'tr' ? 'Banyo' : lang === 'pl' ? 'Łaz.' : lang === 'de' ? 'Bad' : 'Bath';
      metaLineEl.textContent = `${state.rooms} ${roomUnit} · ${state.baths} ${bathUnit} · ${state.sqm} m² · ${freqTitle}`;
    }

    const baseCombined = q.basePrice + q.roomsCost + q.bathsCost + q.extraSqmCost;
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    const setHidden = (id, hide) => {
      const el = document.getElementById(id);
      if (el) el.hidden = hide;
    };

    setTxt('sumBase', formatMoney(baseCombined, q.currency));
    setHidden('sumVillaRow', q.villaSurcharge <= 0);
    setTxt('sumVilla', `+${formatMoney(q.villaSurcharge, q.currency)}`);
    setHidden('sumExtrasRow', q.extrasTotal <= 0);
    setTxt('sumExtras', `+${formatMoney(q.extrasTotal, q.currency)}`);
    setHidden('sumFreqRow', q.frequencyDiscount <= 0);
    setTxt('sumFreq', `-${formatMoney(q.frequencyDiscount, q.currency)}`);
    setHidden('sumPromoRow', q.promoDiscount <= 0);
    setTxt('sumPromo', `-${formatMoney(q.promoDiscount, q.currency)}`);
    setTxt('sumTotal', formatMoney(q.total, q.currency));
    setTxt('sumStaff', `${q.staffCount} ${dict.booking.personUnit}`);
    setTxt('sumDuration', `${String(q.durationHours).replace('.', ',')} ${dict.booking.hourUnit}`);

    saveDraft();
  }

  // Sound chime engine (actually toggles mute cleanly!)
  let soundEnabled = true;
  let audioCtx = null;
  function playTick() {
    if (!soundEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.035, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0008, audioCtx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.065);
    } catch {
      // Safe ignore if browser blocks audio before gesture
    }
  }

  const soundBtn = document.getElementById('calcSoundBtn');
  const soundIcon = document.getElementById('calcSoundIcon');
  const soundLabel = document.getElementById('calcSoundLabel');
  soundBtn?.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundBtn.setAttribute('aria-pressed', String(soundEnabled));
    if (soundIcon) soundIcon.textContent = soundEnabled ? '🔊' : '🔇';
    if (soundLabel) soundLabel.textContent = soundEnabled ? 'Ses: Açık' : 'Ses: Kapalı';
    if (soundEnabled) playTick();
  });

  // 3-Step pill navigation inside calculator
  const calcStepper = document.getElementById('calcStepper');
  calcStepper?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-step-jump]');
    if (!btn) return;
    playTick();
    calcStepper.querySelectorAll('.rx-calc-step').forEach((s) => s.classList.toggle('is-active', s === btn));
    document.getElementById(btn.dataset.stepJump)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Lazy play/pause living character card videos ONLY while visible in viewport
  const cardVideos = document.querySelectorAll('.rx-calc-bg-video[data-src]');
  if ('IntersectionObserver' in window && cardVideos.length > 0) {
    const vidObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const vid = entry.target;
          if (entry.isIntersecting) {
            if (!vid.src && vid.dataset.src) {
              vid.src = vid.dataset.src;
            }
            vid.play?.().catch(() => {});
          } else if (!vid.paused) {
            vid.pause();
          }
        });
      },
      { rootMargin: '120px 0px' },
    );
    cardVideos.forEach((v) => vidObs.observe(v));
  }

  document.getElementById('calcOpenCertBtn')?.addEventListener('click', () => {
    document.getElementById('openCertModalBtn')?.click();
  });

  // --- Event Listeners ---
  form.querySelectorAll('[data-customer-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playTick();
      state.customerType = btn.dataset.customerType === 'corporate' ? 'corporate' : 'personal';
      form.querySelectorAll('[data-customer-type]').forEach((b) => {
        const active = b.dataset.customerType === state.customerType;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      if (corpFields) corpFields.hidden = state.customerType !== 'corporate';
      if (state.customerType === 'corporate' && state.service === 'standart') {
        state.service = 'kurumsal';
        renderServiceChips();
      }
      updateSummary();
    });
  });

  serviceChipsWrap?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-booking-service]');
    if (!btn) return;
    state.service = normalizeServiceKey(btn.dataset.bookingService);
    renderServiceChips();
    updateSummary();
  });

  presetChipsWrap?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn) return;
    const preset = ROOM_PRESETS.find((p) => p.id === btn.dataset.preset);
    if (!preset) return;
    state.rooms = preset.rooms;
    state.baths = preset.baths;
    state.sqm = preset.sqm;
    state.villa = preset.villa;
    renderPresets();
    updateSummary();
  });

  document.getElementById('roomsMinus')?.addEventListener('click', () => {
    state.rooms = Math.max(1, state.rooms - 1);
    renderPresets();
    updateSummary();
  });

  document.getElementById('roomsPlus')?.addEventListener('click', () => {
    state.rooms = Math.min(12, state.rooms + 1);
    renderPresets();
    updateSummary();
  });

  document.getElementById('bathsMinus')?.addEventListener('click', () => {
    state.baths = Math.max(1, state.baths - 1);
    renderPresets();
    updateSummary();
  });

  document.getElementById('bathsPlus')?.addEventListener('click', () => {
    state.baths = Math.min(8, state.baths + 1);
    renderPresets();
    updateSummary();
  });

  sqmRange?.addEventListener('input', (e) => {
    state.sqm = Number(e.target.value) || 105;
    updateSummary();
  });

  chkVilla?.addEventListener('change', (e) => {
    state.villa = Boolean(e.target.checked);
    renderPresets();
    updateSummary();
  });

  chkPet?.addEventListener('change', (e) => {
    state.petCare = Boolean(e.target.checked);
  });

  chkBaby?.addEventListener('change', (e) => {
    state.babyCare = Boolean(e.target.checked);
  });

  freqGrid?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-freq]');
    if (!btn) return;
    state.frequency = btn.dataset.freq;
    renderFrequencies();
    updateSummary();
  });

  extrasGrid?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-extra-id]');
    if (!btn) return;
    const id = btn.dataset.extraId;
    if (state.extras.has(id)) state.extras.delete(id);
    else state.extras.add(id);
    renderExtras();
    updateSummary();
  });

  scentChips?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-scent]');
    if (!btn) return;
    state.scent = btn.dataset.scent;
    renderScents();
  });

  citySelect?.addEventListener('change', (e) => {
    state.city = getCityById(e.target.value).id;
    state.promo = null;
    if (promoFeedback) promoFeedback.textContent = '';
    renderCitiesAndDistricts();
    renderExtras();
    updateSummary();
    refreshAvailability();
  });

  districtSelect?.addEventListener('change', (e) => {
    state.district = e.target.value;
    updateSummary();
  });

  if (dateInput) {
    dateInput.min = formatDateISO(new Date());
    dateInput.value = state.date;
    dateInput.addEventListener('change', (e) => {
      if (e.target.value) {
        state.date = e.target.value;
        refreshAvailability();
      }
    });
  }

  document.getElementById('dateShortcuts')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-date-offset]');
    if (!btn) return;
    const target = new Date();
    const offset = btn.dataset.dateOffset;
    if (offset === 'weekend') {
      const day = target.getDay();
      const diff = day === 6 ? 7 : (6 - day + 7) % 7 || 7;
      target.setDate(target.getDate() + diff);
    } else {
      target.setDate(target.getDate() + (Number(offset) || 1));
    }
    state.date = formatDateISO(target);
    if (dateInput) dateInput.value = state.date;
    refreshAvailability();
  });

  slotGrid?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-slot-time]');
    if (!btn || btn.disabled) return;
    state.time = btn.dataset.slotTime;
    renderSlots();
  });

  // Promo validation (calls /api/promo with unified fallback)
  promoBtn?.addEventListener('click', async () => {
    const dict = getDict();
    const code = String(promoInput?.value || '').trim().toUpperCase();
    const cur = getActiveCurrency();
    const q = getCurrentQuote();
    const subtotal = q.grossTotal - q.frequencyDiscount;

    if (!code) {
      state.promo = null;
      if (promoFeedback) {
        promoFeedback.textContent = '';
        promoFeedback.className = 'rx-field-hint';
      }
      updateSummary();
      return;
    }

    let resolved = null;
    let apiAnswered = false;
    try {
      const res = await fetch('/api/promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, currency: cur, lang: getLang(), subtotal }),
      });
      if (res.ok) {
        const data = await res.json();
        apiAnswered = true;
        if (data?.valid) {
          resolved = {
            valid: true,
            code,
            type: data.type === 'fixed' ? 'fixed' : 'percent',
            value: Number(data.discountValue ?? data.value ?? data.discountPercent ?? 0),
            maxDiscount: data.maxDiscount ? Number(data.maxDiscount) : undefined,
          };
        }
      }
    } catch {
      // Fall through to synced local evaluator below
    }

    if (!apiAnswered) {
      const local = PROMO_CODES[code];
      if (local && subtotal >= (local.minAmount?.[cur] || 0)) {
        resolved = {
          valid: true,
          code,
          type: local.type,
          value: local.type === 'fixed' ? local.value[cur] : local.value,
          maxDiscount: local.maxDiscount?.[cur],
        };
      }
    }

    if (resolved && resolved.valid) {
      state.promo = resolved;
      if (promoFeedback) {
        promoFeedback.textContent = `${code} — ${dict.booking.promoApplied}`;
        promoFeedback.className = 'rx-field-hint is-ok';
      }
      showToast(`${code} — ${dict.booking.promoApplied}`);
    } else {
      state.promo = null;
      if (promoFeedback) {
        promoFeedback.textContent = dict.booking.promoInvalid;
        promoFeedback.className = 'rx-field-hint is-err';
      }
    }
    updateSummary();
  });

  // Reservation Form Submission
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const dict = getDict();
    const lang = getLang();

    const nameEl = document.getElementById('custName');
    const phoneEl = document.getElementById('custPhone');
    const emailEl = document.getElementById('custEmail');
    const addressEl = document.getElementById('custAddress');
    const notesEl = document.getElementById('custNotes');
    const consentEl = document.getElementById('chkConsent');

    const name = String(nameEl?.value || '').trim();
    const phone = String(phoneEl?.value || '').trim();
    const email = String(emailEl?.value || '').trim();
    const address = String(addressEl?.value || '').trim();
    const notes = String(notesEl?.value || '').trim();

    [nameEl, phoneEl, addressEl].forEach((el) => el?.classList.remove('is-invalid'));

    const digits = phone.replace(/\D/g, '');
    if (name.length < 2 || digits.length < 9 || address.length < 5) {
      if (name.length < 2) nameEl?.classList.add('is-invalid');
      if (digits.length < 9) phoneEl?.classList.add('is-invalid');
      if (address.length < 5) addressEl?.classList.add('is-invalid');
      showToast(dict.booking.validationRequired, 'error');
      return;
    }

    if (!consentEl?.checked) {
      showToast(dict.booking.validationConsent, 'error');
      consentEl?.focus();
      return;
    }

    const quote = getCurrentQuote();
    const orderCode = generateOrderCode();
    const serviceTitle = dict.services.items[quote.service]?.title || quote.service;
    const cityObj = getCityById(state.city);

    const payload = {
      orderCode,
      name,
      phone,
      email,
      city: cityObj.id,
      district: state.district,
      address,
      notes,
      customerType: state.customerType,
      companyName: document.getElementById('companyName')?.value?.trim() || '',
      taxOffice: document.getElementById('taxOffice')?.value?.trim() || '',
      taxNumber: document.getElementById('taxNumber')?.value?.trim() || '',
      serviceType: quote.service,
      service: serviceTitle,
      rooms: state.rooms,
      baths: state.baths,
      squareMeters: state.sqm,
      villa: state.villa,
      frequency: state.frequency,
      extras: Array.from(state.extras),
      scent: state.scent,
      petCare: state.petCare,
      babyCare: state.babyCare,
      date: state.date,
      time: state.time,
      promoCode: state.promo?.code || '',
      currency: quote.currency,
      totalPrice: quote.total,
      priceFormatted: formatMoney(quote.total, quote.currency),
      staffCount: quote.staffCount,
      durationHours: quote.durationHours,
      lang,
      status: 'Alındı · Ekip Planlanıyor',
      createdAt: new Date().toISOString(),
    };

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = dict.booking.submittingBtn;
    }

    // Dispatch ONLY to same-origin Cloudflare Pages Functions (zero VDS IP or API key in browser!)
    await Promise.allSettled([
      fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
      fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    ]);

    // Persist locally for instant order tracking & account history
    try {
      const existing = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]');
      const next = [payload, ...(Array.isArray(existing) ? existing : [])].slice(0, 30);
      localStorage.setItem(ORDERS_KEY, JSON.stringify(next));
    } catch {
      // Safe ignore
    }

    trackConversion('generate_lead', {
      city: payload.city,
      service: payload.serviceType,
      lang,
      user: { name, phone },
    });

    state.lastOrder = payload;
    onOrderSaved?.(payload);

    // Render confirmation screen
    if (layout) layout.hidden = true;
    if (successCard) {
      successCard.hidden = false;
      const codeEl = document.getElementById('successOrderCode');
      const detailsEl = document.getElementById('successOrderDetails');
      const waLink = document.getElementById('successWaLink');

      if (codeEl) codeEl.textContent = orderCode;
      if (detailsEl) {
        detailsEl.innerHTML = `
          <div><span>${escapeHTML(dict.booking.serviceLabel)}</span><strong>${escapeHTML(serviceTitle)}</strong></div>
          <div><span>${escapeHTML(dict.booking.cityLabel)}</span><strong>${escapeHTML(cityObj.name[lang] || cityObj.name.tr)} · ${escapeHTML(state.district)}</strong></div>
          <div><span>${escapeHTML(dict.booking.dateLabel)}</span><strong>${escapeHTML(state.date)} · ${escapeHTML(state.time)}</strong></div>
          <div><span>${escapeHTML(dict.booking.summaryTotal)}</span><strong class="rx-text-gold">${escapeHTML(payload.priceFormatted)}</strong></div>
        `;
      }
      if (waLink) {
        const waMsg = `Merhaba RELAXAX, ${orderCode} kodlu rezervasyonumu onaylıyorum.\nHizmet: ${serviceTitle}\nKonum: ${cityObj.name.tr} / ${state.district}\nTarih: ${state.date} ${state.time}\nTutar: ${payload.priceFormatted}`;
        waLink.href = buildWhatsAppUrl(waMsg);
      }
      successCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = dict.booking.submitBtn;
    }
  });

  // Confirmation card actions
  document.getElementById('copyOrderCodeBtn')?.addEventListener('click', async () => {
    if (!state.lastOrder) return;
    const ok = await copyToClipboard(state.lastOrder.orderCode);
    if (ok) showToast(`${state.lastOrder.orderCode} kopyalandı`);
  });

  document.getElementById('successCalBtn')?.addEventListener('click', () => {
    if (!state.lastOrder) return;
    const o = state.lastOrder;
    const ics = buildIcsContent({
      code: o.orderCode,
      serviceTitle: o.service,
      city: o.city,
      district: o.district,
      address: o.address,
      dateStr: o.date,
      timeStr: o.time,
      durationHours: o.durationHours,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${o.orderCode}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  document.getElementById('successTrackBtn')?.addEventListener('click', () => {
    if (state.lastOrder) {
      onTrackOrder?.(state.lastOrder.orderCode);
    }
  });

  document.getElementById('successNewBtn')?.addEventListener('click', () => {
    if (successCard) successCard.hidden = true;
    if (layout) layout.hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function renderAll() {
    renderCitiesAndDistricts();
    renderServiceChips();
    renderPresets();
    renderFrequencies();
    renderExtras();
    renderScents();
    renderSlots();
    updateSummary();
  }

  renderAll();
  refreshAvailability();

  return {
    renderAll,
    getActiveCurrency,
    applyPromoCode(code) {
      if (promoInput) promoInput.value = code;
      promoBtn?.click();
      document.getElementById('hesapla')?.scrollIntoView({ behavior: 'smooth' });
    },
    selectService(svcId) {
      state.service = normalizeServiceKey(svcId);
      renderServiceChips();
      updateSummary();
      document.getElementById('hesapla')?.scrollIntoView({ behavior: 'smooth' });
    },
    selectFrequency(freqId) {
      if (FREQUENCIES[freqId]) {
        state.frequency = freqId;
        renderFrequencies();
        updateSummary();
        document.getElementById('hesapla')?.scrollIntoView({ behavior: 'smooth' });
      }
    },
    selectCity(cityId) {
      const cityObj = getCityById(cityId);
      state.city = cityObj.id;
      state.district = cityObj.districts[0];
      state.promo = null;
      renderCitiesAndDistricts();
      renderExtras();
      updateSummary();
      refreshAvailability();
      showToast(`${cityObj.name[getLang()] || cityObj.name.tr} seçildi`);
      document.getElementById('hesapla')?.scrollIntoView({ behavior: 'smooth' });
    },
    prefillUser(user) {
      if (!user) return;
      const nameEl = document.getElementById('custName');
      const phoneEl = document.getElementById('custPhone');
      const emailEl = document.getElementById('custEmail');
      if (nameEl && !nameEl.value && user.name) nameEl.value = user.name;
      if (phoneEl && !phoneEl.value && user.phone) phoneEl.value = user.phone;
      if (emailEl && !emailEl.value && user.email) emailEl.value = user.email;
    },
  };
}
