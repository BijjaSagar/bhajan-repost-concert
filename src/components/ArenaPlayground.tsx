import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Box,
  Compass,
  Eye,
  EyeOff,
  LayoutGrid,
  Mic,
  Minus,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Sunset,
  Timer,
  Wand2,
} from 'lucide-react';
import { EVENT, SECTION_MAP, SeatData, SectionId, TIER_ORDER, formatINR } from '../data/venueData';
import { ArenaSceneManager, AudioFrame, CameraMode } from '../three/ArenaSceneManager';
import { formatHour, phaseFor, SUNSET_HOUR, ThemeMode } from '../lib/showTime';
import { findBestAvailable } from '../lib/bestAvailable';
import { Sticker, Wordmark } from './ui/Brand';
import { SeatTicketCard } from './arena/SeatTicketCard';
import { VenueMap2D } from './arena/VenueMap2D';
import { ZoneRail } from './arena/ZoneRail';

interface ArenaPlaygroundProps {
  seats: SeatData[];
  activeSectionId: SectionId;
  previewSeat: SeatData | null;
  cartSeatIds: Set<string>;
  cartSeats: SeatData[];
  bookedSeatIds: Set<string>;
  cameraMode: CameraMode;
  showHour: number;
  themeMode: ThemeMode;
  musicOn: boolean;
  holdUntil: number | null;
  onShowHour: (h: number) => void;
  onAutoTime: () => void;
  onToggleMusic: () => void;
  onSelectSection: (sectionId: SectionId) => void;
  onSelectSeatForPreview: (seat: SeatData) => void;
  onPreviewSeatNoFly: (seat: SeatData) => void;
  onToggleCartSeat: (seat: SeatData) => void;
  onAddSeats: (seats: SeatData[]) => void;
  onChangeCameraMode: (mode: CameraMode) => void;
  onCheckout: () => void;
  audioProvider: () => AudioFrame;
  sceneRefOut: React.MutableRefObject<ArenaSceneManager | null>;
}

export const ArenaPlayground: React.FC<ArenaPlaygroundProps> = (p) => {
  const { seats, activeSectionId, previewSeat, cartSeatIds, cartSeats, bookedSeatIds, cameraMode, showHour, themeMode, musicOn, sceneRefOut } = p;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  const [exploring, setExploring] = useState(false);
  const [view, setView] = useState<'3d' | 'map'>('3d');
  const [uiHidden, setUiHidden] = useState(false);
  const [railTab, setRailTab] = useState<'zones' | 'map'>('zones');
  const [mobileSheet, setMobileSheet] = useState(false);
  const [isFlying, setIsFlying] = useState(false);
  const [hovered, setHovered] = useState<{ seat: SeatData; x: number; y: number } | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [bestOpen, setBestOpen] = useState(false);
  const [qty, setQty] = useState(2);
  const [bestMsg, setBestMsg] = useState('');
  const [now, setNow] = useState(Date.now());

  const cb = useRef(p);
  cb.current = p;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let manager: ArenaSceneManager | null = null;
    try {
      manager = new ArenaSceneManager(mount, seats, {
        onSeatClick: (seat) => {
          const taken = seat.isReserved || cb.current.bookedSeatIds.has(seat.id);
          if (!taken) {
            setExploring(true);
            cb.current.onSelectSeatForPreview(seat);
          }
        },
        onSectionClick: (id) => {
          setExploring(true);
          cb.current.onSelectSection(id);
        },
        onSeatHover: (seat, pos) => setHovered(seat && pos ? { seat, x: pos.x, y: pos.y } : null),
        onCameraFlightStateChange: setIsFlying,
        onReady: () => setTimeout(() => setReady(true), 300),
      });
      manager.setAudioProvider(() => cb.current.audioProvider());
      manager.setShowHour(cb.current.showHour, true);
      sceneRefOut.current = manager;
    } catch (e) {
      console.error(e);
      setWebglError(true);
      setReady(true);
    }
    return () => {
      manager?.dispose();
      sceneRefOut.current = null;
    };
  }, [seats, sceneRefOut]);

  useEffect(() => {
    sceneRefOut.current?.syncSeatStates(previewSeat?.id ?? null, cartSeatIds, bookedSeatIds);
  }, [previewSeat, cartSeatIds, bookedSeatIds, sceneRefOut, ready]);

  useEffect(() => {
    sceneRefOut.current?.setShowHour(showHour);
  }, [showHour, sceneRefOut]);

  // any deliberate navigation (from elsewhere on the page) opens explore mode
  useEffect(() => {
    if (cameraMode !== 'arena' || previewSeat) setExploring(true);
  }, [cameraMode, previewSeat]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA'].includes(t.tagName)) return;
      if (e.key.toLowerCase() === 'h') setUiHidden((v) => !v);
      if (e.key === 'Escape') setUiHidden(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!p.holdUntil) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [p.holdUntil]);

  const holdLeft = p.holdUntil ? Math.max(0, p.holdUntil - now) : 0;
  const holdLabel = `${Math.floor(holdLeft / 60000)}:${String(Math.floor((holdLeft % 60000) / 1000)).padStart(2, '0')}`;

  const minPrice = useMemo(() => Math.min(...TIER_ORDER.map((g) => SECTION_MAP[g[0]].price)), []);
  const openTotal = useMemo(() => seats.filter((s) => !s.isReserved && !bookedSeatIds.has(s.id)).length, [seats, bookedSeatIds]);

  const previewTaken = !!previewSeat && (previewSeat.isReserved || bookedSeatIds.has(previewSeat.id));
  const previewInCart = !!previewSeat && cartSeatIds.has(previewSeat.id);
  const phase = phaseFor(showHour);
  const TimeIcon = showHour < 17.6 ? Sun : showHour < 19.2 ? Sunset : Moon;

  const startExploring = () => {
    setExploring(true);
    p.onSelectSection(activeSectionId);
  };

  const pickBest = () => {
    const group = TIER_ORDER.find((g) => g.includes(activeSectionId)) ?? [activeSectionId];
    const unavailable = new Set([...bookedSeatIds, ...cartSeatIds]);
    const run = findBestAvailable(seats, group, qty, unavailable);
    if (!run) {
      setBestMsg(`No ${qty} seats together left here — try fewer or another zone.`);
      return;
    }
    setBestMsg('');
    setBestOpen(false);
    p.onAddSeats(run);
    p.onSelectSeatForPreview(run[Math.floor(run.length / 2)]);
  };

  const pickFromMap = (s: SeatData) => {
    p.onPreviewSeatNoFly(s);
  };

  /* --------------------------------- UI blocks --------------------------------- */
  const controlBar = (
    <div className="glass-strong rounded-full p-1.5 flex items-center gap-1.5">
      <div className="seg !border-0 !bg-transparent" role="radiogroup" aria-label="Camera">
        <button type="button" data-active={view === '3d' && (cameraMode === 'arena' || cameraMode === 'section')} onClick={() => { setView('3d'); p.onChangeCameraMode('arena'); }}>
          <Compass className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Lawn</span>
        </button>
        <button
          type="button"
          data-active={view === '3d' && cameraMode === 'seat'}
          onClick={() => {
            setView('3d');
            const s = previewSeat ?? seats.find((x) => x.sectionId === activeSectionId && !x.isReserved && !bookedSeatIds.has(x.id));
            if (s) p.onSelectSeatForPreview(s);
          }}
        >
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Seat view</span>
        </button>
        <button type="button" data-active={view === '3d' && cameraMode === 'ramp'} onClick={() => { setView('3d'); p.onChangeCameraMode('ramp'); }}>
          <Mic className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Singer</span>
        </button>
      </div>
      <span className="w-px h-7 bg-[var(--line)] hidden md:block" />
      <div className="hidden md:flex items-center gap-2.5 pl-1 pr-2">
        <span className="grid place-items-center w-8 h-8 rounded-full text-white shrink-0 transition-all duration-700" style={{ background: showHour < SUNSET_HOUR ? 'var(--grad-warm)' : 'var(--grad-cool)' }}>
          <TimeIcon className="w-4 h-4" />
        </span>
        <div className="w-44">
          <div className="flex items-center justify-between text-[11px] leading-none mb-1.5">
            <span className="font-mono font-semibold tabular-nums">{formatHour(showHour)}</span>
            <span className="text-muted truncate ml-2">{themeMode === 'auto' ? 'Live · ' : ''}{phase.label}</span>
          </div>
          <input className="range" type="range" min={16} max={22} step={0.25} value={showHour} onChange={(e) => p.onShowHour(Number(e.target.value))} aria-label="Show time" />
        </div>
        <button type="button" className="btn btn-icon !w-8 !h-8" data-active={themeMode === 'auto'} onClick={p.onAutoTime} title="Follow the real clock" aria-label="Follow the real clock">
          <Sparkles className="w-3.5 h-3.5" />
        </button>
      </div>
      <span className="w-px h-7 bg-[var(--line)]" />
      <button type="button" className="btn btn-icon !w-9 !h-9" onClick={() => setUiHidden(true)} title="Cinema mode (H)" aria-label="Hide interface">
        <EyeOff className="w-4 h-4" />
      </button>
    </div>
  );

  const bestAvailable = (
    <div className="relative">
      <button type="button" className="btn btn-royal px-4 py-2.5 text-xs" onClick={() => setBestOpen((v) => !v)} aria-expanded={bestOpen}>
        <Wand2 className="w-4 h-4" /> Best available
      </button>
      {bestOpen && (
        <div className="absolute top-full right-0 mt-2 w-72 glass-strong rounded-3xl p-4 pop-in z-30">
          <div className="text-sm font-bold">How many of you?</div>
          <div className="text-xs text-muted">We'll find seats together in {SECTION_MAP[activeSectionId].name.replace(/ (Left|Right)$/, '')}.</div>
          <div className="flex items-center justify-between mt-3">
            <button type="button" className="btn btn-icon" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Fewer">
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-heavy text-4xl tabular-nums">{qty}</span>
            <button type="button" className="btn btn-icon" onClick={() => setQty((q) => Math.min(8, q + 1))} aria-label="More">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          {bestMsg && <p className="text-xs text-[var(--sindoor)] mt-2 font-semibold">{bestMsg}</p>}
          <button type="button" className="btn btn-primary w-full mt-3 py-2.5 text-sm" onClick={pickBest}>
            Find {qty} seat{qty > 1 ? 's' : ''} <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );

  const rail = (
    <ZoneRail
      seats={seats}
      activeSectionId={activeSectionId}
      previewSeat={previewSeat}
      cartSeatIds={cartSeatIds}
      cartSeats={cartSeats}
      bookedSeatIds={bookedSeatIds}
      tab={railTab}
      onTab={setRailTab}
      onSelectSection={(id) => {
        setExploring(true);
        p.onSelectSection(id);
      }}
      onPickSeat={(s) => (view === 'map' ? pickFromMap(s) : p.onSelectSeatForPreview(s))}
      onRemoveSeat={p.onToggleCartSeat}
      onCheckout={p.onCheckout}
      className="h-full"
    />
  );

  return (
    <section id="arena" aria-label="Interactive 3D concert lawn" className="relative w-full h-[100svh] min-h-[640px] overflow-hidden" style={{ background: 'var(--bg)' }}>
      <div ref={mountRef} className={`absolute inset-0 transition-[filter,transform] duration-700 ${view === 'map' ? 'blur-md scale-[1.03] brightness-75' : ''}`} />

      {/* cinematic vignette */}
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(120% 90% at 55% 45%, transparent 55%, rgba(10,2,4,.38) 100%)' }} />

      {/* loading veil */}
      <div className={`absolute inset-0 z-[45] grid place-items-center transition-opacity duration-1000 paper ${ready ? 'opacity-0 pointer-events-none' : 'opacity-100'}`} aria-hidden={ready}>
        <div className="text-center">
          <Wordmark size="lg" />
          <div className="loader-orb mx-auto mt-8" />
          <div className="mt-4 text-sm font-semibold opacity-70">Setting up the lawn — chairs, lights & marigolds</div>
        </div>
      </div>

      {webglError && (
        <div className="absolute inset-0 grid place-items-center p-8 text-center z-10">
          <div className="max-w-md glass rounded-3xl p-6">
            <p className="text-sm text-soft">Your browser can't show the 3D lawn. Switch to the seat map to book.</p>
          </div>
        </div>
      )}

      {/* ===================== INTRO ===================== */}
      <div className={`absolute inset-0 z-20 transition-all duration-1000 ${exploring || uiHidden ? 'opacity-0 pointer-events-none -translate-x-6' : 'opacity-100'}`} aria-hidden={exploring}>
        <div className="absolute inset-y-0 left-0 w-full lg:w-[64%] pointer-events-none" style={{ background: 'linear-gradient(90deg, var(--scrim) 0%, var(--scrim) 30%, transparent 100%)' }} />
        <div className="absolute inset-x-0 bottom-0 h-1/2 lg:hidden pointer-events-none" style={{ background: 'linear-gradient(0deg, var(--scrim), transparent)' }} />
        {exploring ? null : (
          <div className="relative h-full max-w-[1440px] mx-auto px-5 sm:px-10 flex flex-col justify-end lg:justify-center pb-28 lg:pb-10 pt-24">
            <div className="eyebrow flex items-center gap-2 float-in" style={{ ['--d' as string]: '60ms' }}>
              <span className="w-2 h-2 rounded-full bg-[var(--sindoor)] animate-pulse" /> Bhajan kirtan concert · live on the lawn
            </div>
            <div className="relative mt-4 w-fit">
              <Wordmark size="xl" />
              <Sticker
                text="SIT BEFORE YOU BOOK · LIVE 3D LAWN · "
                center={<span className="font-heavy text-2xl">3D</span>}
                size={112}
                className="absolute -right-24 top-2 hidden xl:grid wobble"
              />
            </div>
            <p className="mt-6 text-base sm:text-lg max-w-[34rem] text-soft float-in" style={{ ['--d' as string]: '500ms' }}>
              Dholak, harmonium and an 808 drop under festoon lights. Fly around the lawn, sit in any chair, and book the exact view you want.
            </p>

            {/* ticket stub info strip */}
            <div className="mt-7 w-fit max-w-full glass rounded-2xl flex items-stretch overflow-x-auto no-scrollbar float-in" style={{ ['--d' as string]: '640ms' }}>
              {[
                ['Date', EVENT.dateLabel],
                ['Gates', EVENT.timeLabel],
                ['Venue', 'Oracle Lifestyle Epoma'],
              ].map(([k, v], i) => (
                <div key={k} className={`px-5 py-3 shrink-0 ${i ? 'border-l-2 border-dashed' : ''}`} style={{ borderColor: 'var(--line)' }}>
                  <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted">{k}</div>
                  <div className="font-bold text-sm sm:text-base whitespace-nowrap">{v}</div>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3 float-in" style={{ ['--d' as string]: '780ms' }}>
              <button type="button" className="btn btn-primary px-7 py-4 text-sm sm:text-base" onClick={startExploring} disabled={!ready}>
                Explore the lawn in 3D <ArrowRight className="w-5 h-5" />
              </button>
              <button type="button" className="btn btn-glass px-5 py-4 text-sm" onClick={p.onToggleMusic}>
                <span className="eq text-[var(--saffron)]" data-on={musicOn} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                {musicOn ? 'Pause the beat' : 'Play the beat'}
              </button>
            </div>

            <dl className="mt-9 hidden sm:flex gap-8 float-in" style={{ ['--d' as string]: '900ms' }}>
              {[
                [openTotal.toLocaleString('en-IN'), 'seats open'],
                ['9', 'zones'],
                [formatINR(minPrice), 'starting at'],
              ].map(([v, l]) => (
                <div key={l}>
                  <dt className="sr-only">{l}</dt>
                  <dd className="font-heavy text-3xl leading-none">{v}</dd>
                  <dd className="text-xs text-muted mt-1">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        <button
          type="button"
          onClick={() => document.getElementById('experience')?.scrollIntoView({ behavior: 'smooth' })}
          className="absolute bottom-6 right-6 hidden lg:flex btn btn-glass px-4 py-2.5 text-xs"
        >
          Scroll for the night <ArrowDown className="w-4 h-4" />
        </button>
      </div>

      {/* ===================== EXPLORE ===================== */}
      <div className={`absolute inset-0 z-20 pointer-events-none transition-opacity duration-700 ${exploring && !uiHidden ? 'opacity-100' : 'opacity-0'}`}>
        {exploring && !uiHidden && (
          <>
            {/* top-left lockup + mode switch */}
            <div className="absolute left-4 sm:left-6 top-[84px] pointer-events-auto flex items-start gap-3 fade-in">
              <button type="button" className="btn btn-icon shrink-0" onClick={() => { setExploring(false); setView('3d'); p.onChangeCameraMode('arena'); }} aria-label="Back to intro">
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <div className="font-heavy uppercase text-2xl leading-none" style={{ textShadow: 'var(--overlay-text-shadow)' }}>
                  {view === 'map' ? 'Seat map' : cameraMode === 'seat' && previewSeat ? `Your view · ${previewSeat.label}` : cameraMode === 'ramp' ? 'On the ramp' : SECTION_MAP[activeSectionId].name}
                </div>
                <div className="text-xs font-semibold mt-1 text-soft max-w-[18rem]" style={{ textShadow: 'var(--overlay-text-shadow)' }}>
                  {view === 'map' ? 'Scroll to zoom · drag to move · hover the prices' : cameraMode === 'seat' ? 'Drag to look around from this chair' : 'Click any chair to sit in it'}
                </div>
              </div>
            </div>

            <div className="absolute left-1/2 -translate-x-1/2 top-[84px] z-30 pointer-events-auto hidden md:block fade-in">
              <div className="glass-strong rounded-full p-1.5 flex items-center gap-1.5">
                <div className="seg !border-0 !bg-transparent">
                  <button type="button" data-active={view === '3d'} onClick={() => setView('3d')}>
                    <Box className="w-3.5 h-3.5" /> 3D lawn
                  </button>
                  <button type="button" data-active={view === 'map'} onClick={() => setView('map')}>
                    <LayoutGrid className="w-3.5 h-3.5" /> Seat map
                  </button>
                </div>
                {bestAvailable}
              </div>
            </div>

            {/* right rail */}
            <div className="absolute right-4 sm:right-6 top-[84px] bottom-6 w-[360px] pointer-events-auto hidden lg:block slide-in-right">
              {rail}
            </div>

            {/* seat ticket card */}
            {previewSeat && (
              <div className="absolute left-4 sm:left-6 bottom-[92px] w-[340px] pointer-events-auto hidden lg:block">
                <SeatTicketCard
                  seat={previewSeat}
                  inCart={previewInCart}
                  taken={previewTaken}
                  inSeatView={view === '3d' && cameraMode === 'seat'}
                  onToggle={() => p.onToggleCartSeat(previewSeat)}
                  onSit={() => {
                    setView('3d');
                    p.onSelectSeatForPreview(previewSeat);
                  }}
                />
              </div>
            )}

            {/* hold timer */}
            {p.holdUntil && cartSeats.length > 0 && (
              <div className="absolute left-1/2 -translate-x-1/2 top-[140px] pointer-events-auto hidden md:block pop-in">
                <div className="chip !py-1.5 !px-3" style={{ borderColor: holdLeft < 120000 ? 'var(--sindoor)' : undefined }}>
                  <Timer className="w-3.5 h-3.5 text-[var(--saffron)]" />
                  {cartSeats.length} seat{cartSeats.length > 1 ? 's' : ''} held for you · <span className="font-mono tabular-nums font-bold">{holdLabel}</span>
                </div>
              </div>
            )}

            {/* bottom control bar */}
            <div className="absolute left-1/2 -translate-x-1/2 bottom-6 pointer-events-auto hidden lg:block slide-in-up" style={{ ['--d' as string]: '120ms' }}>
              {controlBar}
            </div>

            {/* 2D seat map overlay */}
            {view === 'map' && (
              <div className="absolute left-4 lg:left-[380px] right-4 lg:right-[396px] top-[140px] bottom-[100px] pointer-events-auto glass-strong rounded-[28px] overflow-hidden pop-in hidden md:block">
                <VenueMap2D
                  seats={seats}
                  previewSeatId={previewSeat?.id ?? null}
                  cartSeatIds={cartSeatIds}
                  bookedSeatIds={bookedSeatIds}
                  activeSectionId={activeSectionId}
                  onPick={pickFromMap}
                />
              </div>
            )}

            {/* mobile bottom */}
            <div className="lg:hidden absolute inset-x-2 bottom-2 pointer-events-auto space-y-2">
              {mobileSheet && <div className="h-[52svh] pop-in">{rail}</div>}
              {previewSeat && !mobileSheet && (
                <SeatTicketCard
                  seat={previewSeat}
                  inCart={previewInCart}
                  taken={previewTaken}
                  inSeatView={cameraMode === 'seat'}
                  onToggle={() => p.onToggleCartSeat(previewSeat)}
                  onSit={() => p.onSelectSeatForPreview(previewSeat)}
                />
              )}
              <div className="flex items-center gap-2">
                <div className="flex-1">{controlBar}</div>
                <button type="button" className="btn btn-primary h-12 px-4 text-xs shrink-0" onClick={() => setMobileSheet((v) => !v)}>
                  {mobileSheet ? 'Close' : cartSeats.length ? `Zones · ${cartSeats.length}` : 'Zones'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* flight indicator */}
      <div className={`absolute left-1/2 -translate-x-1/2 bottom-24 z-20 transition-all duration-500 ${isFlying && exploring ? 'opacity-100' : 'opacity-0 translate-y-2 pointer-events-none'}`}>
        <span className="chip">
          <span className="w-2 h-2 rounded-full bg-[var(--saffron)] animate-pulse" /> Gliding to your view…
        </span>
      </div>

      {/* cinema mode restore */}
      {uiHidden && (
        <button type="button" className="absolute right-6 bottom-6 z-30 btn btn-glass px-4 py-2.5 text-xs fade-in" onClick={() => setUiHidden(false)}>
          <Eye className="w-4 h-4" /> Show interface (H)
        </button>
      )}

      {/* hover tooltip */}
      {hovered && view === '3d' && (
        <div className="pointer-events-none fixed z-50 glass-strong rounded-2xl px-3.5 py-2.5 text-xs fade-in" style={{ left: Math.min(hovered.x + 16, window.innerWidth - 240), top: Math.max(hovered.y - 76, 80) }}>
          <div className="flex items-center justify-between gap-5 font-bold">
            <span>
              {SECTION_MAP[hovered.seat.sectionId].shortName} · Row {hovered.seat.rowLabel} · {hovered.seat.colNumber}
            </span>
            <span className="font-mono text-[var(--sindoor)] tabular-nums">{formatINR(hovered.seat.price)}</span>
          </div>
          <div className="mt-0.5 text-soft">{hovered.seat.isReserved || bookedSeatIds.has(hovered.seat.id) ? 'Taken' : `${hovered.seat.distanceToRamp} m to singer · click to sit here`}</div>
        </div>
      )}
    </section>
  );
};
