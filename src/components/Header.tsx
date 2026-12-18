import React from 'react';

interface HeaderProps {
  cartCount: number;
  bookedCount: number;
  onNavigate: (target: 'arena' | 'tiers' | 'concert' | 'passes') => void;
}

export const Header: React.FC<HeaderProps> = ({
  cartCount,
  bookedCount,
  onNavigate,
}) => {
  const totalBadge = cartCount > 0 ? `${cartCount} Selected` : bookedCount > 0 ? `${bookedCount} Booked` : 'Book Seats';

  return (
    <header className="sticky top-0 z-40 h-16 w-full bg-[#140708] border-b border-amber-400/20 px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Single-line Brand Wordmark */}
      <a
        href="#arena"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('arena');
        }}
        className="whitespace-nowrap shrink-0 flex items-baseline gap-1.5 text-xl tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
      >
        <span className="font-display font-bold text-[#F5E8D0]">Bhajan</span>
        <span className="font-sans font-extrabold italic text-amber-400">Repost</span>
      </a>

      {/* Zone 2: 4 Concise Single-Line Text Nav Links */}
      <nav
        aria-label="Primary navigation"
        className="hidden md:flex items-center gap-7 text-sm font-medium text-[#F5E8D0]/80"
      >
        <button
          type="button"
          onClick={() => onNavigate('arena')}
          className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Arena 3D
        </button>
        <button
          type="button"
          onClick={() => onNavigate('tiers')}
          className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Sections
        </button>
        <button
          type="button"
          onClick={() => onNavigate('concert')}
          className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Concert
        </button>
        <button
          type="button"
          onClick={() => onNavigate('passes')}
          className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          My Passes
        </button>
      </nav>

      {/* Zone 3: 1 Primary Action Button */}
      <div className="shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('passes')}
          className="px-4 py-2 text-xs font-bold tracking-wide text-[#160809] bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
        >
          {totalBadge}
        </button>
      </div>
    </header>
  );
};
