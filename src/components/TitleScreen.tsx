import React from 'react';
import { Volume2, VolumeX, Wrench } from 'lucide-react';
import { SaveData } from '../game/types';

interface TitleScreenProps {
  save: SaveData;
  onStart: () => void;
  onOpenShop: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  onStart,
  onOpenShop,
  onToggleMute,
}) => {
  const hasProgress = save.highScore > 0 || save.coins > 0 || save.highestDistrict > 1;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
      {/* Top Row: Quiet Minisite Preview Link & Sound Toggle */}
      <div className="flex items-start justify-end gap-2.5">
        <a
          href={typeof window !== 'undefined' && window.location.pathname.includes('/play') ? '../' : './site/index.html'}
          className="cozy-btn pointer-events-auto flex h-11 items-center rounded-xl bg-[#FAF5EE]/95 px-4 text-xs font-bold text-[#3A312B] shadow-[0_3px_0_#C9BBA9,0_8px_20px_rgba(58,49,43,0.14)] border border-[#E4D8C8] whitespace-nowrap"
        >
          Minisito
        </a>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
          className="cozy-btn pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF5EE]/95 text-[#3A312B] shadow-[0_3px_0_#C9BBA9,0_8px_20px_rgba(58,49,43,0.14)] border border-[#E4D8C8] cursor-pointer"
        >
          {save.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Bottom-Left Focal Lockup — Leaves Center & Right 3D Diorama Open */}
      <div className="pointer-events-auto max-w-md rounded-2xl bg-[#FAF5EE]/95 p-6 sm:p-7 shadow-[0_6px_0_#C9BBA9,0_18px_40px_rgba(58,49,43,0.18)] border border-[#E4D8C8]">
        {/* Bespoke Inline SVG Title Lockup */}
        <svg
          viewBox="0 0 340 84"
          className="mb-3 w-full max-w-[300px] h-auto"
          role="img"
          aria-label="Flurry Lane"
        >
          {/* Warm Street Lamp & Snowplow Blade Emblem */}
          <g transform="translate(4, 8)">
            <rect x="0" y="0" width="60" height="60" rx="16" fill="#E56B3E" />
            <rect x="0" y="50" width="60" height="10" rx="5" fill="#C4532A" />
            {/* Stylized curved plow blade */}
            <path
              d="M14 40 C16 25, 25 19, 39 19 L46 21 C38 25, 34 31, 35 42 Z"
              fill="#F7C252"
            />
            <path d="M12 41 L38 41" stroke="#3A312B" strokeWidth="3.5" strokeLinecap="round" />
            {/* Three cozy snowflakes */}
            <circle cx="44" cy="14" r="3" fill="#FFF8EE" />
            <circle cx="50" cy="24" r="2.2" fill="#FFF8EE" opacity="0.9" />
            <circle cx="22" cy="14" r="2.2" fill="#FFF8EE" opacity="0.85" />
          </g>

          {/* Sculpted Display Wordmark */}
          <text
            x="78"
            y="43"
            fontFamily="Fredoka, Plus Jakarta Sans, sans-serif"
            fontWeight="700"
            fontSize="36"
            letterSpacing="-0.5"
            fill="#3A312B"
          >
            Flurry Lane
          </text>
          <text
            x="80"
            y="64"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="600"
            fontSize="12.5"
            fill="#7D6C5E"
          >
            Cozy Neighborhood Snow Plowing
          </text>
        </svg>

        <p className="mb-5 text-sm leading-relaxed text-[#5F5248]">
          Clear freshly fallen cobblestone streets, chain combo multipliers through deep snowdrifts, and upgrade your neighborhood snowplow.
        </p>

        {hasProgress && (
          <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[#6F6054] tabular-nums">
            <span>District {save.highestDistrict}</span>
            <span aria-hidden="true">·</span>
            <span>{save.coins.toLocaleString()} coins</span>
            <span aria-hidden="true">·</span>
            <span>Best {save.bestCombo}× combo</span>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onStart}
            className="cozy-btn flex-1 whitespace-nowrap rounded-xl bg-[#E56B3E] px-6 py-3.5 font-display text-lg font-semibold text-[#FFFDF9] shadow-[0_4px_0_#B84922] hover:bg-[#EC7548] cursor-pointer"
          >
            Start Plowing
          </button>

          {save.coins > 0 && (
            <button
              type="button"
              onClick={onOpenShop}
              className="cozy-btn flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#EDE4D8] px-4 py-3.5 text-sm font-bold text-[#3A312B] shadow-[0_4px_0_#C9BBA9] hover:bg-[#E5D9C9] cursor-pointer"
            >
              <Wrench className="h-4 w-4" />
              <span>Garage</span>
            </button>
          )}
        </div>

        {/* Single flat control-hint line */}
        <p className="mt-4 text-xs font-medium text-[#847466]">
          WASD / Drag Drive · Space Boost · U Garage · Q / E Camera · Esc Pause
        </p>
      </div>
    </div>
  );
};
