import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { Booking } from './lib/api';
import { PREVIEW } from './lib/api';
import { Home } from './ui/Home';
import { TicketPage } from './ui/TicketPage';
import { Policies, type Policy } from './ui/Policies';

const Team = lazy(() => import('./ui/Team'));
export type Go = (path: string, booking?: Booking) => void;

export function App() {
  const [path, setPath] = useState(PREVIEW ? '/' : location.pathname);
  const [booking, setBooking] = useState<Booking | null>(null);
  const go = useCallback<Go>((to, b) => {
    if (b) setBooking(b);
    if (!PREVIEW) history.pushState(null, '', to);
    setPath(to);
    scrollTo(0, 0);
  }, []);
  useEffect(() => {
    const f = () => setPath(location.pathname);
    addEventListener('popstate', f);
    return () => removeEventListener('popstate', f);
  }, []);

  if (path.startsWith('/t/')) return <TicketPage token={path.slice(3)} initial={booking} go={go} />;
  if (path === '/team') return <Suspense fallback={null}><Team go={go} /></Suspense>;
  if (['/terms', '/refunds', '/privacy', '/contact'].includes(path)) return <Policies page={path.slice(1) as Policy} go={go} />;
  return <Home go={go} />;
}
