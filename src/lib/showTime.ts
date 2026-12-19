export type ThemeMode = 'auto' | 'day' | 'night';
export type Theme = 'day' | 'night';

export const SHOW_START = 16; // 4 PM
export const SHOW_END = 22; // 10 PM
export const DAY_PRESET = 17.0;
export const NIGHT_PRESET = 20.5;
export const SUNSET_HOUR = 18.6;

/**
 * Auto mode follows the visitor's real clock, mapped onto the event timeline:
 * during show hours the lawn matches the actual time; before the show it is a
 * golden afternoon, after it the full night concert.
 */
export function autoHour(now = new Date()): number {
  const h = now.getHours() + now.getMinutes() / 60;
  if (h >= SHOW_START && h <= SHOW_END) return h;
  if (h >= 6 && h < SHOW_START) return 16.75;
  return NIGHT_PRESET;
}

export function themeForHour(h: number): Theme {
  return h >= SUNSET_HOUR ? 'night' : 'day';
}

export function formatHour(h: number): string {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60 / 5) * 5;
  const carry = mm === 60 ? 1 : 0;
  const H = hh + carry;
  const M = carry ? 0 : mm;
  const ampm = H >= 12 ? 'PM' : 'AM';
  const h12 = ((H + 11) % 12) + 1;
  return `${h12}:${M.toString().padStart(2, '0')} ${ampm}`;
}

export function phaseFor(h: number): { label: string; note: string } {
  if (h < 17.4) return { label: 'Gates open', note: 'Sunny lawn · tilak welcome' };
  if (h < 18.4) return { label: 'Golden hour', note: 'Warm light · warm-up kirtan' };
  if (h < 19.2) return { label: 'Sunset aarti', note: 'Pink sky · lights come alive' };
  if (h < 21.2) return { label: 'Main show', note: 'Beams, festoons & full crowd' };
  return { label: 'Grand finale', note: 'Maha aarti under the stars' };
}
