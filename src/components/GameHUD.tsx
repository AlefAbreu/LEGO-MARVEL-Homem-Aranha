import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cloud,
  Download,
  Flame,
  Gamepad2,
  Keyboard,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Wind,
  X,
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

type ControlStyle = 'keyboard' | 'joystick';

interface JoystickPrefs {
  style: ControlStyle;
  scale: number; // 0.7 - 1.4
  offsetX: number; // px from edge (0 - 96)
  offsetY: number; // px from bottom (0 - 120)
}

const PREFS_KEY = 'lego_spiderman_controls_v1';

const DEFAULT_PREFS: JoystickPrefs = {
  style: 'keyboard',
  scale: 1,
  offsetX: 16,
  offsetY: 36,
};

function loadInitialPrefs(isTouchLikely: boolean): JoystickPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<JoystickPrefs>;
      return {
        style: parsed.style === 'joystick' || parsed.style === 'keyboard'
          ? parsed.style
          : isTouchLikely
          ? 'joystick'
          : 'keyboard',
        scale: typeof parsed.scale === 'number' ? Math.max(0.7, Math.min(1.4, parsed.scale)) : 1,
        offsetX: typeof parsed.offsetX === 'number' ? Math.max(0, Math.min(96, parsed.offsetX)) : 16,
        offsetY: typeof parsed.offsetY === 'number' ? Math.max(0, Math.min(120, parsed.offsetY)) : 36,
      };
    }
  } catch {
    // Ignore storage issues
  }
  return {
    ...DEFAULT_PREFS,
    style: isTouchLikely ? 'joystick' : 'keyboard',
  };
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

const WUKONG_POWER_CYCLE: { id: WukongPower; key: string; label: string; color: string }[] = [
  { id: WukongPower.MagicBullets, key: '1', label: 'Rajada', color: 'bg-amber-500/90 text-slate-950' },
  { id: WukongPower.ThrowStaff, key: '2', label: 'Bastão', color: 'bg-red-500/90 text-white' },
  { id: WukongPower.WhipExtend, key: '3', label: 'Alongar', color: 'bg-orange-500/90 text-slate-950' },
  { id: WukongPower.StaffLaser, key: '4', label: 'Laser', color: 'bg-fuchsia-500/90 text-white' },
  { id: WukongPower.PinkLightning, key: '5', label: 'Raios', color: 'bg-pink-500/90 text-white' },
  { id: WukongPower.Potion, key: '6', label: 'Poção', color: 'bg-emerald-500/90 text-slate-950' },
];

export const GameHUD: React.FC<GameHUDProps> = ({ hud, engineRef }) => {
  const [dockOpen, setDockOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [prefs, setPrefs] = useState<JoystickPrefs>(() => loadInitialPrefs(hud.isTouchLikely));
  const touchInitialized = useRef(false);
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const joystickCenter = useRef<{ x: number; y: number } | null>(null);
  const [joyOrigin, setJoyOrigin] = useState<{ x: number; y: number } | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  // If engine detects touch after initial mount and no saved preference exists, switch default to joystick
  useEffect(() => {
    if (touchInitialized.current || !hud.isTouchLikely) return;
    touchInitialized.current = true;
    try {
      if (!localStorage.getItem(PREFS_KEY)) {
        setPrefs((prev) => ({ ...prev, style: 'joystick' }));
      }
    } catch {
      // ignore
    }
  }, [hud.isTouchLikely]);

  // Persist prefs
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKey);
    };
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
  const isJoystickMode = prefs.style === 'joystick';
  const activeHp = isSpider ? hud.spiderHp : hud.wukongHp;
  const activeMaxHp = isSpider ? hud.spiderMaxHp : hud.wukongMaxHp;
  const hpPct = Math.max(0, Math.min(100, (activeHp / activeMaxHp) * 100));
  const enPct = Math.max(0, Math.min(100, (hud.wukongEnergy / hud.wukongMaxEnergy) * 100));

  const joyDiameter = Math.round(112 * prefs.scale);
  const knobDiameter = Math.round(48 * prefs.scale);
  const joyMaxRadius = Math.round(44 * prefs.scale);
  const btnDiameter = Math.round(58 * prefs.scale);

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
    const dx = cx - joystickCenter.current.x;
    const dy = cy - joystickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(joyMaxRadius, dist);
    const ang = Math.atan2(dy, dx);
    const ox = Math.cos(ang) * clamped;
    const oy = Math.sin(ang) * clamped;
    setKnobOffset({ x: ox, y: oy });
    engineRef.current?.setVirtualInput({
      moveX: ox / joyMaxRadius,
      moveZ: -oy / joyMaxRadius,
    });
  };

  const cycleWukongPower = () => {
    const idx = WUKONG_POWER_CYCLE.findIndex((p) => p.id === hud.activePower);
    const next = WUKONG_POWER_CYCLE[(idx + 1) % WUKONG_POWER_CYCLE.length];
    engineRef.current?.selectWukongPower(next.id);
  };

  const currentPowerLabel =
    WUKONG_POWER_CYCLE.find((p) => p.id === hud.activePower)?.label ?? 'Poder';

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

      {/* TOP ROW: Minimal Hero Stats (Left) + Mission Objective & Menu Button (Right) */}
      <div className="flex items-start justify-between gap-3 p-3 sm:p-4">
        {/* Top-Left Hero Panel */}
        <div className="pointer-events-auto flex flex-col gap-1.5 rounded-xl bg-[rgba(16,22,36,0.88)] border border-white/15 px-3.5 py-2.5 shadow-lg min-w-[200px] sm:min-w-[235px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm sm:text-base font-extrabold tracking-tight text-white whitespace-nowrap">
              {isSpider ? 'Homem-Aranha' : 'Príncipe Macaco'}
            </span>
            <span className="font-mono-num text-xs font-bold text-amber-300 whitespace-nowrap">
              {hud.studs} peças
            </span>
          </div>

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

        {/* Top-Right Compact Mission Tracker + Action Strip */}
        <div className="pointer-events-auto flex flex-col items-end gap-2 max-w-[240px] sm:max-w-[310px]">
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
                {hud.missionProgressText}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                menuOpen
                  ? 'bg-amber-400 border-amber-200 text-slate-950'
                  : 'bg-[rgba(22,30,48,0.92)] border-white/25 text-white hover:bg-white/20'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Menu
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.switchCharacter()}
              className="flex items-center gap-1.5 rounded-lg bg-[rgba(22,30,48,0.92)] border border-amber-400/50 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-400 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {isSpider ? 'Wukong' : 'Aranha'}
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

      {/* SHORT MENU OVERLAY: Character, Fullscreen, Control Style, Joystick Size/Position */}
      {menuOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/20 bg-[rgba(15,21,35,0.96)] p-4 sm:p-5 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-extrabold tracking-tight">
                Menu Rápido
              </h2>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Fechar menu"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white/80 hover:bg-white/20 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-4">
              {/* 1. Seleção de Personagens */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-white/75">Personagem</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.selectCharacter(CharacterId.SpiderMan)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isSpider
                        ? 'border-red-400 bg-red-600/90 text-white'
                        : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/15'
                    }`}
                  >
                    <div className="font-display text-sm font-bold">Homem-Aranha</div>
                    <div className="text-[11px] opacity-85">Teias e acrobacias</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.selectCharacter(CharacterId.Wukong)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      !isSpider
                        ? 'border-amber-300 bg-amber-500/90 text-slate-950'
                        : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/15'
                    }`}
                  >
                    <div className="font-display text-sm font-bold">Príncipe Macaco</div>
                    <div className="text-[11px] opacity-85">Bastão e poderes</div>
                  </button>
                </div>
              </div>

              {/* 2. Tela Cheia */}
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-semibold text-white">Tela cheia</div>
                  <div className="text-[11px] text-white/65">Modo horizontal no Android</div>
                </div>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    isFullscreen
                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                      : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" />
                      Ativa (Sair)
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5" />
                      Ativar
                    </>
                  )}
                </button>
              </div>

              {/* 3. Estilo de Controle */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-white/75">Estilo de controle</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPrefs((p) => ({ ...p, style: 'keyboard' }))}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      prefs.style === 'keyboard'
                        ? 'border-sky-300 bg-sky-500 text-slate-950'
                        : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/15'
                    }`}
                  >
                    <Keyboard className="h-4 w-4" />
                    Teclado
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrefs((p) => ({ ...p, style: 'joystick' }))}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      prefs.style === 'joystick'
                        ? 'border-amber-300 bg-amber-400 text-slate-950'
                        : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/15'
                    }`}
                  >
                    <Gamepad2 className="h-4 w-4" />
                    Joystick
                  </button>
                </div>
                {isJoystickMode && (
                  <p className="text-[11px] text-amber-200/85">
                    Barra de poderes do teclado ocultada para liberar a tela.
                  </p>
                )}
              </div>

              {/* 4. Ajuste de Tamanho e Posição do Joystick */}
              {isJoystickMode && (
                <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">Ajustes do joystick</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPrefs((p) => ({
                          ...p,
                          scale: DEFAULT_PREFS.scale,
                          offsetX: DEFAULT_PREFS.offsetX,
                          offsetY: DEFAULT_PREFS.offsetY,
                        }))
                      }
                      className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      Restaurar padrão
                    </button>
                  </div>

                  <label className="flex flex-col gap-1 text-xs">
                    <div className="flex justify-between text-white/80">
                      <span>Tamanho</span>
                      <span className="font-mono-num font-bold">{Math.round(prefs.scale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={1.4}
                      step={0.05}
                      value={prefs.scale}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, scale: parseFloat(e.target.value) }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <div className="flex justify-between text-white/80">
                      <span>Distância lateral</span>
                      <span className="font-mono-num font-bold">{prefs.offsetX}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={96}
                      step={2}
                      value={prefs.offsetX}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, offsetX: parseInt(e.target.value, 10) }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <div className="flex justify-between text-white/80">
                      <span>Altura da base</span>
                      <span className="font-mono-num font-bold">{prefs.offsetY}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={120}
                      step={2}
                      value={prefs.offsetY}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, offsetY: parseInt(e.target.value, 10) }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </label>
                </div>
              )}

              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer"
              >
                Voltar ao jogo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM AREA: Dialogue Strip + Keyboard Power Bar (hidden automatically in Joystick mode) */}
      <div className="flex flex-col items-center gap-2 px-3 pb-3 sm:pb-4">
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

        {/* Keyboard Power Dock — hidden when Joystick style is selected */}
        {!isJoystickMode && (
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
                    {WUKONG_POWER_CYCLE.map((pb) => (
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

            <div className="mt-1 hidden sm:block text-[11px] font-medium text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              {hud.controlsHint}
            </div>
          </div>
        )}
      </div>

      {/* FLOATING JOYSTICK & ACTION BUTTONS (active whenever Joystick control style is selected) */}
      {isJoystickMode && (
        <>
          {/* Left Floating Joystick Touch Zone */}
          <div
            onPointerDown={onJoyStart}
            onPointerMove={onJoyMove}
            onPointerUp={onJoyEnd}
            onPointerCancel={onJoyEnd}
            className="pointer-events-auto fixed bottom-0 left-0 h-[55vh] w-[46vw] touch-none"
          >
            {/* Resting hint ring positioned by user preferences */}
            {!joyActive && (
              <div
                className="pointer-events-none absolute flex items-center justify-center rounded-full border-2 border-white bg-[rgba(16,22,36,0.65)] opacity-30"
                style={{
                  width: `${joyDiameter}px`,
                  height: `${joyDiameter}px`,
                  left: `${prefs.offsetX}px`,
                  bottom: `${prefs.offsetY}px`,
                }}
              >
                <div
                  className="rounded-full border border-white/80 bg-white/75"
                  style={{ width: `${knobDiameter}px`, height: `${knobDiameter}px` }}
                />
              </div>
            )}

            {/* Dynamic floating joystick spawned directly under thumb */}
            {joyActive && joyOrigin && (
              <div
                className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[rgba(16,22,36,0.65)] opacity-60"
                style={{
                  width: `${joyDiameter}px`,
                  height: `${joyDiameter}px`,
                  left: `${joyOrigin.x}px`,
                  top: `${joyOrigin.y}px`,
                }}
              >
                <div
                  className="rounded-full border border-white bg-white/85 shadow-md"
                  style={{
                    width: `${knobDiameter}px`,
                    height: `${knobDiameter}px`,
                    transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                  }}
                />
              </div>
            )}
          </div>

          {/* Right Floating Action Cluster (scales & positions from user preferences, 30% idle opacity) */}
          <div
            className="pointer-events-auto fixed flex flex-col items-end gap-2 touch-none"
            style={{
              right: `${prefs.offsetX}px`,
              bottom: `${prefs.offsetY}px`,
            }}
          >
            {/* Compact Wukong quick-power pills when keyboard bar is hidden */}
            {!isSpider && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.toggleFlight();
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-200 bg-cyan-500 text-slate-950 opacity-30 active:opacity-85 active:scale-95"
                  title="Voar"
                >
                  <Wind className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.toggleCloud();
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-100 bg-amber-400 text-slate-950 opacity-30 active:opacity-85 active:scale-95"
                  title="Nuvem Voadora"
                >
                  <Cloud className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    cycleWukongPower();
                  }}
                  className="rounded-full border border-white bg-[rgba(16,22,36,0.85)] px-2.5 h-9 text-[10px] font-bold text-amber-200 opacity-30 active:opacity-85 active:scale-95 whitespace-nowrap"
                >
                  {currentPowerLabel}
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.triggerSwingOrStaffSwing();
                }}
                style={{ width: `${btnDiameter}px`, height: `${btnDiameter}px` }}
                className="flex flex-col items-center justify-center rounded-full border-2 border-sky-200 bg-sky-500 text-[10px] font-bold text-white opacity-30 shadow-lg transition-transform active:scale-95 active:opacity-80"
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
                style={{ width: `${btnDiameter}px`, height: `${btnDiameter}px` }}
                className="flex flex-col items-center justify-center rounded-full border-2 border-amber-100 bg-amber-400 text-[10px] font-bold text-slate-950 opacity-30 shadow-lg transition-transform active:scale-95 active:opacity-80"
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
                style={{ width: `${btnDiameter}px`, height: `${btnDiameter}px` }}
                className="flex flex-col items-center justify-center rounded-full border-2 border-fuchsia-200 bg-fuchsia-500 text-[10px] font-bold text-white opacity-30 shadow-lg transition-transform active:scale-95 active:opacity-80"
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
                style={{ width: `${btnDiameter}px`, height: `${btnDiameter}px` }}
                className="flex flex-col items-center justify-center rounded-full border-2 border-red-200 bg-red-600 text-[10px] font-bold text-white opacity-30 shadow-lg transition-transform active:scale-95 active:opacity-80"
              >
                <Swords className="h-4 w-4" />
                Atacar
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
