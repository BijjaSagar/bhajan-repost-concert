import React, { useMemo } from 'react';
import { ArrowRight, Map as MapIcon, Rows3, X } from 'lucide-react';
import { SECTION_MAP, SeatData, SectionId, TIER_ORDER, formatINR } from '../../data/venueData';
import { FloorplanMini } from './FloorplanMini';
import { SeatMap } from './SeatMap';

interface Props {
  seats: SeatData[];
  activeSectionId: SectionId;
  previewSeat: SeatData | null;
  cartSeatIds: Set<string>;
  cartSeats: SeatData[];
  bookedSeatIds: Set<string>;
  tab: 'zones' | 'map';
  onTab: (t: 'zones' | 'map') => void;
  onSelectSection: (id: SectionId) => void;
  onPickSeat: (s: SeatData) => void;
  onRemoveSeat: (s: SeatData) => void;
  onCheckout: () => void;
  className?: string;
}

const groupName = (id: SectionId) => SECTION_MAP[id].name.replace(/ (Left|Right)$/, '');

export const ZoneRail: React.FC<Props> = ({
  seats,
  activeSectionId,
  previewSeat,
  cartSeatIds,
  cartSeats,
  bookedSeatIds,
  tab,
  onTab,
  onSelectSection,
  onPickSeat,
  onRemoveSeat,
  onCheckout,
  className = '',
}) => {
  const stats = useMemo(() => {
    const m = new Map<SectionId, { open: number; total: number }>();
    seats.forEach((s) => {
      const v = m.get(s.sectionId) ?? { open: 0, total: 0 };
      v.total++;
      if (!s.isReserved && !bookedSeatIds.has(s.id)) v.open++;
      m.set(s.sectionId, v);
    });
    return m;
  }, [seats, bookedSeatIds]);

  const total = cartSeats.reduce((a, s) => a + s.price, 0);

  return (
    <aside className={`glass-strong rounded-[28px] flex flex-col overflow-hidden ${className}`} aria-label="Zones and seats">
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
        <div>
          <div className="eyebrow text-[var(--sindoor)]">Pick your zone</div>
          <div className="text-xs text-muted mt-0.5">Tap a zone, then a chair</div>
        </div>
        <div className="seg !grid-cols-2 w-[132px]">
          <button type="button" data-active={tab === 'zones'} onClick={() => onTab('zones')} aria-label="Zone list">
            <Rows3 className="w-3.5 h-3.5" />
          </button>
          <button type="button" data-active={tab === 'map'} onClick={() => onTab('map')} aria-label="Floorplan">
            <MapIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-3 pb-3">
        {tab === 'map' ? (
          <div className="h-[340px] fade-in">
            <FloorplanMini activeSectionId={activeSectionId} previewSeat={previewSeat} cartSeats={cartSeats} onSelectSection={onSelectSection} />
          </div>
        ) : (
          <ul className="space-y-1.5">
            {TIER_ORDER.map((group, gi) => {
              const isActive = group.includes(activeSectionId);
              const head = SECTION_MAP[group[0]];
              const open = group.reduce((a, id) => a + (stats.get(id)?.open ?? 0), 0);
              const tot = group.reduce((a, id) => a + (stats.get(id)?.total ?? 0), 0);
              const activeSec = SECTION_MAP[isActive ? activeSectionId : group[0]];
              return (
                <li
                  key={group[0]}
                  className="rounded-2xl overflow-hidden transition-all duration-500 slide-in-right"
                  style={{
                    ['--d' as string]: `${gi * 60}ms`,
                    background: isActive ? `linear-gradient(135deg, ${head.accentHex}22, ${head.accent2Hex}14)` : 'transparent',
                    boxShadow: isActive ? `inset 0 0 0 1px ${head.accentHex}55` : 'none',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSection(isActive ? activeSectionId : group[0])}
                    className="group w-full flex items-center gap-3 px-3 py-2.5 text-left cursor-pointer rounded-2xl transition-colors hover:bg-[var(--input)]"
                    aria-expanded={isActive}
                  >
                    <span className="w-1.5 self-stretch rounded-full shrink-0" style={{ background: `linear-gradient(${head.accentHex}, ${head.accent2Hex})` }} />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="font-heavy uppercase text-[17px] leading-none truncate">{groupName(group[0])}</span>
                        {head.elevated && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{ background: head.accentHex }}>VIP</span>}
                      </span>
                      <span className="mt-1.5 block h-1 rounded-full overflow-hidden" style={{ background: 'var(--line)' }}>
                        <span className="block h-full rounded-full transition-all duration-700" style={{ width: `${(open / tot) * 100}%`, background: `linear-gradient(90deg, ${head.accentHex}, ${head.accent2Hex})` }} />
                      </span>
                    </span>
                    <span className="text-right shrink-0">
                      <span className="block font-mono text-sm font-semibold tabular-nums">{formatINR(head.price)}</span>
                      <span className="block text-[10px] text-muted tabular-nums">{open} open</span>
                    </span>
                  </button>
                  {isActive && (
                    <div className="px-3 pb-3 fade-in">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[11px] text-soft truncate">{activeSec.tierLabel} · {activeSec.description.split('.')[0]}</span>
                        {group.length > 1 && (
                          <div className="seg !p-0.5 shrink-0">
                            {group.map((id) => (
                              <button key={id} type="button" className="!px-2.5 !py-1" data-active={id === activeSectionId} onClick={() => onSelectSection(id)}>
                                {id.endsWith('left') ? 'Left' : 'Right'}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="h-32 rounded-xl" style={{ background: 'var(--input)' }}>
                        <SeatMap seats={seats} sectionId={activeSectionId} previewSeatId={previewSeat?.id ?? null} cartSeatIds={cartSeatIds} bookedSeatIds={bookedSeatIds} onPick={onPickSeat} />
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[10px] font-semibold text-muted">
                        <Legend c={activeSec.accentHex} l="Open" />
                        <Legend c="#ffc21a" l="Viewing" />
                        <Legend c="#25e6a5" l="In cart" />
                        <Legend c="var(--line)" l="Taken" />
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t px-4 py-3" style={{ borderColor: 'var(--line)' }}>
        {cartSeats.length === 0 ? (
          <div className="text-xs text-muted">Your seats will show up here.</div>
        ) : (
          <div className="pop-in">
            <div className="flex flex-wrap gap-1.5 mb-2.5 max-h-16 overflow-y-auto thin-scroll">
              {cartSeats.map((s) => (
                <span key={s.id} className="chip !py-0.5 !pr-1 !text-[11px]">
                  <i className="w-2 h-2 rounded-full" style={{ background: SECTION_MAP[s.sectionId].accentHex }} />
                  {SECTION_MAP[s.sectionId].shortName} {s.label}
                  <button type="button" onClick={() => onRemoveSeat(s)} className="grid place-items-center w-4 h-4 rounded-full hover:bg-[var(--sindoor)] hover:text-white transition-colors" aria-label={`Remove ${s.label}`}>
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
            </div>
            <button type="button" onClick={onCheckout} className="btn btn-primary w-full py-3 text-sm justify-between px-5">
              <span>
                Checkout · {cartSeats.length} seat{cartSeats.length > 1 ? 's' : ''}
              </span>
              <span className="flex items-center gap-2 font-mono tabular-nums">
                {formatINR(total)} <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

const Legend: React.FC<{ c: string; l: string }> = ({ c, l }) => (
  <span className="flex items-center gap-1">
    <i className="w-2.5 h-2.5 rounded-full" style={{ background: c }} /> {l}
  </span>
);
