import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Mic,
  Plus,
  Check,
  RotateCcw,
} from 'lucide-react';
import {
  SECTION_MAP,
  SeatData,
  SectionId,
  VENUE_SECTIONS,
} from '../data/venueData';
import { ArenaSceneManager, CameraMode } from '../three/ArenaSceneManager';

interface ArenaPlaygroundProps {
  seats: SeatData[];
  activeSectionId: SectionId;
  previewSeat: SeatData | null;
  cartSeatIds: Set<string>;
  bookedSeatIds: Set<string>;
  cameraMode: CameraMode;
  onSelectSection: (sectionId: SectionId) => void;
  onSelectSeatForPreview: (seat: SeatData) => void;
  onToggleCartSeat: (seat: SeatData) => void;
  onChangeCameraMode: (mode: CameraMode) => void;
  onProceedToCheckout: () => void;
  sceneRefOut: React.MutableRefObject<ArenaSceneManager | null>;
}

export const ArenaPlayground: React.FC<ArenaPlaygroundProps> = ({
  seats,
  activeSectionId,
  previewSeat,
  cartSeatIds,
  bookedSeatIds,
  cameraMode,
  onSelectSection,
  onSelectSeatForPreview,
  onToggleCartSeat,
  onChangeCameraMode,
  onProceedToCheckout,
  sceneRefOut,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [isFlying, setIsFlying] = useState(false);
  const [hoveredSeat, setHoveredSeat] = useState<{
    seat: SeatData;
    x: number;
    y: number;
  } | null>(null);
  const [webglError, setWebglError] = useState(false);

  // Keep latest callbacks in refs so Three.js scene mounts once and never resets
  const callbacksRef = useRef({
    onSelectSeatForPreview,
    onSelectSection,
  });
  callbacksRef.current = {
    onSelectSeatForPreview,
    onSelectSection,
  };

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let manager: ArenaSceneManager | null = null;
    try {
      manager = new ArenaSceneManager(mount, seats, {
        onSeatClick: (seat) => {
          callbacksRef.current.onSelectSeatForPreview(seat);
        },
        onSectionClick: (sectionId) => {
          callbacksRef.current.onSelectSection(sectionId);
        },
        onSeatHover: (seat, pos) => {
          if (seat && pos) {
            setHoveredSeat({ seat, x: pos.x, y: pos.y });
          } else {
            setHoveredSeat(null);
          }
        },
        onCameraFlightStateChange: (flying) => {
          setIsFlying(flying);
        },
      });
      sceneRefOut.current = manager;
    } catch {
      setWebglError(true);
    }

    return () => {
      if (manager) {
        manager.dispose();
        sceneRefOut.current = null;
      }
    };
  }, [seats, sceneRefOut]);

  // Sync seat highlight colors & beacon whenever preview / cart / booked state changes
  useEffect(() => {
    sceneRefOut.current?.syncSeatStates(
      previewSeat?.id ?? null,
      cartSeatIds,
      bookedSeatIds,
    );
  }, [previewSeat, cartSeatIds, bookedSeatIds, sceneRefOut]);

  // Keyboard shortcut 'H' to toggle dock for Cinema Mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        setDockExpanded((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const activeSection = SECTION_MAP[activeSectionId];

  const sectionSeatsByRow = useMemo(() => {
    const filtered = seats.filter((s) => s.sectionId === activeSectionId);
    const grouped = new Map<string, SeatData[]>();
    filtered.forEach((seat) => {
      const list = grouped.get(seat.rowLabel) ?? [];
      list.push(seat);
      grouped.set(seat.rowLabel, list);
    });
    return Array.from(grouped.entries());
  }, [seats, activeSectionId]);

  const activeSectionAvailableCount = useMemo(() => {
    return seats.filter(
      (s) =>
        s.sectionId === activeSectionId &&
        !s.isReserved &&
        !bookedSeatIds.has(s.id),
    ).length;
  }, [seats, activeSectionId, bookedSeatIds]);

  const previewIsReserved =
    previewSeat !== null &&
    (previewSeat.isReserved || bookedSeatIds.has(previewSeat.id));
  const previewInCart =
    previewSeat !== null && cartSeatIds.has(previewSeat.id);

  return (
    <section
      id="arena"
      aria-label="Interactive 3D Concert Arena and Seat Preview"
      className="relative w-full h-[calc(100vh-64px)] min-h-[640px] bg-[#0F0607] overflow-hidden"
    >
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
      />

      {/* Graceful Fallback if WebGL unavailable */}
      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#180A0C] p-8 text-center">
          <div className="max-w-md space-y-3">
            <img
              src="/assets/aistudio/IMG-20261218-WA0016_2deffa98.jpg"
              alt="Bhajan Repost Arena Layout"
              referrerPolicy="no-referrer"
              className="w-64 mx-auto rounded-lg border border-amber-400/30"
            />
            <p className="text-sm text-[#F5E8D0]/80">
              Interactive 3D preview requires WebGL. You can still select sections and seats from the console below.
            </p>
          </div>
        </div>
      )}

      {/* Top-Left Clean Editorial Title Lockup (Unboxed, Zero Viewport Occlusion) */}
      <div className="pointer-events-none absolute top-5 left-6 z-10 max-w-xl">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium tracking-wide text-amber-300/90">
          <span>15 May 2026</span>
          <span aria-hidden="true">·</span>
          <span>4 PM Onwards</span>
          <span aria-hidden="true">·</span>
          <span>Oracle Lifestyle Epoma, AAU</span>
        </div>
        <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-[#FFF8EC] leading-tight tracking-tight [text-wrap:balance] drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
          Bhajan Repost — Arena &amp; Seat Sightline
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-[#F5E8D0]/80 max-w-md drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
          {cameraMode === 'seat' && previewSeat
            ? `Viewing from ${SECTION_MAP[previewSeat.sectionId].name}, Seat ${previewSeat.label} angled toward the Main Ramp.`
            : cameraMode === 'ramp'
              ? 'Focused on the Main Ramp performer platform.'
              : 'Click any section or seat pod to glide smoothly into its live view toward the Main Ramp.'}
        </p>
      </div>

      {/* Hover Tooltip over 3D Seat (No backdrop-blur over WebGL) */}
      {hoveredSeat && (
        <div
          className="pointer-events-none fixed z-30 bg-[#190B0C]/95 border border-amber-400/40 rounded-lg px-3 py-2 text-xs shadow-xl"
          style={{
            left: Math.min(hoveredSeat.x + 14, window.innerWidth - 220),
            top: Math.max(hoveredSeat.y - 68, 72),
          }}
        >
          <div className="flex items-center justify-between gap-4 font-semibold text-[#FFF8EC]">
            <span>
              {SECTION_MAP[hoveredSeat.seat.sectionId].shortName} ·{' '}
              <span className="font-mono">{hoveredSeat.seat.label}</span>
            </span>
            <span className="font-mono text-amber-300 tabular-nums">
              ₹{hoveredSeat.seat.price.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-[#F5E8D0]/70 tabular-nums">
            {hoveredSeat.seat.isReserved || bookedSeatIds.has(hoveredSeat.seat.id)
              ? 'Reserved'
              : `${hoveredSeat.seat.distanceToRamp}m to Main Ramp · Click to glide`}
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (Zero Center Occlusion, No backdrop-blur) */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 bottom-4 z-20 w-[min(980px,95vw)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          dockExpanded ? 'translate-y-0' : 'translate-y-[calc(100%-36px)]'
        }`}
      >
        {/* Collapse / Expand Handle */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDockExpanded((v) => !v)}
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-[#FFF8EC] bg-[#1C0B0D] border border-b-0 border-amber-400/30 rounded-t-lg hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {dockExpanded ? (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-amber-400" />
                <span>Hide Seat Console</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                <span>Open Seat Console</span>
              </>
            )}
          </button>
        </div>

        {/* Main Dock Body */}
        <div className="bg-[#16090B]/95 border border-amber-400/30 rounded-xl shadow-2xl p-3.5 sm:p-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Column 1: Interactive 2D Venue Floorplan Replica */}
            <div className="lg:col-span-4 flex flex-col justify-between bg-[#100607] border border-white/10 rounded-lg p-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#F5E8D0]/80 mb-1.5">
                <span>Venue Floorplan</span>
                <span className="text-amber-300/90 tabular-nums">
                  9 Sections · Standing &amp; Elevated
                </span>
              </div>

              <svg
                viewBox="-21 -27 42 54"
                className="w-full h-40 sm:h-44 select-none"
                role="img"
                aria-label="Interactive concert floorplan showing stage, ramp, and 9 sections"
              >
                {/* Stage */}
                <rect
                  x="-12.5"
                  y="-25.5"
                  width="25"
                  height="6.8"
                  rx="1.2"
                  fill="#2C2728"
                  stroke="#71717A"
                  strokeWidth="0.35"
                />
                <text
                  x="0"
                  y="-21.7"
                  textAnchor="middle"
                  fill="#F5E8D0"
                  fontSize="2.3"
                  fontWeight="700"
                >
                  STAGE
                </text>

                {/* T-Shaped Ramp */}
                <path
                  d="M -1.75 -18.7 L 1.75 -18.7 L 1.75 -11.4 L 3.2 -10.2 L 3.2 -6.2 L 1.75 -5.0 L 1.75 2.8 L -1.75 2.8 L -1.75 -5.0 L -3.2 -6.2 L -3.2 -10.2 L -1.75 -11.4 Z"
                  fill="#2C2728"
                  stroke="#F59E0B"
                  strokeWidth="0.35"
                />
                <text
                  x="0"
                  y="-7.6"
                  textAnchor="middle"
                  fill="#FBBF24"
                  fontSize="1.65"
                  fontWeight="800"
                >
                  RAMP
                </text>

                {/* 9 Interactive Section Polygons */}
                {VENUE_SECTIONS.map((sec) => {
                  const pts = sec.polygon.map((p) => `${p.x},${p.z}`).join(' ');
                  const isActive = sec.id === activeSectionId;
                  const cx =
                    sec.id === 'fan-pit-left'
                      ? -8.5
                      : sec.id === 'fan-pit-right'
                        ? 8.5
                        : sec.id === 'diamond-left'
                          ? -9.8
                          : sec.id === 'diamond-right'
                            ? 9.8
                            : sec.polygon.reduce((a, b) => a + b.x, 0) /
                              sec.polygon.length;
                  const cy =
                    sec.id === 'fan-pit-left' || sec.id === 'fan-pit-right'
                      ? -14.8
                      : sec.id === 'diamond-left' || sec.id === 'diamond-right'
                        ? -0.6
                        : sec.polygon.reduce((a, b) => a + b.z, 0) /
                          sec.polygon.length;

                  return (
                    <g
                      key={sec.id}
                      onClick={() => onSelectSection(sec.id)}
                      className="cursor-pointer transition-opacity"
                    >
                      <polygon
                        points={pts}
                        fill={sec.color}
                        fillOpacity={isActive ? 1 : 0.72}
                        stroke={isActive ? '#FBBF24' : '#181012'}
                        strokeWidth={isActive ? 0.75 : 0.3}
                      />
                      <text
                        x={cx}
                        y={cy + 0.6}
                        textAnchor="middle"
                        fill="#14090A"
                        fontSize={sec.elevated ? '1.65' : '1.9'}
                        fontWeight="800"
                      >
                        {sec.shortName.toUpperCase()}
                      </text>
                      {sec.elevated && (
                        <polygon
                          points={`${cx},${cy + 1.5} ${cx + 0.9},${cy + 2.2} ${cx},${cy + 2.9} ${cx - 0.9},${cy + 2.2}`}
                          fill="#0F766E"
                        />
                      )}
                    </g>
                  );
                })}

                {/* Previewed Seat Marker Dot on Mini-Map */}
                {previewSeat && (
                  <circle
                    cx={previewSeat.position[0]}
                    cy={previewSeat.position[2]}
                    r="0.95"
                    fill="#F59E0B"
                    stroke="#120708"
                    strokeWidth="0.35"
                  />
                )}
              </svg>
            </div>

            {/* Column 2: Active Section Seat Grid */}
            <div className="lg:col-span-4 flex flex-col bg-[#100607] border border-white/10 rounded-lg p-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: activeSection.color }}
                  />
                  <span className="text-xs font-bold text-[#FFF8EC] truncate">
                    {activeSection.name}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-amber-300 tabular-nums shrink-0">
                  {activeSectionAvailableCount} open · ₹{activeSection.price.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="mt-2 flex-1 max-h-36 overflow-y-auto seat-scroll space-y-1.5 pr-1">
                {sectionSeatsByRow.map(([rowLabel, rowSeats]) => (
                  <div key={rowLabel} className="flex items-center gap-1.5">
                    <span className="w-4 text-[10px] font-mono font-semibold text-[#F5E8D0]/50 shrink-0">
                      {rowLabel}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {rowSeats.map((seat) => {
                        const isBooked =
                          seat.isReserved || bookedSeatIds.has(seat.id);
                        const isInCart = cartSeatIds.has(seat.id);
                        const isPreviewing = previewSeat?.id === seat.id;

                        let btnClass =
                          'bg-white/10 text-[#F5E8D0] hover:bg-amber-400/30 border-white/10';
                        if (isBooked) {
                          btnClass =
                            'bg-white/5 text-[#F5E8D0]/25 border-transparent cursor-not-allowed line-through';
                        } else if (isPreviewing) {
                          btnClass =
                            'bg-amber-400 text-[#160809] border-amber-200 font-bold';
                        } else if (isInCart) {
                          btnClass =
                            'bg-emerald-500/85 text-white border-emerald-300 font-semibold';
                        }

                        return (
                          <button
                            key={seat.id}
                            type="button"
                            disabled={isBooked}
                            onClick={() => onSelectSeatForPreview(seat)}
                            title={`${activeSection.name} ${seat.label} — ₹${seat.price}`}
                            className={`h-6 min-w-[26px] px-1 text-[10px] font-mono rounded border transition-colors cursor-pointer tabular-nums ${btnClass}`}
                          >
                            {seat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Column 3: Camera Shuttle Controls & Seat Booking Action */}
            <div className="lg:col-span-4 flex flex-col justify-between bg-[#100607] border border-white/10 rounded-lg p-2.5">
              {/* Camera Mode Segmented Control */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-[#F5E8D0]/70 mb-1.5">
                  <span className="font-semibold">3D Camera View</span>
                  {isFlying && (
                    <span className="text-amber-300 font-medium">
                      Gliding to vantage...
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#1B0D0F] rounded-lg border border-white/10">
                  <button
                    type="button"
                    onClick={() => onChangeCameraMode('arena')}
                    className={`flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      cameraMode === 'arena'
                        ? 'bg-amber-400 text-[#160809]'
                        : 'text-[#F5E8D0]/80 hover:text-white'
                    }`}
                  >
                    <Compass className="w-3 h-3 shrink-0" />
                    <span>Full Arena</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (previewSeat) {
                        onSelectSeatForPreview(previewSeat);
                      } else {
                        const firstOpen = seats.find(
                          (s) =>
                            s.sectionId === activeSectionId &&
                            !s.isReserved &&
                            !bookedSeatIds.has(s.id),
                        );
                        if (firstOpen) onSelectSeatForPreview(firstOpen);
                      }
                    }}
                    className={`flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      cameraMode === 'seat'
                        ? 'bg-amber-400 text-[#160809]'
                        : 'text-[#F5E8D0]/80 hover:text-white'
                    }`}
                  >
                    <Eye className="w-3 h-3 shrink-0" />
                    <span>Seat POV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeCameraMode('ramp')}
                    className={`flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      cameraMode === 'ramp'
                        ? 'bg-amber-400 text-[#160809]'
                        : 'text-[#F5E8D0]/80 hover:text-white'
                    }`}
                  >
                    <Mic className="w-3 h-3 shrink-0" />
                    <span>Main Ramp</span>
                  </button>
                </div>
              </div>

              {/* Active Seat Sightline Readout */}
              <div className="my-2 text-xs">
                {previewSeat ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#FFF8EC]">
                        {SECTION_MAP[previewSeat.sectionId].name} ·{' '}
                        <span className="font-mono text-amber-300">
                          {previewSeat.label}
                        </span>
                      </span>
                      <span className="font-mono font-bold text-amber-300 tabular-nums">
                        ₹{previewSeat.price.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#F5E8D0]/70 tabular-nums">
                      {previewSeat.distanceToRamp}m to Singer ·{' '}
                      {previewSeat.viewingAngleDeg}° angle ·{' '}
                      {previewSeat.sightlineNote}
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-[#F5E8D0]/70 leading-relaxed">
                    {activeSection.description}
                  </div>
                )}
              </div>

              {/* Primary Booking / Reset Actions */}
              <div className="flex items-center gap-2">
                {previewSeat ? (
                  <button
                    type="button"
                    disabled={previewIsReserved}
                    onClick={() => onToggleCartSeat(previewSeat)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      previewIsReserved
                        ? 'bg-white/10 text-[#F5E8D0]/40 cursor-not-allowed'
                        : previewInCart
                          ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                          : 'bg-amber-400 text-[#160809] hover:bg-amber-300'
                    }`}
                  >
                    {previewInCart ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Added to Pass</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Select Seat {previewSeat.label}</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const firstOpen = seats.find(
                        (s) =>
                          s.sectionId === activeSectionId &&
                          !s.isReserved &&
                          !bookedSeatIds.has(s.id),
                      );
                      if (firstOpen) onSelectSeatForPreview(firstOpen);
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold rounded-lg bg-amber-400 text-[#160809] hover:bg-amber-300 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview {activeSection.shortName} View</span>
                  </button>
                )}

                {cartSeatIds.size > 0 ? (
                  <button
                    type="button"
                    onClick={onProceedToCheckout}
                    className="py-2 px-3 text-xs font-bold rounded-lg bg-[#9B0E11] text-[#FFF8EC] hover:bg-[#B81216] border border-amber-400/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                  >
                    Checkout ({cartSeatIds.size})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onChangeCameraMode('arena')}
                    title="Reset to Full Arena Aerial View"
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#F5E8D0]/80 border border-white/10 transition-colors cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
