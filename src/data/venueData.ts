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

export interface VenueSection {
  id: SectionId;
  name: string;
  shortName: string;
  tierLabel: string;
  color: string;
  accentHex: string;
  price: number;
  elevated: boolean;
  deckHeight: number;
  eyeHeightOffset: number;
  standingType: string;
  perks: string[];
  description: string;
  /** World-space XZ polygon outline (clockwise) matching the exact floorplan geometry */
  polygon: SectionPolygonPoint[];
  /** Curated overview camera position when inspecting the section as a whole */
  sectionCameraPos: [number, number, number];
}

export interface SeatData {
  id: string;
  label: string;
  rowLabel: string;
  colNumber: number;
  sectionId: SectionId;
  position: [number, number, number];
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
  totalAmount: number;
}

/** Coordinates of the central Main Ramp performer spot where the singer stands */
export const MAIN_RAMP_SINGER_POS: [number, number, number] = [0, 1.65, -8.2];
export const MAIN_RAMP_LOOK_TARGET: [number, number, number] = [0, 2.75, -8.2];

/** Aerial full-arena establishing camera vantage */
export const FULL_ARENA_CAMERA = {
  position: [0, 34, 41] as [number, number, number],
  target: [0, 1.5, -3] as [number, number, number],
};

/** Close-up spotlight camera focused on the singer on the Main Ramp */
export const RAMP_SINGER_CAMERA = {
  position: [4.8, 4.2, -1.2] as [number, number, number],
  target: [0, 2.7, -8.4] as [number, number, number],
};

export const VENUE_SECTIONS: VenueSection[] = [
  {
    id: 'fan-pit-left',
    name: 'Fan Pit Left',
    shortName: 'Fan Pit L',
    tierLabel: 'Front Immersion',
    color: '#F9C6CB',
    accentHex: '#E11D48',
    price: 2499,
    elevated: false,
    deckHeight: 0.08,
    eyeHeightOffset: 1.65,
    standingType: 'Standing Pit Pod',
    perks: [
      'Closest floor access to Main Stage & Upper Ramp',
      'Direct unobstructed sightline to lead vocalist & ensemble',
      'Priority devotional welcome band & hydration station',
    ],
    description:
      'Wrap-around front floor zone tucked immediately beside the main stage and upper catwalk ramp.',
    polygon: [
      { x: -18.5, z: -17.0 },
      { x: -2.6, z: -17.0 },
      { x: -2.6, z: -9.4 },
      { x: -10.8, z: -9.4 },
      { x: -10.8, z: -13.4 },
      { x: -18.5, z: -13.4 },
    ],
    sectionCameraPos: [-11.5, 6.2, -6.5],
  },
  {
    id: 'fan-pit-right',
    name: 'Fan Pit Right',
    shortName: 'Fan Pit R',
    tierLabel: 'Front Immersion',
    color: '#F9C6CB',
    accentHex: '#E11D48',
    price: 2499,
    elevated: false,
    deckHeight: 0.08,
    eyeHeightOffset: 1.65,
    standingType: 'Standing Pit Pod',
    perks: [
      'Closest floor access to Main Stage & Upper Ramp',
      'Direct unobstructed sightline to lead vocalist & ensemble',
      'Priority devotional welcome band & hydration station',
    ],
    description:
      'Right-wing front pit curving directly alongside the stage musicians and upper ramp.',
    polygon: [
      { x: 2.6, z: -17.0 },
      { x: 18.5, z: -17.0 },
      { x: 18.5, z: -13.4 },
      { x: 10.8, z: -13.4 },
      { x: 10.8, z: -9.4 },
      { x: 2.6, z: -9.4 },
    ],
    sectionCameraPos: [11.5, 6.2, -6.5],
  },
  {
    id: 'lounge-left',
    name: 'Lounge Left',
    shortName: 'Lounge L',
    tierLabel: 'Elevated VIP Deck',
    color: '#9DF4EE',
    accentHex: '#0D9488',
    price: 4999,
    elevated: true,
    deckHeight: 2.4,
    eyeHeightOffset: 1.45,
    standingType: 'Elevated VIP Lounge',
    perks: [
      '2.4m elevated private deck with brass & glass balustrade',
      'Panoramic eye-level alignment with Main Ramp performer',
      'Dedicated Sattvik prasad & artisan chai hospitality',
    ],
    description:
      'Raised panoramic hospitality platform flanking the west wing with crystal-clear views above the floor crowd.',
    polygon: [
      { x: -18.5, z: -12.4 },
      { x: -11.8, z: -12.4 },
      { x: -11.8, z: -4.6 },
      { x: -18.5, z: -4.6 },
    ],
    sectionCameraPos: [-19.5, 6.8, -2.0],
  },
  {
    id: 'lounge-right',
    name: 'Lounge Right',
    shortName: 'Lounge R',
    tierLabel: 'Elevated VIP Deck',
    color: '#9DF4EE',
    accentHex: '#0D9488',
    price: 4999,
    elevated: true,
    deckHeight: 2.4,
    eyeHeightOffset: 1.45,
    standingType: 'Elevated VIP Lounge',
    perks: [
      '2.4m elevated private deck with brass & glass balustrade',
      'Panoramic eye-level alignment with Main Ramp performer',
      'Dedicated Sattvik prasad & artisan chai hospitality',
    ],
    description:
      'Raised panoramic hospitality platform on the east wing overlooking the central ramp and main stage.',
    polygon: [
      { x: 11.8, z: -12.4 },
      { x: 18.5, z: -12.4 },
      { x: 18.5, z: -4.6 },
      { x: 11.8, z: -4.6 },
    ],
    sectionCameraPos: [19.5, 6.8, -2.0],
  },
  {
    id: 'diamond-left',
    name: 'Diamond Left',
    shortName: 'Diamond L',
    tierLabel: 'Ramp Front Tier',
    color: '#CFE4FA',
    accentHex: '#2563EB',
    price: 1999,
    elevated: false,
    deckHeight: 0.14,
    eyeHeightOffset: 1.65,
    standingType: 'Standing Arena Zone',
    perks: [
      'Faces the central octagonal Main Ramp head-on',
      'Balanced acoustic sweet spot between stage & ramp',
      'Fast aisle access near central walkway',
    ],
    description:
      'Inverted-L premier floor zone wrapping around the central Main Ramp where the lead vocalist performs.',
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
    sectionCameraPos: [-12.0, 6.5, 5.5],
  },
  {
    id: 'diamond-right',
    name: 'Diamond Right',
    shortName: 'Diamond R',
    tierLabel: 'Ramp Front Tier',
    color: '#CFE4FA',
    accentHex: '#2563EB',
    price: 1999,
    elevated: false,
    deckHeight: 0.14,
    eyeHeightOffset: 1.65,
    standingType: 'Standing Arena Zone',
    perks: [
      'Faces the central octagonal Main Ramp head-on',
      'Balanced acoustic sweet spot between stage & ramp',
      'Fast aisle access near central walkway',
    ],
    description:
      'Mirrored right-side floor zone hugging the central Main Ramp bulge and lower catwalk.',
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
    sectionCameraPos: [12.0, 6.5, 5.5],
  },
  {
    id: 'platinum',
    name: 'Platinum',
    shortName: 'Platinum',
    tierLabel: 'Center Stage Tier',
    color: '#D4CBFC',
    accentHex: '#7C3AED',
    price: 1499,
    elevated: false,
    deckHeight: 0.55,
    eyeHeightOffset: 1.65,
    standingType: 'Front Riser Section',
    perks: [
      'Direct frontal axis aligned with the Main Ramp runway',
      'Gently raised 0.55m platform for clear forward sightline',
      'Full-width stereo projection from twin line-arrays',
    ],
    description:
      'Full-width front tier directly facing the tip of the Main Ramp with symmetrical stage framing.',
    polygon: [
      { x: -18.5, z: 4.0 },
      { x: 18.5, z: 4.0 },
      { x: 18.5, z: 9.2 },
      { x: -18.5, z: 9.2 },
    ],
    sectionCameraPos: [0, 7.2, 14.5],
  },
  {
    id: 'gold',
    name: 'Gold',
    shortName: 'Gold',
    tierLabel: 'Mid Arena Riser',
    color: '#F9CA68',
    accentHex: '#D97706',
    price: 999,
    elevated: false,
    deckHeight: 1.25,
    eyeHeightOffset: 1.65,
    standingType: 'Mid Riser Section',
    perks: [
      '1.25m elevated deck clearing the Platinum tier ahead',
      'Expansive view of both Stage Mandap and Main Ramp',
      'Ideal group gathering zone with wide entry aisles',
    ],
    description:
      'Warm saffron-gold mid-arena riser offering balanced elevation and sweeping stage-to-ramp depth.',
    polygon: [
      { x: -18.5, z: 10.4 },
      { x: 18.5, z: 10.4 },
      { x: 18.5, z: 16.4 },
      { x: -18.5, z: 16.4 },
    ],
    sectionCameraPos: [0, 8.8, 21.5],
  },
  {
    id: 'silver',
    name: 'Silver',
    shortName: 'Silver',
    tierLabel: 'Grand Arena Tier',
    color: '#CDE29B',
    accentHex: '#65A30D',
    price: 599,
    elevated: false,
    deckHeight: 2.15,
    eyeHeightOffset: 1.65,
    standingType: 'Grand Riser Section',
    perks: [
      '2.15m grand stadium riser for full-venue panorama',
      'Elevated horizon view of temple arches, lights & crowd',
      'Accessible entry near main courtyard & food court',
    ],
    description:
      'High-vantage grand rear tier capturing the complete festival atmosphere and illuminated stage.',
    polygon: [
      { x: -18.5, z: 17.6 },
      { x: 18.5, z: 17.6 },
      { x: 18.5, z: 25.0 },
      { x: -18.5, z: 25.0 },
    ],
    sectionCameraPos: [0, 10.5, 30.0],
  },
];

export const SECTION_MAP: Record<SectionId, VenueSection> = VENUE_SECTIONS.reduce(
  (acc, sec) => {
    acc[sec.id] = sec;
    return acc;
  },
  {} as Record<SectionId, VenueSection>,
);

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function buildSeatRecord(
  section: VenueSection,
  rowLabel: string,
  colNumber: number,
  x: number,
  z: number,
  yOverride?: number,
): SeatData {
  const y = yOverride ?? section.deckHeight;
  const eyeY = y + section.eyeHeightOffset;
  const dx = MAIN_RAMP_SINGER_POS[0] - x;
  const dz = MAIN_RAMP_SINGER_POS[2] - z;
  const distanceToRamp = Math.round(Math.sqrt(dx * dx + dz * dz) * 10) / 10;

  // Angle relative to straight-on axis toward the ramp
  const angleRad = Math.atan2(x, Math.max(0.5, Math.abs(z - MAIN_RAMP_SINGER_POS[2])));
  const viewingAngleDeg = Math.round(Math.abs((angleRad * 180) / Math.PI));

  let axisLabel = 'Center Axis';
  if (x < -8) axisLabel = 'West Wing Angle';
  else if (x < -2.2) axisLabel = 'Center-Left Angle';
  else if (x > 8) axisLabel = 'East Wing Angle';
  else if (x > 2.2) axisLabel = 'Center-Right Angle';

  const heightNote = section.elevated
    ? 'Elevated Deck View'
    : y >= 1.2
      ? 'Raised Riser Sightline'
      : 'Floor-Level Immersion';

  const id = `${section.id.toUpperCase()}-${rowLabel}${colNumber}`;
  const isReserved = deterministicHash(id) < 0.2;

  return {
    id,
    label: `${rowLabel}${colNumber}`,
    rowLabel,
    colNumber,
    sectionId: section.id,
    position: [Number(x.toFixed(2)), Number(y.toFixed(2)), Number(z.toFixed(2))],
    eyePosition: [Number(x.toFixed(2)), Number(eyeY.toFixed(2)), Number(z.toFixed(2))],
    lookTarget: MAIN_RAMP_LOOK_TARGET,
    distanceToRamp,
    viewingAngleDeg,
    sightlineNote: `${axisLabel} · ${heightNote}`,
    price: section.price,
    isReserved,
  };
}

export function generateVenueSeats(): SeatData[] {
  const seats: SeatData[] = [];
  const rowLetters = ['A', 'B', 'C', 'D', 'E'];

  // 1. Fan Pit Left (L-shape)
  const fpLeft = SECTION_MAP['fan-pit-left'];
  // Row A & B: Upper bar X: -17.2 to -3.8
  [-16.1, -14.4].forEach((z, rIdx) => {
    const row = rowLetters[rIdx];
    for (let c = 0; c < 8; c++) {
      const x = -17.0 + c * 1.85;
      seats.push(buildSeatRecord(fpLeft, row, c + 1, x, z));
    }
  });
  // Row C & D: Inner wing X: -9.8 to -3.8
  [-12.3, -10.5].forEach((z, rIdx) => {
    const row = rowLetters[rIdx + 2];
    for (let c = 0; c < 4; c++) {
      const x = -9.6 + c * 1.9;
      seats.push(buildSeatRecord(fpLeft, row, c + 1, x, z));
    }
  });

  // 2. Fan Pit Right (Mirrored L-shape)
  const fpRight = SECTION_MAP['fan-pit-right'];
  [-16.1, -14.4].forEach((z, rIdx) => {
    const row = rowLetters[rIdx];
    for (let c = 0; c < 8; c++) {
      const x = 4.05 + c * 1.85;
      seats.push(buildSeatRecord(fpRight, row, c + 1, x, z));
    }
  });
  [-12.3, -10.5].forEach((z, rIdx) => {
    const row = rowLetters[rIdx + 2];
    for (let c = 0; c < 4; c++) {
      const x = 3.9 + c * 1.9;
      seats.push(buildSeatRecord(fpRight, row, c + 1, x, z));
    }
  });

  // 3. Lounge Left (Elevated VIP Deck)
  const loungeLeft = SECTION_MAP['lounge-left'];
  [-11.3, -9.4, -7.5, -5.6].forEach((z, rIdx) => {
    const row = rowLetters[rIdx];
    for (let c = 0; c < 3; c++) {
      const x = -17.1 + c * 1.95;
      seats.push(buildSeatRecord(loungeLeft, row, c + 1, x, z));
    }
  });

  // 4. Lounge Right (Elevated VIP Deck)
  const loungeRight = SECTION_MAP['lounge-right'];
  [-11.3, -9.4, -7.5, -5.6].forEach((z, rIdx) => {
    const row = rowLetters[rIdx];
    for (let c = 0; c < 3; c++) {
      const x = 13.2 + c * 1.95;
      seats.push(buildSeatRecord(loungeRight, row, c + 1, x, z));
    }
  });

  // 5. Diamond Left (Inverted L-shape)
  const dmLeft = SECTION_MAP['diamond-left'];
  // Inner wing A & B: X: -9.8 to -5.0, Z: -7.1, -5.1
  [-7.1, -5.1].forEach((z, rIdx) => {
    const row = rowLetters[rIdx];
    for (let c = 0; c < 3; c++) {
      const x = -9.6 + c * 2.15;
      seats.push(buildSeatRecord(dmLeft, row, c + 1, x, z));
    }
  });
  // Lower bar C & D: X: -17.2 to -3.8, Z: -2.4, -0.4, +1.5
  [-2.3, -0.4, 1.5].forEach((z, rIdx) => {
    const row = rowLetters[rIdx + 2];
    for (let c = 0; c < 8; c++) {
      const x = -17.0 + c * 1.88;
      seats.push(buildSeatRecord(dmLeft, row, c + 1, x, z));
    }
  });

  // 6. Diamond Right (Mirrored Inverted L-shape)
  const dmRight = SECTION_MAP['diamond-right'];
  [-7.1, -5.1].forEach((z, rIdx) => {
    const row = rowLetters[rIdx];
    for (let c = 0; c < 3; c++) {
      const x = 5.3 + c * 2.15;
      seats.push(buildSeatRecord(dmRight, row, c + 1, x, z));
    }
  });
  [-2.3, -0.4, 1.5].forEach((z, rIdx) => {
    const row = rowLetters[rIdx + 2];
    for (let c = 0; c < 8; c++) {
      const x = 3.85 + c * 1.88;
      seats.push(buildSeatRecord(dmRight, row, c + 1, x, z));
    }
  });

  // 7. Platinum (Full width, gentle stepped riser)
  const platinum = SECTION_MAP['platinum'];
  [5.0, 6.6, 8.2].forEach((z, rIdx) => {
    const row = rowLetters[rIdx];
    const stepY = platinum.deckHeight + rIdx * 0.14;
    for (let c = 0; c < 14; c++) {
      const x = -16.9 + c * 2.6;
      seats.push(buildSeatRecord(platinum, row, c + 1, x, z, stepY));
    }
  });

  // 8. Gold (Full width, stepped mid riser)
  const gold = SECTION_MAP['gold'];
  [11.4, 13.1, 14.8].forEach((z, rIdx) => {
    const row = rowLetters[rIdx];
    const stepY = gold.deckHeight + rIdx * 0.18;
    for (let c = 0; c < 14; c++) {
      const x = -16.9 + c * 2.6;
      seats.push(buildSeatRecord(gold, row, c + 1, x, z, stepY));
    }
  });

  // 9. Silver (Full width, grand rear riser)
  const silver = SECTION_MAP['silver'];
  [18.6, 20.3, 22.0, 23.7].forEach((z, rIdx) => {
    const row = rowLetters[rIdx];
    const stepY = silver.deckHeight + rIdx * 0.22;
    for (let c = 0; c < 14; c++) {
      const x = -16.9 + c * 2.6;
      seats.push(buildSeatRecord(silver, row, c + 1, x, z, stepY));
    }
  });

  return seats;
}
