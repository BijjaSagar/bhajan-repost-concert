import { useEffect, useRef, useState } from 'react';
import type { ConcertScene, View } from '../three/ConcertScene';
import type { BhajanBeat } from '../audio/BhajanBeat';
import { asset } from './bits';

/** A still picture shows at once; the live 3D concert replaces it when the phone is ready. Booking never waits for it. */
export function Stage({ view, music }: { view: View; music: BhajanBeat | null }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ConcertScene | null>(null);
  const [live, setLive] = useState(false);
  useEffect(() => {
    let off = false;
    const start = async () => {
      if (off || (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData) return;
      try {
        const { ConcertScene } = await import('../three/ConcertScene');
        if (off || !host.current) return;
        scene.current = new ConcertScene(host.current);
        scene.current.setView(viewRef.current, true);
        setTimeout(() => !off && setLive(true), 250);
      } catch { /* no WebGL: the still picture stays */ }
    };
    const id = setTimeout(start, 300);
    return () => { off = true; clearTimeout(id); scene.current?.dispose(); scene.current = null; };
  }, []);
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; scene.current?.setView(view); }, [view]);
  useEffect(() => { if (scene.current) scene.current.audio = music ? () => music.getFrame() : null; }, [music, live]);
  return (
    <div className="stage">
      <picture>
        <source media="(max-width: 800px)" srcSet={asset('still-phone.webp')} />
        <img src={asset('still-wide.webp')} alt="Evening bhajan concert on a lawn: a mandali with harmonium, pakhawaj and taal on an LED stage, audience on both sides of a central walkway" fetchPriority="high" />
      </picture>
      <div ref={host} className={live ? 'live on' : 'live'} />
    </div>
  );
}
