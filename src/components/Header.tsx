import React, { useEffect, useState } from 'react';
import { Moon, Pause, Play, ShoppingBag, Sparkles, Sun } from 'lucide-react';
import type { ThemeMode } from '../lib/showTime';

export type NavTarget = 'arena' | 'experience' | 'tiers' | 'concert' | 'faq' | 'passes';

interface HeaderProps {
  cartCount: number;
  bookedCount: number;
  themeMode: ThemeMode;
  onThemeMode: (m: ThemeMode) => void;
  musicOn: boolean;
  onToggleMusic: () => void;
  volume: number;
  onVolume: (v: number) => void;
  onNavigate: (target: NavTarget) => void;
  onOpenCart: () => void;
}

const NAV: Array<[NavTarget, string]> = [
  ['arena', 'Lawn 3D'],
  ['experience', 'Experience'],
  ['tiers', 'Zones'],
  ['concert', 'Setlist'],
  ['passes', 'Tickets'],
];

export const Header: React.FC<HeaderProps> = ({
  cartCount,
  bookedCount,
  themeMode,
  onThemeMode,
  musicOn,
  onToggleMusic,
  volume,
  onVolume,
  onNavigate,
  onOpenCart,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<NavTarget>('arena');

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
      let cur: NavTarget = 'arena';
      for (const [id] of NAV) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) cur = id;
      }
      setActive(cur);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const nextMode: ThemeMode = themeMode === 'auto' ? 'day' : themeMode === 'day' ? 'night' : 'auto';

  return (
    <header className="fixed top-0 inset-x-0 z-50 px-3 sm:px-5 pt-3 pointer-events-none">
      <div
        className={`pointer-events-auto mx-auto max-w-[1440px] h-14 flex items-center justify-between gap-3 rounded-full pl-4 pr-2 transition-all duration-700 ${
          scrolled ? 'glass-strong' : 'bg-transparent border border-transparent'
        }`}
      >
        <a
          href="#arena"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('arena');
          }}
          className="group flex items-baseline gap-1.5 shrink-0"
          aria-label="Bhajan Repost home"
        >
          <span className="font-display text-[1.6rem] leading-none transition-transform duration-500 group-hover:-rotate-3" style={{ textShadow: 'var(--overlay-text-shadow)' }}>
            Bhajan
          </span>
          <span className="font-heavy uppercase text-[1.05rem] leading-none px-1.5 py-0.5 -rotate-2 text-[var(--marigold)] transition-transform duration-500 group-hover:rotate-2" style={{ background: 'var(--royal)' }}>
            Repost
          </span>
        </a>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-0.5 glass rounded-full px-1.5 py-1">
          {NAV.map(([id, label]) => (
            <button key={id} type="button" data-active={active === id} className="btn btn-ghost px-4 py-2 text-[13px]" onClick={() => onNavigate(id)}>
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onThemeMode(nextMode)}
            className="btn btn-icon hidden sm:inline-flex"
            title={themeMode === 'auto' ? 'Theme follows show time — click for Day' : themeMode === 'day' ? 'Day — click for Night' : 'Night — click for Auto'}
            aria-label={`Theme: ${themeMode}`}
          >
            {themeMode === 'auto' ? <Sparkles className="w-4 h-4" /> : themeMode === 'day' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <div className="relative group/music">
            <button
              type="button"
              onClick={onToggleMusic}
              className={`btn btn-glass h-10 pl-1.5 pr-3.5 text-xs ${!musicOn ? 'pulse-ring' : ''}`}
              aria-pressed={musicOn}
              aria-label={musicOn ? 'Pause the bhajan beat' : 'Play the bhajan beat'}
            >
              <span className={`grid place-items-center w-7 h-7 rounded-full text-white ${musicOn ? 'spin-slow' : ''}`} style={{ background: 'conic-gradient(from 0deg, #e0142c, #ff8a00, #ffc21a, #2f45ff, #e0142c)' }}>
                <span className="grid place-items-center w-4 h-4 rounded-full bg-[var(--ink)]">
                  {musicOn ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5 ml-px" />}
                </span>
              </span>
              <span className="hidden md:flex flex-col items-start leading-tight">
                <span className="text-[10px] font-semibold text-muted">{musicOn ? 'Now playing' : 'Tap to play'}</span>
                <span>Repost · Live mix</span>
              </span>
              <span className="eq text-[var(--saffron)]" data-on={musicOn} aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
            </button>
            {musicOn && (
              <div className="absolute right-0 top-full pt-2 opacity-0 pointer-events-none group-hover/music:opacity-100 group-hover/music:pointer-events-auto transition-opacity duration-300">
                <div className="glass-strong rounded-2xl px-4 py-3 w-52">
                  <label className="label" htmlFor="vol">
                    Volume
                  </label>
                  <input id="vol" type="range" min={0} max={1} step={0.01} value={volume} onChange={(e) => onVolume(Number(e.target.value))} className="w-full accent-orange-500" />
                </div>
              </div>
            )}
          </div>

          <button type="button" onClick={onOpenCart} className="btn btn-primary h-10 px-4 text-xs" aria-label="Your seats">
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">{cartCount > 0 ? 'Checkout' : bookedCount > 0 ? 'My tickets' : 'Book seats'}</span>
            {cartCount > 0 && (
              <span key={cartCount} className="pop-in grid place-items-center min-w-5 h-5 px-1 rounded-full bg-white text-[var(--sindoor)] text-[11px] font-extrabold tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
