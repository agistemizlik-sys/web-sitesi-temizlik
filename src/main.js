import {
  initFortress,
  getClientIntegrityHeaders,
  readHoneypotValue,
  isFortressLocked,
} from './js/security/fortress.js';
import { SERVICES, formatMoney } from './js/data/pricing.js';
import { COUNTRIES, CITIES, COMPANY, getCityById, formatCityEta } from './js/data/cities.js';
import { TRANSLATIONS, getDict } from './js/data/translations.js';
import { initAttribution, trackConversion } from './js/tracking.js';
import { escapeHTML, showToast, openModal, closeModal, initUiShell } from './js/modules/ui.js';
import { initWalkthrough } from './js/modules/walkthrough.js';
import { initConcierge } from './js/modules/concierge.js';
import { initBooking } from './js/modules/booking.js';

const LANG_KEY = 'relaxax_language';
const BOTTOM_BAR_LABELS = {
  tr: { explore: 'Keşfet', track: 'Canlı Takip', book: 'Satın Alım' },
  en: { explore: 'Explore', track: 'Live Track', book: 'Book Now' },
  pl: { explore: 'Odkryj', track: 'Śledź', book: 'Zamów' },
  de: { explore: 'Entdecken', track: 'Live-Status', book: 'Buchen' },
};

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
  initFortress();
  if (isFortressLocked()) return;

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
              ${
                svc.video
                  ? `<video class="rx-svc-card__video" src="${svc.video}" poster="${svc.image}" autoplay muted loop playsinline preload="metadata" aria-hidden="true"></video>`
                  : ''
              }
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

    grid.querySelectorAll('.rx-svc-card__video').forEach((v) => {
      v.muted = true;
      v.defaultMuted = true;
      v.play?.().catch(() => {});
    });
  }

  // Render 3-Tier Editorial Packages (with archived luxury visual headers)
  function renderPackages() {
    const grid = document.getElementById('packagesGrid');
    if (!grid) return;
    const dict = getCurrentDict();
    const planVisuals = [
      '/images/card_standart_bg.webp',
      '/videos/journey_hd/f_001.webp',
      '/images/card_kurumsal_bg.webp',
    ];
    grid.innerHTML = dict.packages.items
      .map(
        (plan, idx) => `
        <article class="rx-plan${plan.recommended ? ' rx-plan--rec' : ''}">
          <div class="rx-plan__media">
            <img src="${planVisuals[idx] || planVisuals[0]}" alt="${escapeHTML(plan.name)}" loading="lazy" />
            <span class="rx-badge rx-plan__media-badge ${plan.recommended ? 'rx-badge--gold' : 'rx-badge--sage'}">
              ${escapeHTML(plan.recommended ? dict.packages.recBadge : plan.discount)}
            </span>
          </div>
          <div class="rx-plan__body">
            <div class="rx-plan__head">
              <span class="rx-mono rx-text-dim">${escapeHTML(plan.index)}</span>
              <span class="rx-badge rx-badge--sage">${escapeHTML(plan.discount)}</span>
            </div>
            <h3 class="rx-plan__name">${escapeHTML(plan.name)}</h3>
            <p class="rx-muted">${escapeHTML(plan.desc)}</p>
            <ul class="rx-plan__list">
              ${plan.features.map((f) => `<li>${escapeHTML(f)}</li>`).join('')}
            </ul>
            <button type="button" class="rx-btn ${plan.recommended ? 'rx-btn--solid' : 'rx-btn--line'} rx-btn--full" data-pick-freq="${plan.freq}">
              ${escapeHTML(plan.cta)}
            </button>
          </div>
        </article>`,
      )
      .join('');
  }

  // Render 3-Country Selector Cards inside Reservation (TR Active, PL Active, DE Inactive)
  function renderCountries() {
    const grid = document.getElementById('countryCardsGrid');
    if (!grid) return;
    const countryMeta = {
      TR: { bg: '/images/izmir_landmark.webp', flag: '/images/country_tr.webp' },
      PL: { bg: '/images/warszawa_landmark.webp', flag: '/images/country_pl.webp' },
      DE: { bg: '/images/banner_germany_soon.webp', flag: null },
    };
    grid.innerHTML = COUNTRIES.map((country) => {
      const isSelected = country.active && country.id === activeCountryTab;
      const name = country.name[currentLang] || country.name.tr;
      const hint = country.citiesHint[currentLang] || country.citiesHint.tr;
      const status = country.status[currentLang] || country.status.tr;
      const media = countryMeta[country.id] || countryMeta.DE;
      return `
        <button
          type="button"
          class="rx-calc-country-card${isSelected ? ' is-active' : ''}${country.active ? '' : ' is-inactive'}"
          role="tab"
          aria-selected="${isSelected}"
          ${country.active ? `data-country-tab="${country.id}"` : 'disabled aria-disabled="true"'}
        >
          <div class="rx-calc-country-card__media">
            <img src="${media.bg}" alt="${escapeHTML(name)}" loading="lazy" />
            ${
              media.flag
                ? `<span class="rx-calc-country-card__flag"><img src="${media.flag}" alt="${escapeHTML(country.code)}" loading="lazy" /></span>`
                : ''
            }
          </div>
          <div class="rx-calc-country-card__body">
            <div class="rx-calc-country-card__top">
              <span class="rx-calc-country-card__code">${escapeHTML(country.code)}</span>
              <span class="rx-calc-country-card__status${country.active ? ' is-live' : ''}">
                ${country.active ? '' : '🔒 '}${escapeHTML(status)}
              </span>
            </div>
            <strong class="rx-calc-country-card__name">${escapeHTML(name)}</strong>
            <span class="rx-calc-country-card__hint">${escapeHTML(hint)}</span>
          </div>
        </button>`;
    }).join('');
  }

  // Render Active Cities inside Reservation
  function renderCities() {
    const grid = document.getElementById('citiesGrid');
    const selectedCityId = bookingCtrl?.getCityId?.() || (activeCountryTab === 'PL' ? 'Warszawa' : 'Izmir');
    const selectedCityObj = getCityById(selectedCityId);
    const locBadge = document.getElementById('calcLocationBadge');
    if (locBadge) {
      const locale = currentLang === 'tr' ? 'tr-TR' : undefined;
      const cityLabel = (selectedCityObj.name[currentLang] || selectedCityObj.name.tr).toLocaleUpperCase(locale);
      locBadge.textContent = `${selectedCityObj.country} · ${cityLabel}`;
    }
    if (!grid) return;
    const dict = getCurrentDict();
    const list = CITIES.filter((c) => c.country === activeCountryTab);
    grid.classList.toggle('rx-calc-cities-grid--two', list.length === 2);
    grid.innerHTML = list
      .map((city) => {
        const isSelected = city.id === selectedCityId;
        const cityName = city.name[currentLang] || city.name.tr;
        const cityRegion = city.region[currentLang] || city.region.tr;
        const ctaLabel = isSelected ? `✓ ${dict.cities.activeLabel}` : dict.cities.selectCityBtn;
        return `
        <button
          type="button"
          class="rx-calc-city-card${isSelected ? ' is-active' : ''}"
          role="radio"
          aria-checked="${isSelected}"
          data-pick-city="${city.id}"
        >
          <div class="rx-calc-city-card__img">
            <img src="${city.image}" alt="${escapeHTML(cityName)}" loading="lazy" />
            <span class="rx-calc-city-card__eta">${escapeHTML(formatCityEta(city, currentLang))}</span>
            ${isSelected ? '<span class="rx-calc-city-card__check" aria-hidden="true">✓</span>' : ''}
          </div>
          <div class="rx-calc-city-card__body">
            <div class="rx-calc-city-card__info">
              <strong class="rx-calc-city-card__name">${escapeHTML(cityName)}</strong>
              <span class="rx-calc-city-card__meta">${escapeHTML(cityRegion)}</span>
            </div>
            <span class="rx-calc-city-card__pill${isSelected ? ' is-active' : ''}">${escapeHTML(ctaLabel)}</span>
          </div>
        </button>`;
      })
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

  function syncCountryTabsUi() {
    renderCountries();
  }

  function syncBottomBarLabels() {
    const labels = BOTTOM_BAR_LABELS[currentLang] || BOTTOM_BAR_LABELS.tr;
    const exploreEl = document.getElementById('bottomTabExploreLabel');
    const trackEl = document.getElementById('bottomTabTrackLabel');
    const bookEl = document.getElementById('bottomTabBookLabel');
    if (exploreEl) exploreEl.textContent = labels.explore;
    if (trackEl) trackEl.textContent = labels.track;
    if (bookEl) bookEl.textContent = labels.book;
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
    syncBottomBarLabels();
    syncCountryTabsUi();
    renderServices();
    renderPackages();
    renderCities();
    renderFaq();
    uiCtrl?.syncLangUi();
    walkthroughCtrl?.renderCopy();
    conciergeCtrl?.renderAll();
    bookingCtrl?.renderAll?.();
  }

  uiCtrl = initUiShell({
    getLang,
    getDict: getCurrentDict,
    onLanguageChange: (lang) => {
      const currentCity = bookingCtrl?.getCityId?.();
      if (lang === 'pl') {
        activeCountryTab = 'PL';
        if (currentCity !== 'Warszawa' && currentCity !== 'Krakow') {
          bookingCtrl?.selectCity?.('Warszawa', { scroll: false, silent: true });
        }
      } else if (lang !== 'pl' && (currentCity === 'Warszawa' || currentCity === 'Krakow')) {
        activeCountryTab = 'TR';
        bookingCtrl?.selectCity?.('Izmir', { scroll: false, silent: true });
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
    onCityChange: (cityId) => {
      const cityObj = getCityById(cityId);
      activeCountryTab = cityObj.country === 'PL' ? 'PL' : 'TR';
      renderCountries();
      renderCities();
      renderServices();
    },
  });

  // Sync initial country tab with any restored booking draft city
  activeCountryTab = getCityById(bookingCtrl.getCityId?.()).country === 'PL' ? 'PL' : 'TR';

  // Wire delegated interactive picks
  document.getElementById('servicesGrid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pick-service]');
    if (btn) bookingCtrl.selectService(btn.dataset.pickService);
  });

  document.getElementById('packagesGrid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pick-freq]');
    if (btn) bookingCtrl.selectFrequency(btn.dataset.pickFreq);
  });

  document.getElementById('countryCardsGrid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-country-tab]');
    if (!btn) return;
    activeCountryTab = btn.dataset.countryTab === 'PL' ? 'PL' : 'TR';
    const nextDefaultCity = activeCountryTab === 'PL' ? 'Warszawa' : 'Izmir';
    bookingCtrl?.selectCity?.(nextDefaultCity, { scroll: false, silent: true });
    renderCountries();
    renderCities();
    renderServices();
  });

  document.getElementById('citiesGrid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pick-city]');
    if (btn) {
      bookingCtrl.selectCity(btn.dataset.pickCity, { scroll: false });
      renderCities();
      renderServices(); // Refresh currency displayed on service cards
    }
  });

  // VIP / Corporate Modal Form -> Real POST /api/contact with non-empty message
  document.getElementById('openVipModalBtn')?.addEventListener('click', () => {
    openModal('vipModal');
  });

  document.getElementById('vipForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isFortressLocked()) return;
    const name = String(document.getElementById('vipName')?.value || '').trim().slice(0, 120);
    const phone = String(document.getElementById('vipPhone')?.value || '').trim().slice(0, 40);
    const city = String(document.getElementById('vipCity')?.value || 'İstanbul').trim().slice(0, 60);
    const notes = String(document.getElementById('vipNotes')?.value || '').trim().slice(0, 1000);
    const companyWebsiteUrl = readHoneypotValue(e.target);

    if (name.length < 2 || phone.replace(/\D/g, '').length < 9) {
      showToast('Lütfen ad/firma ve geçerli telefon bilgisi girin.', 'error');
      return;
    }

    const submit = document.getElementById('vipSubmitBtn');
    if (submit) submit.disabled = true;

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: getClientIntegrityHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          name,
          phone,
          city,
          subject: 'VIP & Kurumsal Teklif Talebi',
          message: notes || `VIP & Kurumsal teklif talebi (${city})`,
          type: 'vip_concierge',
          company_website_url: companyWebsiteUrl,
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

  // Wire 3-Tab Fixed Bottom Navigation Bar (Keşfet · Canlı Takip · Satın Alım)
  const bottomBar = document.getElementById('siteBottomBar');
  if (bottomBar) {
    const bottomTabs = Array.from(bottomBar.querySelectorAll('[data-bottom-tab]'));
    const calcSec = document.getElementById('hesapla');
    const trackSec = document.getElementById('canli-akis');
    const footerEl = document.querySelector('footer.rx-ftr');

    const setActiveBottomTab = (tabId) => {
      bottomTabs.forEach((btn) => {
        const active = btn.dataset.bottomTab === tabId;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
    };

    bottomBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bottom-tab]');
      if (!btn) return;
      const tabId = btn.dataset.bottomTab;
      setActiveBottomTab(tabId);
      if (tabId === 'explore') {
        const servicesSec = document.getElementById('hizmetler');
        const servicesRect = servicesSec?.getBoundingClientRect();
        const alreadyNearServices = servicesRect && Math.abs(servicesRect.top) < 160;
        const target = alreadyNearServices ? document.getElementById('ev-turu') : servicesSec || document.getElementById('ev-turu');
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        const targetId = btn.dataset.scrollTarget;
        if (targetId) {
          document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });

    let bottomTick = false;
    const syncBottomBarScroll = () => {
      bottomTick = false;
      const vh = window.innerHeight || 800;
      const mid = vh * 0.48;
      const calcRect = calcSec?.getBoundingClientRect();
      const trackRect = trackSec?.getBoundingClientRect();
      const ftrRect = footerEl?.getBoundingClientRect();

      const inCalc = Boolean(calcRect && calcRect.top <= mid && calcRect.bottom >= vh * 0.2);
      const inTrack = Boolean(trackRect && trackRect.top <= mid && trackRect.bottom >= vh * 0.2);
      setActiveBottomTab(inCalc ? 'book' : inTrack ? 'track' : 'explore');

      const overCalcDark = Boolean(calcRect && calcRect.top <= vh - 24 && calcRect.bottom >= vh - 86);
      const overFooterDark = Boolean(ftrRect && ftrRect.top <= vh - 24);
      bottomBar.classList.toggle('is-dark', overCalcDark || overFooterDark);
    };

    const scheduleBottomSync = () => {
      if (!bottomTick) {
        bottomTick = true;
        window.requestAnimationFrame(syncBottomBarScroll);
      }
    };

    window.addEventListener('scroll', scheduleBottomSync, { passive: true });
    window.addEventListener('resize', scheduleBottomSync, { passive: true });
    syncBottomBarScroll();
  }

  // Handle URL deep links (?city=..., ?action=booking)
  const params = new URLSearchParams(window.location.search);
  if (params.get('city')) {
    bookingCtrl.selectCity(params.get('city'));
  }
  if (params.get('action') === 'booking') {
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

  // Service Worker registration (production only to avoid dev cache collisions)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

if (!isFortressLocked()) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
}
