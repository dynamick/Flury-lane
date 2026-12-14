import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Flame,
  Pause,
  RotateCw,
  Volume2,
  VolumeX,
  Wrench,
  ArrowRight,
} from 'lucide-react';
import { FloatingPopup, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  popups: FloatingPopup[];
  onPause: () => void;
  onOpenShop: () => void;
  onToggleMute: () => void;
  onRotateCamera: () => void;
  onNextDistrict: () => void;
  onTurboTouch: (active: boolean) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

const POPUP_COLORS: Record<FloatingPopup['accent'], string> = {
  gold: 'text-[#B8740C]',
  coral: 'text-[#D25528]',
  sky: 'text-[#286B91]',
  mint: 'text-[#2E7A50]',
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  popups,
  onPause,
  onOpenShop,
  onToggleMute,
  onRotateCamera,
  onNextDistrict,
  onTurboTouch,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const pct = Math.min(100, Math.floor(hud.clearedPercent));
  const goalPct = hud.goalPercent;
  const lowTime = hud.timeRemaining <= 15 && !hud.goalReached;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* Floating World-Projected Score & Combo Popups */}
      <div className="pointer-events-none fixed inset-0">
        {popups.map((p) => (
          <div
            key={p.id}
            style={{ left: p.x, top: p.y }}
            className={`animate-float-popup fixed whitespace-nowrap font-display text-lg font-bold drop-shadow-[0_2px_0_rgba(250,245,238,0.95)] ${POPUP_COLORS[p.accent]}`}
          >
            {p.text}
          </div>
        ))}
      </div>

      {/* Top Perimeter Status Clusters (Low-Occlusion) */}
      <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
        {/* Top-Left: District Clear Progress & Clock */}
        <div className="pointer-events-auto min-w-[220px] max-w-[290px] rounded-2xl border border-[#E4D8C8] bg-[#FAF5EE]/95 px-4 py-3 shadow-[0_4px_0_#C9BBA9,0_10px_24px_rgba(58,49,43,0.12)]">
          <div className="flex items-baseline justify-between gap-3">
            <div className="truncate font-display text-sm font-semibold text-[#3A312B]">
              {hud.districtName}
            </div>
            <div
              className={`shrink-0 font-display text-base font-bold tabular-nums ${
                lowTime ? 'text-[#D6482A]' : 'text-[#3A312B]'
              }`}
            >
              {formatClock(hud.timeRemaining)}
            </div>
          </div>

          {/* Street Clearing Progress Track */}
          <div className="relative mt-2 h-3 w-full overflow-hidden rounded-full bg-[#E6DDD1]">
            <div
              className="h-full rounded-full transition-transform duration-150 origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${Math.max(0.01, hud.clearedPercent / 100)})`,
                backgroundColor: hud.goalReached ? '#4F9A66' : '#3A83AD',
              }}
            />
            {/* 85% Goal Tick */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#3A312B]/45"
              style={{ left: `${goalPct}%` }}
              title={`Clear goal ${goalPct}%`}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between text-xs font-semibold text-[#756558] tabular-nums">
            <span>
              {pct}% cleared · goal {goalPct}%
            </span>
            <span>
              Drifts {hud.driftsCleared}/{hud.totalDrifts}
            </span>
          </div>
        </div>

        {/* Top-Right: Coins, Combo Multiplier & Quick Actions */}
        <div className="flex items-start gap-2.5">
          {/* Score / Coins / Combo Readout */}
          <div className="pointer-events-auto rounded-2xl border border-[#E4D8C8] bg-[#FAF5EE]/95 px-4 py-3 shadow-[0_4px_0_#C9BBA9,0_10px_24px_rgba(58,49,43,0.12)]">
            <div className="flex items-baseline gap-4 tabular-nums">
              <div>
                <div className="text-[11px] font-semibold text-[#847466]">Coins</div>
                <div className="font-display text-lg font-bold leading-tight text-[#C27816]">
                  {hud.totalCoins.toLocaleString()}
                </div>
              </div>

              <div className="h-7 w-px bg-[#E3D7C8]" />

              <div className="min-w-[68px]">
                <div className="text-[11px] font-semibold text-[#847466]">Combo</div>
                <div
                  className={`font-display text-lg font-bold leading-tight ${
                    hud.comboMultiplier >= 5
                      ? 'text-[#D85A2B]'
                      : hud.comboMultiplier >= 2
                        ? 'text-[#2D759E]'
                        : 'text-[#3A312B]'
                  }`}
                >
                  {hud.comboMultiplier}×
                </div>
              </div>
            </div>

            {/* Smooth Combo Decay Bar */}
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E6DDD1]">
              <div
                className="h-full origin-left rounded-full"
                style={{
                  width: '100%',
                  transform: `scaleX(${hud.comboTimerRatio})`,
                  backgroundColor: hud.comboMultiplier >= 5 ? '#E56B3E' : '#E6A22E',
                }}
              />
            </div>
          </div>

          {/* Compact Utility Buttons */}
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-[#E4D8C8] bg-[#FAF5EE]/95 p-1.5 shadow-[0_4px_0_#C9BBA9,0_10px_24px_rgba(58,49,43,0.12)]">
            <button
              type="button"
              onClick={onOpenShop}
              title="Garage Upgrades (U)"
              aria-label="Open Garage Upgrades"
              className="cozy-btn flex h-10 items-center gap-1.5 rounded-xl bg-[#E56B3E] px-3 text-xs font-bold text-[#FFFDF9] shadow-[0_2px_0_#B84922] cursor-pointer whitespace-nowrap"
            >
              <Wrench className="h-4 w-4" />
              <span className="hidden sm:inline">Garage</span>
            </button>

            <button
              type="button"
              onClick={onRotateCamera}
              title="Rotate Camera (Q / E)"
              aria-label="Rotate Camera"
              className="cozy-btn flex h-10 w-10 items-center justify-center rounded-xl text-[#4A3F37] hover:bg-[#EDE4D8] cursor-pointer"
            >
              <RotateCw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Unmute (M)' : 'Mute (M)'}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="cozy-btn flex h-10 w-10 items-center justify-center rounded-xl text-[#4A3F37] hover:bg-[#EDE4D8] cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onPause}
              title="Pause (Esc)"
              aria-label="Pause game"
              className="cozy-btn flex h-10 w-10 items-center justify-center rounded-xl text-[#4A3F37] hover:bg-[#EDE4D8] cursor-pointer"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Bottom-Center Action Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 flex flex-col items-center px-4">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="cozy-btn pointer-events-auto mb-1.5 flex items-center gap-1 rounded-t-xl rounded-b-md border border-[#E4D8C8] bg-[#FAF5EE]/95 px-3 py-1 text-[11px] font-semibold text-[#6F6054] shadow-sm cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-[#E4D8C8] bg-[#FAF5EE]/95 px-4 py-2.5 shadow-[0_4px_0_#C9BBA9,0_10px_24px_rgba(58,49,43,0.14)]">
            {/* Turbo Boost Interactive Meter (Hold Space or Press & Hold) */}
            <button
              type="button"
              onPointerDown={() => onTurboTouch(true)}
              onPointerUp={() => onTurboTouch(false)}
              onPointerLeave={() => onTurboTouch(false)}
              onPointerCancel={() => onTurboTouch(false)}
              className="cozy-btn flex items-center gap-2.5 rounded-xl bg-[#EFE7DC] px-3 py-1.5 text-left cursor-pointer"
            >
              <Flame
                className={`h-4 w-4 shrink-0 ${
                  hud.turboActive ? 'text-[#E56B3E]' : 'text-[#C4821C]'
                }`}
              />
              <div className="w-28 sm:w-32">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#4A3F37]">
                  <span>{hud.turboActive ? 'Turbo Active' : 'Salt Boost'}</span>
                  <span className="tabular-nums">{Math.round(hud.turboCharge * 100)}%</span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#DDD2C3]">
                  <div
                    className="h-full origin-left rounded-full"
                    style={{
                      width: '100%',
                      transform: `scaleX(${hud.turboCharge})`,
                      backgroundColor: hud.turboActive ? '#E56B3E' : '#E8A838',
                    }}
                  />
                </div>
              </div>
            </button>

            {hud.goalReached && (
              <button
                type="button"
                onClick={onNextDistrict}
                className="cozy-btn flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#4F9A66] px-4 py-2 font-display text-sm font-semibold text-[#FFFDF9] shadow-[0_3px_0_#377249] cursor-pointer"
              >
                <span>Next District</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            <span className="hidden md:inline text-xs font-medium text-[#7D6E61] whitespace-nowrap">
              WASD / Drag Drive · Space Boost · Q/E Turn View
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
