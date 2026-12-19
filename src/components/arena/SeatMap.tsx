import React, { useMemo } from 'react';
import { MAIN_RAMP_SINGER_POS, SECTION_MAP, SeatData, SectionId, sectionBounds } from '../../data/venueData';

interface Props {
  seats: SeatData[];
  sectionId: SectionId;
  previewSeatId: string | null;
  cartSeatIds: Set<string>;
  bookedSeatIds: Set<string>;
  onPick: (seat: SeatData) => void;
}

export const SeatMap: React.FC<Props> = React.memo(({ seats, sectionId, previewSeatId, cartSeatIds, bookedSeatIds, onPick }) => {
  const sec = SECTION_MAP[sectionId];
  const { list, rows, box } = useMemo(() => {
    const list = seats.filter((s) => s.sectionId === sectionId);
    const b = sectionBounds(sec);
    const pad = 1.4;
    const rowsMap = new Map<string, SeatData[]>();
    list.forEach((s) => {
      const r = rowsMap.get(s.rowLabel) ?? [];
      r.push(s);
      rowsMap.set(s.rowLabel, r);
    });
    const rows = Array.from(rowsMap.entries()).map(([label, r]) => {
      const minX = Math.min(...r.map((s) => s.position[0]));
      const z = r[0].position[2];
      return { label, x: minX - 0.75, z };
    });
    return { list, rows, box: { x: b.minX - pad, y: b.minZ - 0.9, w: b.maxX - b.minX + pad * 2, h: b.maxZ - b.minZ + 1.8 } };
  }, [seats, sectionId, sec]);

  const minWidth = Math.max(280, box.w * 16);
  const rampDir = useMemo(() => {
    const cx = box.x + box.w / 2;
    const cz = box.y + box.h / 2;
    return Math.atan2(MAIN_RAMP_SINGER_POS[2] - cz, MAIN_RAMP_SINGER_POS[0] - cx);
  }, [box]);

  return (
    <div className="w-full h-full overflow-x-auto thin-scroll">
      <svg
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        style={{ minWidth, width: '100%', height: '100%' }}
        role="group"
        aria-label={`${sec.name} seat map`}
        className="select-none"
      >
        <polygon
          points={sec.polygon.map((p) => `${p.x},${p.z}`).join(' ')}
          fill={sec.accentHex}
          fillOpacity="0.08"
          stroke={sec.accentHex}
          strokeOpacity="0.45"
          strokeWidth="0.08"
          strokeDasharray="0.3 0.2"
        />
        {/* direction to the ramp */}
        <g transform={`translate(${box.x + box.w - 1.1} ${box.y + 0.9}) rotate(${(rampDir * 180) / Math.PI})`} opacity="0.7">
          <path d="M -0.5 0 L 0.5 0 M 0.15 -0.35 L 0.55 0 L 0.15 0.35" stroke="var(--text)" strokeWidth="0.1" fill="none" strokeLinecap="round" />
        </g>
        <text x={box.x + box.w - 2.0} y={box.y + 0.6} fontSize="0.55" fill="var(--muted)" textAnchor="end" fontWeight="700">
          RAMP
        </text>
        {rows.map((r) => (
          <text key={r.label} x={r.x} y={r.z + 0.2} fontSize="0.55" fill="var(--muted)" textAnchor="end" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            {r.label}
          </text>
        ))}
        {list.map((s) => {
          const taken = s.isReserved || bookedSeatIds.has(s.id);
          const mine = bookedSeatIds.has(s.id);
          const inCart = cartSeatIds.has(s.id);
          const preview = s.id === previewSeatId;
          const fill = preview ? '#ffd23f' : inCart ? '#25e6a5' : mine ? '#c9a7ff' : taken ? 'var(--line)' : sec.accentHex;
          const r = sec.chairStyle === 'lounge' ? 0.42 : 0.3;
          return (
            <g key={s.id}>
              {preview && (
                <circle cx={s.position[0]} cy={s.position[2]} r={r + 0.25} fill="none" stroke="#ffd23f" strokeWidth="0.08">
                  <animate attributeName="r" values={`${r + 0.1};${r + 0.4};${r + 0.1}`} dur="1.6s" repeatCount="indefinite" />
                </circle>
              )}
              <circle
                className="seat-dot"
                cx={s.position[0]}
                cy={s.position[2]}
                r={r}
                fill={fill}
                stroke={inCart || preview ? '#fff' : 'none'}
                strokeWidth="0.07"
                opacity={taken && !mine ? 0.55 : 1}
                onClick={() => !taken && onPick(s)}
                style={{ cursor: taken ? 'not-allowed' : 'pointer' }}
              >
                <title>
                  {`${sec.shortName} ${s.label} · ₹${s.price.toLocaleString('en-IN')}${taken ? ' · taken' : ` · ${s.distanceToRamp} m to ramp`}`}
                </title>
              </circle>
            </g>
          );
        })}
      </svg>
    </div>
  );
});
SeatMap.displayName = 'SeatMap';
