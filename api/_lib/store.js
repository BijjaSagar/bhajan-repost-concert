/**
 * Ticket store. Redis (Upstash, via Vercel Marketplace) in production,
 * in-memory for local development only.
 *
 * Every step that touches stock runs as ONE Lua script, so two people paying
 * in the same second can never get the same number or oversell a section.
 */
import { TIERS } from '../../shared/event.js';

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const hasStore = Boolean(url && token);
export const HOLD_MS = 15 * 60 * 1000;

async function redis(...cmd) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd.map(String)),
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(`store: ${j.error || r.status}`);
  return j.result;
}

const RESERVE = `
local now=tonumber(ARGV[1]); local exp=tonumber(ARGV[2]); local id=ARGV[3]
local want={gold=tonumber(ARGV[4]),silver=tonumber(ARGV[5])}
local cap={gold=tonumber(ARGV[6]),silver=tonumber(ARGV[7])}
local web={gold=tonumber(ARGV[9]),silver=tonumber(ARGV[10])}
for _,t in ipairs({'gold','silver'}) do
  redis.call('ZREMRANGEBYSCORE','holds:'..t,'-inf',now)
  if want[t]>0 then
    local held=0; local webheld=0
    for _,m in ipairs(redis.call('ZRANGE','holds:'..t,0,-1)) do
      local n=tonumber(string.match(m,'|(%d+)$')); held=held+n
      if string.sub(m,1,8)~='counter_' then webheld=webheld+n end
    end
    local sold=tonumber(redis.call('GET','sold:'..t) or '0')
    if sold+held+want[t]>cap[t] then return t end
    if web[t]>=0 and tonumber(redis.call('GET','web:'..t) or '0')+webheld+want[t]>web[t] then return t end
  end
end
for _,t in ipairs({'gold','silver'}) do
  if want[t]>0 then redis.call('ZADD','holds:'..t,exp,id..'|'..want[t]) end
end
redis.call('SET','order:'..id,ARGV[8],'EX',604800)
return 'ok'`;

const ISSUE = `
local seen=redis.call('GET','issued:'..ARGV[1])
if seen then return 'old:'..seen end
local b=cjson.decode(ARGV[2]); local pre=cjson.decode(ARGV[3])
for _,t in ipairs(b.tickets) do
  t.no=redis.call('INCR','sold:'..t.tier)
  t.code=pre[t.tier]..'-'..string.format('%04d',t.no)..'-'..t.key
  t.key=nil
  redis.call('SET','tk:'..t.code,b.token)
end
for _,t in ipairs({'gold','silver'}) do
  if b.qty[t]>0 and b.via=='online' then redis.call('INCRBY','web:'..t,b.qty[t]) end
  if b.qty[t]>0 then redis.call('ZREM','holds:'..t,ARGV[1]..'|'..b.qty[t]) end
end
redis.call('SET','booking:'..b.token,cjson.encode(b))
redis.call('ZADD','bookings',b.at,b.token)
redis.call('SET','issued:'..ARGV[1],b.token)
return 'new:'..b.token`;

const PREFIX = JSON.stringify({ gold: TIERS.gold.prefix, silver: TIERS.silver.prefix });

const live = {
  /** `web` is the online limit, or null for an office sale. */
  reserve: (id, order, caps, now, web) =>
    redis('EVAL', RESERVE, 0, now, now + HOLD_MS, id, order.qty.gold, order.qty.silver, caps.gold, caps.silver, JSON.stringify(order), web ? web.gold : -1, web ? web.silver : -1),
  order: async (id) => JSON.parse((await redis('GET', `order:${id}`)) || 'null'),
  issue: async (id, booking) => {
    const out = await redis('EVAL', ISSUE, 0, id, JSON.stringify(booking), PREFIX);
    return { fresh: out.startsWith('new:'), token: out.slice(4) };
  },
  booking: async (t) => JSON.parse((await redis('GET', `booking:${t}`)) || 'null'),
  tokenFor: (code) => redis('GET', `tk:${code}`),
  bookings: async () => {
    const tokens = await redis('ZREVRANGE', 'bookings', 0, -1);
    if (!tokens.length) return [];
    const [rows, got, sent] = await Promise.all([
      redis('MGET', ...tokens.map((t) => `booking:${t}`)),
      redis('HGETALL', 'collected'),
      redis('HGETALL', 'mailed'),
    ]);
    // Redis servers answer HGETALL either as a flat list or as an object.
    const hash = (h) => (Array.isArray(h) ? Object.fromEntries(h.flatMap((v, i) => (i % 2 ? [] : [[v, h[i + 1]]]))) : h || {});
    const collected = hash(got), mailed = hash(sent);
    return rows.map((r) => JSON.parse(r)).map((b) => ({ ...b, collected: collected[b.token] || null, mailed: mailed[b.token] || null }));
  },
  sold: async () => {
    const [g, s] = await redis('MGET', 'sold:gold', 'sold:silver');
    return { gold: Number(g || 0), silver: Number(s || 0) };
  },
  web: async () => {
    const [g, s] = await redis('MGET', 'web:gold', 'web:silver');
    return { gold: Number(g || 0), silver: Number(s || 0) };
  },
  /** First scan wins. Returns null when this scan is the first, else the earlier time. */
  enter: async (code, at) => ((await redis('SET', `used:${code}`, at, 'NX')) ? (await redis('INCR', 'entered'), null) : redis('GET', `used:${code}`)),
  usedAt: (code) => redis('GET', `used:${code}`),
  entered: async () => Number((await redis('GET', 'entered')) || 0),
  mailed: (t, at) => redis('HSET', 'mailed', t, at),
  collect: (t, at) => (at ? redis('HSET', 'collected', t, at) : redis('HDEL', 'collected', t)),
  hit: async (key, limit, seconds) => {
    // The expiry is set first, so a failed call can never leave a counter that lasts for ever.
    await redis('SET', `rl:${key}`, 0, 'EX', seconds, 'NX');
    return (await redis('INCR', `rl:${key}`)) <= limit;
  },
  unhit: async (key) => {
    if ((await redis('DECR', `rl:${key}`)) <= 0) await redis('DEL', `rl:${key}`);
  },
};

function memory() {
  const m = { orders: {}, issued: {}, bookings: {}, tk: {}, used: {}, collected: {}, mailed: {}, sold: { gold: 0, silver: 0 }, web: { gold: 0, silver: 0 }, holds: { gold: {}, silver: {} } };
  return {
    reserve: async (id, order, caps, now, web) => {
      for (const t of ['gold', 'silver']) {
        for (const k in m.holds[t]) if (m.holds[t][k].exp <= now) delete m.holds[t][k];
        const held = Object.values(m.holds[t]).reduce((a, h) => a + h.n, 0);
        if (order.qty[t] && m.sold[t] + held + order.qty[t] > caps[t]) return t;
        const webHeld = Object.entries(m.holds[t]).reduce((a, [k, h]) => a + (k.startsWith('counter_') ? 0 : h.n), 0);
        if (web && order.qty[t] && m.web[t] + webHeld + order.qty[t] > web[t]) return t;
      }
      for (const t of ['gold', 'silver']) if (order.qty[t]) m.holds[t][id] = { n: order.qty[t], exp: now + HOLD_MS };
      m.orders[id] = order;
      return 'ok';
    },
    order: async (id) => m.orders[id] || null,
    issue: async (id, b) => {
      if (m.issued[id]) return { fresh: false, token: m.issued[id] };
      b = structuredClone(b);
      b.tickets.forEach((t) => {
        t.no = ++m.sold[t.tier];
        t.code = `${TIERS[t.tier].prefix}-${String(t.no).padStart(4, '0')}-${t.key}`;
        delete t.key;
        m.tk[t.code] = b.token;
      });
      if (b.via === 'online') for (const t of ['gold', 'silver']) m.web[t] += b.qty[t];
      delete m.holds.gold[id];
      delete m.holds.silver[id];
      m.bookings[b.token] = b;
      m.issued[id] = b.token;
      return { fresh: true, token: b.token };
    },
    booking: async (t) => m.bookings[t] || null,
    tokenFor: async (c) => m.tk[c] || null,
    bookings: async () => Object.values(m.bookings).sort((a, b) => b.at - a.at).map((b) => ({ ...b, collected: m.collected[b.token] || null, mailed: m.mailed[b.token] || null })),
    sold: async () => ({ ...m.sold }),
    web: async () => ({ ...m.web }),
    enter: async (c, at) => (m.used[c] ? m.used[c] : ((m.used[c] = String(at)), null)),
    usedAt: async (c) => m.used[c] || null,
    entered: async () => Object.keys(m.used).length,
    mailed: async (t, at) => { m.mailed[t] = at; },
    collect: async (t, at) => { if (at) m.collected[t] = at; else delete m.collected[t]; },
    hit: async () => true,
    unhit: async () => {},
  };
}

export const store = hasStore ? live : (globalThis.__brStore ??= memory());
