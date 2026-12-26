/** One source of truth for the site AND the payment server. Prices are in rupees. */
export const EVENT = {
  name: 'भजन Repost',
  nameLatin: 'Bhajan Repost',
  line: 'Live Bhajan Jamming Concert',
  presenter: 'Sola Uddyampur',
  date: '7 January 2027',
  day: 'Thursday',
  time: '6:30 PM onwards',
  startISO: '2027-01-07T18:30:00+05:30',
  venue: 'Balaji Sarovar Lawn, Solapur',
  phone: '+91 84211 37765',
  phoneRaw: '918421137765',
  site: 'https://bhajanrepost.in',
  /** Office address for collecting printed passes. Shown only once filled in. */
  officeAddress: '',
};

/** Counted from the M/s S. M. Patil & Company seating plan. */
export const PLAN = {
  sofaRows: 6,
  sofasPerSide: 8,
  chairRowGroups: [10, 10, 6],
  chairsPerSide: 24,
};

/** `capacity` can be overridden on the server with CAP_GOLD / CAP_SILVER. */
export const TIERS = {
  gold: { id: 'gold', name: 'Gold', access: 'VIP Access', price: 999, seat: 'Sofa seating at the front', gate: 'VIP entrance', capacity: 192, prefix: 'BR-G' },
  silver: { id: 'silver', name: 'Silver', access: 'General Access', price: 499, seat: 'Chair seating behind Gold', gate: 'Main entrance', capacity: 1248, prefix: 'BR-S' },
};

export const MAX_PER_ORDER = 10;

/** Set to true once the organiser has approved the text in src/ui/Policies.tsx. */
export const POLICIES_APPROVED = false;
