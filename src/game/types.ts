export enum CharacterId {
  SpiderMan = 'spiderman',
  Wukong = 'wukong',
}

export enum EmotionState {
  Feliz = 'feliz',
  Neutro = 'neutro',
  Triste = 'triste',
  Focado = 'focado',
  Irritado = 'irritado',
}

export enum StaffMode {
  Normal = 'normal',
  Happy = 'happy',
  Sad = 'sad',
  Liquid = 'liquid',
  Whip = 'whip',
  Extend = 'extend',
  Thrown = 'thrown',
  Returning = 'returning',
  Swing = 'swing',
  Laser = 'laser',
}

export enum WukongPower {
  MagicBullets = 'bullets',
  ThrowStaff = 'throw',
  WhipExtend = 'whip',
  StaffLaser = 'laser',
  PinkLightning = 'pink',
  Potion = 'potion',
}

export enum MissionStageId {
  Explore = 'explore',
  LearnWeb = 'learn_web',
  MeetWukong = 'meet_wukong',
  SwitchHero = 'switch_hero',
  TestPowers = 'test_powers',
  DefeatEnemies = 'defeat_enemies',
  ReachPlatform = 'reach_platform',
  TestFlight = 'test_flight',
  FinishPlaza = 'finish_plaza',
  Survive = 'survive',
  Complete = 'complete',
}

export interface DialogueLine {
  speaker: 'Homem-Aranha' | 'Príncipe Macaco' | 'Narrador';
  character: CharacterId | 'narrator';
  text: string;
  emotion?: EmotionState;
}

export interface HudSnapshot {
  activeCharacter: CharacterId;
  spiderHp: number;
  spiderMaxHp: number;
  wukongHp: number;
  wukongMaxHp: number;
  wukongEnergy: number;
  wukongMaxEnergy: number;
  wukongImmortality: number;
  wukongEmotion: EmotionState;
  staffMode: StaffMode;
  activePower: WukongPower;
  isFlying: boolean;
  isOnCloud: boolean;
  isSwinging: boolean;
  isClimbing: boolean;
  potionBuffTimer: number;
  comboCount: number;
  studs: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  missionStage: MissionStageId;
  missionIndex: number;
  missionTotal: number;
  missionTitle: string;
  missionObjective: string;
  missionProgressText: string;
  surviveKills: number;
  surviveTime: number;
  dialogue: DialogueLine | null;
  qualityTier: 'alta' | 'media' | 'leve';
  targetMarkerScreen: { x: number; y: number; visible: boolean; distance: number } | null;
  immortalityFlash: number;
  controlsHint: string;
  isTouchLikely: boolean;
  fps: number;
}

export interface VirtualInputState {
  moveX: number;
  moveZ: number;
  jump: boolean;
  sprint: boolean;
  flyUp: boolean;
  flyDown: boolean;
}
