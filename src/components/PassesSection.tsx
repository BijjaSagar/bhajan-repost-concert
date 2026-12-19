import React, { useEffect, useState } from 'react';
import { CalendarPlus, Download, Eye, FileDown, Ticket } from 'lucide-react';
import { BookedPass, SECTION_MAP, formatINR } from '../data/venueData';
import { downloadICS, downloadPDF, downloadPNG, renderPreview } from '../lib/ticket';

interface Props {
  passes: BookedPass[];
  cartCount: number;
  onPreviewSeat: (pass: BookedPass) => void;
  onOpenCheckout: () => void;
  onGoToArena: () => void;
}

export const PassesSection: React.FC<Props> = ({ passes, cartCount, onPreviewSeat, onOpenCheckout, onGoToArena }) => {
  return (
    <section id="passes" className="festival-bg py-24 px-5 sm:px-8">
      <div className="relative max-w-[1320px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10 reveal">
          <div>
            <div className="eyebrow text-[var(--sindoor)]">My tickets</div>
            <h2 className="mt-3 font-display text-5xl sm:text-7xl leading-[0.95]">
              Ready to <span className="brush font-heavy uppercase text-[var(--marigold)] text-[0.85em]">scan.</span>
            </h2>
          </div>
          {cartCount > 0 ? (
            <button type="button" className="btn btn-primary px-6 py-3 text-sm" onClick={onOpenCheckout}>
              <Ticket className="w-4 h-4" /> Checkout {cartCount} seat{cartCount > 1 ? 's' : ''}
            </button>
          ) : (
            <button type="button" className="btn btn-glass px-6 py-3 text-sm" onClick={onGoToArena}>
              Pick seats on the lawn
            </button>
          )}
        </div>

        {passes.length === 0 ? (
          <div className="glass rounded-[28px] p-10 text-center reveal">
            <div className="mx-auto w-16 h-16 rounded-2xl grid place-items-center text-white" style={{ background: 'var(--grad-main)' }}>
              <Ticket className="w-8 h-8" />
            </div>
            <h3 className="mt-4 font-display text-2xl font-bold">No tickets yet</h3>
            <p className="text-soft mt-1 max-w-md mx-auto">Pick a chair in the 3D lawn, check out, and your QR tickets will appear here to download any time.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {passes.map((p, i) => (
              <PassCard key={p.bookingId} pass={p} index={i} onPreviewSeat={onPreviewSeat} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

const PassCard: React.FC<{ pass: BookedPass; index: number; onPreviewSeat: (p: BookedPass) => void }> = ({ pass, index, onPreviewSeat }) => {
  const [img, setImg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    renderPreview(pass).then((u) => alive && setImg(u));
    return () => {
      alive = false;
    };
  }, [pass]);

  const run = async (k: string, fn: () => Promise<void> | void) => {
    setBusy(k);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };

  return (
    <article className="glass spot rounded-[28px] p-4 sm:p-5 reveal in" style={{ ['--d' as string]: `${index * 80}ms` }}>
      <div className="rounded-2xl overflow-hidden aspect-[1600/640] bg-[var(--bg-2)] grid place-items-center transition-transform duration-700 hover:scale-[1.015]">
        {img ? <img src={img} alt={`Ticket ${pass.bookingId}`} className="w-full h-full object-cover" /> : <div className="loader-orb" />}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-bold">
            #{pass.bookingId} · {pass.attendeeName}
          </div>
          <div className="text-xs text-muted truncate">
            {pass.seats.map((s) => `${SECTION_MAP[s.sectionId].shortName} ${s.label}`).join(', ')} · {formatINR(pass.totalAmount)}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-icon" title="See this seat in 3D" aria-label="See this seat in 3D" onClick={() => onPreviewSeat(pass)}>
            <Eye className="w-4 h-4" />
          </button>
          <button type="button" className="btn btn-icon" title="Add to calendar" aria-label="Add to calendar" onClick={() => downloadICS(pass)}>
            <CalendarPlus className="w-4 h-4" />
          </button>
          <button type="button" className="btn btn-glass px-4 py-2 text-xs" disabled={!!busy} onClick={() => run('pdf', () => downloadPDF(pass))}>
            <FileDown className="w-4 h-4" /> {busy === 'pdf' ? '…' : 'PDF'}
          </button>
          <button type="button" className="btn btn-primary px-4 py-2 text-xs" disabled={!!busy} onClick={() => run('png', () => downloadPNG(pass))}>
            <Download className="w-4 h-4" /> {busy === 'png' ? 'Preparing…' : 'Download'}
          </button>
        </div>
      </div>
    </article>
  );
};
