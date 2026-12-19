import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, Scan } from 'lucide-react';
import { SECTION_MAP, SeatData, SectionId, TIER_ORDER, VENUE_SECTIONS, formatINR } from '../../data/venueData';
import { RAMP_OUTLINE } from '../../three/builders/stage';

interface Props {
  seats: SeatData[];
  previewSeatId: string | null;
  cartSeatIds: Set<string>;
  bookedSeatIds: Set<string>;
  activeSectionId: SectionId;
  onPick: (s: SeatData) => void;
}

const FULL = { x: -21, y: -27, w: 42, h: 54 };
const groupName = (id: SectionId) => SECTION_MAP[id].name.replace(/ (Left|Right)$/, '');

/** seats.io-style full venue seat map: price legend, hover highlight, zoom & pan */
export const VenueMap2D: React.FC<Props> = ({ seats, previewSeatId, cartSeatIds, bookedSeatIds, activeSectionId, onPick }) => {
  const [vb, setVb] = useState(FULL);
  const [focusGroup, setFocusGroup] = useState<number | null>(null);
  const [hover, setHover] = useState<{ s: SeatData; x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drag = useRef<{ x: number; y: number; vb: typeof FULL; moved: boolean } | null>(null);

  const groupOf = useMemo(() => {
    const m = new Map<SectionId, number>();
    TIER_ORDER.forEach((g, i) => g.forEach((id) => m.set(id, i)));
    return m;
  }, []);

  // zoom toward the active section when it changes
  useEffect(() => {
    const sec = SECTION_MAP[activeSectionId];
    const xs = sec.polygon.map((p) => p.x);
    const zs = sec.polygon.map((p) => p.z);
    const pad = 4;
    const w = Math.max(18, Math.max(...xs) - Math.min(...xs) + pad * 2);
    const h = w * (FULL.h / FULL.w);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
    const cz = (Math.max(...zs) + Math.min(...zs)) / 2;
    setVb({ x: cx - w / 2, y: cz - h / 2, w, h });
  }, [activeSectionId]);

  const zoom = useCallback((factor: number, cx?: number, cy?: number) => {
    setVb((v) => {
      const w = Math.min(FULL.w * 1.2, Math.max(6, v.w * factor));
      const h = w * (FULL.h / FULL.w);
      const px = cx ?? v.x + v.w / 2;
      const py = cy ?? v.y + v.h / 2;
      return { x: px - ((px - v.x) / v.w) * w, y: py - ((py - v.y) / v.h) * h, w, h };
    });
  }, []);

  const toWorld = (clientX: number, clientY: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    // preserveAspectRatio meet: compute scale
    const s = Math.min(r.width / vb.w, r.height / vb.h);
    const ox = (r.width - vb.w * s) / 2;
    const oy = (r.height - vb.h * s) / 2;
    return { x: vb.x + (clientX - r.left - ox) / s, y: vb.y + (clientY - r.top - oy) / s, s };
  };

  const onWheel = (e: React.WheelEvent) => {
    const p = toWorld(e.clientX, e.clientY);
    zoom(e.deltaY > 0 ? 1.15 : 0.87, p.x, p.y);
  };

  return (
    <div className="relative w-full h-full select-none flex flex-col">
      {/* price category legend (hover to highlight) */}
      <div className="shrink-0 flex gap-1.5 overflow-x-auto no-scrollbar px-3 py-3 border-b" style={{ borderColor: 'var(--line)' }}>
        {TIER_ORDER.map((g, i) => {
          const sec = SECTION_MAP[g[0]];
          const on = focusGroup === null || focusGroup === i;
          return (
            <button
              key={g[0]}
              type="button"
              onMouseEnter={() => setFocusGroup(i)}
              onMouseLeave={() => setFocusGroup(null)}
              onFocus={() => setFocusGroup(i)}
              onBlur={() => setFocusGroup(null)}
              className="chip shrink-0 cursor-pointer transition-all duration-300 hover:-translate-y-0.5"
              style={{ opacity: on ? 1 : 0.45 }}
            >
              <i className="w-3 h-3 rounded-full" style={{ background: `linear-gradient(135deg, ${sec.accentHex}, ${sec.accent2Hex})` }} />
              <span className="font-bold">{groupName(g[0])}</span>
              <span className="font-mono text-muted">{formatINR(sec.price)}</span>
            </button>
          );
        })}
      </div>

      <svg
        ref={svgRef}
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        className="w-full flex-1 min-h-0 touch-none cursor-grab active:cursor-grabbing"
        style={{ transition: drag.current ? 'none' : undefined }}
        onWheel={onWheel}
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture?.(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, vb, moved: false };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const d = drag.current;
          const r = svgRef.current!.getBoundingClientRect();
          const s = Math.min(r.width / d.vb.w, r.height / d.vb.h);
          const dx = (e.clientX - d.x) / s;
          const dy = (e.clientY - d.y) / s;
          if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4) d.moved = true;
          setVb({ ...d.vb, x: d.vb.x - dx, y: d.vb.y - dy });
        }}
        onPointerUp={() => {
          setTimeout(() => (drag.current = null), 0);
        }}
        role="img"
        aria-label="Full venue seat map"
      >
        <defs>
          <linearGradient id="vm-stage" x1="0" x2="1">
            <stop offset="0" stopColor="#ffc21a" />
            <stop offset="0.5" stopColor="#ff8a00" />
            <stop offset="1" stopColor="#e0142c" />
          </linearGradient>
          <filter id="vm-glow">
            <feGaussianBlur stdDeviation="0.25" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect x="-12.5" y="-25.4" width="25" height="6.6" rx="0.8" fill="url(#vm-stage)" />
        <text x="0" y="-21.4" textAnchor="middle" fontSize="2" fontWeight="900" fill="#fff" fontStyle="italic" letterSpacing="0.3">
          MAIN STAGE
        </text>
        <polygon points={RAMP_OUTLINE.map(([x, z]) => `${x},${z}`).join(' ')} fill="var(--surface-solid)" stroke="#ff8a00" strokeWidth="0.2" />
        <circle cx="0" cy="-8.2" r="1.2" fill="none" stroke="#ffc21a" strokeWidth="0.12" strokeDasharray="0.3 0.2" />
        <text x="0" y="-7.9" textAnchor="middle" fontSize="0.8" fontWeight="800" fill="#ff8a00">
          SINGER
        </text>

        {VENUE_SECTIONS.map((sec) => (
          <g key={sec.id}>
            <polygon
              points={sec.polygon.map((p) => `${p.x},${p.z}`).join(' ')}
              fill={sec.accentHex}
              fillOpacity={sec.id === activeSectionId ? 0.12 : 0.05}
              stroke={sec.accentHex}
              strokeOpacity={sec.id === activeSectionId ? 0.7 : 0.25}
              strokeWidth="0.1"
            />
          </g>
        ))}

        {seats.map((s) => {
          const sec = SECTION_MAP[s.sectionId];
          const taken = s.isReserved || bookedSeatIds.has(s.id);
          const mine = bookedSeatIds.has(s.id);
          const inCart = cartSeatIds.has(s.id);
          const preview = s.id === previewSeatId;
          const dim = focusGroup !== null && groupOf.get(s.sectionId) !== focusGroup;
          const r = sec.chairStyle === 'lounge' ? 0.4 : 0.29;
          return (
            <circle
              key={s.id}
              className="seat-dot"
              cx={s.position[0]}
              cy={s.position[2]}
              r={preview ? r + 0.08 : r}
              fill={preview ? '#ffc21a' : inCart ? '#25e6a5' : mine ? '#c9a7ff' : taken ? 'var(--line)' : sec.accentHex}
              stroke={preview || inCart ? '#fff' : 'none'}
              strokeWidth="0.08"
              opacity={dim ? 0.12 : taken && !mine ? 0.6 : 1}
              filter={preview ? 'url(#vm-glow)' : undefined}
              onPointerEnter={(e) => setHover({ s, x: e.clientX, y: e.clientY })}
              onPointerLeave={() => setHover(null)}
              onClick={() => {
                if (drag.current?.moved) return;
                if (!taken) onPick(s);
              }}
              style={{ cursor: taken ? 'not-allowed' : 'pointer', transition: 'opacity .3s ease' }}
            />
          );
        })}
      </svg>

      {/* zoom controls */}
      <div className="absolute right-3 bottom-3 flex flex-col gap-1.5">
        <button type="button" className="btn btn-icon" onClick={() => zoom(0.75)} aria-label="Zoom in">
          <Plus className="w-4 h-4" />
        </button>
        <button type="button" className="btn btn-icon" onClick={() => zoom(1.33)} aria-label="Zoom out">
          <Minus className="w-4 h-4" />
        </button>
        <button type="button" className="btn btn-icon" onClick={() => setVb(FULL)} aria-label="Fit whole venue">
          <Scan className="w-4 h-4" />
        </button>
      </div>

      {hover && (
        <div className="pointer-events-none fixed z-[60] glass-strong rounded-2xl px-3.5 py-2.5 text-xs fade-in" style={{ left: hover.x + 14, top: hover.y - 64 }}>
          <div className="flex items-center gap-4 font-bold">
            <span>
              {SECTION_MAP[hover.s.sectionId].shortName} · Row {hover.s.rowLabel} · Seat {hover.s.colNumber}
            </span>
            <span className="font-mono text-[var(--sindoor)]">{formatINR(hover.s.price)}</span>
          </div>
          <div className="text-muted mt-0.5">
            {hover.s.isReserved || bookedSeatIds.has(hover.s.id) ? 'Taken' : `${hover.s.distanceToRamp} m to singer · ${hover.s.sightlineNote}`}
          </div>
        </div>
      )}
    </div>
  );
};
