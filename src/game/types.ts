export type GamePhase = 'title' | 'playing' | 'paused' | 'shop' | 'shiftComplete' | 'shiftEnded';

export type UpgradeId = 'bladeWidth' | 'engine' | 'turbo' | 'comboGrace' | 'heatedBlade';

export interface UpgradeLevels {
  bladeWidth: number;
  engine: number;
  turbo: number;
  comboGrace: number;
  heatedBlade: number;
}

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  shortDesc: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  statLabel: (level: number) => string;
}

export const UPGRADE_DEFINITIONS: UpgradeDefinition[] = [
  {
    id: 'bladeWidth',
    name: 'Wide Plow Blade',
    shortDesc: 'Sweeps a broader swath of snow in every pass',
    maxLevel: 5,
    baseCost: 85,
    costMultiplier: 1.75,
    statLabel: (lvl) => `${(1.85 + lvl * 0.34).toFixed(1)}m blade`,
  },
  {
    id: 'engine',
    name: 'Cozy V6 Engine',
    shortDesc: 'Higher cruising speed and snappier cornering',
    maxLevel: 5,
    baseCost: 95,
    costMultiplier: 1.8,
    statLabel: (lvl) => `${Math.round(100 + lvl * 14)}% torque`,
  },
  {
    id: 'turbo',
    name: 'Salt & Turbo Hopper',
    shortDesc: 'Faster boost recharge and wider warm salt scatter',
    maxLevel: 5,
    baseCost: 110,
    costMultiplier: 1.8,
    statLabel: (lvl) => `${(1.0 + lvl * 0.28).toFixed(1)}× boost`,
  },
  {
    id: 'comboGrace',
    name: 'Combo Chain Timer',
    shortDesc: 'Longer streak window and higher coin bonus',
    maxLevel: 5,
    baseCost: 120,
    costMultiplier: 1.85,
    statLabel: (lvl) => `${(2.6 + lvl * 0.55).toFixed(1)}s hold`,
  },
  {
    id: 'heatedBlade',
    name: 'Heated Copper Edge',
    shortDesc: 'Slices through deep snowdrifts with zero slowdown',
    maxLevel: 5,
    baseCost: 135,
    costMultiplier: 1.85,
    statLabel: (lvl) => `${Math.round(35 + lvl * 15)}% drift melt`,
  },
];

export function getUpgradeCost(def: UpgradeDefinition, currentLevel: number): number {
  return Math.round((def.baseCost * Math.pow(def.costMultiplier, currentLevel)) / 5) * 5;
}

export interface SaveData {
  coins: number;
  highScore: number;
  bestCombo: number;
  highestDistrict: number;
  totalClearedTiles: number;
  upgrades: UpgradeLevels;
  muted: boolean;
}

export interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  accent: 'gold' | 'coral' | 'sky' | 'mint';
}

export interface HudSnapshot {
  phase: GamePhase;
  districtIndex: number;
  districtName: string;
  districtSubtitle: string;
  clearedPercent: number;
  goalPercent: number;
  timeRemaining: number;
  shiftScore: number;
  shiftCoinsEarned: number;
  totalCoins: number;
  comboCount: number;
  comboMultiplier: number;
  comboTimerRatio: number; // 0..1
  turboCharge: number; // 0..1
  turboActive: boolean;
  driftsCleared: number;
  totalDrifts: number;
  goalReached: boolean;
  spotlessBonusAwarded: boolean;
  bestComboThisShift: number;
}
