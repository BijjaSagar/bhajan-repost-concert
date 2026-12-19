import { SeatData, SectionId } from '../data/venueData';

/**
 * seats.io-style "best available": finds the best run of `qty` side-by-side
 * open seats in the given zones, scored by closeness to the singer and how
 * central the run is in its row.
 */
export function findBestAvailable(
  seats: SeatData[],
  zones: SectionId[],
  qty: number,
  unavailable: Set<string>,
): SeatData[] | null {
  let best: { run: SeatData[]; score: number } | null = null;
  const rows = new Map<string, SeatData[]>();
  seats.forEach((s) => {
    if (!zones.includes(s.sectionId)) return;
    const key = `${s.sectionId}|${s.rowLabel}`;
    const list = rows.get(key) ?? [];
    list.push(s);
    rows.set(key, list);
  });
  rows.forEach((list) => {
    list.sort((a, b) => a.colNumber - b.colNumber);
    for (let i = 0; i + qty <= list.length; i++) {
      const run = list.slice(i, i + qty);
      let ok = true;
      for (let k = 0; k < run.length; k++) {
        const s = run[k];
        if (s.isReserved || unavailable.has(s.id)) {
          ok = false;
          break;
        }
        // must be physically adjacent (no aisle gap)
        if (k > 0 && Math.abs(s.position[0] - run[k - 1].position[0]) > 1.4) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      const dist = run.reduce((a, s) => a + s.distanceToRamp, 0) / qty;
      const angle = run.reduce((a, s) => a + s.viewingAngleDeg, 0) / qty;
      const score = dist + angle * 0.08;
      if (!best || score < best.score) best = { run, score };
    }
  });
  return best ? (best as { run: SeatData[] }).run : null;
}
