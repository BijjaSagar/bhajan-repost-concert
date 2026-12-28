import crypto from 'node:crypto';
import { waitUntil } from '@vercel/functions';
import { MAX_PER_ORDER, TIERS, EVENT, onlineCharge } from '../../shared/event.js';
import { hasStore, store } from './store.js';
import { mailBooking, mailOn } from './mail.js';

const env = process.env;
const onVercel = Boolean(env.VERCEL);
/** Demo payments exist only on a developer's machine, never on a deployed site. */
export const demo = !onVercel && env.DEMO_PAYMENTS === '1';
const keys = { id: env.RAZORPAY_KEY_ID, secret: env.RAZORPAY_KEY_SECRET };
/** Who adds the payment charge for the buyer: 'razorpay' (Convenience Fee Model) or 'site'. Online sales stay shut until this is chosen, so the organiser never pays it by accident. */
const chargeMode = ['razorpay', 'site'].includes(env.ONLINE_CHARGE) ? env.ONLINE_CHARGE : demo ? 'razorpay' : '';
const paise = (rupees) => Math.round(rupees * 100);
const duePaise = (order) => order.due ?? paise(order.amount);
/** With the Convenience Fee Model the payment is the pass price plus Razorpay's fee, so more is fine and less is not. */
const paidEnough = (p, order) => p.currency === 'INR' && p.amount >= duePaise(order);
const salesOpen = () => env.SALES_OPEN !== '0' && (demo || Boolean(keys.id && keys.secret && hasStore && chargeMode));
const caps = () => ({ gold: Number(env.CAP_GOLD || TIERS.gold.capacity), silver: Number(env.CAP_SILVER || TIERS.silver.capacity) });
/** The most the website may sell. Office sales do not use this up. */
const webCaps = () => ({ gold: Number(env.ONLINE_GOLD || TIERS.gold.online), silver: Number(env.ONLINE_SILVER || TIERS.silver.online) });

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (status, message) => json({ error: message }, status);
const ip = (req) => (req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
const same = (a, b) => {
  const h = (v) => crypto.createHash('sha256').update(String(v)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
};
const hmac = (text, secret) => crypto.createHmac('sha256', secret).update(text).digest('hex');
const safe = (fn) => async (req) => {
  try {
    return await fn(req);
  } catch (e) {
    console.error(e);
    return fail(500, 'Something went wrong on our side. If money was deducted, your ticket is safe. Call us with your payment ID.');
  }
};

// No 0/O/1/I/L, so a code can be read out over the phone.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randomKey = (n) => Array.from({ length: n }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

function readOrder(body) {
  const qty = { gold: Math.trunc(Number(body?.gold) || 0), silver: Math.trunc(Number(body?.silver) || 0) };
  const name = String(body?.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const phone = String(body?.phone || '').replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, '');
  if (qty.gold < 0 || qty.silver < 0 || qty.gold + qty.silver < 1) return { error: 'Choose at least one pass.' };
  if (qty.gold + qty.silver > MAX_PER_ORDER) return { error: `You can book up to ${MAX_PER_ORDER} passes at a time.` };
  if (name.length < 2) return { error: 'Enter your name.' };
  if (!/^[6-9]\d{9}$/.test(phone)) return { error: 'Enter a 10-digit mobile number.' };
  const email = String(body?.email || '').trim();
  if (email && !(email.length <= 100 && EMAIL.test(email))) return { error: 'Check your email address, or leave it empty.' };
  return { qty, name, phone, email, amount: qty.gold * TIERS.gold.price + qty.silver * TIERS.silver.price, at: Date.now() };
}

const razorpay = async (path, body) => {
  const r = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Basic ${Buffer.from(`${keys.id}:${keys.secret}`).toString('base64')}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`razorpay ${path}: ${j?.error?.description || r.status}`);
  return j;
};

async function issue(orderId, order, via, ref) {
  const booking = {
    token: crypto.randomBytes(16).toString('base64url'),
    at: Date.now(), name: order.name, phone: order.phone, email: order.email, qty: order.qty, amount: order.amount, via, ref,
    tickets: ['gold', 'silver'].flatMap((tier) => Array.from({ length: order.qty[tier] }, () => ({ tier, key: randomKey(6) }))),
  };
  const out = await store.issue(orderId, booking);
  if (out.fresh) {
    const made = await store.booking(out.token);
    // The buyer's reply must not wait for Gmail or Telegram, and neither may fail it.
    waitUntil(Promise.allSettled([notify(made), deliver(made)]));
  }
  return out.token;
}

/** Sends the ticket mail and remembers that it went, so the team can see and resend the ones that did not. */
async function deliver(b, to) {
  const sent = await mailBooking(b, to);
  if (sent) await store.mailed(b.token, Date.now());
  return sent;
}

async function notify(b) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const sold = await store.sold();
  const c = caps();
  const text = `🎟 ${b.tickets.length} pass${b.tickets.length > 1 ? 'es' : ''} booked (${b.qty.gold} Gold, ${b.qty.silver} Silver)\n${b.name}, ${b.phone}\n₹${b.amount.toLocaleString('en-IN')} via ${b.via}\n\nTotal so far: Gold ${sold.gold}/${c.gold}, Silver ${sold.silver}/${c.silver}`;
  try {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text }), signal: AbortSignal.timeout(4000),
    });
  } catch (e) {
    console.error('telegram', e.message); // a missed alert must never block a ticket
  }
}

const publicBooking = (b) => ({ token: b.token, name: b.name, tickets: b.tickets, amount: b.amount });

/* ------------------------------ public ------------------------------ */
export const config = safe(async () => {
  const none = { gold: 0, silver: 0 };
  const [sold, web] = hasStore || !onVercel ? await Promise.all([store.sold(), store.web()]) : [none, none];
  const c = caps(), w = webCaps(), full = { gold: sold.gold >= c.gold, silver: sold.silver >= c.silver };
  return json({ open: salesOpen(), email: mailOn(), demo, charge: chargeMode || 'razorpay', soldOut: { gold: full.gold || web.gold >= w.gold, silver: full.silver || web.silver >= w.silver }, office: { gold: !full.gold, silver: !full.silver } });
});

export const createOrder = safe(async (req) => {
  if (!salesOpen()) return fail(503, `Online booking has not opened yet. Call ${EVENT.phone} to book.`);
  if (!(await store.hit(`order:${ip(req)}`, 30, 600))) return fail(429, 'Too many attempts. Wait a few minutes and try again.');
  const order = readOrder(await req.json().catch(() => null));
  if (order.error) return fail(400, order.error);
  if (mailOn() && !order.email) return fail(400, 'Enter your email address. We send your ticket there.');
  // Prices and the charge are worked out here, never taken from the browser.
  order.due = paise(order.amount) + (chargeMode === 'site' ? paise(onlineCharge(order.amount, 'site')) : 0);
  const id = demo ? `demo_${randomKey(10)}` : (await razorpay('/orders', {
    amount: order.due, currency: 'INR', receipt: `br_${Date.now()}`,
    notes: { name: order.name, phone: order.phone, gold: order.qty.gold, silver: order.qty.silver },
  })).id;
  const held = await store.reserve(id, order, caps(), Date.now(), webCaps());
  if (held !== 'ok') return fail(409, `Not enough ${TIERS[held].name} passes left online for this order. Reduce the quantity, choose the other section, or call ${EVENT.phone}.`);
  return json({ orderId: id, amount: order.amount, due: order.due, key: keys.id, demo });
});

export const verifyPayment = safe(async (req) => {
  const b = await req.json().catch(() => ({}));
  const orderId = String(b.razorpay_order_id || '');
  const order = await store.order(orderId);
  if (!order) return fail(404, 'We could not find this order.');
  if (!(demo && orderId.startsWith('demo_'))) {
    const paymentId = String(b.razorpay_payment_id || '');
    if (!same(hmac(`${orderId}|${paymentId}`, keys.secret), b.razorpay_signature || '')) return fail(400, 'This payment could not be verified.');
    const p = await razorpay(`/payments/${encodeURIComponent(paymentId)}`);
    if (p.order_id !== orderId || !paidEnough(p, order)) return fail(400, 'This payment does not match the order.');
    if (p.status === 'authorized') await razorpay(`/payments/${paymentId}/capture`, { amount: p.amount, currency: 'INR' });
    else if (p.status !== 'captured') return fail(402, 'The payment is not complete yet.');
  }
  const token = await issue(orderId, order, 'online', b.razorpay_payment_id || 'demo');
  return json(publicBooking(await store.booking(token)));
});

/** Razorpay calls this itself, so a ticket is made even if the buyer closes the browser. */
export const webhook = safe(async (req) => {
  const raw = await req.text();
  if (!env.RAZORPAY_WEBHOOK_SECRET || !same(hmac(raw, env.RAZORPAY_WEBHOOK_SECRET), req.headers.get('x-razorpay-signature') || '')) return fail(401, 'bad signature');
  const e = JSON.parse(raw);
  const p = e.payload?.payment?.entity;
  if (e.event !== 'payment.captured' || !p?.order_id) return json({ ok: true });
  const order = await store.order(p.order_id);
  if (order && paidEnough(p, order)) await issue(p.order_id, order, 'online', p.id);
  return json({ ok: true });
});

export const ticket = safe(async (req) => {
  const b = await store.booking(new URL(req.url, 'http://x').searchParams.get('t') || '');
  return b ? json(publicBooking(b)) : fail(404, 'We could not find this ticket. Check the link, or call us.');
});

/* ------------------------------- team ------------------------------- */
export const team = safe(async (req) => {
  const pin = env.TEAM_PIN || (demo ? 'demo' : '');
  if (!pin || (!demo && pin.length < 6)) return fail(503, 'Set a TEAM_PIN of at least 6 characters on the server.');
  if (!demo && !keys.secret) return fail(503, 'Team sign-in is not set up on the server.');
  // A signed-in gate phone or office page sends this instead of the PIN. Changing the PIN signs them out.
  const session = hmac(`team:${pin}`, keys.secret || 'demo');
  const given = req.headers.get('x-team-pin') || '';
  if (!same(given, session)) {
    // A short PIN can be guessed, so every try is counted before the PIN is looked at, per address and for
    // everyone together. A right PIN gives its count back. Signed-in devices are never counted.
    const mine = `pin:${ip(req)}`;
    const allowed = (await store.hit(mine, 10, 900)) && (await store.hit('pin:all', 100, 3600));
    if (!allowed) return fail(429, 'Too many wrong PINs. Wait and try again.');
    if (!same(given, pin)) return fail(401, 'Wrong PIN.');
    await Promise.all([store.unhit(mine), store.unhit('pin:all')]);
  }
  const b = await req.json().catch(() => ({}));
  if (b.action === 'login') return json({ session });

  // 'check' only looks, so the gate can confirm or decline. 'scan' lets the person in, once.
  if (b.action === 'scan' || b.action === 'check') {
    const code = String(b.code || '').trim().toUpperCase();
    const token = await store.tokenFor(code);
    if (!token) return json({ result: 'invalid', code });
    const booking = await store.booking(token);
    const t = booking.tickets.find((x) => x.code === code);
    const before = b.action === 'scan' ? await store.enter(code, Date.now()) : await store.usedAt(code);
    return json({ result: before ? 'used' : 'ok', at: before && Number(before), code, tier: t.tier, name: booking.name, entered: await store.entered() });
  }
  if (b.action === 'sell') {
    const order = readOrder(b);
    if (order.error) return fail(400, order.error);
    const id = `counter_${randomKey(12)}`;
    const held = await store.reserve(id, order, caps(), Date.now());
    if (held !== 'ok') return fail(409, `Not enough ${TIERS[held].name} passes left.`);
    const token = await issue(id, order, b.method === 'upi' ? 'office UPI' : 'office cash', '');
    return json(publicBooking(await store.booking(token)));
  }
  if (b.action === 'collected') {
    if (!(await store.booking(String(b.token)))) return fail(404, 'Booking not found.');
    await store.collect(String(b.token), b.value ? Date.now() : 0);
  }
  if (b.action === 'resend') {
    const booking = await store.booking(String(b.token));
    if (!booking) return fail(404, 'Booking not found.');
    const email = String(b.email || '').trim();
    if (!EMAIL.test(email) || email.length > 100) return fail(400, 'Check the email address.');
    if (!mailOn()) return fail(503, 'Email is not set up yet.');
    if (!(await deliver(booking, email))) return fail(502, 'The email could not be sent. Try again later.');
  }
  const [sold, web, bookings, entered] = await Promise.all([store.sold(), store.web(), store.bookings(), store.entered()]);
  return json({ sold, caps: caps(), web, webCaps: webCaps(), entered, bookings, mail: mailOn() });
});
