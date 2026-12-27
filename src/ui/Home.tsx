import { useCallback, useEffect, useRef, useState } from 'react';
import { EVENT, MAX_PER_ORDER, TIERS } from '../../shared/event.js';
import type { Go } from '../App';
import { api, type Config } from '../lib/api';
import { asset, rupees, Stepper, Strip, type Tier } from './bits';
import { Checkout } from './Checkout';
import { SeatPlan } from './SeatPlan';
import { Stage } from './Stage';
import { Footer } from './Footer';

const FAQ: [string, string][] = [
  ['Can I choose my seat?', 'You choose the section, not the seat. Inside your section, seating is first come, first served, so come early for the front rows.'],
  ['What do I show at the gate?', 'The QR code on your online ticket. Each QR code lets in one person, one time.'],
  ['Can I get a printed pass?', `Yes. Your online ticket is enough to enter, and you can also collect a printed pass from our office. Call ${EVENT.phone} before you come.`],
  ['Can I book for friends and family?', `Yes, up to ${MAX_PER_ORDER} passes in one booking. You get a separate QR code for each person and can share the ticket link on WhatsApp.`],
  ['I paid but did not get a ticket.', `Call ${EVENT.phone} with your payment ID from the UPI app or SMS. We can find your booking with it.`],
];

/** Set when the visitor pauses the music, so it stays off for the rest of the visit. */
let stopped = false;
/** The welcome screen is shown once per visit, not again when coming back from another page. */
let entered = false;

export function Home({ go }: { go: Go }) {
  const [qty, setQty] = useState({ gold: 0, silver: 0 });
  const [config, setConfig] = useState<Config | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [music, setMusic] = useState(false);
  const song = useRef<HTMLAudioElement | null>(null);
  const [welcome, setWelcome] = useState(!entered);
  const dialog = useRef<HTMLDialogElement>(null);
  const playing = useCallback(() => song.current, []);
  useEffect(() => { api<Config>('config').then(setConfig).catch(() => setConfig(null)); }, []);
  useEffect(() => () => song.current?.pause(), []);

  const count = qty.gold + qty.silver;
  const total = qty.gold * TIERS.gold.price + qty.silver * TIERS.silver.price;
  /** Sold out online still leaves the offline passes, so only a full section is closed. */
  const gone = (t: Tier) => Boolean(config?.soldOut[t] && !config.office[t]);
  const change = (t: Tier, n: number) => {
    setQty((q) => ({ ...q, [t]: Math.max(0, n) }));
    setNudge(false);
  };
  const start = useCallback(async () => {
    if (!song.current) { song.current = new Audio(asset('bhajan.mp3')); song.current.loop = true; }
    try { await song.current.play(); setMusic(true); return true; } catch { setMusic(false); return false; }
  }, []);
  const toggleMusic = () => {
    stopped = music;
    if (music) { song.current?.pause(); setMusic(false); return; }
    start();
  };
  // Play as soon as the site opens where the browser allows it. Where sound is
  // blocked, the Enter button on the welcome screen starts it.
  useEffect(() => { if (!stopped) start(); }, [start]);
  useEffect(() => { if (welcome && !dialog.current?.open) dialog.current?.showModal(); }, [welcome]);
  const enter = () => {
    entered = true;
    setWelcome(false);
    if (!music) start();
  };
  const addFromBelow = (t: Tier) => {
    if (count < MAX_PER_ORDER) change(t, qty[t] + 1);
    document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  };

  return (
    <>
      {welcome && (
        <dialog className="welcome" ref={dialog} onCancel={(e) => e.preventDefault()} aria-label="Welcome to Bhajan Repost">
          <p>{EVENT.presenter} presents</p>
          <img src={asset('logo.svg')} width="2068" height="1120" alt="भजन Repost (Bhajan Repost)" />
          <p><strong>7 January, 6:30 PM</strong><br />{EVENT.venue}</p>
          <button type="button" className="cta" onClick={enter} autoFocus>Enter</button>
          <div className="backers">
            <p>Main sponsors</p>
            <img src={asset('yash.webp')} width="640" height="266" alt="Suyash Khanapure's Yash Developers" />
            <img src={asset('sarovar.webp')} width="640" height="340" alt="Balaji Sarovar Premiere, Solapur" />
          </div>
        </dialog>
      )}
      <header className="hero">
        <Stage song={playing} />
        <div className="title">
          <p>{EVENT.presenter} presents</p>
          <h1><img src={asset('logo.svg')} width="2068" height="1120" alt="भजन Repost (Bhajan Repost)" /></h1>
          <dl>
            <div><dt>Date and time</dt><dd>7 January, 6:30 PM</dd></div>
            <div><dt>Venue</dt><dd>{EVENT.venue}</dd></div>
          </dl>
        </div>
        {(music || stopped) && (
          <button type="button" className="sound" onClick={toggleMusic} aria-pressed={music}>
            <span aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</span>{music ? 'Pause music' : 'Play music'}
          </button>
        )}
        <section className="book" id="book" aria-label="Book passes">
          {(['gold', 'silver'] as const).map((t) => {
            const T = TIERS[t], out = gone(t);
            return (
              <div key={t} className={`tier ${t}`}>
                <h2>{T.name}</h2>
                <p>{T.access}<strong>{out ? 'Sold out' : rupees(T.price)}</strong></p>
                <Stepper label={T.name} value={qty[t]} set={(n) => change(t, n)} max={MAX_PER_ORDER - count} disabled={out} />
              </div>
            );
          })}
          <div className="pay">
            <button type="button" className={nudge ? 'cta nudge' : 'cta'} onClick={() => (count ? setCheckout(true) : setNudge(true))}>{count ? `Book ${count} pass${count > 1 ? 'es' : ''}, ${rupees(total)}` : 'Book passes'}</button>
            <small role="status">{nudge ? 'Tap + to add a Gold or Silver pass' : count >= MAX_PER_ORDER ? `${MAX_PER_ORDER} passes is the limit per booking` : 'Pay online or offline'}</small>
          </div>
        </section>
      </header>
      <Strip />

      <main>
        <section className="sponsors">
          <h2>Main sponsors</h2>
          <div className="big"><img src={asset('yash.webp')} width="640" height="266" alt="Suyash Khanapure's Yash Developers" /><img src={asset('sarovar.webp')} width="640" height="340" alt="Balaji Sarovar Premiere, Solapur, a Sarovar hotel" /></div>
          <h2>Powered by</h2>
          <div className="small">
            {[['uddyam', 'Uddyam Incubation Centre'], ['udyogvardhini', 'Udyogvardhini, Solapur'], ['prabhav', 'Prabhav'], ['swavalambi', 'Swavalambi Bharat Abhiyan'], ['shiksha', 'Shiksha Sanskriti Utthan Nyas'], ['savishkar', 'Savishkar']].map(([f, alt]) => <img key={f} src={asset(`${f}.webp`)} loading="lazy" alt={alt} />)}
          </div>
        </section>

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
                <button type="button" onClick={() => addFromBelow(t)} disabled={gone(t)}>{gone(t) ? 'Sold out' : `Add ${T.name} pass, ${rupees(T.price)}`}</button>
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

      </main>
      <Footer go={go} />
      {checkout && <Checkout qty={qty} total={total} config={config} close={() => setCheckout(false)} done={(b) => go(`/t/${b.token}`, b)} go={go} />}
    </>
  );
}
