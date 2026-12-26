import { useEffect, useRef, useState, type FormEvent } from 'react';
import { TIERS } from '../../shared/event.js';
import type { Go } from '../App';
import { buy, type Booking } from '../lib/api';
import { A, rupees } from './bits';

interface Props { qty: { gold: number; silver: number }; total: number; demo: boolean; close: () => void; done: (b: Booking) => void; go: Go }

export function Checkout({ qty, total, demo, close, done, go }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { ref.current?.showModal(); }, []);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), name = String(f.get('name')).trim(), phone = String(f.get('phone')).replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, '');
    if (name.length < 2) return setError('Enter your name.');
    if (!/^[6-9]\d{9}$/.test(phone)) return setError('Enter a 10-digit mobile number.');
    setBusy(true); setError('');
    // Razorpay opens its own window, which a modal dialog would cover.
    if (!demo) ref.current?.close();
    try {
      const b = await buy({ ...qty, name, phone });
      if (b) return done(b);
      setError('The payment was not completed. No ticket has been made.');
    } catch (x) { setError((x as Error).message); }
    setBusy(false);
    if (ref.current && !ref.current.open) ref.current.showModal();
  };
  return (
    <dialog ref={ref} className="checkout" onCancel={(e) => { if (busy) e.preventDefault(); else close(); }} aria-labelledby="co">
      <form onSubmit={submit} onInput={() => error && setError('')} noValidate>
        <h2 id="co">Who is booking?</h2>
        <label>Name<input name="name" autoComplete="name" autoFocus required maxLength={60} /></label>
        <label>WhatsApp number<input name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" required placeholder="10-digit number" /></label>
        <table><tbody>
          {(['gold', 'silver'] as const).filter((t) => qty[t]).map((t) => <tr key={t}><td>{qty[t]} × {TIERS[t].name}</td><td>{rupees(qty[t] * TIERS[t].price)}</td></tr>)}
          <tr><th scope="row">Total</th><td>{rupees(total)}</td></tr>
        </tbody></table>
        <p className="error" role="alert">{error}</p>
        <button className="cta" disabled={busy}>{busy ? 'Opening payment' : `Pay ${rupees(total)}`}</button>
        <button type="button" className="plain" onClick={close} disabled={busy}>Go back</button>
        <p className="fine">{demo ? 'Preview only: no money is taken and the ticket is a sample.' : <>By paying you accept the <A to="/terms" go={go}>terms</A> and <A to="/refunds" go={go}>refund policy</A>.</>}</p>
      </form>
    </dialog>
  );
}
