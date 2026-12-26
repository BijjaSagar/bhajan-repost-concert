import { useEffect, useRef } from 'react';
import type { Show } from '../stage/scene';
import { asset } from './bits';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The live 3D stage. A still of the same scene shows at once, then the 3D set takes over.
 * If a phone cannot run it, the still simply stays. Booking never waits for it.
 */
export function Stage({ song }: { song: () => HTMLAudioElement | null }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!, canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
    let show: Show | null = null, dead = false, raf = 0, seen = true, clock = 1.5, last = 0, drag = 0, want = 0, held: number | null = null, slow = 0, n = 0, sum = 0;
    const phone = matchMedia('(max-width: 800px)').matches; let dpr = Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.5);
    const size = () => { const r = el.getBoundingClientRect(); show?.resize(Math.max(1, r.width), Math.max(1, r.height), dpr); };
    const tick = (now: number) => {
      raf = 0; if (!show || dead) return;
      const real = Math.max(0, (now - last) / 1000 || 0), dt = Math.min(0.1, real); last = now;
      const s = song(); clock = s && !s.paused ? s.currentTime : clock + dt;
      drag += (want - drag) * Math.min(1, dt * 5); show.frame(clock, drag);
      // Slow phone: draw fewer pixels instead of dropping frames.
      n++; sum += real; if (n >= 40 || sum > 1.5) { if (slow === 4 && sum / n > 0.07) { dead = true; canvas.remove(); return; } if (sum / n > 0.026 && slow < 4) { slow++; dpr = Math.max(0.6, dpr * 0.8); show.quality(slow); size(); } n = 0; sum = 0; }
      run();
    };
    const run = () => { if (!raf && show && seen && !document.hidden && !calm()) { raf = requestAnimationFrame(tick); } };
    const wake = () => { last = performance.now(); n = 0; sum = 0; run(); };
    const down = (e: PointerEvent) => { held = e.clientX; };
    const move = (e: PointerEvent) => { if (held !== null) want = Math.max(-1, Math.min(1, (held - e.clientX) / el.clientWidth * 2)); };
    const up = () => { held = null; want = 0; };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }), ro = new ResizeObserver(() => { size(); if (calm()) show?.frame(1.5); });
    const lost = (e: Event) => { e.preventDefault(); dead = true; canvas.remove(); };
    canvas.addEventListener('webglcontextlost', lost); document.addEventListener('visibilitychange', wake);
    el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    const start = async () => {
      if ((navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData) return;
      try {
        const { createShow } = await import('../stage/scene');
        const s = await createShow(canvas, asset('stage/'), phone);
        if (dead) { s.dispose(); return; }
        show = s; size(); s.frame(1.5); el.append(canvas); requestAnimationFrame(() => canvas.classList.add('on'));
        io.observe(el); ro.observe(el);
        if (import.meta.env.MODE === 'preview') Object.assign(window, { __stage: { stop() { dead = true; }, at: (t: number, d = 0) => s.frame(t, d) } });
      } catch { canvas.remove(); }
    };
    void start();
    return () => {
      dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', wake);
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); el.removeEventListener('pointerdown', down);
      show?.dispose(); canvas.remove();
    };
  }, [song]);
  return (
    <div className="stage" ref={box}>
      <picture>
        <source media="(max-width: 800px)" srcSet={asset('concert-phone.webp')} />
        <img src={asset('concert-wide.webp')} alt="The Bhajan Repost stage at night: LED screens with the event and sponsor logos, light beams, spark fountains, and tabla, harmonium and pakhawaj set out on stage" fetchPriority="high" draggable="false" />
      </picture>
    </div>
  );
}
