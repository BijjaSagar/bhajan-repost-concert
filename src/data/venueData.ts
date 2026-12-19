export type SectionId =
  | 'fan-pit-left'
  | 'fan-pit-right'
  | 'lounge-left'
  | 'lounge-right'
  | 'diamond-left'
  | 'diamond-right'
  | 'platinum'
  | 'gold'
  | 'silver';

export interface SectionPolygonPoint {
  x: number;
  z: number;
}

export type ChairStyle = 'concert' | 'lounge' | 'premium';

export interface VenueSection {
  id: SectionId;
  name: string;
  shortName: string;
  tierLabel: string;
  /** Pastel floorplan colour (matches the official layout) */
  color: string;
  /** Rich upholstery / accent colour used for chairs, chips and gradients */
  accentHex: string;
  /** Second gradient stop for cards */
  accent2Hex: string;
  price: number;
  elevated: boolean;
  chairStyle: ChairStyle;
  perks: string[];
  description: string;
  /** World-space XZ polygon outline matching the floorplan geometry */
  polygon: SectionPolygonPoint[];
}

export interface SeatData {
  id: string;
  label: string;
  rowLabel: string;
  colNumber: number;
  sectionId: SectionId;
  /** Floor position of the chair (y = deck height the chair stands on) */
  position: [number, number, number];
  /** Rotation of the chair around Y so it faces the performer */
  yaw: number;
  eyePosition: [number, number, number];
  lookTarget: [number, number, number];
  distanceToRamp: number;
  viewingAngleDeg: number;
  sightlineNote: string;
  price: number;
  isReserved: boolean;
}

export interface BookedPass {
  bookingId: string;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone: string;
  bookedAt: string;
  seats: SeatData[];
  subtotal: number;
  fees: number;
  discount: number;
  totalAmount: number;
  paymentMethod: string;
}

/* ------------------------------------------------------------------ */
/* Event placeholders (client to confirm)                              */
/* ------------------------------------------------------------------ */
export const EVENT = {
  name: 'Bhajan Repost',
  tagline: 'A Devotional Music Concert',
  dateLabel: '15 May 2026',
  timeLabel: '4 PM Onwards',
  venue: 'Oracle Lifestyle Epoma, AAU',
  venueShort: 'Open Lawn · Epoma',
  startISO: '2026-05-15T16:00:00+05:30',
  endISO: '2026-05-15T22:00:00+05:30',
};

/* Heights (metres) */
export const STAGE_HEIGHT = 1.6;
export const RAMP_HEIGHT = 1.05;

/** Where the lead singer stands on the Main Ramp */
export const MAIN_RAMP_SINGER_POS: [number, number, number] = [0, RAMP_HEIGHT, -8.2];
export const MAIN_RAMP_LOOK_TARGET: [number, number, number] = [0, RAMP_HEIGHT + 1.45, -8.2];

export const FULL_ARENA_CAMERA = {
  position: [26, 26, 44] as [number, number, number],
  target: [0, 1.5, -2] as [number, number, number],
};

export const RAMP_SINGER_CAMERA = {
  position: [4.2, 3.4, -3.2] as [number, number, number],
  target: [0, RAMP_HEIGHT + 1.3, -8.4] as [number, number, number],
};

export const VENUE_SECTIONS: VenueSection[] = [
  {
    id: 'fan-pit-left',
    name: 'Fan Pit Left',
    shortName: 'Fan Pit L',
    tierLabel: 'Front Immersion',
    color: '#F9C6CB',
    accentHex: '#F0386B',
    accent2Hex: '#FF8A5B',
    price: 2499,
    elevated: false,
    chairStyle: 'premium',
    perks: [
      'Closest seats to the Main Stage & upper ramp',
      'Clear view of the lead vocalist & band',
      'Welcome band & hydration station',
    ],
    description: 'Front zone beside the main stage and the upper ramp.',
    polygon: [
      { x: -18.5, z: -17.0 },
      { x: -2.6, z: -17.0 },
      { x: -2.6, z: -9.4 },
      { x: -10.8, z: -9.4 },
      { x: -10.8, z: -13.4 },
      { x: -18.5, z: -13.4 },
    ],
  },
  {
    id: 'fan-pit-right',
    name: 'Fan Pit Right',
    shortName: 'Fan Pit R',
    tierLabel: 'Front Immersion',
    color: '#F9C6CB',
    accentHex: '#F0386B',
    accent2Hex: '#FF8A5B',
    price: 2499,
    elevated: false,
    chairStyle: 'premium',
    perks: [
      'Closest seats to the Main Stage & upper ramp',
      'Clear view of the lead vocalist & band',
      'Welcome band & hydration station',
    ],
    description: 'Right-wing front zone beside the stage musicians and upper ramp.',
    polygon: [
      { x: 2.6, z: -17.0 },
      { x: 18.5, z: -17.0 },
      { x: 18.5, z: -13.4 },
      { x: 10.8, z: -13.4 },
      { x: 10.8, z: -9.4 },
      { x: 2.6, z: -9.4 },
    ],
  },
  {
    id: 'lounge-left',
    name: 'Lounge Left',
    shortName: 'Lounge L',
    tierLabel: 'Elevated VIP Deck',
    color: '#9DF4EE',
    accentHex: '#0FB5A6',
    accent2Hex: '#3D7BFF',
    price: 4999,
    elevated: true,
    chairStyle: 'lounge',
    perks: [
      '2.4 m raised deck with glass railing',
      'Plush lounge armchairs at eye level with the ramp',
      'Dedicated hospitality & chai bar',
    ],
    description: 'Raised VIP lounge on the west wing, looking over the whole lawn.',
    polygon: [
      { x: -18.5, z: -12.4 },
      { x: -11.8, z: -12.4 },
      { x: -11.8, z: -4.6 },
      { x: -18.5, z: -4.6 },
    ],
  },
  {
    id: 'lounge-right',
    name: 'Lounge Right',
    shortName: 'Lounge R',
    tierLabel: 'Elevated VIP Deck',
    color: '#9DF4EE',
    accentHex: '#0FB5A6',
    accent2Hex: '#3D7BFF',
    price: 4999,
    elevated: true,
    chairStyle: 'lounge',
    perks: [
      '2.4 m raised deck with glass railing',
      'Plush lounge armchairs at eye level with the ramp',
      'Dedicated hospitality & chai bar',
    ],
    description: 'Raised VIP lounge on the east wing over the central ramp.',
    polygon: [
      { x: 11.8, z: -12.4 },
      { x: 18.5, z: -12.4 },
      { x: 18.5, z: -4.6 },
      { x: 11.8, z: -4.6 },
    ],
  },
  {
    id: 'diamond-left',
    name: 'Diamond Left',
    shortName: 'Diamond L',
    tierLabel: 'Ramp Front Tier',
    color: '#CFE4FA',
    accentHex: '#3D7BFF',
    accent2Hex: '#8B5CF6',
    price: 1999,
    elevated: false,
    chairStyle: 'premium',
    perks: [
      'Wraps around the central Main Ramp',
      'Sweet spot for sound between stage & ramp',
      'Quick aisle access to the central walkway',
    ],
    description: 'L-shaped zone wrapped around the Main Ramp where the lead vocalist performs.',
    polygon: [
      { x: -10.8, z: -8.2 },
      { x: -4.0, z: -8.2 },
      { x: -4.0, z: -3.6 },
      { x: -2.6, z: -3.6 },
      { x: -2.6, z: 2.8 },
      { x: -18.5, z: 2.8 },
      { x: -18.5, z: -3.6 },
      { x: -10.8, z: -3.6 },
    ],
  },
  {
    id: 'diamond-right',
    name: 'Diamond Right',
    shortName: 'Diamond R',
    tierLabel: 'Ramp Front Tier',
    color: '#CFE4FA',
    accentHex: '#3D7BFF',
    accent2Hex: '#8B5CF6',
    price: 1999,
    elevated: false,
    chairStyle: 'premium',
    perks: [
      'Wraps around the central Main Ramp',
      'Sweet spot for sound between stage & ramp',
      'Quick aisle access to the central walkway',
    ],
    description: 'Mirrored right-side zone hugging the Main Ramp.',
    polygon: [
      { x: 4.0, z: -8.2 },
      { x: 10.8, z: -8.2 },
      { x: 10.8, z: -3.6 },
      { x: 18.5, z: -3.6 },
      { x: 18.5, z: 2.8 },
      { x: 2.6, z: 2.8 },
      { x: 2.6, z: -3.6 },
      { x: 4.0, z: -3.6 },
    ],
  },
  {
    id: 'platinum',
    name: 'Platinum',
    shortName: 'Platinum',
    tierLabel: 'Center Stage Tier',
    color: '#D4CBFC',
    accentHex: '#8B5CF6',
    accent2Hex: '#F0386B',
    price: 1499,
    elevated: false,
    chairStyle: 'concert',
    perks: [
      'Straight-on view down the Main Ramp',
      'Gently raked rows for a clear sightline',
      'Full stereo from the twin speaker towers',
    ],
    description: 'Full-width tier facing the tip of the Main Ramp.',
    polygon: [
      { x: -18.5, z: 4.0 },
      { x: 18.5, z: 4.0 },
      { x: 18.5, z: 9.2 },
      { x: -18.5, z: 9.2 },
    ],
  },
  {
    id: 'gold',
    name: 'Gold',
    shortName: 'Gold',
    tierLabel: 'Mid Lawn Riser',
    color: '#F9CA68',
    accentHex: '#F4A51C',
    accent2Hex: '#FF6B3D',
    price: 999,
    elevated: false,
    chairStyle: 'concert',
    perks: [
      'Raised rows clearing the Platinum tier',
      'Sweeping view of stage, screen & ramp',
      'Great for groups, wide entry aisles',
    ],
    description: 'Mid-lawn stepped riser with a balanced view of stage and ramp.',
    polygon: [
      { x: -18.5, z: 10.4 },
      { x: 18.5, z: 10.4 },
      { x: 18.5, z: 16.4 },
      { x: -18.5, z: 16.4 },
    ],
  },
  {
    id: 'silver',
    name: 'Silver',
    shortName: 'Silver',
    tierLabel: 'Grand Lawn Tier',
    color: '#CDE29B',
    accentHex: '#7CC23B',
    accent2Hex: '#0FB5A6',
    price: 599,
    elevated: false,
    chairStyle: 'concert',
    perks: [
      'Highest riser — full panorama of the lawn',
      'See the lights, screen & whole crowd',
      'Closest to the food court & entry',
    ],
    description: 'High rear tier capturing the full festival atmosphere.',
    polygon: [
      { x: -18.5, z: 17.6 },
      { x: 18.5, z: 17.6 },
      { x: 18.5, z: 25.0 },
      { x: -18.5, z: 25.0 },
    ],
  },
];

export const SECTION_MAP: Record<SectionId, VenueSection> = VENUE_SECTIONS.reduce(
  (acc, sec) => {
    acc[sec.id] = sec;
    return acc;
  },
  {} as Record<SectionId, VenueSection>,
);

export const TIER_ORDER: SectionId[][] = [
  ['lounge-left', 'lounge-right'],
  ['fan-pit-left', 'fan-pit-right'],
  ['diamond-left', 'diamond-right'],
  ['platinum'],
  ['gold'],
  ['silver'],
];

/* ------------------------------------------------------------------ */
/* Riser geometry (shared with the 3D scene)                           */
/* ------------------------------------------------------------------ */
export interface RiserRow {
  sectionId: SectionId;
  z: number;
  depth: number;
  height: number;
}

export const LOUNGE_DECK_HEIGHT = 2.4;

const TIER_RISERS: Record<'platinum' | 'gold' | 'silver', { base: number; step: number; rows: number[] }> = {
  platinum: { base: 0.18, step: 0.16, rows: [4.6, 5.7, 6.8, 7.9, 8.95] },
  gold: { base: 1.0, step: 0.22, rows: [11.0, 12.1, 13.2, 14.3, 15.4] },
  silver: { base: 2.0, step: 0.26, rows: [18.2, 19.3, 20.4, 21.5, 22.6, 23.7, 24.6] },
};

export function getRiserRows(): RiserRow[] {
  const out: RiserRow[] = [];
  (Object.keys(TIER_RISERS) as Array<keyof typeof TIER_RISERS>).forEach((id) => {
    const t = TIER_RISERS[id];
    t.rows.forEach((z, i) => {
      out.push({ sectionId: id, z, depth: 1.1, height: t.base + i * t.step });
    });
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Seat generation                                                     */
/* ------------------------------------------------------------------ */
function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const ROW_LETTERS = 'ABCDEFGHJKLMNPQRSTUV'.split('');
const CHAIR_PITCH = 0.78;

function buildSeatRecord(
  section: VenueSection,
  rowLabel: string,
  colNumber: number,
  x: number,
  z: number,
  y: number,
  faceMode: 'forward' | 'ramp',
): SeatData {
  const seatedEye = section.chairStyle === 'lounge' ? 1.12 : 1.18;
  const eyeY = y + seatedEye;
  const dx = MAIN_RAMP_SINGER_POS[0] - x;
  const dz = MAIN_RAMP_SINGER_POS[2] - z;
  const distanceToRamp = Math.round(Math.sqrt(dx * dx + dz * dz) * 10) / 10;

  // Chair yaw: model faces -Z by default.
  let yaw = 0;
  if (faceMode === 'ramp') {
    const tz = (z + MAIN_RAMP_SINGER_POS[2]) / 2;
    yaw = Math.atan2(-(0 - x), -(tz - z));
    // atan2 gives angle so that local -Z points at target
  }

  const angleRad = Math.atan2(x, Math.max(0.5, Math.abs(z - MAIN_RAMP_SINGER_POS[2])));
  const viewingAngleDeg = Math.round(Math.abs((angleRad * 180) / Math.PI));

  let axisLabel = 'Center axis';
  if (x < -8) axisLabel = 'West wing';
  else if (x < -2.2) axisLabel = 'Center-left';
  else if (x > 8) axisLabel = 'East wing';
  else if (x > 2.2) axisLabel = 'Center-right';

  const heightNote = section.elevated
    ? 'Elevated deck'
    : y >= 1.0
      ? 'Raised riser'
      : 'Lawn level';

  const id = `${section.id.toUpperCase()}-${rowLabel}${colNumber}`;
  const isReserved = deterministicHash(id) < 0.27;

  return {
    id,
    label: `${rowLabel}${colNumber}`,
    rowLabel,
    colNumber,
    sectionId: section.id,
    position: [round2(x), round2(y), round2(z)],
    yaw,
    eyePosition: [round2(x), round2(eyeY), round2(z)],
    lookTarget: MAIN_RAMP_LOOK_TARGET,
    distanceToRamp,
    viewingAngleDeg,
    sightlineNote: `${axisLabel} · ${heightNote}`,
    price: section.price,
    isReserved,
  };
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

/** Fill a straight row between x0..x1 with chairs, skipping aisle gaps */
function rowXs(x0: number, x1: number, aisles: Array<[number, number]> = [], pitch = CHAIR_PITCH): number[] {
  const xs: number[] = [];
  for (let x = x0; x <= x1 + 1e-6; x += pitch) {
    if (aisles.some(([a, b]) => x > a && x < b)) continue;
    xs.push(x);
  }
  return xs;
}

export function generateVenueSeats(): SeatData[] {
  const seats: SeatData[] = [];

  const pushRow = (
    section: VenueSection,
    rowIdx: number,
    xs: number[],
    z: number,
    y: number,
    face: 'forward' | 'ramp',
    mirror = false,
  ) => {
    const row = ROW_LETTERS[rowIdx];
    // Seat numbers always count from the aisle nearest the centre for mirrored wings
    const ordered = mirror ? [...xs].sort((a, b) => a - b) : [...xs].sort((a, b) => a - b);
    ordered.forEach((x, i) => {
      seats.push(buildSeatRecord(section, row, i + 1, x, z, y, face));
    });
  };

  const sides: Array<{ sign: 1 | -1; fp: SectionId; lg: SectionId; dm: SectionId }> = [
    { sign: -1, fp: 'fan-pit-left', lg: 'lounge-left', dm: 'diamond-left' },
    { sign: 1, fp: 'fan-pit-right', lg: 'lounge-right', dm: 'diamond-right' },
  ];

  sides.forEach(({ sign, fp, lg, dm }) => {
    const m = (a: number, b: number): [number, number] =>
      sign < 0 ? [a, b] : [-b, -a];

    // Fan pit: upper bar 3 rows, inner wing 3 rows
    const fpSec = SECTION_MAP[fp];
    let r = 0;
    [-16.45, -15.35, -14.25].forEach((z) => {
      const [a, b] = m(-18.0, -3.1);
      pushRow(fpSec, r++, rowXs(a, b, [m(-11.4, -10.2)].map(([p, q]) => [p, q] as [number, number])), z, 0.02, 'ramp');
    });
    [-12.85, -11.75, -10.65].forEach((z) => {
      const [a, b] = m(-10.3, -3.1);
      pushRow(fpSec, r++, rowXs(a, b), z, 0.02, 'ramp');
    });

    // Lounge: plush armchairs on the elevated deck
    const lgSec = SECTION_MAP[lg];
    r = 0;
    [-11.55, -10.05, -8.55, -7.05, -5.55].forEach((z) => {
      const [a, b] = m(-17.6, -12.6);
      pushRow(lgSec, r++, rowXs(a, b, [], 1.25), z, LOUNGE_DECK_HEIGHT, 'ramp');
    });

    // Diamond: inner wing 4 rows + lower bar 6 rows
    const dmSec = SECTION_MAP[dm];
    r = 0;
    [-7.6, -6.5, -5.4, -4.3].forEach((z) => {
      const [a, b] = m(-10.3, -4.5);
      pushRow(dmSec, r++, rowXs(a, b), z, 0.02, 'ramp');
    });
    [-3.0, -1.9, -0.8, 0.3, 1.4, 2.4].forEach((z) => {
      const [a, b] = m(-18.0, -3.1);
      pushRow(
        dmSec,
        r++,
        rowXs(a, b, [m(-11.3, -10.3)].map(([p, q]) => [p, q] as [number, number])),
        z,
        0.02,
        'ramp',
      );
    });
  });

  // Rear tiers: three blocks with two aisles, stepped risers
  const blockAisles: Array<[number, number]> = [
    [-6.75, -5.85],
    [5.85, 6.75],
  ];
  (['platinum', 'gold', 'silver'] as const).forEach((id) => {
    const sec = SECTION_MAP[id];
    const t = TIER_RISERS[id];
    t.rows.forEach((z, i) => {
      const y = t.base + i * t.step;
      pushRow(sec, i, rowXs(-17.95, 17.95, blockAisles), z, y, 'forward');
    });
  });

  return seats;
}

/** Bounding box of a section polygon, used by the 2D seat map */
export function sectionBounds(sec: VenueSection) {
  const xs = sec.polygon.map((p) => p.x);
  const zs = sec.polygon.map((p) => p.z);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}

export function formatINR(n: number) {
  return `₹${n.toLocaleString('en-IN')}`;
}
