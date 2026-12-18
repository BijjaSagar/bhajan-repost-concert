import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from './components/Header';
import { ArenaPlayground } from './components/ArenaPlayground';
import { ConcertShowcase } from './components/ConcertShowcase';
import { PassCheckout } from './components/PassCheckout';
import {
  BookedPass,
  SeatData,
  SectionId,
  generateVenueSeats,
} from './data/venueData';
import { ArenaSceneManager, CameraMode } from './three/ArenaSceneManager';

const STORAGE_KEY = 'bhajan_repost_passes_v1';

export default function App() {
  const seats = useMemo(() => generateVenueSeats(), []);
  const sceneRef = useRef<ArenaSceneManager | null>(null);

  const [activeSectionId, setActiveSectionId] = useState<SectionId>('diamond-left');
  const [previewSeat, setPreviewSeat] = useState<SeatData | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('arena');
  const [cartSeatIds, setCartSeatIds] = useState<Set<string>>(() => new Set());
  const [bookedPasses, setBookedPasses] = useState<BookedPass[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as BookedPass[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookedPasses));
    } catch {
      // Ignore storage quota issues
    }
  }, [bookedPasses]);

  const bookedSeatIds = useMemo(() => {
    const ids = new Set<string>();
    bookedPasses.forEach((p) => p.seats.forEach((s) => ids.add(s.id)));
    return ids;
  }, [bookedPasses]);

  const cartSeats = useMemo(
    () => seats.filter((s) => cartSeatIds.has(s.id)),
    [seats, cartSeatIds],
  );

  const scrollToElement = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectSection = useCallback((sectionId: SectionId) => {
    setActiveSectionId(sectionId);
    setCameraMode('section');
    sceneRef.current?.flyToSection(sectionId);
  }, []);

  const handleSelectSeatForPreview = useCallback((seat: SeatData) => {
    setActiveSectionId(seat.sectionId);
    setPreviewSeat(seat);
    setCameraMode('seat');
    sceneRef.current?.flyToSeat(seat);
  }, []);

  const handleToggleCartSeat = useCallback(
    (seat: SeatData) => {
      if (seat.isReserved || bookedSeatIds.has(seat.id)) return;
      setCartSeatIds((prev) => {
        const next = new Set(prev);
        if (next.has(seat.id)) next.delete(seat.id);
        else next.add(seat.id);
        return next;
      });
    },
    [bookedSeatIds],
  );

  const handleRemoveCartSeat = useCallback((seatId: string) => {
    setCartSeatIds((prev) => {
      const next = new Set(prev);
      next.delete(seatId);
      return next;
    });
  }, []);

  const handleChangeCameraMode = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    if (mode === 'arena') {
      sceneRef.current?.flyToFullArena();
    } else if (mode === 'ramp') {
      sceneRef.current?.flyToRampSinger();
    }
  }, []);

  const handleJumpToSectionIn3D = useCallback((sectionId: SectionId) => {
    scrollToElement('arena');
    setTimeout(() => {
      setActiveSectionId(sectionId);
      setCameraMode('section');
      sceneRef.current?.flyToSection(sectionId);
    }, 240);
  }, []);

  const handlePreviewSeatFromBelow = useCallback((seat: SeatData) => {
    scrollToElement('arena');
    setTimeout(() => {
      setActiveSectionId(seat.sectionId);
      setPreviewSeat(seat);
      setCameraMode('seat');
      sceneRef.current?.flyToSeat(seat);
    }, 240);
  }, []);

  const handleConfirmBooking = useCallback(
    (details: { name: string; email: string; phone: string }): BookedPass => {
      const subtotal = cartSeats.reduce((sum, s) => sum + s.price, 0);
      const totalAmount = subtotal + Math.round(subtotal * 0.04);
      const bookingId = `BR${Date.now().toString(36).slice(-5).toUpperCase()}`;

      const newPass: BookedPass = {
        bookingId,
        attendeeName: details.name,
        attendeeEmail: details.email,
        attendeePhone: details.phone,
        bookedAt: new Date().toISOString(),
        seats: cartSeats,
        totalAmount,
      };

      setBookedPasses((prev) => [newPass, ...prev]);
      setCartSeatIds(new Set());
      return newPass;
    },
    [cartSeats],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#120708] text-[#F5E8D0]">
      <Header
        cartCount={cartSeats.length}
        bookedCount={bookedPasses.reduce((sum, p) => sum + p.seats.length, 0)}
        onNavigate={(target) => scrollToElement(target)}
      />

      <main className="flex-1">
        <ArenaPlayground
          seats={seats}
          activeSectionId={activeSectionId}
          previewSeat={previewSeat}
          cartSeatIds={cartSeatIds}
          bookedSeatIds={bookedSeatIds}
          cameraMode={cameraMode}
          onSelectSection={handleSelectSection}
          onSelectSeatForPreview={handleSelectSeatForPreview}
          onToggleCartSeat={handleToggleCartSeat}
          onChangeCameraMode={handleChangeCameraMode}
          onProceedToCheckout={() => scrollToElement('passes')}
          sceneRefOut={sceneRef}
        />

        <ConcertShowcase onJumpToSectionIn3D={handleJumpToSectionIn3D} />

        <PassCheckout
          cartSeats={cartSeats}
          bookedPasses={bookedPasses}
          onPreviewSeatIn3D={handlePreviewSeatFromBelow}
          onRemoveCartSeat={handleRemoveCartSeat}
          onConfirmBooking={handleConfirmBooking}
        />
      </main>

      <footer className="bg-[#0D0506] border-t border-white/10 px-6 py-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#F5E8D0]/60">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-[#F5E8D0]">
              Bhajan Repost
            </span>
            <span aria-hidden="true">·</span>
            <span>15 May 2026</span>
            <span aria-hidden="true">·</span>
            <span>Oracle Lifestyle Epoma, AAU</span>
          </div>
          <div>A Devotional Music Concert · Interactive 3D Arena Seat Booking</div>
        </div>
      </footer>
    </div>
  );
}
