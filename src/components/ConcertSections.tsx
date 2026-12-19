import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Crown, Flame, Gem, Music2, Pause, Play, Sparkles, Star } from 'lucide-react';
import { EVENT, SECTION_MAP, SeatData, SectionId, TIER_ORDER, formatINR } from '../data/venueData';
import { POSTER_URL } from '../lib/ticket';
import { RAMP_OUTLINE } from '../three/builders/stage';
import { Sticker, TornEdge } from './ui/Brand';

/* ------------------------------------------------------------------ */
/* Marquee band                                                        */
/* ------------------------------------------------------------------ */
const WORDS = ['Kirtan', 'Dholak', 'Manjeera', '808 Bass', 'Bhakti', 'Festoons', 'Marigolds', 'Sky Lanterns', 'Open Lawn', 'Harmonium', 'Sing Along'];

export const MarqueeBand: React.FC = () => (
  <div className="relative z-10 -mt-1">
    <TornEdge color="var(--sindoor)" seed={3} />
    <div className="bg-[var(--sindoor)] text-[var(--cream)] py-3 overflow-hidden -rotate-[0.6deg] scale-[1.02]">
      <div className="marquee">
        {[...WORDS, ...WORDS].map((w, i) => (
          <span key={i} className="flex items-center gap-6 pr-6 font-heavy uppercase text-3xl sm:text-4xl whitespace-nowrap">
            {w}
            <span className="text-[var(--marigold)] text-2xl not-italic">✺</span>
          </span>
        ))}
      </div>
    </div>
    <div className="bg-[var(--royal)] text-white py-2 overflow-hidden rotate-[0.8deg] scale-[1.02] -mt-1">
      <div className="marquee marquee-rev">
        {[...WORDS, ...WORDS].reverse().map((w, i) => (
          <span key={i} className="flex items-center gap-5 pr-5 eyebrow !text-[13px] whitespace-nowrap">
            {w} <span className="text-[var(--marigold)]">●</span>
          </span>
        ))}
      </div>
    </div>
    <TornEdge color="var(--royal)" seed={7} flip height={22} />
  </div>
);

/* ------------------------------------------------------------------ */
/* Experience bento                                                    */
/* ------------------------------------------------------------------ */
export const ExperienceSection: React.FC<{ seatCount: number; musicOn: boolean; onToggleMusic: () => void; onSetHour: (h: number) => void; onExplore: () => void }> = ({
  seatCount,
  musicOn,
  onToggleMusic,
  onSetHour,
  onExplore,
}) => {
  const petals = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ l: (i * 37) % 100, d: (i % 7) * 0.9, s: 6 + (i % 4) * 3, c: ['#ffc21a', '#ff8a00', '#e0142c', '#fff3dc'][i % 4] })), []);
  return (
    <section id="experience" className="relative py-24 px-4 sm:px-8 halftone">
      <div className="max-w-[1320px] mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 reveal">
          <h2 className="font-display text-5xl sm:text-7xl leading-[0.95] max-w-3xl">
            A sacred night, <span className="brush font-heavy uppercase text-[var(--marigold)] text-[0.85em]">remixed.</span>
          </h2>
          <p className="text-soft text-lg max-w-md">Temple percussion meets an 808. Sunset aarti turns into a full-on kirtan party under a thousand festoon bulbs.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 auto-rows-[220px]">
          {/* poster tile */}
          <article className="group reveal-3d tilt spot md:col-span-7 md:row-span-2 relative rounded-[32px] overflow-hidden paper p-7 sm:p-9 flex flex-col justify-between" style={{ ['--d' as string]: '0ms' }}>
            <div className="relative z-10 max-w-[55%]">
              <div className="eyebrow text-[var(--sindoor)]">The poster</div>
              <h3 className="font-display text-4xl sm:text-5xl leading-none mt-3">Bhakti in full colour.</h3>
              <p className="mt-3 text-sm opacity-75">Tanpura, dholak, kartals and a temple silhouette — the whole night is built around this artwork.</p>
            </div>
            <img src={POSTER_URL} alt="Bhajan Repost poster" className="absolute -right-6 top-6 w-[52%] rounded-2xl shadow-2xl rotate-[5deg] transition-transform duration-700 group-hover:rotate-[1deg] group-hover:scale-[1.04]" />
            <Sticker text="BHAJAN · KIRTAN · CONCERT · " center={<span className="font-display text-lg">ॐ</span>} size={96} color="var(--royal)" ink="#fff" className="absolute left-[46%] bottom-8 wobble" />
            <div className="relative z-10 flex items-center gap-2 text-xs font-bold opacity-70">
              {EVENT.dateLabel} · {EVENT.timeLabel} · {EVENT.venue}
            </div>
          </article>

          {/* chairs tile */}
          <article className="group reveal-3d tilt spot md:col-span-5 relative rounded-[32px] overflow-hidden p-7 text-white" style={{ background: 'var(--royal)', ['--d' as string]: '80ms' }}>
            <div className="absolute inset-0 halftone opacity-50" style={{ ['--halftone' as string]: 'rgba(255,255,255,.18)' }} />
            <div className="relative">
              <div className="font-heavy text-7xl leading-none">{seatCount.toLocaleString('en-IN')}</div>
              <div className="mt-2 text-lg font-semibold max-w-xs">real chairs — every one of them bookable in 3D.</div>
            </div>
            <button type="button" onClick={onExplore} className="reveal-overlay p-5 text-left text-sm font-bold bg-[var(--marigold)] text-[var(--ink)] flex items-center justify-between cursor-pointer">
              Sit in one now <ArrowUpRight className="w-5 h-5" />
            </button>
          </article>

          {/* sunset tile */}
          <article className="group reveal-3d tilt spot md:col-span-5 relative rounded-[32px] overflow-hidden p-7 text-white" style={{ ['--d' as string]: '160ms' }}>
            <div className="absolute inset-0 sky-cycle" />
            <div className="absolute left-1/2 -translate-x-1/2 w-28 h-28 rounded-full sun-set" style={{ background: 'radial-gradient(circle, #fff6d6, #ffc21a 45%, rgba(255,138,0,0) 70%)' }} />
            <div className="absolute inset-x-0 bottom-0 h-16" style={{ background: 'linear-gradient(0deg, #1b3a12, transparent)' }} />
            <div className="relative flex flex-col h-full justify-between">
              <div>
                <div className="eyebrow opacity-90">6:30 PM</div>
                <div className="font-display text-4xl leading-none mt-2">Sunset aarti</div>
              </div>
              <button type="button" onClick={() => onSetHour(18.75)} className="btn btn-glass self-start px-4 py-2 text-xs !text-white">
                Watch the lawn change <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </article>

          {/* music tile */}
          <article className="group reveal-3d tilt spot md:col-span-4 relative rounded-[32px] overflow-hidden p-7 text-[var(--cream)]" style={{ background: '#160709', ['--d' as string]: '0ms' }}>
            <div className="absolute inset-x-6 bottom-6 top-24 flex items-end gap-1.5">
              {Array.from({ length: 22 }).map((_, i) => (
                <span
                  key={i}
                  className="flex-1 rounded-full eq-bar"
                  style={{
                    background: `linear-gradient(0deg, #e0142c, #ff8a00, #ffc21a)`,
                    animationDelay: `${-((i * 0.137) % 1)}s`,
                    animationPlayState: musicOn ? 'running' : 'paused',
                    height: `${30 + ((i * 41) % 60)}%`,
                  }}
                />
              ))}
            </div>
            <div className="relative flex items-start justify-between">
              <div>
                <div className="font-heavy uppercase text-4xl leading-none">808 × Dholak</div>
                <div className="text-sm opacity-70 mt-1">An original live-mix, right in your browser.</div>
              </div>
              <button type="button" onClick={onToggleMusic} className="btn btn-primary w-12 h-12 !p-0 shrink-0" aria-label={musicOn ? 'Pause' : 'Play'}>
                {musicOn ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>
            </div>
          </article>

          {/* ramp tile */}
          <article className="group reveal-3d tilt spot md:col-span-4 relative rounded-[32px] overflow-hidden p-7 glass" style={{ ['--d' as string]: '80ms' }}>
            <svg viewBox="-6 -20 12 24" className="absolute right-4 top-4 h-[85%] opacity-90" aria-hidden="true">
              <polygon points={RAMP_OUTLINE.map(([x, z]) => `${x},${z}`).join(' ')} fill="none" stroke="url(#rampg)" strokeWidth="0.35" strokeLinejoin="round" className="ramp-draw" />
              <defs>
                <linearGradient id="rampg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#ffc21a" />
                  <stop offset="1" stopColor="#e0142c" />
                </linearGradient>
              </defs>
              <circle cx="0" cy="-8.2" r="0.7" fill="#ff8a00">
                <animate attributeName="r" values="0.5;1;0.5" dur="1.6s" repeatCount="indefinite" />
              </circle>
            </svg>
            <div className="relative max-w-[60%] flex flex-col h-full justify-between">
              <div className="font-heavy uppercase text-4xl leading-none">360° ramp</div>
              <div className="text-sm text-soft">The singer walks right into the crowd — Fan Pit, Lounge and Diamond wrap around her.</div>
            </div>
          </article>

          {/* marigold tile */}
          <article className="group reveal-3d tilt spot md:col-span-4 relative rounded-[32px] overflow-hidden p-7 text-[var(--ink)]" style={{ background: 'var(--grad-warm)', ['--d' as string]: '160ms' }}>
            {petals.map((pt, i) => (
              <span key={i} className="petal absolute -top-4 rounded-[60%_40%_60%_40%]" style={{ left: `${pt.l}%`, width: pt.s, height: pt.s * 0.7, background: pt.c, animationDelay: `${pt.d}s` }} />
            ))}
            <div className="relative flex flex-col h-full justify-between">
              <div className="font-heavy uppercase text-4xl leading-none text-white" style={{ textShadow: '0 2px 0 rgba(120,0,0,.35)' }}>
                Marigold everything
              </div>
              <div className="text-sm font-semibold max-w-[16rem]">Garlands on the truss, diyas along the ramp, petals in the air.</div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* Zones — ticket carousel                                             */
/* ------------------------------------------------------------------ */
const ZONE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  lounge: Crown,
  'fan-pit': Flame,
  diamond: Gem,
  platinum: Star,
  gold: Sparkles,
  silver: Music2,
};

export const ZonesSection: React.FC<{ seats: SeatData[]; bookedSeatIds: Set<string>; onJump: (id: SectionId) => void }> = ({ seats, bookedSeatIds, onJump }) => {
  const scroller = useRef<HTMLDivElement | null>(null);
  const stats = useMemo(() => {
    const m = new Map<string, { open: number; total: number }>();
    seats.forEach((s) => {
      const g = TIER_ORDER.find((gr) => gr.includes(s.sectionId))![0];
      const v = m.get(g) ?? { open: 0, total: 0 };
      v.total++;
      if (!s.isReserved && !bookedSeatIds.has(s.id)) v.open++;
      m.set(g, v);
    });
    return m;
  }, [seats, bookedSeatIds]);

  const scrollBy = (dir: number) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ left: dir * 360, behavior: 'smooth' });
  };

  return (
    <section id="tiers" className="relative py-24 overflow-hidden" style={{ background: 'var(--bg-2)' }}>
      <div className="max-w-[1320px] mx-auto px-4 sm:px-8 flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 reveal">
        <div>
          <div className="eyebrow text-[var(--sindoor)]">Zones & prices</div>
          <h2 className="font-display text-5xl sm:text-7xl leading-[0.95] mt-3">
            Pick your <span className="brush brush-red font-heavy uppercase text-[var(--cream)] text-[0.85em]">vibe.</span>
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-icon !w-12 !h-12" onClick={() => scrollBy(-1)} aria-label="Previous zone">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button type="button" className="btn btn-icon !w-12 !h-12" onClick={() => scrollBy(1)} aria-label="Next zone">
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div
        ref={scroller}
        className="flex gap-5 overflow-x-auto no-scrollbar snap-x snap-mandatory px-4 sm:px-8 pb-6 scroll-px-8"
        style={{ paddingLeft: 'max(1rem, calc((100vw - 1320px) / 2 + 2rem))' }}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') scrollBy(1);
          if (e.key === 'ArrowLeft') scrollBy(-1);
        }}
        aria-label="Zones"
      >
        {TIER_ORDER.map((group, i) => {
          const sec = SECTION_MAP[group[0]];
          const key = Object.keys(ZONE_ICONS).find((k) => group[0].startsWith(k))!;
          const Icon = ZONE_ICONS[key];
          const st = stats.get(group[0])!;
          const pct = Math.round((st.open / st.total) * 100);
          return (
            <article
              key={group[0]}
              className="group ticket reveal-3d snap-start shrink-0 w-[300px] sm:w-[330px] rounded-[30px] overflow-hidden glass-strong transition-transform duration-700 hover:-translate-y-2 hover:-rotate-1"
              style={{ ['--d' as string]: `${i * 70}ms`, ['--cut' as string]: '52%' }}
            >
              <div className="relative h-[230px] p-6 text-white flex flex-col justify-between overflow-hidden" style={{ background: `linear-gradient(140deg, ${sec.accentHex}, ${sec.accent2Hex})` }}>
                <div className="absolute inset-0 halftone opacity-70" style={{ ['--halftone' as string]: 'rgba(255,255,255,.2)' }} />
                <div className="absolute -right-10 -bottom-12 opacity-25 transition-transform duration-700 group-hover:scale-110 group-hover:-rotate-12">
                  <Icon className="w-52 h-52" />
                </div>
                <div className="relative flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-[0.22em] opacity-90">{sec.tierLabel}</span>
                  {sec.elevated && <span className="chip !bg-white/20 !border-white/40 !text-white !py-0.5">Elevated</span>}
                </div>
                <div className="relative">
                  <div className="font-heavy uppercase text-5xl leading-[0.9]">{sec.name.replace(/ (Left|Right)$/, '')}</div>
                  <div className="font-mono text-2xl font-semibold mt-2">
                    {formatINR(sec.price)} <span className="text-sm opacity-80">/ seat</span>
                  </div>
                </div>
              </div>
              <div className="perf mx-6" />
              <div className="p-6">
                <ul className="space-y-2 text-sm text-soft min-h-[104px]">
                  {sec.perks.map((perk) => (
                    <li key={perk} className="flex gap-2.5">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: sec.accentHex }} />
                      {perk}
                    </li>
                  ))}
                </ul>
                <div className="mt-5">
                  <div className="flex justify-between text-xs font-semibold mb-1.5">
                    <span className="text-muted">Availability</span>
                    <span className="tabular-nums">{st.open} of {st.total} left</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--line)' }}>
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${sec.accentHex}, ${sec.accent2Hex})` }} />
                  </div>
                </div>
                <button type="button" onClick={() => onJump(group[0])} className="btn btn-glass w-full mt-5 py-3 text-sm">
                  See the view from here <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </article>
          );
        })}
        <div className="shrink-0 w-4" aria-hidden="true" />
      </div>
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* Setlist                                                             */
/* ------------------------------------------------------------------ */
const SCHEDULE = [
  { t: '4:00', h: 16.25, title: 'Gates open', detail: 'Tilak welcome, chai, prasad and photo walls on the lawn. Early entry for Lounge & Fan Pit.' },
  { t: '5:15', h: 17.3, title: 'Tanpura warm-up', detail: 'Acoustic kartal and tanpura set as the golden hour kicks in.' },
  { t: '6:30', h: 18.75, title: 'Sunset aarti', detail: 'The whole lawn lights up together — diyas, festoons and the first beams.' },
  { t: '7:00', h: 19.6, title: 'Bhajan Repost, live', detail: 'Lead vocalist on the Main Ramp with dholak, drums, harmonium and the 808 drop.' },
  { t: '9:00', h: 21.2, title: 'Maha aarti finale', detail: 'Phone lights up, sky lanterns out, everyone singing together.' },
];

export const SetlistSection: React.FC<{ onSetHour: (h: number) => void }> = ({ onSetHour }) => {
  const [art, setArt] = useState<'poster' | 'floorplan'>('poster');
  return (
    <section id="concert" className="relative py-24 px-4 sm:px-8">
      <div className="max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24 reveal">
            <div className="eyebrow text-[var(--sindoor)]">The setlist · {EVENT.dateLabel}</div>
            <h2 className="font-display text-5xl sm:text-7xl leading-[0.95] mt-3">
              Sunset to <span className="brush font-heavy uppercase text-[var(--marigold)] text-[0.82em]">starlight.</span>
            </h2>
            <div className="mt-8 relative rounded-[28px] overflow-hidden glass p-3">
              <div className="seg absolute top-5 right-5 z-10 !bg-black/40 !border-white/20">
                <button type="button" data-active={art === 'poster'} onClick={() => setArt('poster')} className="!text-white">
                  Poster
                </button>
                <button type="button" data-active={art === 'floorplan'} onClick={() => setArt('floorplan')} className="!text-white">
                  Floorplan
                </button>
              </div>
              <div className="relative aspect-[4/5] rounded-[20px] overflow-hidden bg-[#111]">
                <img
                  key={art}
                  src={art === 'poster' ? POSTER_URL : 'assets/aistudio/IMG-20261218-WA0016_2deffa98.jpg'}
                  alt={art === 'poster' ? 'Event poster' : 'Venue floorplan'}
                  className={`absolute inset-0 w-full h-full fade-in ${art === 'poster' ? 'object-cover' : 'object-contain p-4'}`}
                />
              </div>
            </div>
          </div>
        </div>
        <ol className="lg:col-span-7 lg:pt-28">
          {SCHEDULE.map((s, i) => (
            <li key={s.t} className="reveal" style={{ ['--d' as string]: `${i * 80}ms` }}>
              <button
                type="button"
                onClick={() => onSetHour(s.h)}
                className="group relative w-full text-left grid grid-cols-[auto_1fr_auto] items-center gap-5 sm:gap-8 py-7 border-b-2 border-dashed cursor-pointer overflow-hidden"
                style={{ borderColor: 'var(--line)' }}
              >
                <span className="absolute inset-0 -z-0 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)]" style={{ background: 'linear-gradient(90deg, rgba(255,138,0,.16), transparent)' }} />
                <span className="relative font-heavy text-5xl sm:text-7xl leading-none tabular-nums transition-colors duration-500 group-hover:text-[var(--sindoor)]">
                  {s.t}
                  <span className="text-base align-top ml-1 opacity-60">PM</span>
                </span>
                <span className="relative">
                  <span className="block font-display text-2xl sm:text-3xl leading-tight">{s.title}</span>
                  <span className="block text-sm text-soft mt-1 max-w-md">{s.detail}</span>
                </span>
                <span className="relative grid place-items-center w-12 h-12 rounded-full border-2 transition-all duration-500 group-hover:bg-[var(--sindoor)] group-hover:border-[var(--sindoor)] group-hover:text-white group-hover:-rotate-45" style={{ borderColor: 'var(--line)' }}>
                  <ArrowRight className="w-5 h-5" />
                </span>
              </button>
            </li>
          ))}
          <p className="text-xs text-muted mt-4">Tap a moment to see the lawn at that time. Timings are placeholders.</p>
        </ol>
      </div>
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */
const FAQ = [
  ['What time should I arrive?', 'Gates open at 4 PM. Lounge and Fan Pit holders get early entry — come early for chai and the warm-up set.'],
  ['Is there a dress code?', 'Festive and comfortable. Kurtas, sarees, co-ords, sneakers — it’s an open lawn, so wear shoes you can stand in.'],
  ['Can I change or cancel my seats?', 'Tickets are non-transferable. Refund and change rules will be shared by the organiser before sales open.'],
  ['Is food available?', 'Yes — the food court behind Silver has sattvik snacks, chai and cold drinks all evening.'],
  ['Is parking available?', 'Limited parking near the main courtyard. Cabs and autos can drop you at the entrance arch.'],
  ['Are kids allowed?', 'Everyone is welcome. Children above 5 need their own seat.'],
];

export const FaqSection: React.FC = () => (
  <section id="faq" className="relative py-24 px-4 sm:px-8" style={{ background: 'var(--bg-2)' }}>
    <div className="max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-4 reveal">
        <div className="eyebrow text-[var(--sindoor)]">Good to know</div>
        <h2 className="font-display text-5xl sm:text-6xl leading-[0.95] mt-3">Before you come.</h2>
        <p className="text-soft mt-4 text-sm">Answers are placeholders until the organiser confirms details.</p>
      </div>
      <div className="lg:col-span-8 space-y-3">
        {FAQ.map(([q, a], i) => (
          <details key={q} className="group glass rounded-3xl px-6 py-5 reveal open:shadow-xl transition-shadow" style={{ ['--d' as string]: `${i * 60}ms` }}>
            <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-bold text-lg [&::-webkit-details-marker]:hidden">
              {q}
              <span className="grid place-items-center w-9 h-9 rounded-full shrink-0 transition-all duration-500 group-open:rotate-180 group-open:bg-[var(--sindoor)] group-open:text-white" style={{ background: 'var(--input)' }}>
                <ChevronDown className="w-4 h-4" />
              </span>
            </summary>
            <p className="mt-3 text-soft">{a}</p>
          </details>
        ))}
      </div>
    </div>
  </section>
);

/* ------------------------------------------------------------------ */
/* CTA band + footer                                                   */
/* ------------------------------------------------------------------ */
export const CtaBand: React.FC<{ openSeats: number; onBook: () => void }> = ({ openSeats, onBook }) => (
  <section className="relative">
    <TornEdge color="var(--sindoor)" seed={11} />
    <div className="relative bg-[var(--sindoor)] text-[var(--cream)] px-4 sm:px-8 py-20 overflow-hidden">
      <div className="absolute inset-0 halftone opacity-50" style={{ ['--halftone' as string]: 'rgba(255,194,26,.2)' }} />
      <div className="relative max-w-[1320px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-10">
        <div className="reveal">
          <h2 className="font-display text-6xl sm:text-8xl leading-[0.9]">
            The lawn is
            <br />
            <span className="brush font-heavy uppercase text-[var(--marigold)] text-[0.85em]">filling up.</span>
          </h2>
          <p className="mt-6 text-lg opacity-90">
            <span className="font-heavy text-3xl not-italic">{openSeats.toLocaleString('en-IN')}</span> seats still open across 9 zones.
          </p>
        </div>
        <div className="flex flex-col items-start gap-5 reveal" style={{ ['--d' as string]: '150ms' }}>
          <Sticker text="ONE LAWN · ONE NIGHT · ONE VOICE · " center={<span className="font-heavy text-xl">LIVE</span>} size={130} className="wobble" />
          <button type="button" className="btn btn-royal px-8 py-4 text-base" onClick={onBook}>
            Grab your seat <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
    <TornEdge color="var(--sindoor)" seed={13} flip />
  </section>
);

export const Footer: React.FC = () => (
  <footer className="relative px-4 sm:px-8 pt-16 pb-10 overflow-hidden">
    <div className="max-w-[1320px] mx-auto">
      <div className="flex flex-col md:flex-row justify-between gap-6 text-sm">
        <div>
          <div className="font-display text-2xl">{EVENT.name}</div>
          <div className="text-muted mt-1">
            {EVENT.dateLabel} · {EVENT.timeLabel}
            <br />
            {EVENT.venue}
          </div>
        </div>
        <div className="text-muted md:text-right">
          Open-lawn devotional concert
          <br />
          Interactive 3D seat booking · details are placeholders
        </div>
      </div>
      <div className="mt-12 font-heavy uppercase leading-[0.8] text-[11.6vw] xl:text-[9.6rem] whitespace-nowrap select-none text-[var(--sindoor)] opacity-90 text-center" aria-hidden="true">
        Bhajan<span className="outline-text text-[var(--royal)]">Repost</span>
      </div>
    </div>
  </footer>
);
