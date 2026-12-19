import React from 'react';
import { SeatData, SectionId, VENUE_SECTIONS } from '../../data/venueData';

interface Props {
  activeSectionId: SectionId;
  previewSeat: SeatData | null;
  cartSeats: SeatData[];
  onSelectSection: (id: SectionId) => void;
}

const LABEL_POS: Partial<Record<SectionId, [number, number]>> = {
  'fan-pit-left': [-10.5, -14.6],
  'fan-pit-right': [10.5, -14.6],
  'diamond-left': [-10.5, -0.2],
  'diamond-right': [10.5, -0.2],
};

export const FloorplanMini: React.FC<Props> = React.memo(({ activeSectionId, previewSeat, cartSeats, onSelectSection }) => {
  return (
    <svg viewBox="-20.5 -27 41 53.5" className="w-full h-full select-none" role="img" aria-label="Venue floorplan. Click a section to fly there.">
      <defs>
        <linearGradient id="fp-stage" x1="0" x2="1">
          <stop offset="0" stopColor="#ff9f1c" />
          <stop offset="0.5" stopColor="#ff3e9a" />
          <stop offset="1" stopColor="#7c5cff" />
        </linearGradient>
        <filter id="fp-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="0.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect x="-12.5" y="-25.5" width="25" height="6.6" rx="1.4" fill="url(#fp-stage)" opacity="0.9" />
      <text x="0" y="-21.6" textAnchor="middle" fill="#fff" fontSize="2.2" fontWeight="800" letterSpacing="0.4">
        STAGE
      </text>
      <path
        d="M -1.75 -18.7 L 1.75 -18.7 L 1.75 -11.4 L 3.2 -10.2 L 3.2 -6.2 L 1.75 -5.0 L 1.75 2.8 L -1.75 2.8 L -1.75 -5.0 L -3.2 -6.2 L -3.2 -10.2 L -1.75 -11.4 Z"
        fill="var(--surface-solid)"
        stroke="#ffc93c"
        strokeWidth="0.35"
      />
      <text x="0" y="-7.6" textAnchor="middle" fill="#ff9f1c" fontSize="1.5" fontWeight="800">
        RAMP
      </text>

      {VENUE_SECTIONS.map((sec) => {
        const pts = sec.polygon.map((p) => `${p.x},${p.z}`).join(' ');
        const active = sec.id === activeSectionId;
        const cx = LABEL_POS[sec.id]?.[0] ?? sec.polygon.reduce((a, b) => a + b.x, 0) / sec.polygon.length;
        const cy = LABEL_POS[sec.id]?.[1] ?? sec.polygon.reduce((a, b) => a + b.z, 0) / sec.polygon.length;
        return (
          <g key={sec.id} onClick={() => onSelectSection(sec.id)} className="cursor-pointer group" role="button" aria-label={`${sec.name}, ₹${sec.price}`}>
            <polygon
              points={pts}
              fill={sec.accentHex}
              fillOpacity={active ? 0.95 : 0.55}
              stroke={active ? '#ffffff' : sec.accentHex}
              strokeWidth={active ? 0.6 : 0.2}
              filter={active ? 'url(#fp-glow)' : undefined}
              className="transition-all duration-300 group-hover:[fill-opacity:0.85]"
            />
            <text x={cx} y={cy + 0.6} textAnchor="middle" fill="#fff" fontSize={sec.elevated ? 1.45 : 1.75} fontWeight="800" style={{ pointerEvents: 'none' }}>
              {sec.shortName.toUpperCase()}
            </text>
          </g>
        );
      })}

      {cartSeats.map((s) => (
        <circle key={s.id} cx={s.position[0]} cy={s.position[2]} r="0.55" fill="#25e6a5" stroke="#fff" strokeWidth="0.18" />
      ))}
      {previewSeat && (
        <g>
          <circle cx={previewSeat.position[0]} cy={previewSeat.position[2]} r="1.6" fill="#ffd23f" opacity="0.35">
            <animate attributeName="r" values="1;2.2;1" dur="1.8s" repeatCount="indefinite" />
          </circle>
          <circle cx={previewSeat.position[0]} cy={previewSeat.position[2]} r="0.8" fill="#ffd23f" stroke="#fff" strokeWidth="0.25" />
        </g>
      )}
    </svg>
  );
});
FloorplanMini.displayName = 'FloorplanMini';
