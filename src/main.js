// ============================================================================
// RELAXAX — Clean Application Entry Point
// ============================================================================

import { SERVICES, formatMoney } from './js/data/pricing.js';
import { CITIES, COMPANY, formatCityEta } from './js/data/cities.js';
import { TRANSLATIONS, getDict } from './js/data/translations.js';
import { initAttribution, trackConversion } from './js/tracking.js';
import { escapeHTML, showToast, openModal, closeModal, initUiShell } from './js/modules/ui.js';
import { initWalkthrough } from './js/modules/walkthrough.js';
import { initConcierge } from './js/modules/concierge.js';
import { initBooking } from './js/modules/booking.js';
import { initAuth } from './js/modules/auth.js';
import { initVoiceAssistant } from './js/modules/voice.js';

const LANG_KEY = 'relaxax_language';

function resolveInitialLang() {
  const params = new URLSearchParams(window.location.search);
  const queryLang = (params.get('lang') || '').toLowerCase();
  if (TRANSLATIONS[queryLang]) return queryLang;

  try {
    const saved = (localStorage.getItem(LANG_KEY) || '').toLowerCase();
    if (TRANSLATIONS[saved]) return saved;
  } catch {
    // ignore
  }

  const navLang = (navigator.language || 'tr').slice(0, 2).toLowerCase();
  return TRANSLATIONS[navLang] ? navLang : 'tr';
}

function resolvePath(obj, dotPath) {
  return dotPath.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function bootstrap() {
  let currentLang = resolveInitialLang();
  let activeCountryTab = currentLang === 'pl' ? 'PL' : 'TR';

  const getLang = () => currentLang;
  const getCurrentDict = () => getDict(currentLang);

  // Sync canonical & meta tags cleanly
  function syncMeta() {
    const dict = getCurrentDict();
    document.documentElement.lang = currentLang;
    document.title = dict.metaTitle;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', dict.metaDesc);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.setAttribute(
        'href',
        currentLang === 'tr' ? `${COMPANY.domain}/` : `${COMPANY.domain}/?lang=${currentLang}`,
      );
    }
  }

  // Render static data-t and placeholder data-t-ph elements
  function applyStaticTranslations() {
    const dict = getCurrentDict();
    document.querySelectorAll('[data-t]').forEach((el) => {
      const val = resolvePath(dict, el.dataset.t);
      if (typeof val === 'string') {
        el.textContent = val;
      }
    });
    document.querySelectorAll('[data-t-ph]').forEach((el) => {
      const val = resolvePath(dict, el.dataset.tPh);
      if (typeof val === 'string') {
        el.placeholder = val;
      }
    });
  }

  // Render Manifesto
  function renderManifesto() {
    const grid = document.getElementById('manifestoGrid');
    if (!grid) return;
    const dict = getCurrentDict();
    grid.innerHTML = dict.manifesto.items
      .map(
        (item) => `
        <article class="rx-manifesto__item">
          <span class="rx-manifesto__num">${escapeHTML(item.num)}</span>
          <h3 class="rx-manifesto__title">${escapeHTML(item.title)}</h3>
          <p class="rx-muted">${escapeHTML(item.desc)}</p>
        </article>`,
      )
      .join('');
  }

  // Render 6 Editorial Services Cards
  function renderServices() {
    const grid = document.getElementById('servicesGrid');
    if (!grid) return;
    const dict = getCurrentDict();
    const cur = bookingCtrl.getActiveCurrency ? bookingCtrl.getActiveCurrency() : currentLang === 'pl' ? 'PLN' : 'TRY';

    grid.innerHTML = Object.values(SERVICES)
      .map((svc) => {
        const copy = dict.services.items[svc.id];
        const tags = svc.tags[currentLang] || svc.tags.tr;
        const startPrice = formatMoney(svc.base[cur], cur);
        return `
          <article class="rx-svc-card">
            <div class="rx-svc-card__media">
              <img src="${svc.image}" alt="${escapeHTML(copy.title)}" loading="lazy" />
              <span class="rx-svc-card__price rx-tabular">${escapeHTML(dict.services.fromLabel)} ${escapeHTML(startPrice)}</span>
            </div>
            <div class="rx-svc-card__body">
              <div class="rx-svc-card__top">
                <span class="rx-svc-card__num">${svc.index}</span>
                <h3 class="rx-svc-card__title">${escapeHTML(copy.title)}</h3>
              </div>
              <p class="rx-muted">${escapeHTML(copy.desc)}</p>
              <div class="rx-svc-card__tags">
                ${tags.map((t) => `<span class="rx-pill">${escapeHTML(t)}</span>`).join('')}
              </div>
              <button type="button" class="rx-svc-card__cta" data-pick-service="${svc.id}">
                <span>${escapeHTML(dict.services.ctaCard)}</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </article>`;
      })
      .join('');
  }

  // Render 3-Tier Editorial Packages
  function renderPackages() {
    const grid = document.getElementById('packagesGrid');
    if (!grid) return;
    const dict = getCurrentDict();
    grid.innerHTML = dict.packages.items
      .map(
        (plan) => `
        <article class="rx-plan${plan.recommended ? ' rx-plan--rec' : ''}">
          <div class="rx-plan__head">
            <span class="rx-mono rx-text-dim">${escapeHTML(plan.index)}</span>
            <span class="rx-badge ${plan.recommended ? 'rx-badge--gold' : 'rx-badge--sage'}">
              ${escapeHTML(plan.recommended ? dict.packages.recBadge : plan.discount)}
            </span>
          </div>
          <h3 class="rx-plan__name">${escapeHTML(plan.name)}</h3>
          <p class="rx-muted">${escapeHTML(plan.desc)}</p>
          <ul class="rx-plan__list">
            ${plan.features.map((f) => `<li>${escapeHTML(f)}</li>`).join('')}
          </ul>
          <button type="button" class="rx-btn ${plan.recommended ? 'rx-btn--solid' : 'rx-btn--line'} rx-btn--full" data-pick-freq="${plan.freq}">
            ${escapeHTML(plan.cta)}
          </button>
        </article>`,
      )
      .join('');
  }

  // Render Active Cities
  function renderCities() {
    const grid = document.getElementById('citiesGrid');
    if (!grid) return;
    const dict = getCurrentDict();
    const list = CITIES.filter((c) => c.country === activeCountryTab);
    grid.innerHTML = list
      .map(
        (city) => `
        <article class="rx-city-card">
          <div class="rx-city-card__img">
            <img src="${city.image}" alt="${escapeHTML(city.name[currentLang] || city.name.tr)}" loading="lazy" />
          </div>
          <div class="rx-city-card__body">
            <div>
              <h3 class="rx-city-card__name">${escapeHTML(city.name[currentLang] || city.name.tr)}</h3>
              <span class="rx-city-card__meta">${escapeHTML(city.region[currentLang] || city.region.tr)} · ${escapeHTML(formatCityEta(city, currentLang))}</span>
            </div>
            <button type="button" class="rx-btn rx-btn--line rx-btn--xs" data-pick-city="${city.id}">
              ${escapeHTML(dict.cities.selectCityBtn)}
            </button>
          </div>
        </article>`,
      )
      .join('');
  }

  // Render FAQ Accordion
  function renderFaq() {
    const list = document.getElementById('faqList');
    if (!list) return;
    const dict = getCurrentDict();
    list.innerHTML = dict.faq.items
      .map(
        (item, idx) => `
        <details class="rx-faq-item"${idx === 0 ? ' open' : ''}>
          <summary>${escapeHTML(item.q)}</summary>
          <p>${escapeHTML(item.a)}</p>
        </details>`,
      )
      .join('');
  }

  // Initialize Core Modules
  let uiCtrl;
  let walkthroughCtrl;
  let conciergeCtrl;
  let bookingCtrl = {};
  let authCtrl;
  let voiceCtrl;

  function syncCountryTabsUi() {
    document.querySelectorAll('[data-country-tab]').forEach((b) => {
      const active = b.dataset.countryTab === activeCountryTab;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
  }

  function applyLanguage(nextLang) {
    if (!TRANSLATIONS[nextLang]) return;
    currentLang = nextLang;
    try {
      localStorage.setItem(LANG_KEY, currentLang);
    } catch {
      // ignore
    }
    syncMeta();
    applyStaticTranslations();
    syncCountryTabsUi();
    renderManifesto();
    renderServices();
    renderPackages();
    renderCities();
    renderFaq();
    uiCtrl?.syncLangUi();
    walkthroughCtrl?.renderCopy();
    conciergeCtrl?.renderAll();
    bookingCtrl?.renderAll?.();
    authCtrl?.renderProfile();
    voiceCtrl?.syncCopy?.();
  }

  uiCtrl = initUiShell({
    getLang,
    getDict: getCurrentDict,
    onLanguageChange: (lang) => {
      if (lang === 'pl') {
        activeCountryTab = 'PL';
        bookingCtrl?.selectCity?.('Warszawa', { scroll: false, silent: true });
      } else if (lang === 'tr' && bookingCtrl?.getCityId?.() === 'Warszawa') {
        activeCountryTab = 'TR';
        bookingCtrl?.selectCity?.('Istanbul', { scroll: false, silent: true });
      }
      applyLanguage(lang);
    },
  });

  walkthroughCtrl = initWalkthrough({ getDict: getCurrentDict });
  conciergeCtrl = initConcierge({ getDict: getCurrentDict, getLang });

  bookingCtrl = initBooking({
    getDict: getCurrentDict,
    getLang,
    onTrackOrder: (code) => conciergeCtrl.trackOrderCode(code),
    onOrderSaved: () => authCtrl?.renderProfile(),
  });

  authCtrl = initAuth({
    getDict: getCurrentDict,
    onUserChange: (user) => bookingCtrl.prefillUser(user),
    onSelectAddress: (addr) => {
      const addrEl = document.getElementById('custAddress');
      if (addrEl) addrEl.value = addr;
      closeModal('authModal');
      document.getElementById('hesapla')?.scrollIntoView({ behavior: 'smooth' });
    },
    onTrackOrder: (code) => {
      closeModal('authModal');
      conciergeCtrl.trackOrderCode(code);
    },
  });

  voiceCtrl = initVoiceAssistant({
    getLang,
    onApplyPromo: (code) => bookingCtrl.applyPromoCode?.(code),
  });

  // Wire delegated interactive picks
  document.getElementById('servicesGrid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pick-service]');
    if (btn) bookingCtrl.selectService(btn.dataset.pickService);
  });

  document.getElementById('packagesGrid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pick-freq]');
    if (btn) bookingCtrl.selectFrequency(btn.dataset.pickFreq);
  });

  document.querySelectorAll('[data-country-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCountryTab = btn.dataset.countryTab === 'PL' ? 'PL' : 'TR';
      document.querySelectorAll('[data-country-tab]').forEach((b) => {
        const active = b.dataset.countryTab === activeCountryTab;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderCities();
    });
  });

  document.getElementById('citiesGrid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pick-city]');
    if (btn) {
      bookingCtrl.selectCity(btn.dataset.pickCity);
      renderServices(); // Refresh currency displayed on service cards
    }
  });

  // VIP / Corporate Modal Form -> Real POST /api/contact with non-empty message
  document.getElementById('openVipModalBtn')?.addEventListener('click', () => {
    openModal('vipModal');
  });

  document.getElementById('vipForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = String(document.getElementById('vipName')?.value || '').trim();
    const phone = String(document.getElementById('vipPhone')?.value || '').trim();
    const city = String(document.getElementById('vipCity')?.value || 'İstanbul').trim();
    const notes = String(document.getElementById('vipNotes')?.value || '').trim();

    if (name.length < 2 || phone.replace(/\D/g, '').length < 9) {
      showToast('Lütfen ad/firma ve geçerli telefon bilgisi girin.', 'error');
      return;
    }

    const submit = document.getElementById('vipSubmitBtn');
    if (submit) submit.disabled = true;

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          city,
          subject: 'VIP & Kurumsal Teklif Talebi',
          message: notes || `VIP & Kurumsal teklif talebi (${city})`,
          type: 'vip_concierge',
        }),
      });
      if (!res.ok) throw new Error('contact_failed');
      showToast('VIP teklif talebiniz alındı. Concierge ekibimiz en kısa sürede arayacaktır.');
      e.target.reset();
      closeModal('vipModal');
    } catch {
      showToast('Talep iletilirken hata oluştu. WhatsApp hattımızdan hemen ulaşabilirsiniz.', 'error');
    } finally {
      if (submit) submit.disabled = false;
    }
  });

  // Handle URL deep links (?city=..., ?panel=login|register, ?action=booking)
  const params = new URLSearchParams(window.location.search);
  if (params.get('city')) {
    bookingCtrl.selectCity(params.get('city'));
  }
  const panelParam = (params.get('panel') || params.get('auth') || '').toLowerCase();
  if (panelParam === 'login' || panelParam === 'register' || panelParam === 'profile') {
    authCtrl.open(panelParam);
  } else if (params.get('action') === 'booking') {
    document.getElementById('hesapla')?.scrollIntoView({ behavior: 'smooth' });
  }

  // Initial render pass
  applyLanguage(currentLang);

  // First-party attribution & conversion beacon
  initAttribution();
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (href.startsWith('https://wa.me/')) {
      trackConversion('contact_whatsapp', { lang: currentLang });
    } else if (href.startsWith('tel:')) {
      trackConversion('contact_phone', { lang: currentLang });
    } else if (href.startsWith('mailto:')) {
      trackConversion('contact_email', { lang: currentLang });
    }
  });

  // Service Worker registration
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
