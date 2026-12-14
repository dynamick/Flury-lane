import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { ShiftModal } from './components/ShiftModal';
import { TitleScreen } from './components/TitleScreen';
import { UpgradeModal } from './components/UpgradeModal';
import { SnowPlowEngine } from './game/engine';
import { loadSaveData, saveSaveData } from './game/storage';
import { FloatingPopup, GamePhase, HudSnapshot, SaveData, UpgradeId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  districtIndex: 1,
  districtName: 'Maple Cobble Crossing',
  districtSubtitle: '',
  clearedPercent: 0,
  goalPercent: 85,
  timeRemaining: 100,
  shiftScore: 0,
  shiftCoinsEarned: 0,
  totalCoins: 0,
  comboCount: 0,
  comboMultiplier: 1,
  comboTimerRatio: 0,
  turboCharge: 0.85,
  turboActive: false,
  driftsCleared: 0,
  totalDrifts: 6,
  goalReached: false,
  spotlessBonusAwarded: false,
  bestComboThisShift: 1,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SnowPlowEngine | null>(null);
  const returnPhaseRef = useRef<GamePhase>('playing');

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    totalCoins: loadSaveData().coins,
  }));
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Mount Three.js engine once in an isolated canvas container so React HUD renders never interrupt WebGL
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const initial = loadSaveData();
    const engine = new SnowPlowEngine(mountEl, initial, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onSaveUpdate: (nextSave) => {
        saveSaveData(nextSave);
        setSave(nextSave);
      },
      onPopup: (popup) => {
        setPopups((prev) => [...prev.slice(-7), popup]);
        window.setTimeout(() => {
          setPopups((prev) => prev.filter((item) => item.id !== popup.id));
        }, 880);
      },
      onWebglError: (msg) => {
        setWebglError(msg);
      },
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handleNextDistrict = useCallback(() => {
    engineRef.current?.nextDistrict();
  }, []);

  const handleRetry = useCallback(() => {
    engineRef.current?.retryDistrict();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setPhase('playing');
  }, []);

  const handleOpenShopFrom = useCallback((fromPhase: GamePhase) => {
    returnPhaseRef.current = fromPhase;
    engineRef.current?.setPhase('shop');
  }, []);

  const handleCloseShop = useCallback(() => {
    engineRef.current?.setPhase(returnPhaseRef.current);
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.setPhase('title');
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleRotateCamera = useCallback(() => {
    engineRef.current?.rotateCamera(1);
  }, []);

  const handleTurboTouch = useCallback((active: boolean) => {
    engineRef.current?.setTurboFromTouch(active);
  }, []);

  const handleBuyUpgrade = useCallback((id: UpgradeId) => {
    engineRef.current?.purchaseUpgrade(id);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#EAE1D6]">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Flurry Lane 3D Snow Plowing Neighborhood"
      />

      {webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#FAF5EE] p-6 text-center">
          <div className="max-w-sm">
            <h1 className="font-display text-2xl font-bold text-[#3A312B]">Flurry Lane</h1>
            <p className="mt-2 text-sm text-[#6E5F52]">{webglError}</p>
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {hud.phase === 'title' && (
        <TitleScreen
          save={save}
          onStart={handleStart}
          onOpenShop={() => handleOpenShopFrom('title')}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud.phase !== 'title' && (
        <GameHud
          hud={hud}
          muted={save.muted}
          popups={popups}
          onPause={handlePause}
          onOpenShop={() => handleOpenShopFrom('playing')}
          onToggleMute={handleToggleMute}
          onRotateCamera={handleRotateCamera}
          onNextDistrict={handleNextDistrict}
          onTurboTouch={handleTurboTouch}
        />
      )}

      {/* Garage Upgrade Shop */}
      {hud.phase === 'shop' && (
        <UpgradeModal
          save={save}
          onBuy={handleBuyUpgrade}
          onClose={handleCloseShop}
          closeLabel={
            returnPhaseRef.current === 'title'
              ? 'Back to Title'
              : returnPhaseRef.current === 'playing'
                ? 'Back to Street'
                : 'Done'
          }
        />
      )}

      {/* Pause / Shift Complete / Shift Ended Modal */}
      {(hud.phase === 'paused' ||
        hud.phase === 'shiftComplete' ||
        hud.phase === 'shiftEnded') && (
        <ShiftModal
          hud={hud}
          onResume={handleResume}
          onRetry={handleRetry}
          onNextDistrict={handleNextDistrict}
          onOpenShop={() => handleOpenShopFrom(hud.phase)}
          onReturnTitle={handleReturnTitle}
        />
      )}
    </main>
  );
}
