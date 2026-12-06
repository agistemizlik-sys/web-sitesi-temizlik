// ============================================================================
// RELAXAX — Tıklama ile İlerleyen İnteraktif Villa Turu (Zero Scroll-Jacking!)
// Scroll'a bağlı sonsuz kaydırma yerine tıklama ile odalar arası akıcı geçiş.
// ============================================================================

import { WALKTHROUGH_STOPS } from '../data/cities.js';

export function initWalkthrough({ getDict }) {
  const video = document.getElementById('walkthroughVideo');
  const stage = document.getElementById('walkthroughStage');
  const pillsWrap = document.getElementById('tourPills');
  const prevBtn = document.getElementById('tourPrevBtn');
  const nextBtn = document.getElementById('tourNextBtn');
  const nextLabel = document.getElementById('tourNextLabel');
  const stepCounter = document.getElementById('heroStepCounter');
  const titleMain = document.getElementById('heroTitleMain');
  const titleEm = document.getElementById('heroTitleEm');
  const descEl = document.getElementById('heroDesc');
  const copyWrap = document.querySelector('.rx-hero__copy');

  if (!video || !pillsWrap) return { renderCopy() {} };

  let currentIndex = 0;
  let rafId = null;
  let targetTime = 0;
  let videoReady = false;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.matchMedia('(max-width: 820px)').matches;

  // Single clean video source selection (no duplicate desktop + mobile downloads!)
  const videoSrc = isMobile ? '/videos/hero_scrub_mobile.mp4' : '/videos/hero_scrub.mp4';
  video.src = videoSrc;
  video.load();

  video.addEventListener(
    'loadedmetadata',
    () => {
      videoReady = true;
      try {
        video.currentTime = WALKTHROUGH_STOPS[currentIndex].time;
        video.pause();
      } catch {
        // Ignore Safari initial seek lock before user gesture
      }
    },
    { once: true },
  );

  function cancelTransition() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (!video.paused) {
      video.pause();
    }
  }

  function renderCopy(animate = false) {
    const dict = getDict();
    const stop = WALKTHROUGH_STOPS[currentIndex];
    const stopCopy = dict.hero.stops[stop.key];
    const total = String(WALKTHROUGH_STOPS.length).padStart(2, '0');

    if (stepCounter) {
      stepCounter.textContent = `${dict.hero.stepWord} ${stop.index} / ${total}`;
    }

    const applyText = () => {
      if (titleMain && stopCopy) titleMain.textContent = stopCopy.title;
      if (titleEm && stopCopy) titleEm.textContent = stopCopy.titleEm;
      if (descEl && stopCopy) descEl.textContent = stopCopy.desc;
    };

    if (animate && copyWrap && !prefersReducedMotion) {
      copyWrap.classList.add('is-transitioning');
      window.setTimeout(() => {
        applyText();
        copyWrap.classList.remove('is-transitioning');
      }, 150);
    } else {
      applyText();
    }

    pillsWrap.querySelectorAll('.rx-tour-pill').forEach((pill, idx) => {
      const active = idx === currentIndex;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-selected', String(active));
    });

    if (prevBtn) prevBtn.disabled = currentIndex === 0;
    if (nextLabel) {
      const isLast = currentIndex === WALKTHROUGH_STOPS.length - 1;
      nextLabel.textContent = isLast ? dict.hero.finishBtn : dict.hero.nextBtn;
    }
  }

  function glideVideoTo(nextTime) {
    cancelTransition();
    targetTime = nextTime;

    if (!videoReady || !Number.isFinite(video.duration)) {
      return;
    }

    const clamped = Math.min(Math.max(0, targetTime), Math.max(0, video.duration - 0.08));
    const current = video.currentTime || 0;

    // Forward click: play smoothly through the villa to the next room checkpoint, then pause!
    if (!prefersReducedMotion && clamped > current + 0.12) {
      video.playbackRate = 1.65;
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // If autoplay blocked for any reason, jump directly to checkpoint frame
          video.currentTime = clamped;
          video.pause();
        });
      }

      const watchForward = () => {
        if (video.paused) {
          rafId = null;
          return;
        }
        if (video.currentTime >= clamped - 0.04 || video.ended) {
          video.pause();
          try {
            video.currentTime = clamped;
          } catch {
            // Safe ignore
          }
          rafId = null;
          return;
        }
        rafId = window.requestAnimationFrame(watchForward);
      };
      rafId = window.requestAnimationFrame(watchForward);
      return;
    }

    // Backward click or reduced motion: crisp direct seek to room checkpoint
    try {
      video.currentTime = clamped;
      video.pause();
    } catch {
      // Safe ignore
    }
  }

  function goToStop(idx) {
    const safeIdx = Math.max(0, Math.min(WALKTHROUGH_STOPS.length - 1, idx));
    if (safeIdx === currentIndex) return;
    currentIndex = safeIdx;
    renderCopy(true);
    glideVideoTo(WALKTHROUGH_STOPS[currentIndex].time);
  }

  // Click room pills
  pillsWrap.addEventListener('click', (e) => {
    const pill = e.target.closest('.rx-tour-pill');
    if (!pill) return;
    const idx = Number(pill.dataset.stop);
    if (Number.isFinite(idx)) goToStop(idx);
  });

  // Click Next Room (on last room, scrolls smoothly to #hizmetler)
  nextBtn?.addEventListener('click', () => {
    if (currentIndex < WALKTHROUGH_STOPS.length - 1) {
      goToStop(currentIndex + 1);
    } else {
      document.getElementById('hizmetler')?.scrollIntoView({ behavior: 'smooth' });
    }
  });

  // Click Previous Room
  prevBtn?.addEventListener('click', () => {
    if (currentIndex > 0) {
      goToStop(currentIndex - 1);
    }
  });

  // Clicking directly on the villa visual backdrop advances to the next room (cycles 0->1->2->3)
  stage?.addEventListener('click', () => {
    if (currentIndex < WALKTHROUGH_STOPS.length - 1) {
      goToStop(currentIndex + 1);
    } else {
      goToStop(0);
    }
  });

  // Clean keyboard navigation when focused on tour controls
  pillsWrap.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToStop(Math.min(WALKTHROUGH_STOPS.length - 1, currentIndex + 1));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToStop(Math.max(0, currentIndex - 1));
    }
  });

  // Pause immediately if tab loses visibility
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelTransition();
  });

  renderCopy(false);

  return {
    renderCopy: () => renderCopy(false),
    goToStop,
  };
}
