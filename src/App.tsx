import { useEffect, useRef, useState } from 'react';
import { LegoGameEngine } from './game/engine';
import { GameHUD } from './components/GameHUD';
import {
  CharacterId,
  EmotionState,
  HudSnapshot,
  MissionStageId,
  StaffMode,
  WukongPower,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  activeCharacter: CharacterId.SpiderMan,
  spiderHp: 100,
  spiderMaxHp: 100,
  wukongHp: 100,
  wukongMaxHp: 100,
  wukongEnergy: 100,
  wukongMaxEnergy: 100,
  wukongImmortality: 5,
  wukongEmotion: EmotionState.Feliz,
  staffMode: StaffMode.Normal,
  activePower: WukongPower.MagicBullets,
  isFlying: false,
  isOnCloud: false,
  isSwinging: false,
  isClimbing: false,
  potionBuffTimer: 0,
  comboCount: 0,
  studs: 0,
  enemiesRemaining: 5,
  enemiesTotal: 5,
  missionStage: MissionStageId.Explore,
  missionIndex: 1,
  missionTotal: 9,
  missionTitle: 'Um Dia Diferente em Nova York',
  missionObjective: 'Explore a avenida com o Homem-Aranha (mover, correr e saltar).',
  missionProgressText: '',
  surviveKills: 0,
  surviveTime: 0,
  dialogue: null,
  qualityTier: 'alta',
  targetMarkerScreen: null,
  immortalityFlash: 0,
  controlsHint: 'WASD · Espaço · E Teia/Bastão · J Ataque · F Poder · Tab Trocar · V Voar · N Nuvem · G Humor',
  isTouchLikely: false,
  fps: 60,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LegoGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    try {
      const engine = new LegoGameEngine(el, (snap) => setHud(snap));
      engineRef.current = engine;
    } catch {
      setWebglError(true);
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#1a2232] p-6 text-center text-white">
        <div className="max-w-md rounded-xl border border-white/15 bg-slate-900/90 p-6">
          <h1 className="font-display text-xl font-extrabold text-amber-300">
            WebGL indisponível
          </h1>
          <p className="mt-2 text-sm text-white/80">
            Não foi possível iniciar o cenário 3D neste navegador. Tente recarregar a página ou ativar a aceleração gráfica.
          </p>
        </div>
      </div>
    );
  }

  return (
    <main
      className="relative h-screen w-screen overflow-hidden bg-[#1a2232]"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />
      <GameHUD hud={hud} engineRef={engineRef} />
    </main>
  );
}
