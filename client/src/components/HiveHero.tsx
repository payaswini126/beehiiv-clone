import { useEffect, useRef } from 'react';
import { reducedMotion } from '../lib/motion';

/**
 * Interactive hero canvas: a honeycomb that lights up under the cursor and a swarm of bees (subscribers)
 * that follows it. Press or drag to scatter the swarm; scrolling sends the bees up and away like letters going out.
 */
export default function HiveHero({ onHud }: { onHud?: (s: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const reduce = reducedMotion();
    let W = 0, H = 0, dpr = 1, raf = 0, mx = -1, my = -1, scatter = 0, scroll = 0, visible = true, sent = 0;
    const R = 34;
    const bees = Array.from({ length: 70 }, (_, i) => ({ x: Math.random() * 1200, y: Math.random() * 700, vx: 0, vy: 0, ph: i * 0.7, hue: i % 5 }));
    const COLORS = ['#FFC83D', '#DFFF3A', '#FF7A59', '#B9A8FF', '#9FE8C5'];
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduce) draw(0);
    };
    const hex = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
      ctx.closePath();
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, W, H);
      const w = Math.sqrt(3) * R, h = 1.5 * R;
      const tx = mx < 0 ? W * 0.72 : mx, ty = my < 0 ? H * (W < 640 ? 0.86 : 0.45) : my;
      for (let row = -1; row * h < H + R; row++) {
        for (let col = -1; col * w < W + w; col++) {
          const cx = col * w + (row % 2 ? w / 2 : 0), cy = row * h;
          const d = Math.hypot(cx - tx, cy - ty);
          const glow = Math.max(0, 1 - d / 260) * (1 - scroll * 0.7);
          hex(cx, cy, R - 3);
          if (glow > 0.02) { ctx.fillStyle = `rgba(255, 200, 61, ${glow * 0.55})`; ctx.fill(); }
          ctx.strokeStyle = `rgba(255, 244, 214, ${0.07 + glow * 0.35})`; ctx.lineWidth = 1; ctx.stroke();
        }
      }
      for (const b of bees) {
        if (!reduce) {
          const ang = b.ph + t * 0.0012;
          const ox = Math.cos(ang) * (40 + (b.hue * 13)), oy = Math.sin(ang * 1.3) * (30 + b.hue * 9);
          let gx = tx + ox, gy = ty + oy - scroll * H * 1.2;
          if (scatter > 0) { gx = b.x + (b.x - tx) * 0.6; gy = b.y + (b.y - ty) * 0.6; }
          b.vx += (gx - b.x) * 0.004; b.vy += (gy - b.y) * 0.004;
          b.vx *= 0.94; b.vy *= 0.94; b.x += b.vx; b.y += b.vy;
        }
        const flap = Math.sin(t * 0.06 + b.ph) * 3;
        ctx.fillStyle = 'rgba(255, 244, 214, 0.55)';
        ctx.beginPath(); ctx.ellipse(b.x - 4, b.y - 5, 5.5, 3.2 + flap * 0.4, -0.6, 0, Math.PI * 2); ctx.ellipse(b.x + 4, b.y - 5, 5.5, 3.2 - flap * 0.4, 0.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = COLORS[b.hue];
        ctx.beginPath(); ctx.ellipse(b.x, b.y, 7.5, 5.2, Math.atan2(b.vy, b.vx), 0, Math.PI * 2); ctx.fill();
      }
      if (scatter > 0) scatter--;
    };
    const loop = (t: number) => { if (visible) draw(t); raf = requestAnimationFrame(loop); };
    const move = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
      onHud?.(`LAT ${(12.97 + my / 10000).toFixed(4)} · LNG ${(77.59 + mx / 10000).toFixed(4)}`);
      if (e.buttons) scatter = 18;
    };
    const down = () => { scatter = 26; sent += 1; onHud?.(`SWARM SCATTERED × ${sent}`); };
    const leave = () => { mx = -1; my = -1; };
    const onScroll = () => { scroll = Math.min(1, window.scrollY / Math.max(1, H)); };
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    io.observe(cv);
    resize();
    const ro = new ResizeObserver(resize); ro.observe(cv);
    if (!reduce) {
      raf = requestAnimationFrame(loop);
      cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', down); cv.addEventListener('pointerleave', leave);
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointerleave', leave); window.removeEventListener('scroll', onScroll); };
  }, [onHud]);
  return <canvas ref={ref} className="hive" aria-hidden="true" />;
}
