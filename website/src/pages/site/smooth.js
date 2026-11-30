// Smooth scrolling for the public site (Lenis). Off for reduced motion and touch-only devices
// (they keep native scrolling). The Lightbox pauses it while open.
import Lenis from 'lenis';

let lenis = null;
let raf = 0;

export function startSmoothScroll() {
  if (lenis || typeof window === 'undefined') return undefined;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
  lenis = new Lenis({ lerp: 0.11, smoothWheel: true, anchors: { offset: -70 } });
  window.__lenis = lenis;
  const loop = time => { lenis?.raf(time); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); lenis?.destroy(); lenis = null; window.__lenis = undefined; };
}

export function scrollToTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
  else window.scrollTo(0, 0);
}

export function pauseSmoothScroll(paused) {
  if (!lenis) return;
  if (paused) lenis.stop(); else lenis.start();
}
