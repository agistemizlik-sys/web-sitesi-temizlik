// ============================================================================
// RELAXAX — Canlı Fiyat Hesaplama & Rezervasyon Kontrolcüsü
// ============================================================================

import {
  SERVICES,
  FREQUENCIES,
  EXTRAS,
  getExtrasForCustomerType,
  ROOM_PRESETS,
  calculateQuote,
  formatMoney,
  normalizeServiceKey,
} from '../data/pricing.js';
import { CITIES, getCityById, buildWhatsAppUrl } from '../data/cities.js';
import { escapeHTML, showToast, copyToClipboard } from './ui.js';
import { trackConversion } from '../tracking.js';
import { readHoneypotValue, isFortressLocked } from '../security/fortress.js';
import {
  DEFAULT_SLOTS,
  formatDateISO,
  getDefaultDateISO,
  generateOrderCode,
  downloadOrderIcs,
  createTickAudio,
  initLivingCardVideos,
  fetchAvailabilitySlots,
  evaluatePromoCode,
  dispatchReservation,
} from './booking-helpers.js';

const DRAFT_KEY = 'relaxax_booking_draft_v2';
const ORDERS_KEY = 'relaxax_orders';

function loadDraftState() {
  const state = {
    customerType: 'personal',
    service: 'standart',
    rooms: 2,
    baths: 1,
    sqm: 105,
    villa: false,
    frequency: 'once',
    extras: new Set(),
    extraQuantities: {},
    scent: 'white_tea',
    petCare: false,
    babyCare: false,
    city: 'Izmir',
    district: 'Karşıyaka',
    date: getDefaultDateISO(),
    time: '10:30',
    promo: null,
    slots: DEFAULT_SLOTS.map((t) => ({ time: t, available: true, capacityLeft: 3 })),
    lastOrder: null,
  };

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
      if (Array.isArray(saved.extras)) {
        state.extras = new Set(saved.extras.filter((id) => typeof id === 'string' && EXTRAS[id]));
      }
      if (saved.extraQuantities && typeof saved.extraQuantities === 'object' && !Array.isArray(saved.extraQuantities)) {
        const cleanQty = {};
        for (const [k, v] of Object.entries(saved.extraQuantities)) {
          if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
          if (!EXTRAS[k]) continue;
          const n = Number(v);
          if (Number.isFinite(n)) cleanQty[k] = Math.min(12, Math.max(1, Math.round(n)));
        }
        state.extraQuantities = cleanQty;
      }
      if (typeof saved.city === 'string' && saved.city) state.city = getCityById(saved.city).id;
      if (typeof saved.district === 'string' && saved.district) state.district = saved.district.slice(0, 80);
    }
  } catch {
    // Ignore malformed draft
  }
  return state;
}

export function initBooking({ getDict, getLang, onTrackOrder, onOrderSaved, onCityChange }) {
  const form = document.getElementById('bookingForm');
  const layout = document.getElementById('bookingLayout');
  const successCard = document.getElementById('bookingSuccessCard');
  if (!form) {
    return {
      renderAll() {},
      getActiveCurrency: () => 'TRY',
      getCityId: () => 'Izmir',
      selectService() {},
      selectFrequency() {},
      selectCity() {},
      applyPromoCode() {},
      prefillUser() {},
    };
  }

  const state = loadDraftState();
  const audio = createTickAudio();

  const el = {
    serviceChips: document.getElementById('bookingServiceChips'),
    presetChips: document.getElementById('roomPresetChips'),
    roomsVal: document.getElementById('roomsValue'),
    bathsVal: document.getElementById('bathsValue'),
    sqmRange: document.getElementById('sqmRange'),
    sqmVal: document.getElementById('sqmValue'),
    chkVilla: document.getElementById('chkVilla'),
    freqGrid: document.getElementById('frequencyGrid'),
    extrasGrid: document.getElementById('extrasGrid'),
    scentChips: document.getElementById('scentChips'),
    chkPet: document.getElementById('chkPetCare'),
    chkBaby: document.getElementById('chkBabyCare'),
    citySelect: document.getElementById('bookingCity'),
    districtSelect: document.getElementById('bookingDistrict'),
    dateInput: document.getElementById('bookingDate'),
    slotGrid: document.getElementById('timeSlotGrid'),
    corpFields: document.getElementById('corporateFields'),
    promoInput: document.getElementById('promoInput'),
    promoBtn: document.getElementById('applyPromoBtn'),
    promoFeedback: document.getElementById('promoFeedback'),
    submitBtn: document.getElementById('submitBookingBtn'),
    soundBtn: document.getElementById('calcSoundBtn'),
    soundIcon: document.getElementById('calcSoundIcon'),
    soundLabel: document.getElementById('calcSoundLabel'),
    stepper: document.getElementById('calcStepper'),
  };

  const getActiveCurrency = () => (getCityById(state.city).currency === 'PLN' ? 'PLN' : 'TRY');

  const saveDraft = () => {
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
          extraQuantities: state.extraQuantities,
          city: state.city,
          district: state.district,
        }),
      );
    } catch {
      // Private browsing safe ignore
    }
  };

  const getCurrentQuote = () =>
    calculateQuote({
      service: state.service,
      rooms: state.rooms,
      baths: state.baths,
      sqm: state.sqm,
      villa: state.villa,
      frequency: state.frequency,
      extras: Array.from(state.extras),
      extraQuantities: state.extraQuantities,
      currency: getActiveCurrency(),
      promo: state.promo,
    });

  const formatExtraPrice = (amount, cur) => {
    const val = Math.max(0, Math.round(Number(amount) || 0));
    return cur === 'PLN' ? `${val.toLocaleString('pl-PL')} zł` : `${val.toLocaleString('tr-TR')} TL`;
  };

  function syncSoundLabel() {
    const dict = getDict();
    const on = audio.isEnabled();
    el.soundBtn?.setAttribute('aria-pressed', String(on));
    if (el.soundIcon) el.soundIcon.textContent = on ? '🔊' : '🔇';
    if (el.soundLabel) el.soundLabel.textContent = on ? dict.booking.soundOn : dict.booking.soundOff;
  }

  function renderCitiesAndDistricts() {
    const lang = getLang();
    const cityObj = getCityById(state.city);
    state.city = cityObj.id;

    if (el.citySelect) {
      el.citySelect.innerHTML = CITIES.map(
        (c) => `<option value="${c.id}"${c.id === state.city ? ' selected' : ''}>${escapeHTML(c.name[lang] || c.name.tr)}</option>`,
      ).join('');
    }
    if (el.districtSelect) {
      if (!cityObj.districts.includes(state.district)) state.district = cityObj.districts[0];
      el.districtSelect.innerHTML = cityObj.districts
        .map((d) => `<option value="${escapeHTML(d)}"${d === state.district ? ' selected' : ''}>${escapeHTML(d)}</option>`)
        .join('');
    }
  }

  function renderServiceChips() {
    if (!el.serviceChips) return;
    const dict = getDict();
    el.serviceChips.innerHTML = Object.values(SERVICES)
      .map((svc) => {
        const active = state.service === svc.id;
        return `<button type="button" class="rx-chip rx-chip--sm${active ? ' is-active' : ''}" role="radio" aria-checked="${active}" data-booking-service="${svc.id}">${escapeHTML(dict.services.items[svc.id]?.title || svc.id)}</button>`;
      })
      .join('');
  }

  function renderPresets() {
    if (!el.presetChips) return;
    el.presetChips.innerHTML = ROOM_PRESETS.map((p) => {
      const active = state.rooms === p.rooms && state.baths === p.baths && state.villa === p.villa;
      return `<button type="button" class="rx-chip rx-chip--sm${active ? ' is-active' : ''}" data-preset="${p.id}">${escapeHTML(p.id.toUpperCase())} · ${p.sqm} m²</button>`;
    }).join('');
  }

  function renderFrequencies() {
    if (!el.freqGrid) return;
    const dict = getDict();
    el.freqGrid.innerHTML = Object.values(FREQUENCIES)
      .map((f) => {
        const copy = dict.booking.freqs[f.id];
        const active = state.frequency === f.id;
        return `<button type="button" class="rx-freq-card${active ? ' is-active' : ''}" role="radio" aria-checked="${active}" data-freq="${f.id}"><strong>${escapeHTML(copy.title)}</strong><span>${escapeHTML(copy.badge)}</span></button>`;
      })
      .join('');
  }

  function renderExtras() {
    if (!el.extrasGrid) return;
    const lang = getLang();
    const cur = getActiveCurrency();
    const list = getExtrasForCustomerType(state.customerType);
    const badge = document.getElementById('extrasCountBadge');
    if (badge) {
      const unitWord = lang === 'en' ? 'OPTIONS' : lang === 'pl' ? 'OPCJI' : lang === 'de' ? 'OPTIONEN' : 'SEÇENEK';
      badge.textContent = `${list.length} ${unitWord}`;
    }

    el.extrasGrid.innerHTML = list
      .map((ex) => {
        const active = state.extras.has(ex.id);
        const label = ex.label?.[lang] || ex.label?.tr || ex.id;
        const unit = ex.unit?.[lang] || ex.unit?.tr || '';
        const qty = Math.min(12, Math.max(1, Number(state.extraQuantities[ex.id]) || 1));
        const unitSuffix = ex.perUnitSuffix && unit ? `/${unit}` : '';
        const priceStr = `${formatExtraPrice(ex.price[cur], cur)}${unitSuffix}`;
        const oldPriceHtml =
          ex.oldPrice && ex.oldPrice[cur]
            ? `<span class="rx-extra-card__old">${escapeHTML(formatExtraPrice(ex.oldPrice[cur], cur))}</span>`
            : '';
        const counterHtml = ex.hasCounter
          ? `<div class="rx-extra-card__counter" data-extra-counter="${ex.id}">
              <button type="button" class="rx-extra-card__qty-btn" data-extra-qty-minus="${ex.id}" aria-label="${escapeHTML(label)} −">−</button>
              <span class="rx-extra-card__qty-val rx-tabular">${qty} ${escapeHTML(unit)}</span>
              <button type="button" class="rx-extra-card__qty-btn" data-extra-qty-plus="${ex.id}" aria-label="${escapeHTML(label)} +">+</button>
            </div>`
          : '';

        return `
          <div class="rx-extra-card${active ? ' is-active' : ''}" role="button" tabindex="0" aria-pressed="${active}" data-extra-id="${ex.id}">
            <span class="rx-extra-card__check" aria-hidden="true">✓</span>
            <span class="rx-extra-card__icon" aria-hidden="true">${ex.icon || '✨'}</span>
            <span class="rx-extra-card__title">${escapeHTML(label)}</span>
            <span class="rx-extra-card__pill rx-tabular">
              <strong class="rx-extra-card__price">${escapeHTML(priceStr)}</strong>
              ${oldPriceHtml}
            </span>
            ${counterHtml}
          </div>`;
      })
      .join('');
  }

  function renderScents() {
    if (!el.scentChips) return;
    el.scentChips.innerHTML = getDict().booking.scents
      .map((sc) => `<button type="button" class="rx-chip rx-chip--sm${state.scent === sc.id ? ' is-active' : ''}" data-scent="${sc.id}">${escapeHTML(sc.label)}</button>`)
      .join('');
  }

  function renderSlots() {
    if (!el.slotGrid) return;
    const dict = getDict();
    el.slotGrid.innerHTML = state.slots
      .map((slot) => {
        const active = state.time === slot.time && slot.available;
        const lbl = slot.available ? `${slot.capacityLeft || 2} ${escapeHTML(dict.booking.slotsAvailable)}` : escapeHTML(dict.booking.slotFull);
        return `<button type="button" class="rx-slot-btn${active ? ' is-active' : ''}" role="radio" aria-checked="${active}" data-slot-time="${slot.time}" ${slot.available ? '' : 'disabled'}><strong>${escapeHTML(slot.time)}</strong><span>${lbl}</span></button>`;
      })
      .join('');
  }

  async function refreshAvailability() {
    const slots = await fetchAvailabilitySlots(state.city, state.date, getLang());
    if (!slots) return;
    state.slots = slots;
    if (!state.slots.some((s) => s.time === state.time && s.available)) {
      const firstOpen = state.slots.find((s) => s.available);
      if (firstOpen) state.time = firstOpen.time;
    }
    renderSlots();
  }

  function updateSummary() {
    const dict = getDict();
    const lang = getLang();
    const q = getCurrentQuote();
    const cityObj = getCityById(state.city);

    if (el.roomsVal) el.roomsVal.textContent = String(state.rooms);
    if (el.bathsVal) el.bathsVal.textContent = String(state.baths);
    if (el.sqmRange) el.sqmRange.value = String(state.sqm);
    if (el.sqmVal) el.sqmVal.textContent = `${state.sqm} m²`;
    if (el.chkVilla) el.chkVilla.checked = state.villa;
    if (el.chkPet) el.chkPet.checked = state.petCare;
    if (el.chkBaby) el.chkBaby.checked = state.babyCare;

    const setTxt = (id, val) => { const n = document.getElementById(id); if (n) n.textContent = val; };
    const setHidden = (id, hide) => { const n = document.getElementById(id); if (n) n.hidden = hide; };

    const roomUnit = lang === 'tr' ? 'Oda' : lang === 'pl' ? 'Pok.' : lang === 'de' ? 'Zi.' : 'Rooms';
    const bathUnit = lang === 'tr' ? 'Banyo' : lang === 'pl' ? 'Łaz.' : lang === 'de' ? 'Bad' : 'Bath';
    const baseCombined = q.basePrice + q.roomsCost + q.bathsCost + q.extraSqmCost;

    setTxt('summaryCityBadge', `${cityObj.name[lang] || cityObj.name.tr} · ${state.district}`);
    setTxt('summaryServiceTitle', dict.services.items[q.service]?.title || q.service);
    setTxt('summaryMetaLine', `${state.rooms} ${roomUnit} · ${state.baths} ${bathUnit} · ${state.sqm} m² · ${dict.booking.freqs[state.frequency]?.title || ''}`);
    setTxt('sumBase', formatMoney(baseCombined, q.currency));
    setHidden('sumVillaRow', q.villaSurcharge <= 0);
    setTxt('sumVilla', `+${formatMoney(q.villaSurcharge, q.currency)}`);
    setHidden('sumExtrasRow', q.extrasTotal <= 0);
    setTxt('sumExtras', `+${formatMoney(q.extrasTotal, q.currency)}`);
    setHidden('sumFreqRow', q.frequencyDiscount <= 0);
    setTxt('sumFreq', `-${formatMoney(q.frequencyDiscount, q.currency)}`);
    setHidden('sumPromoRow', q.promoDiscount <= 0);
    setTxt('sumPromo', `-${formatMoney(q.promoDiscount, q.currency)}`);
    const formattedTotal = formatMoney(q.total, q.currency);
    setTxt('sumTotal', formattedTotal);
    setTxt('bottomBarPriceBadge', formattedTotal);
    setTxt('sumStaff', `${q.staffCount} ${dict.booking.personUnit}`);
    setTxt('sumDuration', `${String(q.durationHours).replace('.', ',')} ${dict.booking.hourUnit}`);

    saveDraft();
  }

  // Stepper click + scroll/focus sync
  function setActiveStep(stepId) {
    el.stepper?.querySelectorAll('.rx-calc-step').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.stepJump === stepId);
    });
  }

  el.stepper?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-step-jump]');
    if (!btn) return;
    audio.play();
    setActiveStep(btn.dataset.stepJump);
    document.getElementById(btn.dataset.stepJump)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  if ('IntersectionObserver' in window) {
    const stepObs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((en) => en.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target?.id) {
          const mapped = visible.target.id === 'calcStep2' ? 'calcExtrasCard' : visible.target.id;
          setActiveStep(mapped);
        }
      },
      { rootMargin: '-25% 0px -45% 0px', threshold: [0.15, 0.5] },
    );
    ['calcStep1', 'calcStep2', 'calcExtrasCard', 'calcStep3'].forEach((id) => {
      const node = document.getElementById(id);
      if (node) stepObs.observe(node);
    });
  }

  el.soundBtn?.addEventListener('click', () => {
    audio.toggle();
    syncSoundLabel();
  });

  initLivingCardVideos();

  // Form control listeners
  form.querySelectorAll('[data-customer-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.play();
      state.customerType = btn.dataset.customerType === 'corporate' ? 'corporate' : 'personal';
      form.querySelectorAll('[data-customer-type]').forEach((b) => {
        const active = b.dataset.customerType === state.customerType;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      if (el.corpFields) el.corpFields.hidden = state.customerType !== 'corporate';
      if (state.customerType === 'corporate' && state.service === 'standart') {
        state.service = 'kurumsal';
        renderServiceChips();
      } else if (state.customerType === 'personal' && state.service === 'kurumsal') {
        state.service = 'standart';
        renderServiceChips();
      }
      const allowedIds = new Set(getExtrasForCustomerType(state.customerType).map((x) => x.id));
      state.extras.forEach((id) => {
        if (!allowedIds.has(id)) state.extras.delete(id);
      });
      renderExtras();
      updateSummary();
    });
  });

  el.serviceChips?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-booking-service]');
    if (!btn) return;
    audio.play();
    state.service = normalizeServiceKey(btn.dataset.bookingService);
    renderServiceChips();
    updateSummary();
  });

  el.presetChips?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    const preset = btn && ROOM_PRESETS.find((p) => p.id === btn.dataset.preset);
    if (!preset) return;
    audio.play();
    state.rooms = preset.rooms;
    state.baths = preset.baths;
    state.sqm = preset.sqm;
    state.villa = preset.villa;
    renderPresets();
    updateSummary();
  });

  const bindCounter = (id, key, delta, min, max) => {
    document.getElementById(id)?.addEventListener('click', () => {
      audio.play();
      state[key] = Math.min(max, Math.max(min, state[key] + delta));
      renderPresets();
      updateSummary();
    });
  };
  bindCounter('roomsMinus', 'rooms', -1, 1, 12);
  bindCounter('roomsPlus', 'rooms', 1, 1, 12);
  bindCounter('bathsMinus', 'baths', -1, 1, 8);
  bindCounter('bathsPlus', 'baths', 1, 1, 8);

  el.sqmRange?.addEventListener('input', (e) => { state.sqm = Number(e.target.value) || 105; updateSummary(); });
  el.chkVilla?.addEventListener('change', (e) => { state.villa = Boolean(e.target.checked); renderPresets(); updateSummary(); });
  el.chkPet?.addEventListener('change', (e) => { state.petCare = Boolean(e.target.checked); });
  el.chkBaby?.addEventListener('change', (e) => { state.babyCare = Boolean(e.target.checked); });

  el.freqGrid?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-freq]');
    if (!btn) return;
    audio.play();
    state.frequency = btn.dataset.freq;
    renderFrequencies();
    updateSummary();
  });

  el.extrasGrid?.addEventListener('click', (e) => {
    const plusBtn = e.target.closest('[data-extra-qty-plus]');
    if (plusBtn) {
      e.stopPropagation();
      audio.play();
      const id = plusBtn.dataset.extraQtyPlus;
      const curQty = Math.max(1, Number(state.extraQuantities[id]) || 1);
      state.extraQuantities[id] = Math.min(12, curQty + 1);
      state.extras.add(id);
      renderExtras();
      updateSummary();
      return;
    }

    const minusBtn = e.target.closest('[data-extra-qty-minus]');
    if (minusBtn) {
      e.stopPropagation();
      audio.play();
      const id = minusBtn.dataset.extraQtyMinus;
      const curQty = Math.max(1, Number(state.extraQuantities[id]) || 1);
      if (curQty > 1) {
        state.extraQuantities[id] = curQty - 1;
      } else {
        state.extras.delete(id);
        state.extraQuantities[id] = 1;
      }
      renderExtras();
      updateSummary();
      return;
    }

    if (e.target.closest('[data-extra-counter]')) return;

    const card = e.target.closest('[data-extra-id]');
    if (!card) return;
    audio.play();
    const id = card.dataset.extraId;
    if (state.extras.has(id)) {
      state.extras.delete(id);
    } else {
      state.extras.add(id);
      if (!state.extraQuantities[id]) state.extraQuantities[id] = 1;
    }
    renderExtras();
    updateSummary();
  });

  el.extrasGrid?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.closest('button')) return;
    const card = e.target.closest('[data-extra-id]');
    if (!card) return;
    e.preventDefault();
    card.click();
  });

  el.scentChips?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-scent]');
    if (!btn) return;
    state.scent = btn.dataset.scent;
    renderScents();
  });

  el.citySelect?.addEventListener('change', (e) => {
    state.city = getCityById(e.target.value).id;
    state.promo = null;
    if (el.promoFeedback) el.promoFeedback.textContent = '';
    renderCitiesAndDistricts();
    renderExtras();
    updateSummary();
    refreshAvailability();
    onCityChange?.(state.city);
  });

  el.districtSelect?.addEventListener('change', (e) => {
    state.district = e.target.value;
    updateSummary();
  });

  if (el.dateInput) {
    el.dateInput.min = formatDateISO(new Date());
    el.dateInput.value = state.date;
    el.dateInput.addEventListener('change', (e) => {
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
      target.setDate(target.getDate() + (day === 6 ? 7 : (6 - day + 7) % 7 || 7));
    } else {
      target.setDate(target.getDate() + (Number(offset) || 1));
    }
    state.date = formatDateISO(target);
    if (el.dateInput) el.dateInput.value = state.date;
    refreshAvailability();
  });

  el.slotGrid?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-slot-time]');
    if (!btn || btn.disabled) return;
    state.time = btn.dataset.slotTime;
    renderSlots();
  });

  el.promoBtn?.addEventListener('click', async () => {
    const dict = getDict();
    const code = String(el.promoInput?.value || '').trim().toUpperCase();
    const q = getCurrentQuote();

    if (!code) {
      state.promo = null;
      if (el.promoFeedback) { el.promoFeedback.textContent = ''; el.promoFeedback.className = 'rx-field-hint'; }
      updateSummary();
      return;
    }

    const resolved = await evaluatePromoCode(code, getActiveCurrency(), getLang(), q.grossTotal - q.frequencyDiscount);
    if (resolved?.valid) {
      state.promo = resolved;
      if (el.promoFeedback) { el.promoFeedback.textContent = `${code} — ${dict.booking.promoApplied}`; el.promoFeedback.className = 'rx-field-hint is-ok'; }
      showToast(`${code} — ${dict.booking.promoApplied}`);
    } else {
      state.promo = null;
      if (el.promoFeedback) { el.promoFeedback.textContent = dict.booking.promoInvalid; el.promoFeedback.className = 'rx-field-hint is-err'; }
    }
    updateSummary();
  });

  // Submission
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isFortressLocked()) return;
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

    [nameEl, phoneEl, addressEl].forEach((n) => n?.classList.remove('is-invalid'));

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
    const serviceTitle = dict.services.items[quote.service]?.title || quote.service;
    const cityObj = getCityById(state.city);
    const companyWebsiteUrl = readHoneypotValue(form);

    const payload = {
      orderCode: generateOrderCode(),
      name: name.slice(0, 120),
      phone: phone.slice(0, 40),
      email: email.slice(0, 120),
      city: cityObj.id,
      district: state.district,
      address: address.slice(0, 300),
      notes: notes.slice(0, 1000),
      customerType: state.customerType,
      companyName: String(document.getElementById('companyName')?.value || '').trim().slice(0, 160),
      taxOffice: String(document.getElementById('taxOffice')?.value || '').trim().slice(0, 100),
      taxNumber: String(document.getElementById('taxNumber')?.value || '').trim().slice(0, 40),
      serviceType: quote.service,
      service: serviceTitle,
      rooms: state.rooms,
      baths: state.baths,
      squareMeters: state.sqm,
      villa: state.villa,
      frequency: state.frequency,
      extras: Array.from(state.extras),
      extraQuantities: { ...state.extraQuantities },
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
      status: dict.concierge.trackStages?.[0] || 'Planlandı',
      createdAt: new Date().toISOString(),
      company_website_url: companyWebsiteUrl,
    };

    if (el.submitBtn) {
      el.submitBtn.disabled = true;
      el.submitBtn.textContent = dict.booking.submittingBtn;
    }

    const remote = await dispatchReservation(payload);
    payload.orderCode = remote.orderCode;

    try {
      const existing = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]');
      localStorage.setItem(ORDERS_KEY, JSON.stringify([payload, ...(Array.isArray(existing) ? existing : [])].slice(0, 30)));
    } catch {
      // Safe ignore
    }

    trackConversion('generate_lead', { city: payload.city, service: payload.serviceType, lang, user: { name, phone } });
    state.lastOrder = payload;
    onOrderSaved?.(payload);

    if (layout) layout.hidden = true;
    if (successCard) {
      successCard.hidden = false;
      const codeEl = document.getElementById('successOrderCode');
      const detailsEl = document.getElementById('successOrderDetails');
      const waLink = document.getElementById('successWaLink');
      const zoneNoteEl = document.getElementById('successZoneNotice');

      if (codeEl) codeEl.textContent = payload.orderCode;
      if (zoneNoteEl) {
        if (remote.zoneStatus === 'blocked_across_gulf') {
          zoneNoteEl.textContent = dict.booking.zoneBlockedNote;
          zoneNoteEl.hidden = false;
        } else if (remote.zoneStatus === 'warning_outer_corridor') {
          zoneNoteEl.textContent = dict.booking.zoneOuterNote;
          zoneNoteEl.hidden = false;
        } else {
          zoneNoteEl.hidden = true;
        }
      }
      if (detailsEl) {
        detailsEl.innerHTML = `
          <div><span>${escapeHTML(dict.booking.serviceLabel)}</span><strong>${escapeHTML(serviceTitle)}</strong></div>
          <div><span>${escapeHTML(dict.booking.cityLabel)}</span><strong>${escapeHTML(cityObj.name[lang] || cityObj.name.tr)} · ${escapeHTML(state.district)}</strong></div>
          <div><span>${escapeHTML(dict.booking.dateLabel)}</span><strong>${escapeHTML(state.date)} · ${escapeHTML(state.time)}</strong></div>
          <div><span>${escapeHTML(dict.booking.summaryTotal)}</span><strong class="rx-calc-gold">${escapeHTML(payload.priceFormatted)}</strong></div>
        `;
      }
      if (waLink) {
        const waMsg = `RELAXAX #${payload.orderCode}\n${serviceTitle}\n${cityObj.name[lang] || cityObj.name.tr} / ${state.district}\n${state.date} ${state.time}\n${payload.priceFormatted}`;
        waLink.href = buildWhatsAppUrl(waMsg);
      }
      successCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    if (el.submitBtn) {
      el.submitBtn.disabled = false;
      el.submitBtn.textContent = dict.booking.submitBtn;
    }
  });

  // Confirmation card actions
  document.getElementById('copyOrderCodeBtn')?.addEventListener('click', async () => {
    if (!state.lastOrder) return;
    if (await copyToClipboard(state.lastOrder.orderCode)) {
      showToast(`${state.lastOrder.orderCode} ${getDict().booking.copiedToast}`);
    }
  });

  document.getElementById('successCalBtn')?.addEventListener('click', () => {
    if (!state.lastOrder) return;
    const o = state.lastOrder;
    downloadOrderIcs({
      code: o.orderCode,
      serviceTitle: o.service,
      city: o.city,
      district: o.district,
      address: o.address,
      dateStr: o.date,
      timeStr: o.time,
      durationHours: o.durationHours,
    });
  });

  document.getElementById('successTrackBtn')?.addEventListener('click', () => {
    if (state.lastOrder) onTrackOrder?.(state.lastOrder.orderCode);
  });

  document.getElementById('successNewBtn')?.addEventListener('click', () => {
    if (successCard) successCard.hidden = true;
    if (layout) layout.hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function renderAll() {
    syncSoundLabel();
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
    getCityId: () => state.city,
    applyPromoCode(code) {
      if (el.promoInput) el.promoInput.value = code;
      el.promoBtn?.click();
      document.getElementById('hesapla')?.scrollIntoView({ behavior: 'smooth' });
    },
    selectService(svcId) {
      state.service = normalizeServiceKey(svcId);
      renderServiceChips();
      updateSummary();
      document.getElementById('hesapla')?.scrollIntoView({ behavior: 'smooth' });
    },
    selectFrequency(freqId) {
      if (!FREQUENCIES[freqId]) return;
      state.frequency = freqId;
      renderFrequencies();
      updateSummary();
      document.getElementById('hesapla')?.scrollIntoView({ behavior: 'smooth' });
    },
    selectCity(cityId, { scroll = true, silent = false } = {}) {
      const cityObj = getCityById(cityId);
      state.city = cityObj.id;
      state.district = cityObj.districts[0];
      state.promo = null;
      audio.play();
      renderCitiesAndDistricts();
      renderExtras();
      updateSummary();
      refreshAvailability();
      onCityChange?.(state.city);
      if (!silent) showToast(`${cityObj.name[getLang()] || cityObj.name.tr} ${getDict().booking.citySelectedSuffix}`);
      if (scroll) document.getElementById('hesapla')?.scrollIntoView({ behavior: 'smooth' });
    },
    prefillUser(user) {
      if (!user) return;
      const fillIfEmpty = (id, val) => { const n = document.getElementById(id); if (n && !n.value && val) n.value = val; };
      fillIfEmpty('custName', user.name);
      fillIfEmpty('custPhone', user.phone);
      fillIfEmpty('custEmail', user.email);
    },
  };
}
