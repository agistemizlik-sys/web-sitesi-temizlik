const HASH_SEED = 0x811c9dc5;
const HASH_PRIME = 0x01000193;
const HASH_PREFIX = 'rlx#2026:';

const EXACT_ALLOWED_HOSTS = new Set([
  0x165859ae,
  0x5f9fbb83,
  0x83ac41af,
  0x03e263cb,
  0x965c6577,
]);

const LOCAL_HOST_HASHES = new Set([0x03e263cb, 0x965c6577]);
const PAGES_APEX_HASH = 0x83ac41af;

const CLIENT_VERSION = 'web-v2';
const HEADER_CLIENT = 'X-RLX-Client';
const HEADER_TS = 'X-RLX-TS';
const HONEYPOT_FIELD = 'company_website_url';
const BOT_UA_PATTERN =
  'HeadlessChrome|PhantomJS|SlimerJS|Playwright|Puppeteer|Selenium|Nightmare|Crawl4AI|Firecrawl|HTTrack|Scrapy';

let fortressArmed = false;
let lockedErrorCode = null;

function fnv1a32(input) {
  let h = HASH_SEED;
  const s = HASH_PREFIX + String(input || '').toLowerCase();
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, HASH_PRIME) >>> 0;
  }
  return h >>> 0;
}

function getNormalizedHost() {
  try {
    return String(window.location.hostname || '')
      .trim()
      .toLowerCase()
      .replace(/\.$/, '');
  } catch {
    return '';
  }
}

function isLocalHost(host) {
  return LOCAL_HOST_HASHES.has(fnv1a32(host));
}

function isAuthorizedOrigin(host) {
  let proto = '';
  try {
    proto = String(window.location.protocol || '').toLowerCase();
  } catch {
    return false;
  }
  if (proto !== 'https:' && proto !== 'http:') return false;
  if (!host) return false;

  if (EXACT_ALLOWED_HOSTS.has(fnv1a32(host))) return true;

  const labels = host.split('.');
  if (labels.length >= 4) {
    const apex = labels.slice(-3).join('.');
    const subLabels = labels.slice(0, -3);
    const validSubs = subLabels.every((lbl) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(lbl));
    if (validSubs && fnv1a32(apex) === PAGES_APEX_HASH) {
      return true;
    }
  }
  return false;
}

function hasOfflineCloneMarkers() {
  try {
    const docEl = document.documentElement;
    if (!docEl) return false;
    if (docEl.hasAttribute('data-single-file') || docEl.hasAttribute('data-savepage-url')) return true;
    if (document.querySelector('meta[name="savepage-url"], meta[name="generator"][content*="HTTrack" i]')) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function isFramedContext() {
  try {
    return window.top !== window.self || window.parent !== window.self;
  } catch {
    return true;
  }
}

function hasAutomationSignature() {
  try {
    const ua = String(navigator.userAgent || '');
    if (new RegExp(BOT_UA_PATTERN, 'i').test(ua)) {
      return true;
    }

    const globalTraps = [
      '__playwright',
      '__pw_manual',
      '__PW_inspect',
      '__puppeteer',
      'callPhantom',
      '_phantom',
      '__nightmare',
      'domAutomation',
      'domAutomationController',
      '_selenium',
      '__webdriver_evaluate',
      '__driver_evaluate',
      '__selenium_unwrapped',
    ];
    for (let i = 0; i < globalTraps.length; i += 1) {
      const k = globalTraps[i];
      if (k in window && window[k] !== undefined && window[k] !== null && window[k] !== false) {
        return true;
      }
    }

    if (navigator.webdriver === true) {
      const noPlugins = !navigator.plugins || navigator.plugins.length === 0;
      const noLangs = !navigator.languages || navigator.languages.length === 0;
      const zeroChromeBox = window.outerWidth === 0 && window.outerHeight === 0;
      if (noPlugins || noLangs || zeroChromeBox) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

function escapeText(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLockdownDom(code, headline, subtitle) {
  try {
    document.documentElement.setAttribute('data-rlx-lock', code);
    document.body?.classList.remove('rx-lock', 'rx-in-hero');

    document.querySelectorAll('video').forEach((v) => {
      try {
        v.pause();
        v.removeAttribute('src');
        v.load();
      } catch {
        // ignore
      }
    });

    ['introVideoModal', 'mobileDrawer', 'vipModal', 'legalModal', 'liveSupportFab', 'siteBottomBar'].forEach((id) => {
      const node = document.getElementById(id);
      if (node) node.hidden = true;
    });

    const lockMarkup = `
      <section class="rx-sec rx-calc-dark" id="rlxSecurityLockScreen" data-rlx-error="${escapeText(code)}" role="alert" aria-live="assertive">
        <div class="rx-wrap">
          <div class="rx-calc-head">
            <span class="rx-calc-pill">RELAXAX · SECURITY FORTRESS</span>
            <h1 class="rx-calc-title">${escapeText(headline)}</h1>
            <p class="rx-calc-sub">${escapeText(subtitle)}</p>
            <p class="rx-mono rx-calc-gold">${escapeText(code)}</p>
            <a href="https://relaxax.com/" class="rx-btn rx-btn--gold" rel="noopener noreferrer">RELAXAX.COM</a>
          </div>
        </div>
      </section>
    `;

    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.innerHTML = lockMarkup;
    } else if (document.body) {
      document.body.innerHTML = `<main id="main-content">${lockMarkup}</main>`;
    }

    document.querySelectorAll('form, input, select, textarea, button').forEach((ctrl) => {
      if (ctrl.tagName === 'FORM') {
        ctrl.setAttribute('data-rlx-disabled', '1');
      } else {
        ctrl.disabled = true;
        ctrl.setAttribute('aria-disabled', 'true');
      }
    });
  } catch {
    // Ensure fatal throw still happens even if DOM is unavailable
  }
}

function engageLockdown(code, headline, subtitle) {
  lockedErrorCode = code;
  try {
    Object.defineProperty(window, '__RLX_FORTRESS_LOCKED__', {
      value: code,
      writable: false,
      configurable: false,
    });
  } catch {
    window.__RLX_FORTRESS_LOCKED__ = code;
  }

  const blockAction = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };

  try {
    document.addEventListener('submit', blockAction, true);
  } catch {
    // ignore
  }

  renderLockdownDom(code, headline, subtitle);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => renderLockdownDom(code, headline, subtitle), { once: true });
  }

  throw new Error(code);
}

function isEditableOrControl(target) {
  if (!target || typeof target.closest !== 'function') return false;
  return Boolean(target.closest('input, textarea, select, option, button, a, label, [contenteditable="true"]'));
}

function isEditableInput(target) {
  if (!target || typeof target.closest !== 'function') return false;
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
}

function installProductionFriction() {
  document.addEventListener(
    'keydown',
    (e) => {
      const key = String(e.key || '').toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const isF12 = e.key === 'F12' || e.keyCode === 123;
      const isViewSource = ctrlOrMeta && !e.shiftKey && !e.altKey && (key === 'u' || key === 's');
      const isDevTools =
        (ctrlOrMeta && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
        (e.metaKey && e.altKey && (key === 'i' || key === 'j' || key === 'c' || key === 'u'));

      if (isF12 || isViewSource || isDevTools) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );

  document.addEventListener('contextmenu', (e) => {
    if (isEditableOrControl(e.target)) return;
    e.preventDefault();
  });

  document.addEventListener('dragstart', (e) => {
    if (isEditableInput(e.target)) return;
    e.preventDefault();
  });
}

export function getClientIntegrityHeaders(extra = {}) {
  return {
    ...extra,
    [HEADER_CLIENT]: CLIENT_VERSION,
    [HEADER_TS]: String(Date.now()),
  };
}

export function readHoneypotValue(container) {
  try {
    const scope = container && typeof container.querySelector === 'function' ? container : document;
    const input = scope.querySelector('input[name="' + HONEYPOT_FIELD + '"]');
    return String(input?.value || '');
  } catch {
    return '';
  }
}

function installApiFetchIntegrity() {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  if (window.fetch.__rlxIntegrityWrapped) return;

  const nativeFetch = window.fetch.bind(window);
  const wrappedFetch = function rlxProtectedFetch(input, init) {
    if (lockedErrorCode) {
      return Promise.reject(new Error(lockedErrorCode));
    }
    try {
      const rawUrl =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : typeof Request !== 'undefined' && input instanceof Request
              ? input.url
              : '';
      if (rawUrl) {
        const parsed = new URL(rawUrl, window.location.origin);
        if (parsed.origin === window.location.origin && parsed.pathname.startsWith('/api/')) {
          const baseHeaders =
            init?.headers ?? (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined);
          const headers = new Headers(baseHeaders);
          if (!headers.has(HEADER_CLIENT)) headers.set(HEADER_CLIENT, CLIENT_VERSION);
          if (!headers.has(HEADER_TS)) headers.set(HEADER_TS, String(Date.now()));
          return nativeFetch(input, { ...(init || {}), headers });
        }
      }
    } catch {
      // Preserve native fetch behavior on unexpected inputs
    }
    return nativeFetch(input, init);
  };

  wrappedFetch.__rlxIntegrityWrapped = true;
  window.fetch = wrappedFetch;
}

export function isFortressLocked() {
  return Boolean(lockedErrorCode || (typeof window !== 'undefined' && window.__RLX_FORTRESS_LOCKED__));
}

export function initFortress() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return true;
  if (lockedErrorCode) throw new Error(lockedErrorCode);
  if (fortressArmed) return true;

  const params = new URLSearchParams(window.location.search || '');
  const host = getNormalizedHost();
  const local = isLocalHost(host);

  if (isFramedContext() || params.get('rlx_test_frame') === '1') {
    engageLockdown(
      'ERR_RLX_FRAME_BLOCKED',
      'ERİŞİM ENGELLENDİ',
      'Güvenlik politikası gereği bu sayfa harici çerçeve (iframe) içinde çalıştırılamaz.',
    );
  }

  if (params.get('rlx_test_guard') === '1' || hasOfflineCloneMarkers() || !isAuthorizedOrigin(host)) {
    engageLockdown(
      'ERR_RLX_INTEGRITY_LOCK',
      'BÜTÜNLÜK DOĞRULAMA KİLİDİ',
      'Bu uygulama yalnızca yetkili RELAXAX alan adlarında çalışır. Yetkisiz kopya veya çevrimdışı yansıma tespit edildi.',
    );
  }

  if (params.get('rlx_test_bot') === '1' || (!local && hasAutomationSignature())) {
    engageLockdown(
      'ERR_RLX_AUTOMATION_DENIED',
      'OTOMATİK ERİŞİM ENGELLENDİ',
      'Otomatik tarayıcı veya yapay zekâ kazıyıcı imzası algılandığı için oturum güvenlik kilidine alındı.',
    );
  }

  installApiFetchIntegrity();

  if (!local) {
    installProductionFriction();
  }

  const seal = fnv1a32(`${host}|${CLIENT_VERSION}`).toString(16).padStart(8, '0');
  try {
    document.documentElement.dataset.rlxSeal = seal;
    Object.defineProperty(window, '__RLX_INTEGRITY__', {
      value: Object.freeze({ ok: true, client: CLIENT_VERSION, seal }),
      writable: false,
      configurable: false,
    });
  } catch {
    // ignore
  }

  fortressArmed = true;
  return true;
}

initFortress();
