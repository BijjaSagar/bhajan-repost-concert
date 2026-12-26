import type { MouseEvent, ReactNode } from 'react';
import { TIERS } from '../../shared/event.js';
import type { Go } from '../App';

export const asset = (f: string) => `${import.meta.env.BASE_URL}brand/${f}`;
export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
/** Rupees with paise, for the payment charge. */
export const exact = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export type Tier = keyof typeof TIERS;

/** The event's pattern strip, drawn as one repeating SVG tile so it stays sharp at any size. */
export const Strip = () => <div className="strip" aria-hidden="true" />;

export function A({ to, go, children, className }: { to: string; go: Go; children: ReactNode; className?: string }) {
  return <a href={to} className={className} onClick={(e: MouseEvent) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(to); }}>{children}</a>;
}

export function Stepper({ value, set, label, max, disabled }: { value: number; set: (n: number) => void; label: string; max: number; disabled?: boolean }) {
  return (
    <div className="stepper" role="group" aria-label={`${label} passes`}>
      <button type="button" onClick={() => set(value - 1)} disabled={disabled || value === 0} aria-label={`Remove one ${label} pass`}><i /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => set(value + 1)} disabled={disabled || max <= 0} aria-label={`Add one ${label} pass`}><i /><i className="v" /></button>
    </div>
  );
}
