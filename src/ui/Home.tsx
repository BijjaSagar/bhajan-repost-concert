import { useEffect, useRef, useState } from 'react';
import { EVENT, MAX_PER_ORDER, TIERS } from '../../shared/event.js';
import type { Go } from '../App';
import { api, type Config } from '../lib/api';
import type { BhajanBeat } from '../audio/BhajanBeat';
import type { View } from '../three/ConcertScene';
import { asset, rupees, Stepper, Strip, type Tier } from './bits';
import { Checkout } from './Checkout';
import { SeatPlan } from './SeatPlan';
import { Stage } from './Stage';
import { Footer } from './Footer';

const VIEWS: [View, string][] = [['lawn', 'Concert'], ['gold', 'From Gold'], ['silver', 'From Silver'], ['plan', 'Full layout']];

const FAQ: [string, string][] = [
  ['Can I choose my seat?', 'You choose the section, not the seat. Inside your section, seating is first come, first served, so come early for the front rows.'],
  ['What do I show at the gate?', 'The QR code on your online ticket. Each QR code lets in one person, one time.'],
  ['Can I get a printed pass?', `Yes. Your online ticket is enough to enter, and you can also collect a printed pass from our office. Call ${EVENT.phone} before you come.`],
  ['Can I book for friends and family?', `Yes, up to ${MAX_PER_ORDER} passes in one booking. You get a separate QR code for each person and can share the ticket link on WhatsApp.`],
  ['I paid but did not get a ticket.', `Call ${EVENT.phone} with your payment ID from the UPI app or SMS. We can find your booking with it.`],
];

export function Home({ go }: { go: Go }) {
  const [qty, setQty] = useState({ gold: 0, silver: 0 });
  const [view, setView] = useState<View>('lawn');
  const [config, setConfig] = useState<Config | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [music, setMusic] = useState<BhajanBeat | null>(null);
  const beat = useRef<BhajanBeat | null>(null);
  useEffect(() => { api<Config>('config').then(setConfig).catch(() => setConfig(null)); }, []);
  useEffect(() => () => beat.current?.dispose(), []);

  const count = qty.gold + qty.silver;
  const total = qty.gold * TIERS.gold.price + qty.silver * TIERS.silver.price;
  const change = (t: Tier, n: number) => {
    setQty((q) => ({ ...q, [t]: Math.max(0, n) }));
    setNudge(false);
    if (n > qty[t]) setView(t);
  };
  const toggleMusic = async () => {
    if (music) { music.stop(); setMusic(null); return; }
    beat.current ??= new (await import('../audio/BhajanBeat')).BhajanBeat();
    await beat.current.start();
    setMusic(beat.current);
  };
  const addFromBelow = (t: Tier) => {
    if (count < MAX_PER_ORDER) change(t, qty[t] + 1);
    document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  };

  return (
    <>
      <header className="hero">
        <Stage view={view} music={music} />
        <div className="title">
          <p>{EVENT.presenter} presents</p>
          <h1><img src={asset('logo.svg')} width="2068" height="1120" alt="भजन Repost (Bhajan Repost)" /></h1>
          <dl>
            <div><dt>Date and time</dt><dd>7 January, 6:30 PM</dd></div>
            <div><dt>Venue</dt><dd>{EVENT.venue}</dd></div>
          </dl>
        </div>
        <button type="button" className="sound" onClick={toggleMusic} aria-pressed={Boolean(music)} aria-label={music ? 'Stop the music' : 'Play music'}>
          <span aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</span>{music ? 'Stop music' : 'Play music'}
        </button>
        <div className="views" role="group" aria-label="Look at the concert from">
          {VIEWS.map(([v, label]) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{label}</button>)}
        </div>
        <section className="book" id="book" aria-label="Book passes">
          {(['gold', 'silver'] as const).map((t) => {
            const T = TIERS[t], out = config?.soldOut[t];
            return (
              <div key={t} className={`tier ${t}`}>
                <h2>{T.name}</h2>
                <p>{T.access}<strong>{out ? 'Sold out' : rupees(T.price)}</strong></p>
                <Stepper label={T.name} value={qty[t]} set={(n) => change(t, n)} max={MAX_PER_ORDER - count} disabled={out} />
              </div>
            );
          })}
          <div className="pay">
            {config && !config.open
              ? <a className="cta" href={`https://wa.me/${EVENT.phoneRaw}?text=${encodeURIComponent('I want to book Bhajan Repost passes.')}`}>Book on WhatsApp</a>
              : <button type="button" className={nudge ? 'cta nudge' : 'cta'} onClick={() => (count ? setCheckout(true) : setNudge(true))}>{count ? `Pay ${rupees(total)}` : 'Book passes'}</button>}
            <small role="status">{config && !config.open ? 'Online payment opens soon' : nudge ? 'Tap + to add a Gold or Silver pass' : count >= MAX_PER_ORDER ? `${MAX_PER_ORDER} passes is the limit per booking` : count ? `${count} pass${count > 1 ? 'es' : ''}, ticket comes instantly` : 'UPI, card or net banking'}</small>
          </div>
        </section>
      </header>
      <Strip />

      <main>
        <section className="about">
          <div>
            <h2>भजन तेच. Generation नवी.</h2>
            <p>The bhajans you grew up with, played live with a rocking, electronic sound. Harmonium, pakhawaj and taal on one side, bass and big LED screens on the other, and a whole lawn singing together.</p>
            <p>Bring your friends. Bring your aai and aaji too.</p>
            <p className="tag">DND on, devotion full on!</p>
          </div>
          <img src={asset('taal-gold.webp')} width="875" height="900" loading="lazy" alt="Orange and purple headphones whose ear cups are brass taal" />
        </section>

        <section className="seating" id="seating">
          <h2>कुठे बसायचं?</h2>
          <p className="lead">Two sections, one central walkway. Your pass decides the section. The seat inside it is first come, first served.</p>
          <SeatPlan />
          {(['gold', 'silver'] as const).map((t) => {
            const T = TIERS[t];
            return (
              <article key={t} className={`panel ${t}`}>
                <img src={asset(`taal-${t}.webp`)} width="875" height="900" loading="lazy" alt="" />
                <h3>{T.name}</h3>
                <p className="access">{T.access}</p>
                <ul><li>{T.seat}</li><li>{T.gate}</li><li>{T.id === 'gold' ? 'Closest to the stage' : 'Facing the stage and LED screens'}</li></ul>
                <button type="button" onClick={() => addFromBelow(t)} disabled={config?.soldOut[t]}>{config?.soldOut[t] ? 'Sold out' : `Add ${T.name} pass, ${rupees(T.price)}`}</button>
              </article>
            );
          })}
        </section>

        <section className="farmers">
          <img src={asset('farmers.webp')} width="444" height="460" loading="lazy" alt="Badge: a fundraising for farmers, with a farmer couple looking up over their field" />
          <div>
            <h2>आपल्या शेतकऱ्यांसाठी</h2>
            <p>This concert is a fundraiser for farmers. When you book a pass, you are part of that support.</p>
          </div>
        </section>

        <section className="faq">
          <h2>Before you book</h2>
          <div>{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>

        <section className="sponsors">
          <h2>Main sponsors</h2>
          <div className="big"><img src={asset('yash.webp')} width="290" height="145" loading="lazy" alt="Suyash Khanapure's Yash Developers" /><img src={asset('sarovar.webp')} width="315" height="180" loading="lazy" alt="Balaji Sarovar Premiere, Solapur" /></div>
          <h2>Powered by</h2>
          <div className="small">
            {[['uddyam', 'Uddyam Incubation Centre'], ['udyogvardhini', 'Udyogvardhini, Solapur'], ['prabhav', 'Prabhav'], ['swavalambi', 'Swavalambi Bharat Abhiyan'], ['shiksha', 'Shiksha Sanskriti Utthan Nyas'], ['savishkar', 'Savishkar']].map(([f, alt]) => <img key={f} src={asset(`${f}.webp`)} loading="lazy" alt={alt} />)}
          </div>
        </section>
      </main>
      <Footer go={go} />
      {checkout && <Checkout qty={qty} total={total} demo={Boolean(config?.demo)} close={() => setCheckout(false)} done={(b) => go(`/t/${b.token}`, b)} go={go} />}
    </>
  );
}
