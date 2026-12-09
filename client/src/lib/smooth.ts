import Lenis from 'lenis';
import { reducedMotion } from './motion';

let lenis: Lenis | null = null;
/** Lenis smooth scroll for the whole document (skipped when the visitor prefers reduced motion). */
export function startLenis(): Lenis | null {
  if (lenis || reducedMotion()) return lenis;
  lenis = new Lenis({ lerp: 0.11, smoothWheel: true });
  const raf = (t: number) => { lenis?.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  return lenis;
}
export const scrollToTop = () => (lenis ? lenis.scrollTo(0, { immediate: true }) : window.scrollTo(0, 0));
