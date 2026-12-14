import { SaveData, UpgradeLevels } from './types';

const STORAGE_KEY = 'flurry_lane_save_v1';

export const DEFAULT_UPGRADES: UpgradeLevels = {
  bladeWidth: 0,
  engine: 0,
  turbo: 0,
  comboGrace: 0,
  heatedBlade: 0,
};

export function createDefaultSave(): SaveData {
  return {
    coins: 0,
    highScore: 0,
    bestCombo: 1,
    highestDistrict: 1,
    totalClearedTiles: 0,
    upgrades: { ...DEFAULT_UPGRADES },
    muted: false,
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : 0,
      highScore: typeof parsed.highScore === 'number' && Number.isFinite(parsed.highScore) ? Math.max(0, Math.floor(parsed.highScore)) : 0,
      bestCombo: typeof parsed.bestCombo === 'number' && Number.isFinite(parsed.bestCombo) ? Math.max(1, Math.floor(parsed.bestCombo)) : 1,
      highestDistrict: typeof parsed.highestDistrict === 'number' && Number.isFinite(parsed.highestDistrict) ? Math.max(1, Math.floor(parsed.highestDistrict)) : 1,
      totalClearedTiles: typeof parsed.totalClearedTiles === 'number' && Number.isFinite(parsed.totalClearedTiles) ? Math.max(0, Math.floor(parsed.totalClearedTiles)) : 0,
      upgrades: {
        bladeWidth: clampLvl(parsed.upgrades?.bladeWidth),
        engine: clampLvl(parsed.upgrades?.engine),
        turbo: clampLvl(parsed.upgrades?.turbo),
        comboGrace: clampLvl(parsed.upgrades?.comboGrace),
        heatedBlade: clampLvl(parsed.upgrades?.heatedBlade),
      },
      muted: Boolean(parsed.muted),
    };
  } catch {
    return createDefaultSave();
  }
}

export function saveSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

function clampLvl(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(5, Math.floor(v)));
}
