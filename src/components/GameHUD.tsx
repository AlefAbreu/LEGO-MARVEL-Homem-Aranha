import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cloud,
  Download,
  Flame,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  CharacterId,
  EmotionState,
  HudSnapshot,
  MissionStageId,
  StaffMode,
  WukongPower,
} from '../game/types';
import { LegoGameEngine } from '../game/engine';

interface GameHUDProps {
  hud: HudSnapshot;
  engineRef: React.RefObject<LegoGameEngine | null>;
}

const EMOTION_LABEL: Record<EmotionState, string> = {
  [EmotionState.Feliz]: 'Feliz',
  [EmotionState.Neutro]: 'Neutro',
  [EmotionState.Triste]: 'Triste',
  [EmotionState.Focado]: 'Focado',
  [EmotionState.Irritado]: 'Irritado',
};

const STAFF_MODE_LABEL: Record<StaffMode, string> = {
  [StaffMode.Normal]: 'Normal',
  [StaffMode.Happy]: 'Ereto',
  [StaffMode.Sad]: 'Caído',
  [StaffMode.Liquid]: 'Líquido',
  [StaffMode.Whip]: 'Chicote',
  [StaffMode.Extend]: 'Alongado',
  [StaffMode.Thrown]: 'Lançado',
  [StaffMode.Returning]: 'Retornando',
  [StaffMode.Swing]: 'Balanço',
  [StaffMode.Laser]: 'Laser',
};

export const GameHUD: React.FC<GameHUDProps> = ({ hud, engineRef }) => {
  const [dockOpen, setDockOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const joystickCenter = useRef<{ x: number; y: number } | null>(null);
  const [joyOrigin, setJoyOrigin] = useState<{ x: number; y: number } | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        const orient = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        if (orient?.lock) {
          await orient.lock('landscape').catch(() => {});
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Browser declined fullscreen request
    }
  };

  const isSpider = hud.activeCharacter === CharacterId.SpiderMan;
  const activeHp = isSpider ? hud.spiderHp : hud.wukongHp;
  const activeMaxHp = isSpider ? hud.spiderMaxHp : hud.wukongMaxHp;
  const hpPct = Math.max(0, Math.min(100, (activeHp / activeMaxHp) * 100));
  const enPct = Math.max(0, Math.min(100, (hud.wukongEnergy / hud.wukongMaxEnergy) * 100));

  const onJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const ox = e.clientX - rect.left;
    const oy = e.clientY - rect.top;
    joystickCenter.current = { x: e.clientX, y: e.clientY };
    setJoyOrigin({ x: ox, y: oy });
    setJoyActive(true);
    setKnobOffset({ x: 0, y: 0 });
    engineRef.current?.setVirtualInput({ moveX: 0, moveZ: 0 });
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joystickCenter.current) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const onJoyEnd = () => {
    joystickCenter.current = null;
    setJoyActive(false);
    setJoyOrigin(null);
    setKnobOffset({ x: 0, y: 0 });
    engineRef.current?.setVirtualInput({ moveX: 0, moveZ: 0 });
  };

  const updateJoystick = (cx: number, cy: number) => {
    if (!joystickCenter.current) return;
    const maxR = 44;
    const dx = cx - joystickCenter.current.x;
    const dy = cy - joystickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const ox = Math.cos(ang) * clamped;
    const oy = Math.sin(ang) * clamped;
    setKnobOffset({ x: ox, y: oy });
    engineRef.current?.setVirtualInput({
      moveX: ox / maxR,
      moveZ: -oy / maxR,
    });
  };

  const powerButtons: { id: WukongPower; key: string; label: string; color: string }[] = [
    { id: WukongPower.MagicBullets, key: '1', label: 'Rajada', color: 'bg-amber-500/90 text-slate-950' },
    { id: WukongPower.ThrowStaff, key: '2', label: 'Bastão', color: 'bg-red-500/90 text-white' },
    { id: WukongPower.WhipExtend, key: '3', label: 'Alongar', color: 'bg-orange-500/90 text-slate-950' },
    { id: WukongPower.StaffLaser, key: '4', label: 'Laser', color: 'bg-fuchsia-500/90 text-white' },
    { id: WukongPower.PinkLightning, key: '5', label: 'Raios', color: 'bg-pink-500/90 text-white' },
    { id: WukongPower.Potion, key: '6', label: 'Poção', color: 'bg-emerald-500/90 text-slate-950' },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Immortality activation edge flash */}
      {hud.immortalityFlash > 0.02 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: `inset 0 0 110px rgba(82, 255, 184, ${hud.immortalityFlash * 0.85})`,
          }}
        />
      )}

      {/* Projected world-space mission waypoint marker */}
      {hud.targetMarkerScreen && hud.targetMarkerScreen.visible && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
          style={{
            left: `${hud.targetMarkerScreen.x}%`,
            top: `${hud.targetMarkerScreen.y}%`,
          }}
        >
          <div className="flex flex-col items-center gap-0.5">
            <span className="font-mono-num rounded bg-[rgba(18,24,38,0.88)] px-1.5 py-0.5 text-[11px] font-bold text-amber-300 border border-amber-400/50">
              {hud.targetMarkerScreen.distance}m
            </span>
            <div className="h-3 w-3 rotate-45 bg-amber-400 border border-amber-100" />
          </div>
        </div>
      )}

      {/* TOP ROW: Minimal Hero Stats (Left) + Mission Objective (Right) */}
      <div className="flex items-start justify-between gap-3 p-3 sm:p-4">
        {/* Top-Left Hero Panel */}
        <div className="pointer-events-auto flex flex-col gap-1.5 rounded-xl bg-[rgba(16,22,36,0.88)] border border-white/15 px-3.5 py-2.5 shadow-lg min-w-[205px] sm:min-w-[235px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm sm:text-base font-extrabold tracking-tight text-white whitespace-nowrap">
              {isSpider ? 'Homem-Aranha' : 'Príncipe Macaco'}
            </span>
            <span className="font-mono-num text-xs font-bold text-amber-300 whitespace-nowrap">
              {hud.studs} peças
            </span>
          </div>

          {/* HP Bar */}
          <div className="flex items-center gap-2">
            <span className="w-6 text-[10px] font-semibold text-white/70">Vida</span>
            <div className="h-2.5 flex-1 overflow-hidden rounded bg-white/15">
              <div
                className="h-full transition-[width] duration-150"
                style={{
                  width: `${hpPct}%`,
                  backgroundColor: isSpider ? '#ef4444' : '#f59e0b',
                }}
              />
            </div>
            <span className="font-mono-num w-7 text-right text-[10px] font-bold text-white/90">
              {activeHp}
            </span>
          </div>

          {/* Wukong Energy + 5 Immortality Protections */}
          <div className="flex items-center gap-2">
            <span className="w-6 text-[10px] font-semibold text-white/70">Magia</span>
            <div className="h-2 flex-1 overflow-hidden rounded bg-white/15">
              <div
                className="h-full bg-cyan-400 transition-[width] duration-150"
                style={{ width: `${enPct}%` }}
              />
            </div>
            <span className="font-mono-num w-7 text-right text-[10px] font-bold text-cyan-200">
              {hud.wukongEnergy}
            </span>
          </div>

          <div className="flex items-center justify-between pt-0.5 border-t border-white/10">
            <div className="flex items-center gap-1" title="5 Proteções de Imortalidade">
              <Shield className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <div className="flex items-center gap-1">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className={`h-2.5 w-2.5 rotate-45 border transition-colors ${
                      idx < hud.wukongImmortality
                        ? 'bg-emerald-400 border-emerald-200'
                        : 'bg-white/10 border-white/25'
                    }`}
                  />
                ))}
              </div>
            </div>
            {!isSpider && (
              <span className="text-[10px] font-semibold text-amber-200/90 whitespace-nowrap">
                {EMOTION_LABEL[hud.wukongEmotion]} · {STAFF_MODE_LABEL[hud.staffMode]}
              </span>
            )}
            {isSpider && hud.comboCount > 1 && (
              <span className="font-mono-num text-[10px] font-bold text-amber-300">
                Combo ×{hud.comboCount}
              </span>
            )}
          </div>
          {!isSpider && hud.potionBuffTimer > 0 && (
            <div className="text-[10px] font-semibold text-emerald-300">
              Força ampliada ({hud.potionBuffTimer.toFixed(0)}s)
            </div>
          )}
        </div>

        {/* Top-Right Compact Mission Tracker + Switch Button */}
        <div className="pointer-events-auto flex flex-col items-end gap-2 max-w-[240px] sm:max-w-[300px]">
          <div className="rounded-xl bg-[rgba(16,22,36,0.88)] border border-white/15 px-3.5 py-2.5 shadow-lg w-full">
            <div className="flex items-center justify-between gap-2 text-[11px] text-amber-300 font-semibold">
              <span className="truncate">{hud.missionTitle}</span>
              <span className="font-mono-num shrink-0 text-white/75">
                {hud.missionIndex}/{hud.missionTotal}
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-snug text-white/95 font-medium">
              {hud.missionObjective}
            </p>
            {hud.missionProgressText && (
              <div className="mt-1 font-mono-num text-[11px] font-bold text-emerald-300">
                Progresso: {hud.missionProgressText}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => engineRef.current?.switchCharacter()}
              className="flex items-center gap-1.5 rounded-lg bg-[rgba(22,30,48,0.92)] border border-amber-400/50 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-400 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Trocar ({isSpider ? 'Wukong' : 'Aranha'})
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia (Android)'}
              className="flex items-center gap-1 rounded-lg bg-[rgba(22,30,48,0.92)] border border-white/25 px-2.5 py-1.5 text-xs font-bold text-white/90 hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isFullscreen ? 'Sair' : 'Tela cheia'}</span>
            </button>
            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={() => {
                  void install();
                }}
                className="flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Instalar
              </button>
            )}
            {(hud.missionStage === MissionStageId.Complete ||
              hud.missionStage === MissionStageId.Survive) && (
              <button
                type="button"
                onClick={() => engineRef.current?.restartMission()}
                className="flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reiniciar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM AREA: Dialogue Strip + Touch Controls + Compact Collapsible Action Dock */}
      <div className="flex flex-col items-center gap-2 px-3 pb-3 sm:pb-4">
        {/* Expressive PT-BR Dialogue Line (non-blocking) */}
        {hud.dialogue && (
          <div className="pointer-events-none max-w-xl w-full rounded-xl bg-[rgba(15,20,34,0.92)] border border-white/20 px-4 py-2.5 shadow-xl">
            <div className="flex items-center gap-2 text-[11px] font-bold tracking-wide">
              <span
                className={
                  hud.dialogue.character === CharacterId.SpiderMan
                    ? 'text-red-400'
                    : 'text-amber-300'
                }
              >
                {hud.dialogue.speaker}
              </span>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm font-medium text-white leading-snug">
              {hud.dialogue.text}
            </p>
          </div>
        )}

        {/* Collapsible Bottom Control Dock */}
        <div className="pointer-events-auto flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="flex items-center gap-1 rounded-t-lg bg-[rgba(16,22,36,0.88)] border border-b-0 border-white/15 px-3 py-1 text-[11px] font-semibold text-white/80 hover:text-white cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            {dockOpen ? 'Ocultar barra' : 'Mostrar poderes'}
          </button>

          {dockOpen && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-[rgba(16,22,36,0.9)] border border-white/15 px-2.5 py-2 shadow-xl max-w-[96vw]">
              {isSpider ? (
                <>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerSwingOrStaffSwing()}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      hud.isSwinging
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-white/15 text-white hover:bg-sky-400 hover:text-slate-950'
                    }`}
                  >
                    Teia (E)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.fireWebShot()}
                    className="rounded-lg bg-red-600/90 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Jato de Teia (F)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerAttack()}
                    className="flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    Ataque (J)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerDodge()}
                    className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Esquiva (C)
                  </button>
                </>
              ) : (
                <>
                  {powerButtons.map((pb) => (
                    <button
                      key={pb.id}
                      type="button"
                      onClick={() => engineRef.current?.selectWukongPower(pb.id)}
                      className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${
                        hud.activePower === pb.id
                          ? `${pb.color} ring-2 ring-white`
                          : 'bg-white/12 text-white hover:bg-white/25'
                      }`}
                    >
                      <span className="font-mono-num opacity-75">{pb.key}</span>
                      {pb.label}
                    </button>
                  ))}
                  <div className="h-5 w-px bg-white/15 mx-0.5 hidden sm:block" />
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleFlight()}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      hud.isFlying ? 'bg-cyan-400 text-slate-950' : 'bg-white/15 text-white hover:bg-cyan-400/80 hover:text-slate-950'
                    }`}
                  >
                    <Wind className="h-3.5 w-3.5" />
                    Voar (V)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleCloud()}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      hud.isOnCloud ? 'bg-amber-300 text-slate-950' : 'bg-white/15 text-white hover:bg-amber-300/80 hover:text-slate-950'
                    }`}
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    Nuvem (N)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.cycleEmotionDemo()}
                    className="flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-white/25 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Humor (G)
                  </button>
                </>
              )}
            </div>
          )}

          {!hud.isTouchLikely && (
            <div className="mt-1 hidden sm:block text-[11px] font-medium text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              {hud.controlsHint}
            </div>
          )}
        </div>
      </div>

      {/* MOBILE / ANDROID FLOATING JOYSTICK & ACTION BUTTONS (30% opacity idle) */}
      {hud.isTouchLikely && (
        <>
          {/* Left Floating Joystick Touch Zone */}
          <div
            onPointerDown={onJoyStart}
            onPointerMove={onJoyMove}
            onPointerUp={onJoyEnd}
            onPointerCancel={onJoyEnd}
            className="pointer-events-auto fixed bottom-16 left-0 h-[52vh] w-[46vw] touch-none"
          >
            {/* Resting subtle hint ring when finger lifted */}
            {!joyActive && (
              <div className="pointer-events-none absolute bottom-10 left-6 flex h-28 w-28 items-center justify-center rounded-full border-2 border-white bg-[rgba(16,22,36,0.65)] opacity-30 transition-opacity duration-150">
                <div className="h-12 w-12 rounded-full border border-white/80 bg-white/75" />
              </div>
            )}

            {/* Dynamic floating joystick spawned directly under thumb */}
            {joyActive && joyOrigin && (
              <div
                className="pointer-events-none absolute flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[rgba(16,22,36,0.65)] opacity-60"
                style={{ left: `${joyOrigin.x}px`, top: `${joyOrigin.y}px` }}
              >
                <div
                  className="h-12 w-12 rounded-full border border-white bg-white/85 shadow-md"
                  style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
                />
              </div>
            )}
          </div>

          {/* Right Floating Action Buttons (30% opacity resting, brightens on touch) */}
          <div className="pointer-events-auto fixed bottom-24 right-4 grid grid-cols-2 gap-3 touch-none">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerSwingOrStaffSwing();
              }}
              className="flex h-15 w-15 flex-col items-center justify-center rounded-full border-2 border-sky-200 bg-sky-500 text-[10px] font-bold text-white opacity-30 shadow-lg transition-transform active:scale-95 active:opacity-80"
            >
              <Zap className="h-4 w-4" />
              {isSpider ? 'Teia' : 'Balanço'}
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerJump();
              }}
              className="flex h-15 w-15 flex-col items-center justify-center rounded-full border-2 border-amber-100 bg-amber-400 text-[10px] font-bold text-slate-950 opacity-30 shadow-lg transition-transform active:scale-95 active:opacity-80"
            >
              <ChevronUp className="h-5 w-5" />
              Saltar
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerSpecial();
              }}
              className="flex h-15 w-15 flex-col items-center justify-center rounded-full border-2 border-fuchsia-200 bg-fuchsia-500 text-[10px] font-bold text-white opacity-30 shadow-lg transition-transform active:scale-95 active:opacity-80"
            >
              <Flame className="h-4 w-4" />
              Poder
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerAttack();
              }}
              className="flex h-15 w-15 flex-col items-center justify-center rounded-full border-2 border-red-200 bg-red-600 text-[10px] font-bold text-white opacity-30 shadow-lg transition-transform active:scale-95 active:opacity-80"
            >
              <Swords className="h-4 w-4" />
              Atacar
            </button>
          </div>
        </>
      )}
    </div>
  );
};
