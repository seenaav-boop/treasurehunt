import { useEffect } from 'react';
import { GameCanvas } from '@/src/components/GameCanvas';
import { GameHUD } from '@/src/ui/hud/GameHUD';
import { TutorialOverlay } from '@/src/ui/hud/TutorialOverlay';
import { MainMenu } from '@/src/ui/menus/MainMenu';
import { PauseMenu } from '@/src/ui/menus/PauseMenu';
import { SettingsModal } from '@/src/ui/menus/SettingsModal';
import { CharacterSelectModal } from '@/src/ui/menus/CharacterSelectModal';
import { MapSelectModal } from '@/src/ui/menus/MapSelectModal';
import { AchievementsModal } from '@/src/ui/menus/AchievementsModal';
import { PuzzleModal } from '@/src/ui/menus/PuzzleModal';
import { ResultScreen } from '@/src/ui/menus/ResultScreen';
import { WeaponShopModal } from '@/src/ui/menus/WeaponShopModal';
import { MissionModal } from '@/src/ui/menus/MissionModal';
import { LoadingScreen } from '@/src/ui/menus/LoadingScreen';
import { TitleSplash } from '@/src/ui/menus/TitleSplash';
import { soundEngine } from '@/src/audio/soundEngine';

export default function App() {
  useEffect(() => {
    soundEngine.unlock();

    const handleUnlock = () => {
      soundEngine.unlock();
    };

    const handleGlobalClick = (e: MouseEvent) => {
      soundEngine.unlock();
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button, [role="button"]') as HTMLElement | null;
      if (!btn) return;
      if ((btn as HTMLButtonElement).disabled || btn.getAttribute('aria-disabled') === 'true') {
        return;
      }
      if (btn.dataset.noClickSfx === 'true') return;

      const label = `${btn.textContent ?? ''} ${btn.getAttribute('aria-label') ?? ''} ${btn.getAttribute('title') ?? ''}`
        .trim()
        .toLowerCase();

      const variant: 'default' | 'confirm' | 'back' | 'tab' =
        /close|back|cancel|exit|skip|return|main menu|reset/.test(label) || !label
          ? 'back'
          : /play|continue|start|confirm|next|got it|resume|retry/.test(label)
            ? 'confirm'
            : btn.getAttribute('role') === 'tab' ||
                /briefing|how to play|relic images|all|common|rare|epic|legendary|audio|controls|graphics|camera/.test(
                  label
                )
              ? 'tab'
              : 'default';

      soundEngine.playUiClick(variant, true);
    };

    document.addEventListener('pointerdown', handleUnlock, true);
    document.addEventListener('keydown', handleUnlock, true);
    document.addEventListener('click', handleGlobalClick, false);
    return () => {
      document.removeEventListener('pointerdown', handleUnlock, true);
      document.removeEventListener('keydown', handleUnlock, true);
      document.removeEventListener('click', handleGlobalClick, false);
    };
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0c1714] text-stone-100">
      <GameCanvas />
      <LoadingScreen />
      <TitleSplash />
      <GameHUD />
      <TutorialOverlay />
      <MainMenu />
      <PauseMenu />
      <SettingsModal />
      <CharacterSelectModal />
      <MapSelectModal />
      <AchievementsModal />
      <PuzzleModal />
      <WeaponShopModal />
      <MissionModal />
      <ResultScreen />
    </main>
  );
}
