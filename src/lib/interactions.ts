/**
 * Global micro-interactions:
 *  - mouse-follow glow on .spot / .btn-glass (sets --mx / --my)
 *  - gentle 3D tilt on .tilt cards (sets --rx / --ry)
 *  - scroll reveal for .reveal elements
 */
export function installInteractions() {
  if (typeof window === 'undefined') return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let raf = 0;
  let last: PointerEvent | null = null;
  const apply = () => {
    raf = 0;
    const e = last;
    if (!e) return;
    const target = (e.target as HTMLElement | null)?.closest?.('.spot, .btn-glass, .tilt') as HTMLElement | null;
    if (!target) return;
    const r = target.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    target.style.setProperty('--mx', `${x}px`);
    target.style.setProperty('--my', `${y}px`);
    if (!reduce && target.classList.contains('tilt')) {
      const rx = ((y / r.height) - 0.5) * -6;
      const ry = ((x / r.width) - 0.5) * 8;
      target.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      target.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    }
  };
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      last = e;
      if (!raf) raf = requestAnimationFrame(apply);
    },
    { passive: true },
  );

  // Scroll reveal
  if (!('IntersectionObserver' in window) || reduce) {
    const showAll = () => document.querySelectorAll('.reveal, .reveal-3d').forEach((el) => el.classList.add('in'));
    new MutationObserver(showAll).observe(document.documentElement, { childList: true, subtree: true });
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
  );
  const scan = () => document.querySelectorAll('.reveal:not(.in):not([data-io]), .reveal-3d:not(.in):not([data-io])').forEach((el) => {
    el.setAttribute('data-io', '1');
    io.observe(el);
  });
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  scan();
}
