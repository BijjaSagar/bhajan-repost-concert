export interface Ticket { tier: 'gold' | 'silver'; no: number; code: string }
export interface Booking { token: string; name: string; amount: number; tickets: Ticket[] }
export interface Config { open: boolean; demo: boolean; charge: 'razorpay' | 'site'; email?: boolean; soldOut: { gold: boolean; silver: boolean }; office: { gold: boolean; silver: boolean } }

/** True only in the private design preview, which has no server behind it. */
export const PREVIEW = import.meta.env.MODE === 'preview';

export async function api<T>(path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  if (import.meta.env.MODE === 'preview') return (await import('./previewApi')).previewApi(path, body) as Promise<T>;
  let r: Response;
  try {
    r = await fetch(`/api/${path}`, body === undefined ? { headers } : { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  } catch {
    throw new Error('No internet connection. Check your network and try again.');
  }
  const j = await r.json().catch(() => ({ error: 'The server did not respond. Try again in a minute.' }));
  if (!r.ok) throw new Error(j.error);
  return j;
}

let script: Promise<void> | null = null;
const loadRazorpay = () => (script ??= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = () => ok();
  s.onerror = () => { script = null; no(new Error('The payment window could not load. Check your network and try again.')); };
  document.head.append(s);
}));

export interface OrderInput { gold: number; silver: number; name: string; phone: string; email?: string }

/** Create the order on the server, take the payment, and return the issued tickets. Null means the buyer closed the window. */
export async function buy(input: OrderInput): Promise<Booking | null> {
  const order = await api<{ orderId: string; due: number; key: string; demo: boolean }>('order', input);
  if (order.demo) return api<Booking>('verify', { razorpay_order_id: order.orderId });
  await loadRazorpay();
  const paid = await new Promise<object | null>((done) => {
    const Rzp = (window as unknown as { Razorpay: new (o: object) => { open(): void } }).Razorpay;
    new Rzp({
      key: order.key, order_id: order.orderId, amount: order.due, currency: 'INR',
      name: 'Bhajan Repost', description: '7 January 2027, Balaji Sarovar Lawn, Solapur', image: `${location.origin}/brand/logo-dark.svg`,
      prefill: { name: input.name, contact: `+91${input.phone.replace(/\D/g, '').slice(-10)}`, ...(input.email && { email: input.email }) }, theme: { color: '#2b0f45' },
      handler: done, modal: { ondismiss: () => done(null) },
    }).open();
  });
  return paid && api<Booking>('verify', paid);
}
