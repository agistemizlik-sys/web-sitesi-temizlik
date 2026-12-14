// ============================================================================
// RELAXAX — Scroll-Linked Architectural Hero Video Engine (All-Intra Smooth Scrub)
// Scrol ilerledikçe video kare-kare akıcı biçimde ilerler, üstünde RELAXAX yazısı.
// ============================================================================

export function initWalkthrough() {
  const section = document.getElementById('ev-turu');
  const video = document.getElementById('walkthroughVideo');
  const pctEl = document.getElementById('heroScrollPct');
  const fillEl = document.getElementById('heroScrollFill');

  if (!section || !video) return { renderCopy() {} };

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let targetProgress = 0;
  let currentProgress = 0;
  let duration = 0;
  let rafId = null;

  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  function computeScrollProgress() {
    const rect = section.getBoundingClientRect();
    const scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
    return clamp01(-rect.top / scrollable);
  }

  function applyVisuals(p) {
    section.style.setProperty('--hero-p', p.toFixed(4));
    if (pctEl) {
      pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
    }
    if (fillEl) {
      fillEl.style.transform = `scaleX(${Math.max(0.04, p).toFixed(4)})`;
    }
    if (duration > 0 && video.readyState >= 1) {
      const targetTime = Math.min(Math.max(0, p * duration), Math.max(0, duration - 0.03));
      if (Math.abs((video.currentTime || 0) - targetTime) > 0.008) {
        try {
          video.currentTime = targetTime;
        } catch {
          // Safe ignore before media ready
        }
      }
    }
  }

  function tick() {
    const diff = targetProgress - currentProgress;
    if (prefersReducedMotion || Math.abs(diff) < 0.0012) {
      currentProgress = targetProgress;
      applyVisuals(currentProgress);
      rafId = null;
      return;
    }
    currentProgress += diff * 0.18;
    applyVisuals(currentProgress);
    rafId = window.requestAnimationFrame(tick);
  }

  function scheduleUpdate() {
    targetProgress = computeScrollProgress();
    if (rafId === null) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  const onMediaReady = () => {
    if (Number.isFinite(video.duration) && video.duration > 0) {
      duration = video.duration;
      video.pause();
      targetProgress = computeScrollProgress();
      currentProgress = targetProgress;
      applyVisuals(currentProgress);
    }
  };

  video.addEventListener('loadedmetadata', onMediaReady);
  video.addEventListener('loadeddata', onMediaReady);
  if (video.readyState >= 1) onMediaReady();

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });

  // Initial sync
  targetProgress = computeScrollProgress();
  currentProgress = targetProgress;
  applyVisuals(currentProgress);

  return {
    renderCopy() {},
  };
}
