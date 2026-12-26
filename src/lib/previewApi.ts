import { TIERS } from '../../shared/event.js';
import type { Booking } from './api';

/** Stand-in for the server, bundled only into the private design preview. Nothing here is a real sale. */
type Row = Booking & { at: number; phone: string; via: string; qty: { gold: number; silver: number }; collected: number | null };
const rows: Row[] = [];
const sold = { gold: 0, silver: 0 }, web = { gold: 0, silver: 0 };
const used = new Map<string, number>();
let pending: { gold: number; silver: number; name: string; phone: string };
const key = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[(Math.random() * 31) | 0]).join('');

function make(o: typeof pending, via: string): Row {
  const tickets = (['gold', 'silver'] as const).flatMap((tier) => Array.from({ length: o[tier] }, () => { const no = ++sold[tier]; return { tier, no, code: `${TIERS[tier].prefix}-${String(no).padStart(4, '0')}-${key()}` }; }));
  const r = { token: `preview${rows.length}`, name: o.name, phone: o.phone, amount: o.gold * TIERS.gold.price + o.silver * TIERS.silver.price, tickets, at: Date.now(), via, qty: { gold: o.gold, silver: o.silver }, collected: null };
  rows.unshift(r);
  return r;
}
export async function previewApi(path: string, body: any): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 350));
  if (path === 'config') return { open: true, demo: true, charge: 'razorpay', soldOut: { gold: false, silver: false }, office: { gold: true, silver: true } };
  if (path === 'order') { pending = body; return { orderId: 'preview', demo: true }; }
  if (path === 'verify') { web.gold += pending.gold; web.silver += pending.silver; return make(pending, 'preview'); }
  if (path.startsWith('ticket')) { const r = rows.find((x) => path.endsWith(x.token)); if (r) return r; throw new Error('Ticket not found.'); }
  if (body.action === 'sell') return make({ ...body }, body.method === 'upi' ? 'office UPI' : 'office cash');
  if (body.action === 'scan') {
    const code = String(body.code).trim().toUpperCase(), r = rows.find((x) => x.tickets.some((t) => t.code === code));
    if (!r) return { result: 'invalid', code };
    const at = used.get(code); if (!at) used.set(code, Date.now());
    return { result: at ? 'used' : 'ok', at, code, tier: r.tickets.find((t) => t.code === code)!.tier, name: r.name, entered: used.size };
  }
  if (body.action === 'collected') { const r = rows.find((x) => x.token === body.token); if (r) r.collected = body.value ? Date.now() : null; }
  return { sold: { ...sold }, caps: { gold: TIERS.gold.capacity, silver: TIERS.silver.capacity }, web: { ...web }, webCaps: { gold: TIERS.gold.online, silver: TIERS.silver.online }, entered: used.size, bookings: rows.map((r) => ({ ...r })) };
}
