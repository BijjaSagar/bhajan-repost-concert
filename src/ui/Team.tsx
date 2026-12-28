import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { TIERS } from '../../shared/event.js';
import type { Go } from '../App';
import { api, PREVIEW, type Booking } from '../lib/api';
import { rupees } from './bits';

type Row = Booking & { at: number; phone: string; via: string; ref?: string; email?: string; collected: number | null; mailed: number | null };
interface Data { sold: Record<'gold' | 'silver', number>; caps: Record<'gold' | 'silver', number>; web: Record<'gold' | 'silver', number>; webCaps: Record<'gold' | 'silver', number>; entered: number; bookings: Row[]; mail?: boolean }
interface Scan { result: 'ok' | 'used' | 'invalid'; code: string; at?: number; tier?: 'gold' | 'silver'; name?: string; entered?: number }
const when = (t: number) => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const cell = (v: unknown) => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };

export default function Team({ go }: { go: Go }) {
  const [pin, setPin] = useState(() => { try { return sessionStorage.getItem('br-pin') || ''; } catch { return ''; } });
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<'bookings' | 'gate' | 'office'>('bookings');
  const [error, setError] = useState('');
  const [find, setFind] = useState('');
  const call = useCallback(<T,>(body: object, p = pin) => api<T>('team', body, { 'x-team-pin': p }), [pin]);
  const refresh = useCallback((p = pin) => call<Data>({ action: 'list' }, p).then((d) => { setData(d); setError(''); return true; }).catch((e) => {
    setError(e.message);
    // The PIN was changed: stop asking with the old sign-in.
    if (e.message === 'Wrong PIN.') { setData(null); setPin(''); try { sessionStorage.removeItem('br-pin'); } catch { /* fine */ } }
    return false;
  }), [call, pin]);
  useEffect(() => { if (PREVIEW || pin) refresh(); /* first load only */ }, []); // eslint-disable-line
  useEffect(() => { if (!data || PREVIEW) return; const id = setInterval(() => refresh(), 20000); return () => clearInterval(id); }, [data, refresh]);

  if (!data) return (
    <main className="team login"><h1>Team sign-in</h1>
      <form onSubmit={async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const p = String(new FormData(e.currentTarget).get('pin')); // Only the session is kept and re-sent, never the PIN.
        let s = p;
        if (!PREVIEW) try { s = (await call<{ session: string }>({ action: 'login' }, p)).session; } catch (x) { setError((x as Error).message); return; }
        setPin(s); if (await refresh(s)) try { sessionStorage.setItem('br-pin', s); } catch { /* fine */ } }}>
        <label>Team PIN<input name="pin" type="password" autoComplete="current-password" /></label><p className="error" role="alert">{error}</p><button className="cta">Open</button></form></main>
  );

  const q = find.trim().toLowerCase();
  const rows = data.bookings.filter((b) => !q || `${b.name} ${b.phone} ${b.ref} ${b.tickets.map((t) => t.code).join(' ')}`.toLowerCase().includes(q));
  const csv = () => {
    const out = [['Booked at', 'Name', 'Phone', 'Code', 'Section', 'Paid via', 'Payment ID', 'Printed pass'], ...data.bookings.flatMap((b) => b.tickets.map((t) => [when(b.at), b.name, b.phone, t.code, TIERS[t.tier].name, b.via, b.ref, b.collected ? 'Collected' : '']))].map((r) => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', out], { type: 'text/csv' })); a.download = 'Bhajan Repost bookings.csv'; a.click();
  };
  return (
    <main className="team">
      <header><h1>Passes sold</h1><button type="button" className="plain" onClick={() => go('/')}>Concert page</button></header>
      <div className="counts">
        {(['gold', 'silver'] as const).map((t) => <div key={t} className={t}><h2>{TIERS[t].name}</h2><p><strong>{data.sold[t]}</strong> of {data.caps[t]}</p><small>Online: {data.web[t]} of {data.webCaps[t]}</small><progress max={data.caps[t]} value={data.sold[t]} aria-label={`${TIERS[t].name} sold`} /></div>)}
        <div><h2>Collected</h2><p><strong>{rupees(data.bookings.reduce((a, b) => a + b.amount, 0))}</strong></p></div>
        <div><h2>Entered</h2><p><strong>{data.entered}</strong> of {data.sold.gold + data.sold.silver}</p></div>
      </div>
      <div className="tabs" role="group" aria-label="Sections">{([['bookings', 'Bookings'], ['gate', 'Gate scan'], ['office', 'Office sale']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      {error && <p className="error" role="alert">{error}</p>}
      {tab === 'bookings' && <>
        <div className="tools"><input type="search" placeholder="Name, number, code or payment ID" aria-label="Search bookings" value={find} onChange={(e) => setFind(e.target.value)} />{!PREVIEW && <button type="button" className="plain" onClick={csv}>Download list</button>}</div>
        {!rows.length && <p>{q ? 'No booking matches this search.' : 'No bookings yet. They appear here by themselves.'}</p>}
        <ul className="rows">{rows.map((b) => <li key={b.token}><div><b>{b.name}</b><a href={`tel:+91${b.phone}`}>{b.phone}</a><small>{when(b.at)}, {b.via}</small></div><div>{b.tickets.map((t) => <code key={t.code} className={t.tier}>{t.code}</code>)}</div><div><b>{rupees(b.amount)}</b><label className="check"><input type="checkbox" checked={Boolean(b.collected)} onChange={(e) => call<Data>({ action: 'collected', token: b.token, value: e.target.checked }).then(setData).catch((x) => setError(x.message))} />Printed pass given</label>{data.mail && <button type="button" className="plain" onClick={() => { const email = window.prompt(`Email the PDF ticket to`, b.email || ''); if (email) call<Data>({ action: 'resend', token: b.token, email }).then((d) => { setData(d); setError(''); window.alert('Sent.'); }).catch((x) => window.alert(x.message)); }}>{b.mailed ? 'Email again' : 'Email ticket (not sent)'}</button>}</div></li>)}</ul></>}
      {tab === 'gate' && <Gate call={call} entered={(n) => setData({ ...data, entered: n })} />}
      {tab === 'office' && <Office call={call} done={() => refresh()} go={go} />}
    </main>
  );
}

function Gate({ call, entered }: { call: <T>(b: object) => Promise<T>; entered: (n: number) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [scan, setScan] = useState<Scan | null>(null);
  const [cam, setCam] = useState('');
  const busy = useRef(false);
  const check = async (code: string) => {
    if (busy.current || !code.trim()) return;
    busy.current = true;
    try { const r = await call<Scan>({ action: 'scan', code }); setScan(r); if (r.entered) entered(r.entered); navigator.vibrate?.(r.result === 'ok' ? 80 : [120, 80, 120]); } catch (e) { setCam((e as Error).message); }
  };
  const next = () => { setScan(null); busy.current = false; };
  useEffect(() => {
    if (PREVIEW) { setCam('The camera works on the real site. Here, copy a code from Bookings and type it below.'); return; }
    let stream: MediaStream | null = null, raf = 0, off = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        const { default: jsQR } = await import('jsqr');
        if (off || !video.current) return;
        video.current.srcObject = stream; await video.current.play();
        const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!; let last = 0;
        const loop = (t: number) => {
          raf = requestAnimationFrame(loop);
          const v = video.current;
          if (!v?.videoWidth || busy.current || t - last < 150) return;
          last = t; c.width = 480; c.height = (480 * v.videoHeight) / v.videoWidth; x.drawImage(v, 0, 0, c.width, c.height);
          const hit = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height); if (hit) check(hit.data);
        };
        raf = requestAnimationFrame(loop);
      } catch { setCam('The camera is blocked. Allow it in the browser, or type the code below.'); }
    })();
    return () => { off = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, []); // eslint-disable-line
  return (
    <div className="gate">
      {!PREVIEW && <video ref={video} playsInline muted />}
      {cam && <p>{cam}</p>}
      <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); check(String(new FormData(e.currentTarget).get('code'))); e.currentTarget.reset(); }}><label>Ticket code<input name="code" autoCapitalize="characters" autoComplete="off" placeholder="BR-G-0001-ABC234" /></label><button className="cta">Check</button></form>
      {scan && <div className={`result ${scan.result}`} role="alert"><h2>{scan.result === 'ok' ? `Let in: ${TIERS[scan.tier!].name}` : scan.result === 'used' ? 'Already used' : 'Not a valid ticket'}</h2><p>{scan.name}{scan.name && <br />}{scan.code}{scan.at && <><br />First scanned {when(scan.at)}</>}</p><button type="button" onClick={next} autoFocus>Next person</button></div>}
    </div>
  );
}

function Office({ call, done, go }: { call: <T>(b: object) => Promise<T>; done: () => void; go: Go }) {
  const [error, setError] = useState('');
  const [made, setMade] = useState<Booking | null>(null);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const form = e.currentTarget, f = Object.fromEntries(new FormData(form)); setError('');
    try { setMade(await call<Booking>({ action: 'sell', ...f, gold: Number(f.gold), silver: Number(f.silver) })); form.reset(); done(); } catch (x) { setError((x as Error).message); }
  };
  return (
    <form className="office" onSubmit={submit}>
      <p>For cash or UPI taken at the office, so every pass is counted in one place.</p>
      <label>Name<input name="name" required /></label><label>Mobile number<input name="phone" type="tel" inputMode="numeric" required /></label><label>Email for the PDF ticket (optional)<input name="email" type="email" maxLength={100} /></label>
      <div><label>Gold<input name="gold" type="number" min="0" max="10" defaultValue="0" /></label><label>Silver<input name="silver" type="number" min="0" max="10" defaultValue="0" /></label><label>Paid by<select name="method"><option value="cash">Cash</option><option value="upi">UPI</option></select></label></div>
      <p className="error" role="alert">{error}</p><button className="cta">Make tickets</button>
      {made && <p>Tickets made for {made.name}. <button type="button" className="plain" onClick={() => go(`/t/${made.token}`, made)}>Open them</button></p>}
    </form>
  );
}
