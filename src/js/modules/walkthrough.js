// ============================================================================
// RELAXAX — Full-Screen 50-Frame Canvas Scroll-Scrub & Exit Transition Engine
// Sıfır siyah ekran, 60fps kare-kare akıcı scrol ve video bitiminde aşağı geçiş animasyonu.
// ============================================================================

const TOTAL_FRAMES = 50;
const VIDEO_END_P = 0.8; // 0..0.80 video kareleri (0% -> 100%), 0.80..1.00 sinematik aşağı geçiş

function frameUrl(idx) {
  return `/videos/hero_frames/f_${String(idx).padStart(2, '0')}.webp`;
}

export function initWalkthrough() {
  const section = document.getElementById('ev-turu');
  const canvas = document.getElementById('walkthroughCanvas');
  const poster = document.getElementById('walkthroughPoster');
  const pctEl = document.getElementById('heroScrollPct');
  const fillEl = document.getElementById('heroScrollFill');
  const nextSec = document.getElementById('hizmetler');
  const downCueBtn = document.getElementById('heroDownCueBtn');
  const exitBtn = document.getElementById('heroExitScrollBtn');

  if (!section || !canvas) return { renderCopy() {} };

  const ctx = canvas.getContext('2d', { alpha: false });
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const frames = new Array(TOTAL_FRAMES).fill(null);
  let targetProgress = 0;
  let currentProgress = 0;
  let lastDrawnFrame = -1;
  let rafId = null;

  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth || window.innerWidth));
    const h = Math.max(1, Math.round(canvas.clientHeight || window.innerHeight));
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      lastDrawnFrame = -1;
    }
    drawBestFrame(Math.max(0, lastDrawnFrame));
  }

  function findClosestLoaded(idx) {
    if (frames[idx]) return frames[idx];
    for (let offset = 1; offset < TOTAL_FRAMES; offset += 1) {
      if (idx - offset >= 0 && frames[idx - offset]) return frames[idx - offset];
      if (idx + offset < TOTAL_FRAMES && frames[idx + offset]) return frames[idx + offset];
    }
    return null;
  }

  function drawCoverImage(img) {
    if (!ctx || !img || !img.naturalWidth || !img.naturalHeight) return;
    const cw = canvas.width;
    const ch = canvas.height;
    if (!cw || !ch) return;

    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;

    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawBestFrame(idx) {
    const img = findClosestLoaded(idx);
    if (!img) return;
    drawCoverImage(img);
    if (poster && !poster.classList.contains('is-ready')) {
      poster.classList.add('is-ready');
    }
  }

  // Preload frame 0 first for instant crisp paint, then staggered high-priority wave
  function loadFrame(idx) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      frames[idx] = img;
      const desired = Math.round(clamp01(currentProgress / VIDEO_END_P) * (TOTAL_FRAMES - 1));
      if (idx === 0 || Math.abs(idx - desired) <= 1) {
        drawBestFrame(desired);
      }
    };
    img.src = frameUrl(idx);
  }

  loadFrame(0);
  // Load every 4th keyframe immediately so fast initial scrubs are always sharp, then fill remaining
  for (let i = 4; i < TOTAL_FRAMES; i += 4) loadFrame(i);
  for (let i = 1; i < TOTAL_FRAMES; i += 1) {
    if (i % 4 !== 0) loadFrame(i);
  }

  function computeScrollProgress() {
    const rect = section.getBoundingClientRect();
    const scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
    return clamp01(-rect.top / scrollable);
  }

  function applyVisuals(p) {
    const videoP = clamp01(p / VIDEO_END_P);
    const exitP = clamp01((p - VIDEO_END_P) / (1 - VIDEO_END_P));
    const easedExit = exitP * exitP * (3 - 2 * exitP); // smoothstep

    section.style.setProperty('--hero-p', videoP.toFixed(4));
    section.style.setProperty('--hero-exit', easedExit.toFixed(4));

    // Toggle header transparent mode while viewing full-screen hero
    const rect = section.getBoundingClientRect();
    const inHero = rect.bottom > window.innerHeight * 0.22;
    document.body.classList.toggle('rx-in-hero', inHero);

    // Reveal next section smoothly as exit transition completes
    if (nextSec) {
      nextSec.style.setProperty('--next-reveal', easedExit.toFixed(4));
      nextSec.classList.toggle('is-revealed', exitP > 0.18 || rect.bottom <= window.innerHeight * 1.05);
    }

    if (pctEl) {
      pctEl.textContent = `${String(Math.round(videoP * 100)).padStart(2, '0')}%`;
    }
    if (fillEl) {
      fillEl.style.transform = `scaleX(${Math.max(0.03, videoP).toFixed(4)})`;
    }

    const frameIdx = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(videoP * (TOTAL_FRAMES - 1))));
    if (frameIdx !== lastDrawnFrame) {
      lastDrawnFrame = frameIdx;
      drawBestFrame(frameIdx);
    }
  }

  function tick() {
    const diff = targetProgress - currentProgress;
    if (prefersReducedMotion || Math.abs(diff) < 0.0009) {
      currentProgress = targetProgress;
      applyVisuals(currentProgress);
      rafId = null;
      return;
    }
    currentProgress += diff * 0.2;
    applyVisuals(currentProgress);
    rafId = window.requestAnimationFrame(tick);
  }

  function scheduleUpdate() {
    targetProgress = computeScrollProgress();
    if (rafId === null) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  const scrollToNextSection = () => {
    if (nextSec) {
      nextSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };
  downCueBtn?.addEventListener('click', scrollToNextSection);
  exitBtn?.addEventListener('click', scrollToNextSection);

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', () => {
    resizeCanvas();
    scheduleUpdate();
  }, { passive: true });

  resizeCanvas();
  targetProgress = computeScrollProgress();
  currentProgress = targetProgress;
  applyVisuals(currentProgress);

  return {
    renderCopy() {},
  };
}
