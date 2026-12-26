import { useEffect, useRef } from 'react';
import { asset } from './bits';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || Boolean((navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData);

/** The concert film: a still shows at once, then the montage plays silently in a loop. Booking never waits for it. */
export function Stage({ restart }: { restart: number }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current!;
    if (calm()) return;
    v.src = asset(matchMedia('(max-width: 800px)').matches ? 'concert-phone.mp4' : 'concert-wide.mp4');
    v.muted = true;
    const play = () => { v.play().catch(() => { /* some phones wait for a tap in battery saver */ }); };
    play();
    addEventListener('pointerdown', play, { once: true });
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) play(); else v.pause(); });
    io.observe(v);
    return () => { io.disconnect(); removeEventListener('pointerdown', play); };
  }, []);
  // The film is cut to the song's beat, so both start from the same moment.
  useEffect(() => { if (restart && video.current) video.current.currentTime = 0; }, [restart]);
  return (
    <div className="stage">
      <picture>
        <source media="(max-width: 800px)" srcSet={asset('concert-phone.webp')} />
        <img src={asset('concert-wide.webp')} alt="The Bhajan Repost stage at night: LED screens with the event and sponsor logos, light beams, spark fountains, and tabla, harmonium and pakhawaj set out on stage" fetchPriority="high" />
      </picture>
      <video ref={video} loop muted playsInline preload="auto" aria-hidden="true" onPlaying={(e) => e.currentTarget.classList.add('on')} />
    </div>
  );
}
