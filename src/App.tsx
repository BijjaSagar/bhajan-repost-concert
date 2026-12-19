import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header, NavTarget } from './components/Header';
import { ArenaPlayground } from './components/ArenaPlayground';
import { CtaBand, ExperienceSection, FaqSection, Footer, MarqueeBand, SetlistSection, ZonesSection } from './components/ConcertSections';
import { CheckoutModal, Pricing } from './components/CheckoutModal';
import { PassesSection } from './components/PassesSection';
import { BookedPass, SeatData, SectionId, generateVenueSeats } from './data/venueData';
import { ArenaSceneManager, CameraMode } from './three/ArenaSceneManager';
import { BhajanBeat } from './audio/BhajanBeat';
import { autoHour, DAY_PRESET, NIGHT_PRESET, ThemeMode, themeForHour } from './lib/showTime';

const STORAGE_KEY = 'bhajan_repost_passes_v2';
const THEME_KEY = 'bhajan_repost_theme_mode';

function loadPasses(): BookedPass[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as BookedPass[]) : [];
    return Array.isArray(parsed) ? parsed.filter((p) => p && Array.isArray(p.seats) && p.seats.length > 0) : [];
  } catch {
    return [];
  }
}

function initialMode(): ThemeMode {
  try {
    const m = localStorage.getItem(THEME_KEY) as ThemeMode | null;
    return m === 'day' || m === 'night' || m === 'auto' ? m : 'auto';
  } catch {
    return 'auto';
  }
}

function hourForMode(m: ThemeMode) {
  return m === 'day' ? DAY_PRESET : m === 'night' ? NIGHT_PRESET : autoHour();
}

export default function App() {
  const seats = useMemo(() => generateVenueSeats(), []);
  const sceneRef = useRef<ArenaSceneManager | null>(null);
  const beatRef = useRef<BhajanBeat | null>(null);
  if (!beatRef.current) beatRef.current = new BhajanBeat();

  const [activeSectionId, setActiveSectionId] = useState<SectionId>('platinum');
  const [previewSeat, setPreviewSeat] = useState<SeatData | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('arena');
  const [cartSeatIds, setCartSeatIds] = useState<Set<string>>(() => new Set());
  const [bookedPasses, setBookedPasses] = useState<BookedPass[]>(loadPasses);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>(initialMode);
  const [showHour, setShowHourState] = useState<number>(() => hourForMode(initialMode()));
  const [musicOn, setMusicOn] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [holdUntil, setHoldUntil] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const HOLD_MS = 10 * 60 * 1000;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 3200);
  }, []);

  // seats.io-style hold: seats in the cart are held for 10 minutes
  useEffect(() => {
    if (cartSeatIds.size === 0) {
      setHoldUntil(null);
      return;
    }
    setHoldUntil((h) => h ?? Date.now() + HOLD_MS);
  }, [cartSeatIds.size, HOLD_MS]);

  useEffect(() => {
    if (!holdUntil) return;
    const id = window.setTimeout(() => {
      setCartSeatIds(new Set());
      showToast('Your seat hold expired — pick them again to keep going.');
    }, Math.max(0, holdUntil - Date.now()));
    return () => clearTimeout(id);
  }, [holdUntil, showToast]);

  /* ---------------- theme & show time ---------------- */
  const theme = themeForHour(showHour);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', theme === 'night' ? '#12060a' : '#f7ead2');
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, themeMode);
    } catch {
      /* ignore */
    }
    if (themeMode !== 'auto') return;
    const id = window.setInterval(() => setShowHourState(autoHour()), 60_000);
    return () => clearInterval(id);
  }, [themeMode]);

  const setThemeMode = useCallback((m: ThemeMode) => {
    setThemeModeState(m);
    setShowHourState(hourForMode(m));
  }, []);

  const setShowHour = useCallback((h: number) => {
    setShowHourState(h);
    setThemeModeState(themeForHour(h));
  }, []);

  /* ---------------- persistence ---------------- */
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookedPasses));
    } catch {
      /* ignore quota */
    }
  }, [bookedPasses]);

  const bookedSeatIds = useMemo(() => {
    const ids = new Set<string>();
    bookedPasses.forEach((p) => p.seats.forEach((s) => ids.add(s.id)));
    return ids;
  }, [bookedPasses]);

  const cartSeats = useMemo(() => seats.filter((s) => cartSeatIds.has(s.id)), [seats, cartSeatIds]);

  /* ---------------- music ---------------- */
  const toggleMusic = useCallback(async () => {
    const beat = beatRef.current!;
    if (beat.playing) {
      beat.stop();
      setMusicOn(false);
    } else {
      await beat.start();
      setMusicOn(true);
    }
  }, []);

  const changeVolume = useCallback((v: number) => {
    setVolume(v);
    beatRef.current?.setVolume(v);
  }, []);

  useEffect(() => () => beatRef.current?.dispose(), []);

  const audioProvider = useCallback(() => beatRef.current!.getFrame(), []);

  /* ---------------- navigation & camera ---------------- */
  const scrollToElement = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = id === 'arena' ? 0 : el.getBoundingClientRect().top + window.scrollY - 70;
    window.scrollTo({ top, behavior: 'smooth' });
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

  const handleAddSeats = useCallback(
    (list: SeatData[]) => {
      setCartSeatIds((prev) => {
        const next = new Set(prev);
        list.forEach((s) => next.add(s.id));
        return next;
      });
      showToast(`${list.length} seat${list.length > 1 ? 's' : ''} together added — Row ${list[0].rowLabel}, ${list.map((s) => s.colNumber).join(', ')}`);
    },
    [showToast],
  );

  const handlePreviewNoFly = useCallback((seat: SeatData) => {
    setActiveSectionId(seat.sectionId);
    setPreviewSeat(seat);
  }, []);

  const handleRemoveCartSeat = useCallback((seatId: string) => {
    setCartSeatIds((prev) => {
      const next = new Set(prev);
      next.delete(seatId);
      return next;
    });
  }, []);

  const handleChangeCameraMode = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    if (mode === 'arena') sceneRef.current?.flyToFullArena();
    else if (mode === 'ramp') sceneRef.current?.flyToRampSinger();
  }, []);

  const goToArenaThen = (fn: () => void) => {
    scrollToElement('arena');
    window.setTimeout(fn, 450);
  };

  const handleJumpToSectionIn3D = useCallback((sectionId: SectionId) => {
    goToArenaThen(() => {
      setActiveSectionId(sectionId);
      setCameraMode('section');
      sceneRef.current?.flyToSection(sectionId);
    });
  }, []);

  const handlePreviewSeatFromElsewhere = useCallback((seat: SeatData) => {
    setCheckoutOpen(false);
    goToArenaThen(() => {
      setActiveSectionId(seat.sectionId);
      setPreviewSeat(seat);
      setCameraMode('seat');
      sceneRef.current?.flyToSeat(seat);
    });
  }, []);

  const handleSetHourFromSchedule = useCallback(
    (h: number) => {
      goToArenaThen(() => {
        setShowHour(h);
        setCameraMode('arena');
        sceneRef.current?.flyToFullArena();
      });
    },
    [setShowHour],
  );

  const openCheckout = useCallback(() => {
    if (cartSeatIds.size === 0) {
      scrollToElement(bookedPasses.length ? 'passes' : 'arena');
      return;
    }
    setCheckoutOpen(true);
  }, [cartSeatIds.size, bookedPasses.length]);

  const handleConfirmBooking = useCallback(
    (details: { name: string; email: string; phone: string; paymentMethod: string; pricing: Pricing }): BookedPass => {
      const bookingId = `BR${Date.now().toString(36).slice(-4).toUpperCase()}${Math.floor(Math.random() * 36).toString(36).toUpperCase()}`;
      const newPass: BookedPass = {
        bookingId,
        attendeeName: details.name,
        attendeeEmail: details.email,
        attendeePhone: details.phone,
        bookedAt: new Date().toISOString(),
        seats: cartSeats,
        subtotal: details.pricing.subtotal,
        fees: details.pricing.fees,
        discount: details.pricing.discount,
        totalAmount: details.pricing.total,
        paymentMethod: details.paymentMethod,
      };
      setBookedPasses((prev) => [newPass, ...prev]);
      setCartSeatIds(new Set());
      setHoldUntil(null);
      return newPass;
    },
    [cartSeats],
  );

  const openSeats = seats.filter((s) => !s.isReserved && !bookedSeatIds.has(s.id)).length;

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        cartCount={cartSeats.length}
        bookedCount={bookedPasses.reduce((sum, p) => sum + p.seats.length, 0)}
        themeMode={themeMode}
        onThemeMode={setThemeMode}
        musicOn={musicOn}
        onToggleMusic={toggleMusic}
        volume={volume}
        onVolume={changeVolume}
        onNavigate={(t: NavTarget) => scrollToElement(t)}
        onOpenCart={openCheckout}
      />

      <main className="flex-1">
        <ArenaPlayground
          seats={seats}
          activeSectionId={activeSectionId}
          previewSeat={previewSeat}
          cartSeatIds={cartSeatIds}
          cartSeats={cartSeats}
          bookedSeatIds={bookedSeatIds}
          cameraMode={cameraMode}
          showHour={showHour}
          themeMode={themeMode}
          musicOn={musicOn}
          holdUntil={holdUntil}
          onShowHour={setShowHour}
          onAutoTime={() => setThemeMode('auto')}
          onToggleMusic={toggleMusic}
          onSelectSection={handleSelectSection}
          onSelectSeatForPreview={handleSelectSeatForPreview}
          onPreviewSeatNoFly={handlePreviewNoFly}
          onToggleCartSeat={handleToggleCartSeat}
          onAddSeats={handleAddSeats}
          onChangeCameraMode={handleChangeCameraMode}
          onCheckout={openCheckout}
          audioProvider={audioProvider}
          sceneRefOut={sceneRef}
        />

        <MarqueeBand />
        <ExperienceSection
          seatCount={seats.length}
          musicOn={musicOn}
          onToggleMusic={toggleMusic}
          onSetHour={handleSetHourFromSchedule}
          onExplore={() => handleJumpToSectionIn3D('platinum')}
        />
        <ZonesSection seats={seats} bookedSeatIds={bookedSeatIds} onJump={handleJumpToSectionIn3D} />
        <SetlistSection onSetHour={handleSetHourFromSchedule} />
        <CtaBand openSeats={openSeats} onBook={() => handleJumpToSectionIn3D('platinum')} />
        <FaqSection />
        <PassesSection
          passes={bookedPasses}
          cartCount={cartSeats.length}
          onPreviewSeat={(p) => handlePreviewSeatFromElsewhere(p.seats[0])}
          onOpenCheckout={openCheckout}
          onGoToArena={() => scrollToElement('arena')}
        />
      </main>

      <Footer />

      <CheckoutModal
        open={checkoutOpen}
        cartSeats={cartSeats}
        holdUntil={holdUntil}
        onClose={() => setCheckoutOpen(false)}
        onRemoveSeat={handleRemoveCartSeat}
        onPreviewSeat={handlePreviewSeatFromElsewhere}
        onConfirm={handleConfirmBooking}
      />

      {toast && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-6 z-[120] pop-in" role="status">
          <div className="glass-strong rounded-full px-5 py-3 text-sm font-semibold flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[var(--saffron)]" /> {toast}
          </div>
        </div>
      )}
    </div>
  );
}
