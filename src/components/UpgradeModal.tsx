import React, { useEffect } from 'react';
import { X, Check } from 'lucide-react';
import {
  SaveData,
  UPGRADE_DEFINITIONS,
  UpgradeId,
  getUpgradeCost,
} from '../game/types';

interface UpgradeModalProps {
  save: SaveData;
  onBuy: (id: UpgradeId) => void;
  onClose: () => void;
  closeLabel?: string;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  save,
  onBuy,
  onClose,
  closeLabel = 'Back to Street',
}) => {
  // Quick-buy keyboard shortcuts 1–5
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < UPGRADE_DEFINITIONS.length) {
        onBuy(UPGRADE_DEFINITIONS[idx].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBuy]);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#3A312B]/45 p-4">
      <div className="w-full max-w-xl rounded-3xl border border-[#E4D8C8] bg-[#FAF5EE] p-6 sm:p-7 shadow-[0_8px_0_#C2B29E,0_24px_48px_rgba(38,31,26,0.3)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E7DDD0] pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#3A312B]">
              Plow Garage
            </h2>
            <p className="mt-0.5 text-sm text-[#766659]">
              Upgrade your snowplow to sweep faster and stack bigger combos.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right tabular-nums">
              <div className="text-[11px] font-semibold text-[#847466]">Coins</div>
              <div className="font-display text-xl font-bold text-[#C27816]">
                {save.coins.toLocaleString()}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Garage"
              className="cozy-btn flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDE4D8] text-[#4A3F37] hover:bg-[#E2D6C6] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Upgrade Rows (Clean Hairline Dividers, Zero Nested Cards) */}
        <div className="divide-y divide-[#E9E0D4] py-2">
          {UPGRADE_DEFINITIONS.map((def, idx) => {
            const level = save.upgrades[def.id];
            const isMax = level >= def.maxLevel;
            const cost = getUpgradeCost(def, level);
            const canAfford = !isMax && save.coins >= cost;

            return (
              <div
                key={def.id}
                className="flex items-center justify-between gap-4 py-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-display text-base font-semibold text-[#3A312B]">
                      {def.name}
                    </span>
                    <span className="text-xs font-semibold text-[#7A6A5D] tabular-nums">
                      {def.statLabel(level)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#7D6E61]">{def.shortDesc}</p>

                  {/* 5-segment clean level bar */}
                  <div className="mt-2 flex items-center gap-1.5">
                    {Array.from({ length: def.maxLevel }).map((_, pipIdx) => (
                      <div
                        key={pipIdx}
                        className={`h-2 w-7 rounded-full ${
                          pipIdx < level ? 'bg-[#E56B3E]' : 'bg-[#E4DACD]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="shrink-0">
                  {isMax ? (
                    <div className="flex items-center gap-1 px-3 py-2 text-xs font-bold text-[#3F7F53]">
                      <Check className="h-4 w-4" />
                      <span>Maxed</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuy(def.id)}
                      className={`cozy-btn min-w-[104px] whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold tabular-nums ${
                        canAfford
                          ? 'bg-[#E56B3E] text-[#FFFDF9] shadow-[0_3px_0_#B84922] hover:bg-[#EC7548] cursor-pointer'
                          : 'bg-[#E8DFD4] text-[#9A8C7F] cursor-not-allowed'
                      }`}
                    >
                      Buy · {cost}
                      <span className="ml-1.5 opacity-65">[{idx + 1}]</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="mt-3 flex items-center justify-between border-t border-[#E7DDD0] pt-4">
          <span className="text-xs text-[#847466]">
            Press 1–5 to buy · Upgrades save automatically
          </span>
          <button
            type="button"
            onClick={onClose}
            className="cozy-btn whitespace-nowrap rounded-xl bg-[#3A7EA5] px-5 py-2.5 font-display text-sm font-semibold text-[#FFFDF9] shadow-[0_3px_0_#295D7A] hover:bg-[#438CB6] cursor-pointer"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
