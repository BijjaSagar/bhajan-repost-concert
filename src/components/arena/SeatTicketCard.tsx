import React from 'react';
import { Check, Compass, Eye, Plus, Ruler } from 'lucide-react';
import { SECTION_MAP, SeatData, formatINR } from '../../data/venueData';
import { gateFor } from '../../lib/ticket';

interface Props {
  seat: SeatData;
  inCart: boolean;
  taken: boolean;
  inSeatView: boolean;
  onToggle: () => void;
  onSit: () => void;
}

/** Floating ticket-shaped card for the seat being previewed */
export const SeatTicketCard: React.FC<Props> = ({ seat, inCart, taken, inSeatView, onToggle, onSit }) => {
  const sec = SECTION_MAP[seat.sectionId];
  return (
    <div key={seat.id} className="ticket glass-strong rounded-[26px] overflow-hidden w-full slide-in-up" style={{ ['--cut' as string]: '58%' }}>
      <div className="relative px-5 pt-4 pb-4 text-white overflow-hidden" style={{ background: `linear-gradient(120deg, ${sec.accentHex}, ${sec.accent2Hex})` }}>
        <div className="absolute inset-0 halftone opacity-60" style={{ ['--halftone' as string]: 'rgba(255,255,255,.22)' }} />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] opacity-85">{sec.tierLabel}</div>
            <div className="font-heavy uppercase text-[28px] leading-none mt-1 truncate">{sec.name}</div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-85">Gate</div>
            <div className="font-heavy text-[28px] leading-none mt-1">{gateFor(seat.sectionId)}</div>
          </div>
        </div>
        <div className="relative mt-3 flex items-end justify-between">
          <div className="flex gap-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-85">Row</div>
              <div className="font-heavy text-4xl leading-none">{seat.rowLabel}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-85">Seat</div>
              <div className="font-heavy text-4xl leading-none">{seat.colNumber}</div>
            </div>
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums drop-shadow">{formatINR(seat.price)}</div>
        </div>
      </div>
      <div className="perf mx-5" />
      <div className="px-5 pt-3 pb-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat icon={<Ruler className="w-3.5 h-3.5" />} v={`${seat.distanceToRamp} m`} l="to singer" />
          <Stat icon={<Compass className="w-3.5 h-3.5" />} v={`${seat.viewingAngleDeg}°`} l="angle" />
          <Stat icon={<Eye className="w-3.5 h-3.5" />} v={seat.sightlineNote.split(' · ')[1] ?? ''} l={seat.sightlineNote.split(' · ')[0]} />
        </div>
        <div className="flex gap-2 mt-3.5">
          {!inSeatView && (
            <button type="button" className="btn btn-glass px-4 py-2.5 text-xs" onClick={onSit}>
              <Eye className="w-4 h-4" /> Sit here
            </button>
          )}
          <button type="button" disabled={taken} onClick={onToggle} className={`btn flex-1 py-2.5 text-xs ${inCart ? 'btn-mint' : 'btn-primary'}`}>
            {inCart ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {taken ? 'Already taken' : inCart ? 'In your cart · remove' : 'Add to my seats'}
          </button>
        </div>
      </div>
    </div>
  );
};

const Stat: React.FC<{ icon: React.ReactNode; v: string; l: string }> = ({ icon, v, l }) => (
  <div className="rounded-xl py-2 px-1" style={{ background: 'var(--input)' }}>
    <div className="flex items-center justify-center gap-1 text-[13px] font-bold truncate">
      {icon}
      <span className="truncate">{v}</span>
    </div>
    <div className="text-[10px] text-muted truncate">{l}</div>
  </div>
);
