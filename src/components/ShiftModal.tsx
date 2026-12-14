import React from 'react';
import { ArrowRight, Play, RotateCcw, Wrench } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface ShiftModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRetry: () => void;
  onNextDistrict: () => void;
  onOpenShop: () => void;
  onReturnTitle: () => void;
}

export const ShiftModal: React.FC<ShiftModalProps> = ({
  hud,
  onResume,
  onRetry,
  onNextDistrict,
  onOpenShop,
  onReturnTitle,
}) => {
  const isPause = hud.phase === 'paused';
  const isComplete = hud.phase === 'shiftComplete';

  const heading = isPause
    ? 'Shift Paused'
    : isComplete
      ? hud.spotlessBonusAwarded
        ? 'Spotless Street!'
        : 'District Cleared!'
      : 'Shift Complete';

  const subtext = isPause
    ? `${hud.districtName} · Take a cozy cocoa break anytime.`
    : isComplete
      ? `Neighbors on ${hud.districtName} are ready to stroll out safely.`
      : `Time's up on ${hud.districtName}, and you kept every coin earned!`;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#3A312B]/45 p-4">
      <div className="w-full max-w-md rounded-3xl border border-[#E4D8C8] bg-[#FAF5EE] p-6 sm:p-7 shadow-[0_8px_0_#C2B29E,0_24px_48px_rgba(38,31,26,0.3)]">
        <h2 className="font-display text-2xl font-bold text-[#3A312B]">{heading}</h2>
        <p className="mt-1 text-sm text-[#766659]">{subtext}</p>

        {/* Clean Unboxed Shift Summary Metrics */}
        <div className="my-5 grid grid-cols-3 gap-3 border-y border-[#E7DDD0] py-4 tabular-nums">
          <div>
            <div className="text-[11px] font-semibold text-[#847466]">Cleared</div>
            <div className="mt-0.5 font-display text-xl font-bold text-[#3A312B]">
              {Math.floor(hud.clearedPercent)}%
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#847466]">Coins Earned</div>
            <div className="mt-0.5 font-display text-xl font-bold text-[#C27816]">
              +{hud.shiftCoinsEarned}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#847466]">Best Combo</div>
            <div className="mt-0.5 font-display text-xl font-bold text-[#2D759E]">
              {hud.bestComboThisShift}×
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {isPause && (
            <button
              type="button"
              onClick={onResume}
              className="cozy-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#E56B3E] px-5 py-3 font-display text-base font-semibold text-[#FFFDF9] shadow-[0_4px_0_#B84922] cursor-pointer"
            >
              <Play className="h-4 w-4" />
              <span>Resume Plowing</span>
            </button>
          )}

          {isComplete && (
            <button
              type="button"
              onClick={onNextDistrict}
              className="cozy-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#4F9A66] px-5 py-3 font-display text-base font-semibold text-[#FFFDF9] shadow-[0_4px_0_#377249] cursor-pointer"
            >
              <span>Next District</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenShop}
              className="cozy-btn flex items-center justify-center gap-2 rounded-xl bg-[#EDE4D8] px-4 py-2.5 text-sm font-bold text-[#3A312B] shadow-[0_3px_0_#C9BBA9] hover:bg-[#E4D8C7] cursor-pointer"
            >
              <Wrench className="h-4 w-4" />
              <span>Garage</span>
            </button>

            <button
              type="button"
              onClick={onRetry}
              className="cozy-btn flex items-center justify-center gap-2 rounded-xl bg-[#EDE4D8] px-4 py-2.5 text-sm font-bold text-[#3A312B] shadow-[0_3px_0_#C9BBA9] hover:bg-[#E4D8C7] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{isPause ? 'Restart' : 'Plow Again'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onReturnTitle}
            className="mt-1 py-1.5 text-center text-xs font-semibold text-[#847466] hover:text-[#3A312B] cursor-pointer"
          >
            Return to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
