// ============================================================================
// RELAXAX — UI Yardımcıları, Modallar, Mobil Menü, İlerleme Çizgisi ve Yasal Metinler
// ============================================================================

export function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function showToast(message, type = 'info') {
  const wrap = document.getElementById('toastWrap');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = `rx-toast${type === 'error' ? ' rx-toast--err' : ''}`;
  el.textContent = String(message);
  wrap.appendChild(el);
  window.setTimeout(() => {
    el.remove();
  }, 3600);
}

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

const openModals = new Set();

export function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = false;
  openModals.add(id);
  document.body.classList.add('rx-lock');
  const firstFocus = modal.querySelector('button, input, select, textarea, a[href]');
  if (firstFocus) firstFocus.focus({ preventScroll: true });
}

export function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = true;
  openModals.delete(id);
  if (openModals.size === 0 && !isMobileDrawerOpen()) {
    document.body.classList.remove('rx-lock');
  }
}

export function closeTopModal() {
  if (openModals.size === 0) return false;
  const last = Array.from(openModals).pop();
  closeModal(last);
  return true;
}

function isMobileDrawerOpen() {
  const drawer = document.getElementById('mobileDrawer');
  return Boolean(drawer && !drawer.hidden);
}

const LEGAL_CONTENT = {
  terms: {
    title: 'Kullanım Koşulları',
    html: `
      <h3>Hizmet Kapsamı ve Rezervasyon</h3>
      <p>RELAXAX üzerinden oluşturulan tüm temizlik talepleri, seçilen tarih ve saat aralığı için ön ödemesiz olarak planlanır. Fiyat hesaplama ekranında gösterilen tutar; oda sayısı, banyo adedi, m² ve seçilen ekstra hizmetler doğrultusunda şeffaf biçimde hesaplanır.</p>
      <p>HEPA-14 filtreli vakum makineleri, 140°C buhar ekipmanları ve bitki bazlı yüzey solüsyonları standart hizmete ücretsiz dahildir.</p>
    `,
  },
  kvkk: {
    title: 'KVKK Aydınlatma Metni',
    html: `
      <h3>Kişisel Verilerin Korunması (6698 Sayılı Kanun)</h3>
      <p>Ad-soyad, telefon, e-posta ve adres bilgileriniz yalnızca temizlik operasyonunun planlanması, ekip yönlendirilmesi, faturalandırma ve talep etmeniz hâlinde sipariş takibi amacıyla işlenir.</p>
      <p>Verileriniz üçüncü şahıslarla pazarlama amacıyla paylaşılmaz. Silme veya düzeltme talepleriniz için <a href="mailto:info@relaxax.com">info@relaxax.com</a> adresinden bize ulaşabilirsiniz.</p>
    `,
  },
  cancellation: {
    title: 'İptal & İade Politikası',
    html: `
      <h3>24 Saat Öncesine Kadar Ücretsiz İptal</h3>
      <p>Randevu saatinize 24 saat kalana kadar yapılan tüm iptal ve tarih erteleme talepleri tamamen ücretsizdir. Ön ödeme alınmadığından herhangi bir kart blokesi uygulanmaz.</p>
      <p>Temizlik tamamlandıktan sonra memnun kalmadığınız bir nokta olursa, 24 saat içinde bildirim yapmanız hâlinde ekibimiz ücretsiz telafi ziyareti gerçekleştirir.</p>
    `,
  },
  distance: {
    title: 'Mesafeli Hizmet Sözleşmesi',
    html: `
      <h3>Hizmet ve Ödeme Esasları</h3>
      <p>Hizmet Sağlayıcı: RELAXAX (Bağdat Caddesi No: 142, Kadıköy / İstanbul · +90 546 647 90 04 · info@relaxax.com). Çalışma Saatleri: Her gün 08:00 – 22:00.</p>
      <p>Ödeme, hizmetin eksiksiz tamamlanmasını ve müşteri kontrol onayını takiben nakit veya banka havalesi yoluyla gerçekleştirilir. Her seans 250.000 ₺ hizmet güvencesi kapsamındadır.</p>
    `,
  },
};

export function openLegalModal(tab = 'terms') {
  const key = LEGAL_CONTENT[tab] ? tab : 'terms';
  const body = document.getElementById('legalBody');
  const title = document.getElementById('legalModalTitle');
  const tabs = document.querySelectorAll('#legalTabs [data-legal-tab]');
  if (body) body.innerHTML = LEGAL_CONTENT[key].html;
  if (title) title.textContent = LEGAL_CONTENT[key].title;
  tabs.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.legalTab === key);
  });
  openModal('legalModal');
}

export function initUiShell({ getLang, onLanguageChange, getDict }) {
  const header = document.getElementById('siteHeader');
  const progressBar = document.getElementById('scrollProgressBar');
  const drawer = document.getElementById('mobileDrawer');
  const burgerBtn = document.getElementById('mobileMenuBtn');
  const burgerLabel = document.getElementById('mobileMenuLabel');
  const langBtn = document.getElementById('langBtn');
  const langMenu = document.getElementById('langMenu');

  // Scroll progress hairline + solid header (passive & rAF throttled)
  let scrollTick = false;
  const updateScrollUi = () => {
    scrollTick = false;
    const y = window.scrollY || 0;
    if (header) header.classList.toggle('is-solid', y > 24);
    if (progressBar) {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, y / max));
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
  };

  window.addEventListener(
    'scroll',
    () => {
      if (!scrollTick) {
        scrollTick = true;
        window.requestAnimationFrame(updateScrollUi);
      }
    },
    { passive: true },
  );
  updateScrollUi();

  // Mobile Drawer toggle
  const setDrawerOpen = (open) => {
    if (!drawer || !burgerBtn) return;
    drawer.hidden = !open;
    burgerBtn.setAttribute('aria-expanded', String(open));
    const dict = getDict();
    if (burgerLabel) burgerLabel.textContent = open ? dict.nav.close : dict.nav.menu;
    if (open) {
      document.body.classList.add('rx-lock');
    } else if (openModals.size === 0) {
      document.body.classList.remove('rx-lock');
    }
  };

  burgerBtn?.addEventListener('click', () => {
    setDrawerOpen(!isMobileDrawerOpen());
  });

  drawer?.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (link) {
      setDrawerOpen(false);
    }
  });

  // Language switcher dropdown & mobile chips
  const closeLangMenu = () => {
    if (langMenu) langMenu.hidden = true;
    langBtn?.setAttribute('aria-expanded', 'false');
  };

  langBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!langMenu) return;
    const willOpen = langMenu.hidden;
    langMenu.hidden = !willOpen;
    langBtn.setAttribute('aria-expanded', String(willOpen));
  });

  document.addEventListener('click', (e) => {
    if (langMenu && !langMenu.hidden && !e.target.closest('#langSwitcher')) {
      closeLangMenu();
    }
  });

  document.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextLang = btn.dataset.lang;
      if (nextLang) {
        onLanguageChange(nextLang);
        closeLangMenu();
        setDrawerOpen(false);
      }
    });
  });

  // Global modal close, legal openers & copy buttons via clean delegation
  document.addEventListener('click', async (e) => {
    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) {
      closeModal(closeBtn.dataset.closeModal);
      return;
    }

    const legalOpener = e.target.closest('[data-open-legal]');
    if (legalOpener) {
      e.preventDefault();
      openLegalModal(legalOpener.dataset.openLegal);
      return;
    }

    const legalTab = e.target.closest('#legalTabs [data-legal-tab]');
    if (legalTab) {
      openLegalModal(legalTab.dataset.legalTab);
      return;
    }

    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      const val = copyBtn.dataset.copy;
      if (!val) return;
      const ok = await copyToClipboard(val);
      if (ok) {
        const dict = getDict();
        const prev = copyBtn.textContent;
        copyBtn.textContent = dict.contact.copiedBtn;
        showToast(`${val} — ${dict.contact.copiedBtn}`);
        window.setTimeout(() => {
          copyBtn.textContent = prev;
        }, 1800);
      }
    }
  });

  // Entry Promo Ad Video Overlay — instant autoplay, live countdown/progress bar, X closes cleanly
  const introModal = document.getElementById('introVideoModal');
  const introVideo = document.getElementById('introWelcomeVideo');
  const introCloseBtn = document.getElementById('introCloseBtn');
  const introSkipBtn = document.getElementById('introSkipBtn');
  const introSkipLabel = document.getElementById('introSkipLabel');
  const introBackdrop = document.getElementById('introBackdrop');
  const introMuteBtn = document.getElementById('introMuteBtn');
  const introMuteIcon = document.getElementById('introMuteIcon');
  const introMuteLabel = document.getElementById('introMuteLabel');
  const introPlayFallback = document.getElementById('introPlayFallback');
  const introTimerText = document.getElementById('introTimerText');
  const introProgressFill = document.getElementById('introProgressFill');
  let introRafId = 0;

  const INTRO_SOUND_COPY = {
    tr: { unmute: 'Sesi Aç', mute: 'Sesi Kapat', skip: 'Siteye Geç' },
    en: { unmute: 'Unmute', mute: 'Mute', skip: 'Enter Site' },
    pl: { unmute: 'Włącz dźwięk', mute: 'Wycisz', skip: 'Pomiń' },
    de: { unmute: 'Ton an', mute: 'Ton aus', skip: 'Überspringen' },
  };

  const formatCountdown = (remainingSec) => {
    const secs = Math.max(0, Math.ceil(remainingSec));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const syncIntroMuteUi = () => {
    if (!introVideo || !introMuteBtn) return;
    const c = INTRO_SOUND_COPY[getLang()] || INTRO_SOUND_COPY.tr;
    const isMuted = introVideo.muted;
    introMuteBtn.setAttribute('aria-pressed', String(!isMuted));
    introMuteBtn.classList.toggle('is-muted', isMuted);
    if (introMuteIcon) introMuteIcon.textContent = isMuted ? '🔇' : '🔊';
    if (introMuteLabel) introMuteLabel.textContent = isMuted ? c.unmute : c.mute;
    if (introSkipLabel) introSkipLabel.textContent = c.skip;
  };

  const tickIntroProgress = () => {
    if (!introModal || introModal.hidden || !introVideo) {
      introRafId = 0;
      return;
    }
    const dur = Number.isFinite(introVideo.duration) && introVideo.duration > 0 ? introVideo.duration : 17.125;
    const cur = introVideo.currentTime || 0;
    const pct = Math.min(100, Math.max(0, (cur / dur) * 100));
    if (introProgressFill) introProgressFill.style.width = `${pct.toFixed(2)}%`;
    if (introTimerText) introTimerText.textContent = formatCountdown(Math.max(0, dur - cur));
    introRafId = window.requestAnimationFrame(tickIntroProgress);
  };

  const ensureIntroPlay = () => {
    if (!introModal || introModal.hidden || !introVideo) return;
    introVideo.defaultMuted = true;
    introVideo.playsInline = true;
    introVideo.setAttribute('playsinline', '');
    if (introVideo.muted) {
      introVideo.setAttribute('muted', '');
    }
    const p = introVideo.play?.();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (introPlayFallback) introPlayFallback.hidden = true;
      }).catch(() => {
        // Fallback: force muted & retry once; if still blocked by strict policy, reveal instant play button
        introVideo.muted = true;
        introVideo.setAttribute('muted', '');
        syncIntroMuteUi();
        const retry = introVideo.play?.();
        if (retry && typeof retry.then === 'function') {
          retry
            .then(() => {
              if (introPlayFallback) introPlayFallback.hidden = true;
            })
            .catch(() => {
              if (introPlayFallback) introPlayFallback.hidden = false;
            });
        }
      });
    }
  };

  const closeIntroVideo = () => {
    if (!introModal || introModal.hidden) return;
    introModal.hidden = true;
    if (introRafId) {
      window.cancelAnimationFrame(introRafId);
      introRafId = 0;
    }
    if (introVideo) {
      try {
        introVideo.pause();
        introVideo.currentTime = 0;
      } catch {
        // Safe ignore
      }
    }
    if (openModals.size === 0 && !isMobileDrawerOpen()) {
      document.body.classList.remove('rx-lock');
    }
  };

  const toggleIntroSound = () => {
    if (!introVideo) return;
    introVideo.muted = !introVideo.muted;
    if (!introVideo.muted) {
      introVideo.removeAttribute('muted');
    } else {
      introVideo.setAttribute('muted', '');
    }
    introVideo.play?.().catch(() => {});
    if (introPlayFallback) introPlayFallback.hidden = true;
    syncIntroMuteUi();
  };

  if (introModal && !introModal.hidden) {
    document.body.classList.add('rx-lock');
    syncIntroMuteUi();
    if (introVideo) {
      introVideo.muted = true;
      introVideo.defaultMuted = true;
      introVideo.addEventListener('playing', () => {
        if (introPlayFallback) introPlayFallback.hidden = true;
      });
      introVideo.addEventListener('loadedmetadata', ensureIntroPlay);
      introVideo.addEventListener('canplay', ensureIntroPlay);
      introVideo.addEventListener('click', toggleIntroSound);
      ensureIntroPlay();
      if (introVideo.readyState === 0) {
        introVideo.load();
      }
      introRafId = window.requestAnimationFrame(tickIntroProgress);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && introModal && !introModal.hidden && introVideo?.paused) {
      ensureIntroPlay();
    }
  });

  introCloseBtn?.addEventListener('click', closeIntroVideo);
  introSkipBtn?.addEventListener('click', closeIntroVideo);
  introBackdrop?.addEventListener('click', closeIntroVideo);
  introMuteBtn?.addEventListener('click', toggleIntroSound);
  introPlayFallback?.addEventListener('click', () => {
    if (!introVideo) return;
    introVideo.muted = false;
    introVideo.removeAttribute('muted');
    introVideo.play?.().catch(() => {
      introVideo.muted = true;
      introVideo.play?.().catch(() => {});
    });
    introPlayFallback.hidden = true;
    syncIntroMuteUi();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (introModal && !introModal.hidden) {
      closeIntroVideo();
      return;
    }
    if (closeTopModal()) return;
    if (langMenu && !langMenu.hidden) {
      closeLangMenu();
      return;
    }
    if (isMobileDrawerOpen()) {
      setDrawerOpen(false);
    }
  });

  // Hygiene Certificate modal & Print button
  document.getElementById('openCertModalBtn')?.addEventListener('click', () => {
    openModal('certModal');
  });

  document.getElementById('printCertBtn')?.addEventListener('click', () => {
    window.print();
  });

  return {
    syncLangUi() {
      const current = getLang();
      const dict = getDict();
      const codeEl = document.getElementById('langCurrentCode');
      if (codeEl) codeEl.textContent = dict.code;
      document.querySelectorAll('[data-lang]').forEach((el) => {
        el.classList.toggle('is-active', el.dataset.lang === current);
      });
      if (burgerLabel && !isMobileDrawerOpen()) {
        burgerLabel.textContent = dict.nav.menu;
      }
      syncIntroMuteUi();
    },
  };
}
