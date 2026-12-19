import React, { useId, useMemo } from 'react';

/** Rotating circular sticker with text around the edge (Gen Z zine detail) */
export const Sticker: React.FC<{
  text: string;
  center?: React.ReactNode;
  size?: number;
  color?: string;
  ink?: string;
  className?: string;
  style?: React.CSSProperties;
}> = ({ text, center, size = 120, color = 'var(--marigold)', ink = 'var(--ink)', className = '', style }) => {
  const id = useId().replace(/:/g, '');
  return (
    <div className={`${className.includes('absolute') ? '' : 'relative '}grid place-items-center select-none ${className}`} style={{ width: size, height: size, ...style }} aria-hidden="true">
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full spin-slow">
        <defs>
          <path id={`c${id}`} d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
        </defs>
        <circle cx="50" cy="50" r="49" fill={color} />
        <circle cx="50" cy="50" r="30" fill="none" stroke={ink} strokeWidth="0.6" strokeDasharray="1.5 2" />
        <text fontSize="9.2" fontWeight="800" letterSpacing="2.2" fill={ink} style={{ fontFamily: 'Archivo, sans-serif', fontStretch: '110%' }}>
          <textPath href={`#c${id}`}>{text}</textPath>
        </text>
      </svg>
      <div className="relative text-center leading-none" style={{ color: ink }}>
        {center}
      </div>
    </div>
  );
};

/** Torn paper edge (rendered as an SVG strip in the given colour) */
export const TornEdge: React.FC<{ color: string; flip?: boolean; seed?: number; height?: number; className?: string }> = ({
  color,
  flip,
  seed = 1,
  height = 28,
  className = '',
}) => {
  const d = useMemo(() => {
    let s = seed * 9301 + 49297;
    const rnd = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    const pts: string[] = ['M0,100'];
    let x = 0;
    while (x < 1000) {
      const y = 20 + rnd() * 60;
      pts.push(`L${x.toFixed(1)},${y.toFixed(1)}`);
      x += 6 + rnd() * 18;
    }
    pts.push('L1000,40 L1000,100 Z');
    return pts.join(' ');
  }, [seed]);
  return (
    <svg
      viewBox="0 0 1000 100"
      preserveAspectRatio="none"
      className={`block w-full ${className}`}
      style={{ height, transform: flip ? 'scaleY(-1)' : undefined, marginBottom: flip ? 0 : -1, marginTop: flip ? -1 : 0 }}
      aria-hidden="true"
    >
      <path d={d} fill={color} />
    </svg>
  );
};

/** Poster-style lockup: "Bhajan" serif over "REPOST" heavy italic on a brush stroke */
export const Wordmark: React.FC<{ size?: 'xl' | 'lg' | 'md' | 'sm'; animate?: boolean; className?: string }> = ({ size = 'xl', animate = true, className = '' }) => {
  const s = {
    xl: { a: 'clamp(4.2rem, 10vw, 9.5rem)', b: 'clamp(3.4rem, 8.4vw, 8rem)' },
    lg: { a: 'clamp(3rem, 6vw, 5.5rem)', b: 'clamp(2.5rem, 5vw, 4.6rem)' },
    md: { a: '2.4rem', b: '2rem' },
    sm: { a: '1.55rem', b: '1.3rem' },
  }[size];
  return (
    <div className={`leading-[0.86] ${className}`}>
      <span className={`block font-display ${animate ? 'rise' : ''}`} style={{ fontSize: s.a, ['--d' as string]: '120ms', textShadow: 'var(--overlay-text-shadow)' }}>
        Bhajan
      </span>
      <span className={`brush font-heavy uppercase ${animate ? 'rise' : ''}`} style={{ fontSize: s.b, color: 'var(--marigold)', ['--d' as string]: '260ms', ['--bd' as string]: animate ? '0.55s' : '0s', textShadow: '0 3px 0 rgba(100,0,0,.45)' }}>
        Repost
      </span>
    </div>
  );
};
