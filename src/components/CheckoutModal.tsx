import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowRight,
  BadgePercent,
  CalendarPlus,
  Check,
  CreditCard,
  Download,
  Eye,
  FileDown,
  Landmark,
  Lock,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { BookedPass, EVENT, SECTION_MAP, SeatData, formatINR } from '../data/venueData';
import { downloadICS, downloadPDF, downloadPNG, renderPreview } from '../lib/ticket';

export interface Pricing {
  subtotal: number;
  fees: number;
  discount: number;
  total: number;
}

export function computePricing(seats: SeatData[], promo: string | null): Pricing {
  const subtotal = seats.reduce((a, s) => a + s.price, 0);
  const booking = Math.round(subtotal * 0.04);
  const gst = Math.round(booking * 0.18);
  let discount = 0;
  if (promo === 'BHAJAN10') discount = Math.round(subtotal * 0.1);
  if (promo === 'GENZ100' && seats.length > 0) discount = Math.min(100 * seats.length, subtotal);
  return { subtotal, fees: booking + gst, discount, total: Math.max(0, subtotal + booking + gst - discount) };
}

const PROMOS: Record<string, string> = {
  BHAJAN10: '10% off your seats',
  GENZ100: '₹100 off every seat',
};

type Step = 0 | 1 | 2 | 3;
type Method = 'upi' | 'card' | 'netbanking' | 'wallet';

interface Props {
  open: boolean;
  cartSeats: SeatData[];
  holdUntil?: number | null;
  onClose: () => void;
  onRemoveSeat: (id: string) => void;
  onPreviewSeat: (seat: SeatData) => void;
  onConfirm: (details: { name: string; email: string; phone: string; paymentMethod: string; pricing: Pricing }) => BookedPass;
}

const STEPS = ['Seats', 'Details', 'Payment', 'Tickets'];

export const CheckoutModal: React.FC<Props> = ({ open, cartSeats, holdUntil, onClose, onRemoveSeat, onPreviewSeat, onConfirm }) => {
  const [step, setStep] = useState<Step>(0);
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState<string | null>(null);
  const [promoMsg, setPromoMsg] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState(true);
  const [touched, setTouched] = useState(false);
  const [method, setMethod] = useState<Method>('upi');
  const [upiId, setUpiId] = useState('');
  const [showQr, setShowQr] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [card, setCard] = useState({ number: '', name: '', exp: '', cvv: '' });
  const [flip, setFlip] = useState(false);
  const [bank, setBank] = useState('');
  const [wallet, setWallet] = useState('');
  const [processing, setProcessing] = useState(false);
  const [pass, setPass] = useState<BookedPass | null>(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const pricing = useMemo(() => computePricing(cartSeats, promo), [cartSeats, promo]);
  const [tick, setTick] = useState(Date.now());
  useEffect(() => {
    if (!open || !holdUntil) return;
    const id = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open, holdUntil]);
  const holdLeft = holdUntil ? Math.max(0, holdUntil - tick) : 0;

  useEffect(() => {
    if (open) {
      setStep(pass ? 3 : 0);
      document.body.style.overflow = 'hidden';
      setTimeout(() => dialogRef.current?.focus(), 50);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (open && e.key === 'Escape' && !processing) handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (method === 'upi' && showQr) {
      QRCode.toDataURL(`DEMO PAYMENT ONLY · ${EVENT.name} · ${formatINR(pricing.total)} · not a real UPI request`, {
        width: 220,
        margin: 1,
        color: { dark: '#1b0b3a', light: '#ffffff' },
      }).then(setQrUrl);
    }
  }, [method, showQr, pricing.total]);

  const handleClose = () => {
    if (step === 3) {
      setPass(null);
      setPreview('');
      setStep(0);
      setPromo(null);
      setPromoInput('');
      setCard({ number: '', name: '', exp: '', cvv: '' });
      setUpiId('');
    }
    onClose();
  };

  /* ---------------- validation ---------------- */
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const phoneDigits = phone.replace(/\D/g, '');
  const phoneOk = phoneDigits.length === 10;
  const nameOk = name.trim().length >= 2;
  const detailsOk = emailOk && phoneOk && nameOk;

  const cardDigits = card.number.replace(/\D/g, '');
  const brand = /^4/.test(cardDigits) ? 'VISA' : /^5[1-5]/.test(cardDigits) ? 'MASTERCARD' : /^(60|65|81|82)/.test(cardDigits) ? 'RUPAY' : /^3[47]/.test(cardDigits) ? 'AMEX' : 'CARD';
  const expOk = /^(0[1-9]|1[0-2])\/\d{2}$/.test(card.exp);
  const payOk =
    method === 'upi'
      ? showQr || /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upiId)
      : method === 'card'
        ? cardDigits.length >= 15 && expOk && card.cvv.length >= 3 && card.name.trim().length > 1
        : method === 'netbanking'
          ? !!bank
          : !!wallet;

  const applyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (PROMOS[code]) {
      setPromo(code);
      setPromoMsg(`${code} applied — ${PROMOS[code]}`);
    } else {
      setPromo(null);
      setPromoMsg('That code isn’t valid. Try BHAJAN10 or GENZ100.');
    }
  };

  const pay = () => {
    if (!payOk) return;
    setProcessing(true);
    const label =
      method === 'upi'
        ? showQr
          ? 'UPI · QR'
          : `UPI · ${upiId}`
        : method === 'card'
          ? `${brand} •• ${cardDigits.slice(-4)}`
          : method === 'netbanking'
            ? `Net banking · ${bank}`
            : `Wallet · ${wallet}`;
    window.setTimeout(async () => {
      const p = onConfirm({ name: name.trim(), email: email.trim(), phone: `+91 ${phoneDigits}`, paymentMethod: label, pricing });
      // never keep card details around
      setCard({ number: '', name: '', exp: '', cvv: '' });
      setPass(p);
      setProcessing(false);
      setStep(3);
      setPreview(await renderPreview(p));
    }, 2200);
  };

  const run = async (key: string, fn: () => Promise<void> | void) => {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };

  if (!open) return null;

  const seatsForList = step === 3 && pass ? pass.seats : cartSeats;

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6" role="presentation">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-sm fade-in" onClick={() => !processing && handleClose()} />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Checkout"
        className="relative w-full sm:max-w-5xl max-h-[94svh] overflow-hidden glass-strong rounded-t-[30px] sm:rounded-[30px] pop-in flex flex-col outline-none"
      >
        {/* Header + progress */}
        <div className="px-5 sm:px-7 pt-5 pb-4 border-b" style={{ borderColor: 'var(--line)' }}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="eyebrow text-[var(--sindoor)] flex items-center gap-3">
                Checkout
                {holdUntil && step < 3 && (
                  <span className="chip !py-0.5 !tracking-normal !normal-case !text-[11px]">
                    Seats held · <span className="font-mono tabular-nums">{Math.floor(holdLeft / 60000)}:{String(Math.floor((holdLeft % 60000) / 1000)).padStart(2, '0')}</span>
                  </span>
                )}
              </div>
              <div className="font-display text-2xl font-bold">
                {step === 3 ? 'You’re in! 🎉' : `${EVENT.name} · ${EVENT.dateLabel}`}
              </div>
            </div>
            <button type="button" className="btn btn-icon" onClick={handleClose} disabled={processing} aria-label="Close checkout">
              <X className="w-4 h-4" />
            </button>
          </div>
          <ol className="mt-4 grid grid-cols-4 gap-2" aria-label="Progress">
            {STEPS.map((s, i) => (
              <li key={s} className="text-[11px] font-bold">
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--line)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: i <= step ? '100%' : '0%', background: 'var(--grad-main)' }}
                  />
                </div>
                <span className={`mt-1.5 inline-flex items-center gap-1 ${i <= step ? '' : 'text-muted'}`}>
                  {i < step ? <Check className="w-3 h-3" /> : <span className="font-mono">{i + 1}</span>} {s}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex-1 overflow-y-auto thin-scroll">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Main column */}
            <div className="lg:col-span-7 p-5 sm:p-7">
              {step === 0 && (
                <div className="fade-in">
                  <h3 className="font-bold text-lg">Your seats ({cartSeats.length})</h3>
                  {cartSeats.length === 0 ? (
                    <p className="text-soft mt-3">No seats yet. Close this and tap a chair on the lawn.</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {cartSeats.map((s) => {
                        const sec = SECTION_MAP[s.sectionId];
                        return (
                          <li key={s.id} className="panel spot p-3 flex items-center gap-3">
                            <span className="w-10 h-10 rounded-xl grid place-items-center text-white text-xs font-bold shrink-0" style={{ background: `linear-gradient(135deg, ${sec.accentHex}, ${sec.accent2Hex})` }}>
                              {s.rowLabel}
                            </span>
                            <div className="flex-1 min-w-0">
                              <div className="font-bold truncate">
                                {sec.name} · <span className="font-mono">{s.label}</span>
                              </div>
                              <div className="text-xs text-muted truncate">
                                {s.distanceToRamp} m to singer · {s.sightlineNote}
                              </div>
                            </div>
                            <span className="font-mono font-semibold tabular-nums">{formatINR(s.price)}</span>
                            <button type="button" className="btn btn-icon !w-9 !h-9" onClick={() => onPreviewSeat(s)} title="See this view in 3D" aria-label={`View seat ${s.label} in 3D`}>
                              <Eye className="w-4 h-4" />
                            </button>
                            <button type="button" className="btn btn-icon !w-9 !h-9 hover:!text-[#ff4d6d]" onClick={() => onRemoveSeat(s.id)} aria-label={`Remove seat ${s.label}`}>
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <div className="mt-6">
                    <label className="label" htmlFor="promo">
                      Promo code
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <BadgePercent className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                        <input id="promo" className="field !pl-10 uppercase" placeholder="BHAJAN10" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyPromo()} />
                      </div>
                      <button type="button" className="btn btn-glass px-5 text-sm" onClick={applyPromo}>
                        Apply
                      </button>
                    </div>
                    {promoMsg && <p className={`mt-2 text-xs font-semibold ${promo ? 'text-[#12c48b]' : 'text-[#ff4d6d]'}`}>{promoMsg}</p>}
                  </div>
                </div>
              )}

              {step === 1 && (
                <form
                  className="fade-in space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setTouched(true);
                    if (detailsOk) setStep(2);
                  }}
                  id="details-form"
                >
                  <h3 className="font-bold text-lg">Who’s coming?</h3>
                  <p className="text-sm text-soft -mt-2">Tickets are issued in this name and sent to this email.</p>
                  <div>
                    <label className="label" htmlFor="c-name">Full name</label>
                    <input id="c-name" className="field" autoComplete="name" placeholder="Aarav Sharma" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={touched && !nameOk} />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="label" htmlFor="c-email">Email</label>
                      <input id="c-email" type="email" autoComplete="email" className="field" placeholder="aarav@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={touched && !emailOk} />
                      {touched && !emailOk && <p className="text-xs text-[#ff4d6d] mt-1">Enter a valid email.</p>}
                    </div>
                    <div>
                      <label className="label" htmlFor="c-phone">Mobile</label>
                      <div className="flex">
                        <span className="field !w-auto !rounded-r-none font-semibold text-soft">+91</span>
                        <input
                          id="c-phone"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          className="field !rounded-l-none !border-l-0"
                          placeholder="98765 43210"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, '').slice(0, 11))}
                          aria-invalid={touched && !phoneOk}
                        />
                      </div>
                      {touched && !phoneOk && <p className="text-xs text-[#ff4d6d] mt-1">Enter a 10-digit mobile number.</p>}
                    </div>
                  </div>
                  <label className="flex items-center gap-3 panel p-3 cursor-pointer">
                    <input type="checkbox" className="w-4 h-4 accent-pink-500" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} />
                    <span className="text-sm">
                      <span className="font-semibold">Send my tickets on WhatsApp too</span>
                      <span className="block text-xs text-muted">Plus a reminder on the day of the show.</span>
                    </span>
                  </label>
                </form>
              )}

              {step === 2 && (
                <div className="fade-in">
                  <h3 className="font-bold text-lg">How would you like to pay?</h3>
                  <div className="mt-3 flex items-start gap-2 rounded-2xl p-3 text-xs font-semibold" style={{ background: 'rgba(255,201,60,0.15)', border: '1px solid rgba(255,159,28,0.35)' }}>
                    <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--saffron)]" />
                    Demo checkout — no money is charged and card details are never saved. Connect a payment gateway (e.g. Razorpay) before going live.
                  </div>
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2" role="tablist">
                    {(
                      [
                        ['upi', 'UPI', Smartphone],
                        ['card', 'Card', CreditCard],
                        ['netbanking', 'Net banking', Landmark],
                        ['wallet', 'Wallet', Wallet],
                      ] as const
                    ).map(([id, label, Icon]) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={method === id}
                        onClick={() => setMethod(id)}
                        className={`btn rounded-2xl py-3 text-xs flex-col !gap-1 ${method === id ? 'btn-primary' : 'btn-glass'}`}
                      >
                        <Icon className="w-5 h-5" />
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-5">
                    {method === 'upi' && (
                      <div className="fade-in space-y-3">
                        <div className="seg">
                          <button type="button" data-active={!showQr} onClick={() => setShowQr(false)}>
                            Enter UPI ID
                          </button>
                          <button type="button" data-active={showQr} onClick={() => setShowQr(true)}>
                            Scan QR
                          </button>
                        </div>
                        {!showQr ? (
                          <div>
                            <label className="label" htmlFor="upi">UPI ID</label>
                            <input id="upi" className="field" placeholder="yourname@okaxis" value={upiId} onChange={(e) => setUpiId(e.target.value.trim())} />
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {['@okaxis', '@ybl', '@paytm', '@okhdfcbank'].map((h) => (
                                <button
                                  key={h}
                                  type="button"
                                  className="chip hover:border-[var(--rani)] transition-colors cursor-pointer"
                                  onClick={() => setUpiId((v) => (v.split('@')[0] || 'yourname') + h)}
                                >
                                  {h}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-4 panel p-4">
                            {qrUrl && <img src={qrUrl} alt="Demo payment QR code" className="w-36 h-36 rounded-xl bg-white p-1" />}
                            <div className="text-sm">
                              <div className="font-bold">Scan with any UPI app</div>
                              <div className="text-soft text-xs mt-1">Demo QR — it won’t open a real payment. Tap “Pay” below to simulate success.</div>
                              <div className="font-mono font-bold mt-2 text-grad-warm">{formatINR(pricing.total)}</div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {method === 'card' && (
                      <div className="fade-in grid sm:grid-cols-2 gap-5 items-start">
                        <div className="card3d h-44" data-flip={flip}>
                          <div className="card3d-inner">
                            <div className="card3d-face p-5 text-white flex flex-col justify-between overflow-hidden" style={{ background: 'linear-gradient(135deg,#7c5cff,#ff3e9a 55%,#ff9f1c)' }}>
                              <div className="absolute inset-0 opacity-30" style={{ background: 'radial-gradient(circle at 80% 0%, #fff, transparent 50%)' }} />
                              <div className="relative flex justify-between items-start">
                                <span className="w-10 h-7 rounded-md" style={{ background: 'linear-gradient(135deg,#ffe29a,#c9a24a)' }} />
                                <span className="font-extrabold text-sm tracking-wider">{brand}</span>
                              </div>
                              <div className="relative font-mono text-lg tracking-[0.12em]">{(card.number || '•••• •••• •••• ••••').padEnd(19, '•')}</div>
                              <div className="relative flex justify-between text-[11px] uppercase">
                                <span className="truncate max-w-[60%]">{card.name || 'Your name'}</span>
                                <span className="font-mono">{card.exp || 'MM/YY'}</span>
                              </div>
                            </div>
                            <div className="card3d-face card3d-back text-white overflow-hidden" style={{ background: 'linear-gradient(135deg,#2a1a5e,#7c5cff)' }}>
                              <div className="h-10 bg-black/70 mt-6" />
                              <div className="mx-5 mt-4 h-9 rounded bg-white/90 flex items-center justify-end px-3 font-mono text-[#1b0b3a]">{card.cvv.replace(/./g, '•') || 'CVV'}</div>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-3">
                          <div>
                            <label className="label" htmlFor="cc-num">Card number</label>
                            <input
                              id="cc-num"
                              className="field font-mono"
                              inputMode="numeric"
                              autoComplete="off"
                              placeholder="4111 1111 1111 1111"
                              value={card.number}
                              onChange={(e) =>
                                setCard((c) => ({ ...c, number: e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ') }))
                              }
                            />
                          </div>
                          <div>
                            <label className="label" htmlFor="cc-name">Name on card</label>
                            <input id="cc-name" className="field" autoComplete="off" value={card.name} onChange={(e) => setCard((c) => ({ ...c, name: e.target.value }))} />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="label" htmlFor="cc-exp">Expiry</label>
                              <input
                                id="cc-exp"
                                className="field font-mono"
                                inputMode="numeric"
                                autoComplete="off"
                                placeholder="MM/YY"
                                value={card.exp}
                                onChange={(e) => {
                                  const d = e.target.value.replace(/\D/g, '').slice(0, 4);
                                  setCard((c) => ({ ...c, exp: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d }));
                                }}
                              />
                            </div>
                            <div>
                              <label className="label" htmlFor="cc-cvv">CVV</label>
                              <input
                                id="cc-cvv"
                                className="field font-mono"
                                inputMode="numeric"
                                autoComplete="off"
                                type="password"
                                placeholder="•••"
                                value={card.cvv}
                                onFocus={() => setFlip(true)}
                                onBlur={() => setFlip(false)}
                                onChange={(e) => setCard((c) => ({ ...c, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                              />
                            </div>
                          </div>
                          <p className="text-[11px] text-muted flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Test mode: use 4111 1111 1111 1111, any future date.
                          </p>
                        </div>
                      </div>
                    )}

                    {method === 'netbanking' && (
                      <div className="fade-in grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {['SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak', 'Bank of Baroda'].map((b) => (
                          <button key={b} type="button" onClick={() => setBank(b)} className={`btn rounded-2xl py-3 text-xs ${bank === b ? 'btn-primary' : 'btn-glass'}`}>
                            <Landmark className="w-4 h-4" /> {b}
                          </button>
                        ))}
                      </div>
                    )}

                    {method === 'wallet' && (
                      <div className="fade-in grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {['Paytm', 'PhonePe', 'Amazon Pay', 'Mobikwik', 'Freecharge'].map((w) => (
                          <button key={w} type="button" onClick={() => setWallet(w)} className={`btn rounded-2xl py-3 text-xs ${wallet === w ? 'btn-primary' : 'btn-glass'}`}>
                            <Wallet className="w-4 h-4" /> {w}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {step === 3 && pass && (
                <div className="fade-in relative">
                  <Confetti />
                  <p className="text-soft">
                    Booking <span className="font-mono font-bold text-[var(--text)]">#{pass.bookingId}</span> is confirmed. Your {pass.seats.length > 1 ? `${pass.seats.length} tickets are` : 'ticket is'} ready.
                  </p>
                  <div className="mt-4 rounded-2xl overflow-hidden shadow-2xl aspect-[1600/640] bg-[var(--bg-2)] grid place-items-center">
                    {preview ? <img src={preview} alt="Your concert ticket" className="w-full h-full object-cover pop-in" /> : <div className="loader-orb" />}
                  </div>
                  <div className="mt-5 grid sm:grid-cols-3 gap-2">
                    <button type="button" className="btn btn-primary py-3 text-sm" disabled={!!busy} onClick={() => run('png', () => downloadPNG(pass))}>
                      <Download className="w-4 h-4" /> {busy === 'png' ? 'Preparing…' : 'Ticket (PNG)'}
                    </button>
                    <button type="button" className="btn btn-glass py-3 text-sm" disabled={!!busy} onClick={() => run('pdf', () => downloadPDF(pass))}>
                      <FileDown className="w-4 h-4" /> {busy === 'pdf' ? 'Preparing…' : 'Ticket (PDF)'}
                    </button>
                    <button type="button" className="btn btn-glass py-3 text-sm" onClick={() => downloadICS(pass)}>
                      <CalendarPlus className="w-4 h-4" /> Add to calendar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Summary column */}
            <aside className="lg:col-span-5 p-5 sm:p-7 lg:border-l" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
              <div className="text-sm font-bold">Order summary</div>
              <ul className="mt-3 space-y-1.5 max-h-48 overflow-y-auto thin-scroll pr-1">
                {seatsForList.map((s) => (
                  <li key={s.id} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 min-w-0">
                      <i className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: SECTION_MAP[s.sectionId].accentHex }} />
                      <span className="truncate">
                        {SECTION_MAP[s.sectionId].shortName} · <span className="font-mono">{s.label}</span>
                      </span>
                    </span>
                    <span className="font-mono tabular-nums">{formatINR(s.price)}</span>
                  </li>
                ))}
              </ul>
              {(() => {
                const pr = step === 3 && pass ? { subtotal: pass.subtotal, fees: pass.fees, discount: pass.discount, total: pass.totalAmount } : pricing;
                return (
                  <div className="mt-4 pt-4 border-t space-y-2 text-sm" style={{ borderColor: 'var(--line)' }}>
                    <Row label="Seats" value={formatINR(pr.subtotal)} />
                    <Row label="Booking fee + GST" value={formatINR(pr.fees)} />
                    {pr.discount > 0 && <Row label="Promo" value={`− ${formatINR(pr.discount)}`} accent />}
                    <div className="flex items-center justify-between pt-3 mt-1 border-t" style={{ borderColor: 'var(--line)' }}>
                      <span className="font-bold">Total</span>
                      <span className="font-mono text-2xl font-semibold tabular-nums text-grad">{formatINR(pr.total)}</span>
                    </div>
                  </div>
                );
              })()}
              <div className="mt-5 rounded-2xl p-3 text-xs text-soft panel">
                <div className="font-bold text-[var(--text)]">{EVENT.dateLabel} · {EVENT.timeLabel}</div>
                {EVENT.venue}
              </div>
              {step === 3 && pass && (
                <div className="mt-3 text-xs text-muted">
                  Paid with {pass.paymentMethod} · {pass.attendeeEmail}
                </div>
              )}
            </aside>
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-5 sm:px-7 py-4 border-t flex items-center justify-between gap-3" style={{ borderColor: 'var(--line)' }}>
          {step > 0 && step < 3 ? (
            <button type="button" className="btn btn-ghost px-3 py-2 text-sm" onClick={() => setStep((s) => (s - 1) as Step)} disabled={processing}>
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
          ) : (
            <span className="text-xs text-muted flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Demo mode · nothing is charged
            </span>
          )}
          {step === 0 && (
            <button type="button" className="btn btn-primary px-6 py-3 text-sm" disabled={cartSeats.length === 0} onClick={() => setStep(1)}>
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          )}
          {step === 1 && (
            <button type="submit" form="details-form" className="btn btn-primary px-6 py-3 text-sm">
              Continue to payment <ArrowRight className="w-4 h-4" />
            </button>
          )}
          {step === 2 && (
            <button type="button" className="btn btn-primary px-6 py-3 text-sm min-w-[180px]" disabled={!payOk || processing} onClick={pay}>
              {processing ? (
                <>
                  <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" /> Processing…
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" /> Pay {formatINR(pricing.total)}
                </>
              )}
            </button>
          )}
          {step === 3 && (
            <button type="button" className="btn btn-mint px-6 py-3 text-sm" onClick={handleClose}>
              <Check className="w-4 h-4" /> Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const Row: React.FC<{ label: string; value: string; accent?: boolean }> = ({ label, value, accent }) => (
  <div className="flex items-center justify-between">
    <span className="text-soft">{label}</span>
    <span className={`font-mono tabular-nums ${accent ? 'text-[#12c48b] font-semibold' : ''}`}>{value}</span>
  </div>
);

const Confetti: React.FC = () => {
  const pieces = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => ({
        left: Math.random() * 100,
        x: (Math.random() - 0.5) * 160,
        r: Math.random() * 720 - 360,
        d: Math.random() * 0.6,
        c: ['#ff9f1c', '#ff3e9a', '#7c5cff', '#00b8a9', '#ffd23f'][i % 5],
      })),
    [],
  );
  return (
    <div className="pointer-events-none absolute inset-x-0 -top-6 h-0" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{ left: `${p.left}%`, background: p.c, animationDelay: `${p.d}s`, ['--x' as string]: `${p.x}px`, ['--r' as string]: `${p.r}deg` }}
        />
      ))}
    </div>
  );
};
