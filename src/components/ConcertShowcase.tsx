import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SECTION_MAP, SectionId } from '../data/venueData';

interface ConcertShowcaseProps {
  onJumpToSectionIn3D: (sectionId: SectionId) => void;
}

const EVENING_SCHEDULE = [
  {
    time: '4:00 PM',
    title: 'Gates Open & Courtyard Prasad Lounge',
    detail: 'Early entry for Elevated Lounge & Fan Pit pass holders with traditional tilak welcome.',
  },
  {
    time: '5:15 PM',
    title: 'Classical Tanpura & Kartal Invocation',
    detail: 'Acoustic warm-up on the Main Stage featuring dholak, manjeera, and ragas.',
  },
  {
    time: '6:30 PM',
    title: 'Bhajan Repost — Main Ramp Performance',
    detail: 'Lead vocalist steps onto the central Main Ramp surrounded 360° by Fan Pit, Lounge, and Diamond.',
  },
  {
    time: '8:30 PM',
    title: 'Maha Aarti & Collective Kirtan Finale',
    detail: 'Full-arena chorus illuminated under warm saffron stage lights.',
  },
];

const FEATURED_TIERS: Array<{
  sectionId: SectionId;
  headline: string;
  elevationNote: string;
}> = [
  {
    sectionId: 'lounge-left',
    headline: 'Elevated Lounge (L / R)',
    elevationNote: '2.4m Raised VIP Deck',
  },
  {
    sectionId: 'fan-pit-left',
    headline: 'Fan Pit (L / R)',
    elevationNote: 'Direct Stage & Upper Ramp',
  },
  {
    sectionId: 'diamond-left',
    headline: 'Diamond (L / R)',
    elevationNote: 'Central Ramp Surround',
  },
  {
    sectionId: 'platinum',
    headline: 'Platinum · Gold · Silver',
    elevationNote: 'Stepped Front-to-Rear Risers',
  },
];

export const ConcertShowcase: React.FC<ConcertShowcaseProps> = ({
  onJumpToSectionIn3D,
}) => {
  const [artworkTab, setArtworkTab] = useState<'poster' | 'floorplan'>('poster');
  const [imgError, setImgError] = useState<{ poster: boolean; floorplan: boolean }>({
    poster: false,
    floorplan: false,
  });

  return (
    <div className="bg-[#18080A] border-t border-amber-400/15">
      {/* Section 1: Tiers Strip */}
      <section
        id="tiers"
        className="max-w-6xl mx-auto px-6 py-16 border-b border-white/10"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <div className="text-xs font-medium text-amber-300/90 tracking-wide">
              Arena Categories · Standing &amp; Elevated Sections
            </div>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#FFF8EC] [text-wrap:balance]">
              Inspect Every Section in 3D Before You Book
            </h2>
          </div>
          <p className="text-sm text-[#F5E8D0]/70 max-w-md">
            Select any tier below to glide the camera into that section and inspect its exact angle toward the Main Ramp.
          </p>
        </div>

        {/* Full-Width 4-Column Tier Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURED_TIERS.map((tier) => {
            const sec = SECTION_MAP[tier.sectionId];
            return (
              <div
                key={tier.sectionId}
                className="flex flex-col justify-between bg-[#210C0E] border border-white/10 rounded-xl p-5 hover:border-amber-400/45 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#F5E8D0]/70">
                    <span>{tier.elevationNote}</span>
                    <span
                      className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/30"
                      style={{ backgroundColor: sec.color }}
                    />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-bold text-[#FFF8EC]">
                    {tier.headline}
                  </h3>
                  <div className="mt-1 font-mono text-lg font-semibold text-amber-300 tabular-nums">
                    ₹{sec.price.toLocaleString('en-IN')}
                    <span className="text-xs font-sans font-normal text-[#F5E8D0]/60">
                      {' '}
                      / pass
                    </span>
                  </div>
                  <ul className="mt-4 space-y-2 text-xs text-[#F5E8D0]/75 leading-relaxed">
                    {sec.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2">
                        <span className="text-amber-400 mt-0.5" aria-hidden="true">
                          —
                        </span>
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onJumpToSectionIn3D(tier.sectionId)}
                  className="mt-6 w-full flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-bold text-[#160809] bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Preview in 3D</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Concert Poster, Venue Map & Evening Schedule */}
      <section id="concert" className="max-w-6xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Left: Official Poster & Venue Floorplan Switcher */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-[#210C0E] border border-amber-400/20 rounded-xl p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <span className="text-xs font-semibold text-[#F5E8D0]/80">
                Official Event Visuals
              </span>
              <div className="flex items-center gap-1 p-1 bg-[#140708] rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setArtworkTab('poster')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    artworkTab === 'poster'
                      ? 'bg-amber-400 text-[#160809]'
                      : 'text-[#F5E8D0]/75 hover:text-white'
                  }`}
                >
                  Poster
                </button>
                <button
                  type="button"
                  onClick={() => setArtworkTab('floorplan')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    artworkTab === 'floorplan'
                      ? 'bg-amber-400 text-[#160809]'
                      : 'text-[#F5E8D0]/75 hover:text-white'
                  }`}
                >
                  Floorplan
                </button>
              </div>
            </div>

            <div className="relative flex-1 min-h-[380px] rounded-lg overflow-hidden bg-[#120708] border border-white/10 flex items-center justify-center">
              {artworkTab === 'poster' ? (
                imgError.poster ? (
                  <div className="p-8 text-center space-y-2">
                    <div className="font-display text-3xl font-bold text-[#F5E8D0]">
                      Bhajan Repost
                    </div>
                    <div className="text-xs text-amber-300">
                      15 May 2026 · 4 PM Onwards · Oracle Lifestyle Epoma, AAU
                    </div>
                  </div>
                ) : (
                  <img
                    src="/assets/aistudio/file_000000002c5482088c01a28eac7f2205_8c735fd2.png"
                    alt="Bhajan Repost Devotional Music Concert official poster"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError((p) => ({ ...p, poster: true }))}
                    className="w-full h-full object-cover"
                  />
                )
              ) : imgError.floorplan ? (
                <div className="p-8 text-center text-xs text-[#F5E8D0]/70">
                  Venue Layout: Stage, Main Ramp, Fan Pit, Elevated Lounge, Diamond, Platinum, Gold, Silver.
                </div>
              ) : (
                <img
                  src="/assets/aistudio/IMG-20261218-WA0016_2deffa98.jpg"
                  alt="Bhajan Repost Concert official arena floorplan"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError((p) => ({ ...p, floorplan: true }))}
                  className="w-full h-full object-contain bg-[#111113] p-2"
                />
              )}
            </div>
          </div>

          {/* Right: Editorial Program & Schedule */}
          <div className="lg:col-span-7 flex flex-col justify-between py-2">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-300">
                <span>Bhajan Kirtan Concert</span>
                <span aria-hidden="true">·</span>
                <span>15 May 2026</span>
                <span aria-hidden="true">·</span>
                <span>4 PM Onwards</span>
              </div>

              <h2 className="mt-3 font-display text-3xl sm:text-5xl font-bold text-[#FFF8EC] leading-[1.1] [text-wrap:balance]">
                A Sacred Evening of Collective Devotion &amp; Sound
              </h2>

              <p className="mt-4 text-base text-[#F5E8D0]/80 leading-relaxed max-w-2xl">
                Hosted at <strong className="text-[#FFF8EC]">Oracle Lifestyle Epoma, AAU</strong>, Bhajan Repost brings acoustic temple percussion, soaring classical vocals, and an intimate 360-degree Main Ramp stage together under the open evening sky.
              </p>
            </div>

            <div className="mt-8 border-t border-white/10 pt-6 space-y-5">
              <div className="text-xs font-semibold tracking-wide text-amber-300">
                Evening Program Schedule
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {EVENING_SCHEDULE.map((item) => (
                  <div
                    key={item.time}
                    className="pb-4 border-b border-white/10 last:border-b-0 sm:last:border-b"
                  >
                    <div className="font-mono text-xs font-semibold text-amber-400 tabular-nums">
                      {item.time}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-[#FFF8EC]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#F5E8D0]/70 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
