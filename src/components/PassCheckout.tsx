import React, { useState } from 'react';
import { Eye, Trash2, CheckCircle2, Download } from 'lucide-react';
import { BookedPass, SECTION_MAP, SeatData } from '../data/venueData';

interface PassCheckoutProps {
  cartSeats: SeatData[];
  bookedPasses: BookedPass[];
  onPreviewSeatIn3D: (seat: SeatData) => void;
  onRemoveCartSeat: (seatId: string) => void;
  onConfirmBooking: (details: {
    name: string;
    email: string;
    phone: string;
  }) => BookedPass;
}

export const PassCheckout: React.FC<PassCheckoutProps> = ({
  cartSeats,
  bookedPasses,
  onPreviewSeatIn3D,
  onRemoveCartSeat,
  onConfirmBooking,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [formError, setFormError] = useState('');
  const [latestPass, setLatestPass] = useState<BookedPass | null>(null);

  const subtotal = cartSeats.reduce((sum, s) => sum + s.price, 0);
  const convenienceFee = cartSeats.length > 0 ? Math.round(subtotal * 0.04) : 0;
  const grandTotal = subtotal + convenienceFee;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cartSeats.length === 0) {
      setFormError('Select at least one seat in the 3D Arena above before booking.');
      return;
    }
    if (!name.trim() || !email.trim() || !phone.trim()) {
      setFormError('Please enter your full name, email, and phone number.');
      return;
    }
    setFormError('');
    const pass = onConfirmBooking({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
    });
    setLatestPass(pass);
    setName('');
    setEmail('');
    setPhone('');
  };

  const handleDownloadPass = (pass: BookedPass) => {
    const receipt = [
      'BHAJAN REPOST — A DEVOTIONAL MUSIC CONCERT',
      'Date: 15 May 2026 · 4 PM Onwards',
      'Venue: Oracle Lifestyle Epoma, AAU',
      `Booking ID: ${pass.bookingId}`,
      `Attendee: ${pass.attendeeName} (${pass.attendeeEmail} · ${pass.attendeePhone})`,
      '--------------------------------------------------',
      ...pass.seats.map(
        (s) =>
          `${SECTION_MAP[s.sectionId].name} | Seat ${s.label} | ${s.distanceToRamp}m to Ramp | ₹${s.price.toLocaleString('en-IN')}`,
      ),
      '--------------------------------------------------',
      `Total Paid: ₹${pass.totalAmount.toLocaleString('en-IN')}`,
    ].join('\n');

    const blob = new Blob([receipt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bhajan-Repost-Pass-${pass.bookingId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="passes"
      className="bg-[#120708] border-t border-amber-400/15 py-16 px-6"
    >
      <div className="max-w-6xl mx-auto">
        <div className="mb-10">
          <div className="text-xs font-medium text-amber-300/90">
            Seat Reservation &amp; Digital Entry Pass
          </div>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#FFF8EC]">
            Your Selected Seats &amp; Passes
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Selected Seats Table */}
          <div className="lg:col-span-7 bg-[#1B0A0C] border border-white/10 rounded-xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h3 className="text-base font-bold text-[#FFF8EC]">
                Selected Arena Spots ({cartSeats.length})
              </h3>
              <span className="text-xs text-[#F5E8D0]/65">
                Click Sightline to fly back to seat POV
              </span>
            </div>

            {cartSeats.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-medium text-[#F5E8D0]/80">
                  No seats currently selected for checkout.
                </p>
                <p className="text-xs text-[#F5E8D0]/55">
                  Click any seat in the 3D Arena Playground above to preview its angle toward the Main Ramp and add it to your pass.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {cartSeats.map((seat) => {
                  const sec = SECTION_MAP[seat.sectionId];
                  return (
                    <div
                      key={seat.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="mt-1 w-3.5 h-3.5 rounded-sm shrink-0 border border-black/30"
                          style={{ backgroundColor: sec.color }}
                        />
                        <div>
                          <div className="text-sm font-bold text-[#FFF8EC]">
                            {sec.name} ·{' '}
                            <span className="font-mono text-amber-300">
                              Seat {seat.label}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-[#F5E8D0]/65 tabular-nums">
                            {seat.distanceToRamp}m to Main Ramp ·{' '}
                            {seat.viewingAngleDeg}° angle · {seat.sightlineNote}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:shrink-0">
                        <span className="font-mono text-sm font-bold text-[#FFF8EC] tabular-nums mr-2">
                          ₹{seat.price.toLocaleString('en-IN')}
                        </span>
                        <button
                          type="button"
                          onClick={() => onPreviewSeatIn3D(seat)}
                          className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-300 bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>3D Sightline</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveCartSeat(seat.id)}
                          aria-label={`Remove seat ${seat.label}`}
                          className="p-1.5 text-[#F5E8D0]/60 hover:text-rose-400 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Price Breakdown */}
            {cartSeats.length > 0 && (
              <div className="mt-4 pt-4 border-t border-white/10 space-y-2 text-xs">
                <div className="flex justify-between text-[#F5E8D0]/75">
                  <span>Pass Subtotal</span>
                  <span className="font-mono tabular-nums">
                    ₹{subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-[#F5E8D0]/75">
                  <span>Venue &amp; Handling (4%)</span>
                  <span className="font-mono tabular-nums">
                    ₹{convenienceFee.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#FFF8EC] pt-2 border-t border-white/10">
                  <span>Total Payable</span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    ₹{grandTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right: Attendee Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 bg-[#1B0A0C] border border-amber-400/20 rounded-xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-[#FFF8EC]">
              Attendee Details &amp; Pass Issuance
            </h3>

            <div>
              <label
                htmlFor="attendee-name"
                className="block text-xs font-medium text-[#F5E8D0]/80 mb-1.5"
              >
                Full Name
              </label>
              <input
                id="attendee-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full px-3.5 py-2.5 text-sm bg-[#110607] text-[#FFF8EC] placeholder-[#F5E8D0]/30 border border-white/15 rounded-lg focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label
                htmlFor="attendee-email"
                className="block text-xs font-medium text-[#F5E8D0]/80 mb-1.5"
              >
                Email Address
              </label>
              <input
                id="attendee-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#110607] text-[#FFF8EC] placeholder-[#F5E8D0]/30 border border-white/15 rounded-lg focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label
                htmlFor="attendee-phone"
                className="block text-xs font-medium text-[#F5E8D0]/80 mb-1.5"
              >
                Mobile Number
              </label>
              <input
                id="attendee-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 text-sm bg-[#110607] text-[#FFF8EC] placeholder-[#F5E8D0]/30 border border-white/15 rounded-lg focus:outline-none focus:border-amber-400"
              />
            </div>

            {formError && (
              <p className="text-xs font-medium text-rose-400">{formError}</p>
            )}

            <button
              type="submit"
              disabled={cartSeats.length === 0}
              className={`w-full py-3 px-4 text-sm font-bold rounded-lg transition-colors cursor-pointer ${
                cartSeats.length === 0
                  ? 'bg-white/10 text-[#F5E8D0]/40 cursor-not-allowed'
                  : 'bg-amber-400 text-[#160809] hover:bg-amber-300'
              }`}
            >
              {cartSeats.length > 0
                ? `Confirm & Issue Pass · ₹${grandTotal.toLocaleString('en-IN')}`
                : 'Select Seats Above to Book'}
            </button>
          </form>
        </div>

        {/* Issued Digital Concert Passes */}
        {bookedPasses.length > 0 && (
          <div className="mt-14 pt-10 border-t border-white/10">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-display text-2xl font-bold text-[#FFF8EC]">
                Confirmed Digital Passes ({bookedPasses.length})
              </h3>
              {latestPass && (
                <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Pass {latestPass.bookingId} issued</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {bookedPasses.map((pass) => (
                <div
                  key={pass.bookingId}
                  className="bg-[#F5E8D0] text-[#18090A] rounded-xl border border-amber-500/40 overflow-hidden shadow-xl"
                >
                  <div className="bg-[#8C0B0E] text-[#FFF8EC] px-5 py-3.5 flex items-center justify-between">
                    <div>
                      <div className="font-display text-lg font-bold">
                        Bhajan Repost
                      </div>
                      <div className="text-[11px] text-[#F5E8D0]/85">
                        15 May 2026 · 4 PM Onwards · Oracle Lifestyle Epoma, AAU
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                      #{pass.bookingId}
                    </span>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="flex items-center justify-between text-xs border-b border-[#18090A]/15 pb-3">
                      <div>
                        <div className="text-[#18090A]/60">Pass Holder</div>
                        <div className="font-bold text-sm">{pass.attendeeName}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[#18090A]/60">Total Paid</div>
                        <div className="font-mono font-bold text-sm tabular-nums">
                          ₹{pass.totalAmount.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {pass.seats.map((seat) => (
                        <div
                          key={seat.id}
                          className="flex items-center justify-between text-xs font-medium"
                        >
                          <span>
                            {SECTION_MAP[seat.sectionId].name} ·{' '}
                            <strong className="font-mono">Seat {seat.label}</strong>
                          </span>
                          <span className="font-mono text-[#18090A]/70 tabular-nums">
                            {seat.distanceToRamp}m to Ramp
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onPreviewSeatIn3D(pass.seats[0])}
                        className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-[#18090A] text-[#F5E8D0] hover:bg-[#311316] rounded-lg transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-amber-400" />
                        <span>View Seat in 3D</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadPass(pass)}
                        className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold border border-[#18090A]/25 hover:bg-[#18090A]/10 rounded-lg transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Pass</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
