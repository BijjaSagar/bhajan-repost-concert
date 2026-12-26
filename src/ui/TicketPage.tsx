import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { EVENT, TIERS } from '../../shared/event.js';
import type { Go } from '../App';
import { api, PREVIEW, type Booking, type Ticket } from '../lib/api';
import { asset, Strip } from './bits';

const qr = (code: string, width = 640) => QRCode.toDataURL(code, { width, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1c0c31', light: '#ffffff' } });
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** One portrait picture: the approved pass on top, a large QR code below. */
async function save(t: Ticket, name: string) {
  const [pass, code] = await Promise.all([load(asset(`pass-${t.tier}.webp`)), load(await qr(t.code, 760))]);
  await document.fonts.ready;
  const c = document.createElement('canvas'), x = c.getContext('2d')!, W = (c.width = 1200), H = (c.height = 1560), ph = (W * pass.height) / pass.width, k = W / pass.width;
  x.fillStyle = t.tier === 'gold' ? '#2b0f45' : '#0c1759'; x.fillRect(0, 0, W, H); x.drawImage(pass, 0, 0, W, ph);
  x.drawImage(code, 2020 * k, 637 * k, 197 * k, 197 * k);
  x.fillStyle = '#1c0c31'; x.font = `600 ${40 * k}px Poppins`; x.fillText(String(t.no).padStart(4, '0'), 2020 * k, 991 * k);
  x.fillStyle = '#fff'; x.fillRect(200, ph + 70, 800, 800); x.drawImage(code, 220, ph + 90, 760, 760);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 46px Poppins'; x.fillText(t.code, W / 2, ph + 935); x.font = '400 34px Poppins'; x.fillText(`${name}, admit one`, W / 2, ph + 985);
  const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `Bhajan Repost ${t.code}.png`; a.click();
}

function Pass({ t, name }: { t: Ticket; name: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => { qr(t.code).then(setSrc); }, [t.code]);
  return (
    <li className={`ticket ${t.tier}`}>
      <div className="art"><img src={asset(`pass-${t.tier}.webp`)} width="2386" height="1026" alt={`${TIERS[t.tier].name} entry pass`} />{src && <img className="qr" src={src} alt="" />}<b>{String(t.no).padStart(4, '0')}</b></div>
      <div className="scan">{src && <img src={src} width="260" height="260" alt={`Entry QR code ${t.code}`} />}
        <div><h2>{TIERS[t.tier].name}</h2><p>{TIERS[t.tier].access}, admit one<br />{TIERS[t.tier].gate}</p><p className="code">{t.code}</p>
          {!PREVIEW && <button type="button" className="plain" onClick={() => save(t, name)}>Save to phone</button>}</div></div>
    </li>
  );
}

export function TicketPage({ token, initial, go }: { token: string; initial: Booking | null; go: Go }) {
  const [b, setB] = useState(initial?.token === token ? initial : null);
  const [error, setError] = useState('');
  useEffect(() => { if (!b) api<Booking>(`ticket?t=${encodeURIComponent(token)}`).then(setB).catch((e) => setError(e.message)); }, [token, b]);
  const link = `${PREVIEW ? EVENT.site : location.origin}/t/${token}`;
  return (
    <main className="tickets">
      <Strip />
      <img className="mark" src={asset('logo.svg')} alt="भजन Repost" />
      {b ? (
        <>
          <h1>{b.name.split(' ')[0]}, you're in.</h1>
          <p>{EVENT.date}, {EVENT.time}<br />{EVENT.venue}</p>
          <a className="cta" href={`https://wa.me/?text=${encodeURIComponent(`Bhajan Repost tickets, ${EVENT.date}, ${EVENT.time}, ${EVENT.venue}\n${link}`)}`}>Send tickets on WhatsApp</a>
          <p className="fine">Keep this link private until the day. Anyone who has it can use your QR code{b.tickets.length > 1 ? 's' : ''}. Each code works once.</p>
          <ul>{b.tickets.map((t) => <Pass key={t.code} t={t} name={b.name} />)}</ul>
          <p className="fine">Want a printed pass? Collect it from our office and show this ticket. Call {EVENT.phone} first.</p>
          {PREVIEW && <p className="fine">This is a sample ticket from the preview.</p>}
        </>
      ) : <h1>{error || 'Opening your ticket'}</h1>}
      <button type="button" className="plain" onClick={() => go('/')}>Back to the concert page</button>
      {PREVIEW && <button type="button" className="plain" onClick={() => go('/team')}>See what your team gets</button>}
    </main>
  );
}
