import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createTextureLibrary, TextureLibrary } from './textures';
import { createLegoCityWorld, WorldData, WORLD_SPOTS } from './world';
import {
  createEnemyRig,
  createSpiderManRig,
  createWukongRig,
  CharacterRig,
  EnemyRig,
  WukongRig,
} from './characters';
import {
  CharacterId,
  DialogueLine,
  EmotionState,
  HudSnapshot,
  MissionStageId,
  StaffMode,
  VirtualInputState,
  WukongPower,
} from './types';

interface ActorState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  grounded: boolean;
  hp: number;
  maxHp: number;
  jumpsLeft: number;
  flipTimer: number;
  attackTimer: number;
  comboStep: number;
  comboResetTimer: number;
  dodgeTimer: number;
  hurtTimer: number;
  climbNormal: THREE.Vector3;
  isClimbing: boolean;
  animTime: number;
  landSquash: number;
}

interface EnemyEntity {
  id: number;
  rig: EnemyRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  stunTimer: number;
  hurtTimer: number;
  attackCooldown: number;
  dead: boolean;
  patrolOrigin: THREE.Vector3;
  phase: number;
}

interface Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  kind: 'web' | 'magic' | 'pink';
  targetEnemy?: EnemyEntity | null;
}

interface Particle {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  isStud?: boolean;
  collected?: boolean;
}

interface LightningBolt {
  line: THREE.Line;
  life: number;
}

const MISSION_ORDER: MissionStageId[] = [
  MissionStageId.Explore,
  MissionStageId.LearnWeb,
  MissionStageId.MeetWukong,
  MissionStageId.SwitchHero,
  MissionStageId.TestPowers,
  MissionStageId.DefeatEnemies,
  MissionStageId.ReachPlatform,
  MissionStageId.TestFlight,
  MissionStageId.FinishPlaza,
  MissionStageId.Survive,
  MissionStageId.Complete,
];

const MISSION_META: Record<MissionStageId, { title: string; objective: string }> = {
  [MissionStageId.Explore]: {
    title: 'Um Dia Diferente em Nova York',
    objective: 'Explore a avenida com o Homem-Aranha (mover, correr e saltar).',
  },
  [MissionStageId.LearnWeb]: {
    title: 'Um Dia Diferente em Nova York',
    objective: 'Lance teias e balance entre os prédios (E ou botão Teia).',
  },
  [MissionStageId.MeetWukong]: {
    title: 'Um Dia Diferente em Nova York',
    objective: 'Siga o sinal dourado e encontre o Príncipe Macaco na Praça Central.',
  },
  [MissionStageId.SwitchHero]: {
    title: 'Um Dia Diferente em Nova York',
    objective: 'Alterne para o Príncipe Macaco Sun Wukong (Tab / Q ou Trocar).',
  },
  [MissionStageId.TestPowers]: {
    title: 'Um Dia Diferente em Nova York',
    objective: 'Teste os poderes mágicos do Wukong (1–6, G humor ou Nuvem).',
  },
  [MissionStageId.DefeatEnemies]: {
    title: 'Um Dia Diferente em Nova York',
    objective: 'Derrote os Capangas da Neblina na praça aberta.',
  },
  [MissionStageId.ReachPlatform]: {
    title: 'Um Dia Diferente em Nova York',
    objective: 'Use o bastão mágico (Alongar 3 / Balançar E / Escalar) até a Torre Elevada.',
  },
  [MissionStageId.TestFlight]: {
    title: 'Um Dia Diferente em Nova York',
    objective: 'Experimente o Voo Livre (V) e a Nuvem Voadora (N).',
  },
  [MissionStageId.FinishPlaza]: {
    title: 'Um Dia Diferente em Nova York',
    objective: 'Vá até o Parque Central Aberto para concluir o tutorial.',
  },
  [MissionStageId.Survive]: {
    title: 'Sobrevivência em Nova York',
    objective: 'Enfrente ondas infinitas de inimigos (máx. 5 simultâneos).',
  },
  [MissionStageId.Complete]: {
    title: 'Missão Concluída!',
    objective: 'Explore Nova York livremente ou reinicie o teste.',
  },
};

export class LegoGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: TextureLibrary;
  private world: WorldData;
  private spiderRig: CharacterRig;
  private wukongRig: WukongRig;
  private sunLight: THREE.DirectionalLight;

  private webLine: THREE.Line;
  private webAnchor = new THREE.Vector3();
  private isSwinging = false;
  private swingRopeLen = 14;

  private activeChar: CharacterId = CharacterId.SpiderMan;
  private spiderState: ActorState;
  private wukongState: ActorState;

  private wukongEnergy = 100;
  private readonly wukongMaxEnergy = 100;
  private wukongImmortality = 5;
  private wukongEmotion: EmotionState = EmotionState.Feliz;
  private staffMode: StaffMode = StaffMode.Normal;
  private staffModeTimer = 0;
  private activePower: WukongPower = WukongPower.MagicBullets;
  private isFlying = false;
  private isOnCloud = false;
  private triedFly = false;
  private triedCloud = false;
  private triedPowerCount = 0;
  private movedDistance = 0;
  private didWebSwing = false;
  private potionBuffTimer = 0;
  private potionToggleExplosion = false;
  private immortalityFlash = 0;
  private laserActiveTimer = 0;
  private staffThrowPos = new THREE.Vector3();
  private staffThrowVel = new THREE.Vector3();
  private staffThrowTimer = 0;

  private studs = 0;
  private comboCount = 0;
  private comboDisplayTimer = 0;
  private missionStage: MissionStageId = MissionStageId.Explore;
  private dialogueQueue: { line: DialogueLine; duration: number }[] = [];
  private activeDialogue: DialogueLine | null = null;
  private dialogueTimer = 0;

  private enemies: EnemyEntity[] = [];
  private nextEnemyId = 1;
  private readonly maxSurviveEnemies = 5;
  private surviveSpawnTimer = 0;
  private surviveKills = 0;
  private surviveTime = 0;
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private bolts: LightningBolt[] = [];

  private keys = new Set<string>();
  private virtualInput: VirtualInputState = {
    moveX: 0,
    moveZ: 0,
    jump: false,
    sprint: false,
    flyUp: false,
    flyDown: false,
  };

  private camYaw = Math.PI; // looking down -Z avenue initially
  private camPitch = 0.34;
  private camPos = new THREE.Vector3(0, 6.2, 46);
  private camLook = new THREE.Vector3(0, 2.2, 32);
  private camShake = 0;
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private hudThrottle = 0;
  private fpsEma = 60;
  private qualityTier: 'alta' | 'media' | 'leve' = 'alta';
  private isTouchLikely = false;
  private keyDownHandler: (e: KeyboardEvent) => void;
  private keyUpHandler: (e: KeyboardEvent) => void;
  private resizeHandler: () => void;
  private pointerDownHandler: (e: PointerEvent) => void;
  private pointerMoveHandler: (e: PointerEvent) => void;
  private pointerUpHandler: () => void;
  private contextLostHandler: (e: Event) => void;

  // Reusable shared particle geometries & math vectors
  private brickGeo = new THREE.BoxGeometry(0.32, 0.22, 0.44);
  private studGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.1, 10);
  private projGeo = new THREE.SphereGeometry(0.24, 8, 8);
  private puffGeo = new THREE.SphereGeometry(0.28, 7, 7);
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _v3 = new THREE.Vector3();
  private _fwd = new THREE.Vector3();
  private _rgt = new THREE.Vector3();
  private _projScreen = new THREE.Vector3();

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isTouchLikely = window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

    // Detect software WebGL strictly by renderer string
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.qualityTier = this.isSoftwareGl ? 'leve' : this.isTouchLikely ? 'media' : 'alta';

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const basePr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.isTouchLikely ? 1.5 : 2);
    this.renderer.setPixelRatio(basePr);
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & vibrant sunlit golden-afternoon NY sky
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88c4f4);
    this.scene.fog = new THREE.FogExp2(0x9bcff5, 0.0052);

    // Procedural Studio Environment reflections (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Sky Dome gradient (sunny golden NYC afternoon)
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d')!;
    const sgrad = sctx.createLinearGradient(0, 0, 0, 256);
    sgrad.addColorStop(0.0, '#2b6cb0');
    sgrad.addColorStop(0.45, '#72b5e8');
    sgrad.addColorStop(0.75, '#c7e2f5');
    sgrad.addColorStop(1.0, '#ffe3b3');
    sctx.fillStyle = sgrad;
    sctx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(260, 16, 12),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(skyDome);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      360
    );

    // Warm / Cool Balanced 3-Point Lighting Rig
    const hemi = new THREE.HemisphereLight(0xbce0ff, 0x7c6f5f, 0.85);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.sunLight.position.set(36, 58, 32);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(this.isTouchLikely ? 1024 : 2048, this.isTouchLikely ? 1024 : 2048);
    const sd = 44;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 160;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x9bd2ff, 0.65);
    rimLight.position.set(-40, 28, -45);
    this.scene.add(rimLight);

    // Procedural textures & City
    this.textures = createTextureLibrary(this.renderer.capabilities.getMaxAnisotropy());
    this.world = createLegoCityWorld(this.textures);
    this.scene.add(this.world.group);

    // Heroes
    this.spiderRig = createSpiderManRig(this.textures);
    this.wukongRig = createWukongRig(this.textures);
    this.scene.add(this.spiderRig.root);
    this.scene.add(this.wukongRig.root);
    // Staff lives in world space for seamless thrown/boomerang/extending deformation
    this.scene.add(this.wukongRig.staffGroup);

    this.spiderState = this.makeActorState(WORLD_SPOTS.spiderStart, Math.PI);
    this.wukongState = this.makeActorState(WORLD_SPOTS.wukongMeet, 0);

    // Web strand visual
    const webGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.webLine = new THREE.Line(
      webGeo,
      new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 2 })
    );
    this.webLine.visible = false;
    this.scene.add(this.webLine);

    // Spawn LEGO syndicate enemies in the central combat plaza
    this.spawnEnemies();

    // Intro humorous PT-BR banter
    this.queueDialogue([
      {
        line: {
          speaker: 'Homem-Aranha',
          character: CharacterId.SpiderMan,
          text: 'Mais um dia tranquilo em Nova York... espera, por que tem peças mágicas brilhando ali na frente?',
        },
        duration: 5.5,
      },
      {
        line: {
          speaker: 'Homem-Aranha',
          character: CharacterId.SpiderMan,
          text: 'Hora de testar as teias! Aperte E para balançar pelos prédios.',
        },
        duration: 4.5,
      },
    ]);

    // Pre-warm shaders once on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.keyDownHandler = (e) => this.handleKeyDown(e);
    this.keyUpHandler = (e) => this.keys.delete(e.code);
    this.resizeHandler = () => this.handleResize();
    this.pointerDownHandler = (e) => this.handlePointerDown(e);
    this.pointerMoveHandler = (e) => this.handlePointerMove(e);
    this.pointerUpHandler = () => { this.isDraggingCam = false; };
    this.contextLostHandler = (e) => { e.preventDefault(); };

    window.addEventListener('keydown', this.keyDownHandler, { passive: false });
    window.addEventListener('keyup', this.keyUpHandler);
    window.addEventListener('resize', this.resizeHandler);
    this.renderer.domElement.addEventListener('pointerdown', this.pointerDownHandler);
    window.addEventListener('pointermove', this.pointerMoveHandler);
    window.addEventListener('pointerup', this.pointerUpHandler);
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler);

    this.pushHud();
    this.scheduleNextTick();
  }

  private makeActorState(pos: THREE.Vector3, yaw: number): ActorState {
    return {
      pos: pos.clone(),
      vel: new THREE.Vector3(),
      yaw,
      grounded: true,
      hp: 100,
      maxHp: 100,
      jumpsLeft: 2,
      flipTimer: 0,
      attackTimer: 0,
      comboStep: 0,
      comboResetTimer: 0,
      dodgeTimer: 0,
      hurtTimer: 0,
      climbNormal: new THREE.Vector3(),
      isClimbing: false,
      animTime: 0,
      landSquash: 0,
    };
  }

  private spawnEnemies() {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
      e.rig.dispose();
    }
    this.enemies = [];

    const coords: [number, number][] = [
      [-6.5, -14],
      [6.5, -14],
      [0, -21],
      [-5.5, -24],
      [6.0, -22],
    ];
    coords.forEach(([ex, ez], idx) => {
      const rig = createEnemyRig(this.textures);
      const pos = new THREE.Vector3(ex, 0.25, ez);
      rig.root.position.copy(pos);
      this.scene.add(rig.root);
      this.enemies.push({
        id: this.nextEnemyId++,
        rig,
        pos,
        vel: new THREE.Vector3(),
        yaw: 0,
        hp: 100,
        maxHp: 100,
        stunTimer: 0,
        hurtTimer: 0,
        attackCooldown: 1.0 + idx * 0.35,
        dead: false,
        patrolOrigin: pos.clone(),
        phase: idx * 1.3,
      });
    });
  }

  private spawnSingleEnemyNearPlayer() {
    const p = this.activeState.pos;
    const angle = Math.random() * Math.PI * 2;
    const dist = 13 + Math.random() * 8;
    const ex = THREE.MathUtils.clamp(p.x + Math.cos(angle) * dist, -48, 48);
    const ez = THREE.MathUtils.clamp(p.z + Math.sin(angle) * dist, -88, 44);
    const gy = this.world.getGroundHeight(ex, ez, 0.5);
    const pos = new THREE.Vector3(ex, gy, ez);

    const rig = createEnemyRig(this.textures);
    rig.root.position.copy(pos);
    this.scene.add(rig.root);
    this.spawnBurst(pos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x9ef01a, 6);

    const id = this.nextEnemyId++;
    this.enemies.push({
      id,
      rig,
      pos,
      vel: new THREE.Vector3(),
      yaw: 0,
      hp: 100,
      maxHp: 100,
      stunTimer: 0,
      hurtTimer: 0,
      attackCooldown: 0.9 + Math.random() * 0.6,
      dead: false,
      patrolOrigin: pos.clone(),
      phase: id * 1.1,
    });
  }

  // --- Public UI / Touch Control API ---
  public setVirtualInput(partial: Partial<VirtualInputState>) {
    Object.assign(this.virtualInput, partial);
  }

  public triggerJump() {
    const s = this.activeState;
    if (this.activeChar === CharacterId.Wukong && this.isFlying) {
      s.vel.y = 11;
      return;
    }
    if (this.isSwinging) {
      this.releaseSwing(true);
      return;
    }
    if (s.isClimbing) {
      s.isClimbing = false;
      s.vel.y = 13.5;
      s.vel.x += s.climbNormal.x * 7;
      s.vel.z += s.climbNormal.z * 7;
      s.flipTimer = 0.55;
      return;
    }
    if (s.grounded || s.jumpsLeft > 0) {
      const isDouble = !s.grounded;
      s.grounded = false;
      s.vel.y = isDouble ? 13.2 : 12.2;
      s.jumpsLeft = Math.max(0, s.jumpsLeft - 1);
      if (isDouble) {
        s.flipTimer = 0.58;
        this.spawnBurst(s.pos, this.activeChar === CharacterId.SpiderMan ? 0xedf2f4 : 0xffd166, 6);
      }
    }
  }

  public triggerAttack() {
    const s = this.activeState;
    if (s.attackTimer > 0.08) return;
    s.comboStep = (s.comboStep % 3) + 1;
    s.comboResetTimer = 1.1;
    s.attackTimer = 0.32;

    // Slight heroic forward lunge
    this._fwd.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    s.vel.addScaledVector(this._fwd, 5.5);

    const dmgBoost = this.activeChar === CharacterId.Wukong && this.potionBuffTimer > 0 ? 1.8 : 1.0;
    const baseDmg = s.comboStep === 3 ? 34 : 20;
    const reach = this.activeChar === CharacterId.Wukong ? (s.comboStep === 3 ? 5.6 : 4.2) : 3.2;

    if (this.activeChar === CharacterId.Wukong && s.comboStep === 3) {
      this.setStaffMode(StaffMode.Whip, 0.45);
      this.wukongEmotion = EmotionState.Focado;
    }

    let hitSomething = false;
    // Hit enemies
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dist = s.pos.distanceTo(e.pos);
      if (dist <= reach) {
        this._v1.subVectors(e.pos, s.pos).normalize();
        const dot = this._v1.dot(this._fwd);
        if (dot > -0.2 || dist < 2.2) {
          this.damageEnemy(e, baseDmg * dmgBoost, this._v1.multiplyScalar(s.comboStep === 3 ? 12 : 6));
          hitSomething = true;
        }
      }
    }
    // Hit destructible LEGO props
    for (const d of this.world.destructibles) {
      if (d.destroyed) continue;
      if (s.pos.distanceTo(d.position) <= reach) {
        this.breakDestructible(d);
        hitSomething = true;
      }
    }
    if (hitSomething) {
      this.camShake = Math.max(this.camShake, s.comboStep === 3 ? 0.35 : 0.18);
    }
  }

  public triggerDodge() {
    const s = this.activeState;
    if (s.dodgeTimer > 0) return;
    s.dodgeTimer = 0.36;
    this._fwd.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    s.vel.x = this._fwd.x * 18;
    s.vel.z = this._fwd.z * 18;
    this.spawnBurst(s.pos, this.activeChar === CharacterId.SpiderMan ? 0x3b82f6 : 0xffd166, 6);
  }

  public triggerSwingOrStaffSwing() {
    if (this.isSwinging) {
      this.releaseSwing(true);
      return;
    }
    const s = this.activeState;
    this._fwd.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    const anchor = this.world.findBestSwingAnchor(s.pos, this._fwd, 40);
    if (!anchor) {
      // Friendly quick fallback web/staff zip boost forward & upward!
      s.grounded = false;
      s.vel.y = 11.5;
      s.vel.x += this._fwd.x * 15;
      s.vel.z += this._fwd.z * 15;
      s.flipTimer = 0.5;
      if (this.activeChar === CharacterId.Wukong) {
        this.setStaffMode(StaffMode.Extend, 0.55);
      }
      this.didWebSwing = true;
      this.spawnBurst(s.pos, this.activeChar === CharacterId.SpiderMan ? 0xffffff : 0xffd166, 8);
      return;
    }
    this.webAnchor.copy(anchor);
    this.isSwinging = true;
    s.grounded = false;
    s.isClimbing = false;
    this.swingRopeLen = Math.max(8, Math.min(26, s.pos.distanceTo(anchor) * 0.92));
    // Initial forward pendulum impulse
    const horizDist = Math.max(1, Math.hypot(anchor.x - s.pos.x, anchor.z - s.pos.z));
    s.vel.x += ((anchor.x - s.pos.x) / horizDist) * 7 + this._fwd.x * 10;
    s.vel.z += ((anchor.z - s.pos.z) / horizDist) * 7 + this._fwd.z * 10;
    if (s.vel.y < 3) s.vel.y = 6.5;

    if (this.activeChar === CharacterId.SpiderMan) {
      this.didWebSwing = true;
    } else {
      this.setStaffMode(StaffMode.Swing, 99);
      this.wukongEmotion = EmotionState.Feliz;
      this.recordPowerTested();
    }
  }

  private releaseSwing(withBoost: boolean) {
    if (!this.isSwinging) return;
    this.isSwinging = false;
    this.webLine.visible = false;
    const s = this.activeState;
    if (this.activeChar === CharacterId.Wukong && this.staffMode === StaffMode.Swing) {
      this.setStaffMode(StaffMode.Normal, 0);
    }
    if (withBoost) {
      s.vel.y = Math.max(s.vel.y + 5.5, 11.8);
      this._fwd.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
      s.vel.x += this._fwd.x * 8;
      s.vel.z += this._fwd.z * 8;
      s.flipTimer = 0.6;
    }
  }

  public triggerSpecial() {
    if (this.activeChar === CharacterId.SpiderMan) {
      this.fireWebShot();
    } else {
      this.useWukongPower(this.activePower);
    }
  }

  public fireWebShot() {
    const s = this.spiderState;
    this._fwd.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    const origin = s.pos.clone().add(new THREE.Vector3(this._fwd.x * 0.8, 1.4, this._fwd.z * 0.8));
    const target = this.findNearestEnemy(origin, 26);
    const dir = target ? target.pos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin).normalize() : this._fwd.clone();
    this.spawnProjectile(origin, dir.multiplyScalar(32), 'web', 18, target);
    s.attackTimer = 0.22;
    this.didWebSwing = true;
  }

  public switchCharacter() {
    this.selectCharacter(
      this.activeChar === CharacterId.SpiderMan ? CharacterId.Wukong : CharacterId.SpiderMan
    );
  }

  public selectCharacter(nextChar: CharacterId) {
    if (this.activeChar === nextChar) return;
    this.releaseSwing(false);
    this.activeChar = nextChar;

    const targetPos = this.activeChar === CharacterId.Wukong ? this.wukongState.pos : this.spiderState.pos;
    // Bring ally gently closer if too far apart
    const otherState = this.activeChar === CharacterId.Wukong ? this.spiderState : this.wukongState;
    if (targetPos.distanceTo(otherState.pos) > 22) {
      targetPos.copy(otherState.pos).add(new THREE.Vector3(2.2, 0, 1.5));
    }

    this.spawnBurst(targetPos, this.activeChar === CharacterId.Wukong ? 0xffd166 : 0xe63946, 14);
    this.camShake = 0.14;

    if (this.missionStage === MissionStageId.SwitchHero && this.activeChar === CharacterId.Wukong) {
      this.advanceMission(MissionStageId.TestPowers);
    }
    this.pushHud();
  }

  public selectWukongPower(power: WukongPower) {
    this.activePower = power;
    if (this.activeChar === CharacterId.Wukong) {
      this.useWukongPower(power);
    }
    this.pushHud();
  }

  public useWukongPower(power: WukongPower) {
    this.activePower = power;
    const s = this.wukongState;
    this._fwd.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    const dmgBoost = this.potionBuffTimer > 0 ? 1.8 : 1.0;

    if (power === WukongPower.MagicBullets) {
      if (this.wukongEnergy < 8) { this.setEmotion(EmotionState.Triste); return; }
      this.wukongEnergy -= 8;
      this.wukongEmotion = EmotionState.Focado;
      const target = this.findNearestEnemy(s.pos, 28);
      for (const side of [-0.45, 0.45]) {
        const rx = Math.cos(s.yaw) * side;
        const rz = -Math.sin(s.yaw) * side;
        const origin = new THREE.Vector3(s.pos.x + rx + this._fwd.x * 0.6, s.pos.y + 1.4, s.pos.z + rz + this._fwd.z * 0.6);
        const dir = target
          ? target.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(origin).normalize()
          : this._fwd.clone().add(new THREE.Vector3(side * 0.08, 0, 0)).normalize();
        this.spawnProjectile(origin, dir.multiplyScalar(34), 'magic', 16 * dmgBoost, target);
      }
      s.attackTimer = 0.2;
      this.recordPowerTested();
    } else if (power === WukongPower.ThrowStaff) {
      if (this.staffMode === StaffMode.Thrown || this.staffMode === StaffMode.Returning) {
        // Show open palm to recall staff immediately!
        this.staffMode = StaffMode.Returning;
        this.wukongEmotion = EmotionState.Feliz;
        return;
      }
      this.staffMode = StaffMode.Thrown;
      this.staffThrowTimer = 0.85;
      this.staffThrowPos.copy(s.pos).add(new THREE.Vector3(0, 1.5, 0));
      this.staffThrowVel.copy(this._fwd).multiplyScalar(28);
      this.wukongEmotion = EmotionState.Focado;
      this.recordPowerTested();
    } else if (power === WukongPower.WhipExtend) {
      this.setStaffMode(StaffMode.Extend, 0.85);
      // Vault Wukong forward & high upward so he can easily reach the Elevated Mission Tower!
      s.grounded = false;
      s.vel.y = 14.5;
      s.vel.x = this._fwd.x * 16;
      s.vel.z = this._fwd.z * 16;
      s.flipTimer = 0.48;
      this.wukongEmotion = EmotionState.Feliz;
      // Whip-damage enemies ahead along extended staff
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (s.pos.distanceTo(e.pos) < 12) {
          this.damageEnemy(e, 26 * dmgBoost, this._fwd.clone().multiplyScalar(10));
        }
      }
      this.recordPowerTested();
    } else if (power === WukongPower.StaffLaser) {
      if (this.wukongEnergy < 14) { this.setEmotion(EmotionState.Triste); return; }
      this.wukongEnergy -= 14;
      this.setStaffMode(StaffMode.Laser, 0.85);
      this.laserActiveTimer = 0.85;
      this.wukongEmotion = EmotionState.Irritado;
      this.camShake = 0.25;
      // Immediate line damage sweep
      const origin = s.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
      for (const e of this.enemies) {
        if (e.dead) continue;
        const toE = e.pos.clone().sub(origin);
        const along = toE.dot(this._fwd);
        if (along > 0 && along < 24) {
          const perp = toE.clone().addScaledVector(this._fwd, -along).length();
          if (perp < 2.2) {
            this.damageEnemy(e, 38 * dmgBoost, this._fwd.clone().multiplyScalar(11));
          }
        }
      }
      for (const d of this.world.destructibles) {
        if (d.destroyed) continue;
        const toD = d.position.clone().sub(origin);
        const along = toD.dot(this._fwd);
        if (along > 0 && along < 24 && toD.clone().addScaledVector(this._fwd, -along).length() < 2.4) {
          this.breakDestructible(d);
        }
      }
      this.recordPowerTested();
    } else if (power === WukongPower.PinkLightning) {
      if (this.wukongEnergy < 16) { this.setEmotion(EmotionState.Triste); return; }
      this.wukongEnergy -= 16;
      this.wukongEmotion = EmotionState.Irritado;
      const origin = s.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
      const targets = this.enemies.filter((e) => !e.dead && e.pos.distanceTo(origin) < 26).slice(0, 3);
      if (targets.length === 0) {
        const end = origin.clone().addScaledVector(this._fwd, 16);
        this.spawnPinkBolt(origin, end);
      } else {
        for (const t of targets) {
          const end = t.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
          this.spawnPinkBolt(origin, end);
          this.damageEnemy(t, 32 * dmgBoost, this._v1.subVectors(t.pos, origin).normalize().multiplyScalar(9));
          t.stunTimer = 1.1;
        }
      }
      this.camShake = 0.22;
      this.recordPowerTested();
    } else if (power === WukongPower.Potion) {
      this.potionToggleExplosion = !this.potionToggleExplosion;
      if (this.potionToggleExplosion) {
        this.triggerPotionExplosion(s.pos);
      } else {
        this.potionBuffTimer = 9.0;
        this.wukongState.hp = Math.min(this.wukongState.maxHp, this.wukongState.hp + 30);
        this.wukongEmotion = EmotionState.Feliz;
        this.spawnBurst(s.pos, 0x22e58b, 18);
      }
      this.recordPowerTested();
    }
  }

  private triggerPotionExplosion(origin: THREE.Vector3) {
    this.spawnBurst(origin, 0xff3ea5, 24);
    this.spawnBurst(origin, 0xffd166, 16);
    this.camShake = 0.52;
    this.wukongEmotion = EmotionState.Feliz;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dist = e.pos.distanceTo(origin);
      if (dist < 11) {
        const push = e.pos.clone().sub(origin).normalize().multiplyScalar(16);
        push.y = 9;
        this.damageEnemy(e, 48, push);
      }
    }
    for (const d of this.world.destructibles) {
      if (!d.destroyed && d.position.distanceTo(origin) < 10) {
        this.breakDestructible(d);
      }
    }
  }

  public toggleFlight() {
    if (this.activeChar !== CharacterId.Wukong) return;
    this.isFlying = !this.isFlying;
    if (this.isFlying) {
      this.isSwinging = false;
      this.wukongState.grounded = false;
      this.wukongState.vel.y = Math.max(this.wukongState.vel.y, 7);
      this.triedFly = true;
      this.wukongEmotion = EmotionState.Feliz;
      this.spawnBurst(this.wukongState.pos, 0x72efdd, 10);
      this.recordPowerTested();
    }
    this.pushHud();
  }

  public toggleCloud() {
    if (this.activeChar !== CharacterId.Wukong) return;
    this.isOnCloud = !this.isOnCloud;
    this.wukongRig.cloudGroup.visible = this.isOnCloud;
    if (this.isOnCloud) {
      this.isFlying = true;
      this.isSwinging = false;
      this.wukongState.grounded = false;
      this.wukongState.vel.y = Math.max(this.wukongState.vel.y, 8);
      this.triedCloud = true;
      this.wukongEmotion = EmotionState.Feliz;
      this.spawnBurst(this.wukongState.pos, 0xfff3b0, 14);
      this.recordPowerTested();
    }
    this.pushHud();
  }

  public setEmotion(emotion: EmotionState) {
    this.wukongEmotion = emotion;
    if (emotion === EmotionState.Triste) {
      this.setStaffMode(StaffMode.Sad, 6);
    } else if (emotion === EmotionState.Feliz) {
      this.setStaffMode(StaffMode.Happy, 5);
    }
    this.pushHud();
  }

  public setLiquidStaff() {
    this.setStaffMode(StaffMode.Liquid, 5.5);
    this.wukongEmotion = EmotionState.Focado;
    this.recordPowerTested();
    this.pushHud();
  }

  public cycleEmotionDemo() {
    const seq: Array<{ e: EmotionState; s: StaffMode }> = [
      { e: EmotionState.Feliz, s: StaffMode.Happy },
      { e: EmotionState.Triste, s: StaffMode.Sad },
      { e: EmotionState.Focado, s: StaffMode.Liquid },
      { e: EmotionState.Irritado, s: StaffMode.Whip },
      { e: EmotionState.Neutro, s: StaffMode.Normal },
    ];
    const currIdx = seq.findIndex((x) => x.e === this.wukongEmotion);
    const next = seq[(currIdx + 1) % seq.length];
    this.wukongEmotion = next.e;
    this.setStaffMode(next.s, 6.0);
    this.recordPowerTested();
    this.pushHud();
  }

  public restartMission() {
    this.missionStage = MissionStageId.Explore;
    this.movedDistance = 0;
    this.didWebSwing = false;
    this.triedPowerCount = 0;
    this.triedFly = false;
    this.triedCloud = false;
    this.studs = 0;
    this.comboCount = 0;
    this.surviveKills = 0;
    this.surviveTime = 0;
    this.surviveSpawnTimer = 0;
    this.wukongImmortality = 5;
    this.wukongEnergy = 100;
    this.potionBuffTimer = 0;
    this.isFlying = false;
    this.isOnCloud = false;
    this.wukongRig.cloudGroup.visible = false;
    this.activeChar = CharacterId.SpiderMan;
    this.spiderState = this.makeActorState(WORLD_SPOTS.spiderStart, Math.PI);
    this.wukongState = this.makeActorState(WORLD_SPOTS.wukongMeet, 0);
    this.spawnEnemies();
    for (const d of this.world.destructibles) {
      d.destroyed = false;
      d.mesh.visible = true;
    }
    this.queueDialogue([
      {
        line: {
          speaker: 'Homem-Aranha',
          character: CharacterId.SpiderMan,
          text: 'Beleza, vamos de novo! Hora de mostrar quem manda nos ares de Nova York!',
        },
        duration: 4.5,
      },
    ]);
    this.pushHud();
  }

  private setStaffMode(mode: StaffMode, duration: number) {
    this.staffMode = mode;
    this.staffModeTimer = duration;
  }

  private recordPowerTested() {
    this.triedPowerCount++;
    if (this.missionStage === MissionStageId.TestPowers && this.triedPowerCount >= 2) {
      this.advanceMission(MissionStageId.DefeatEnemies);
    }
  }

  private get activeState(): ActorState {
    return this.activeChar === CharacterId.SpiderMan ? this.spiderState : this.wukongState;
  }

  // --- Events ---
  private handleKeyDown(e: KeyboardEvent) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    this.keys.add(e.code);

    if (e.code === 'Space') this.triggerJump();
    else if (e.code === 'KeyJ') this.triggerAttack();
    else if (e.code === 'KeyE') this.triggerSwingOrStaffSwing();
    else if (e.code === 'KeyF') this.triggerSpecial();
    else if (e.code === 'KeyC') this.triggerDodge();
    else if (e.code === 'Tab' || e.code === 'KeyQ') this.switchCharacter();
    else if (e.code === 'KeyV') this.toggleFlight();
    else if (e.code === 'KeyN') this.toggleCloud();
    else if (e.code === 'KeyG') this.cycleEmotionDemo();
    else if (e.code === 'Digit1') this.selectWukongPower(WukongPower.MagicBullets);
    else if (e.code === 'Digit2') this.selectWukongPower(WukongPower.ThrowStaff);
    else if (e.code === 'Digit3') this.selectWukongPower(WukongPower.WhipExtend);
    else if (e.code === 'Digit4') this.selectWukongPower(WukongPower.StaffLaser);
    else if (e.code === 'Digit5') this.selectWukongPower(WukongPower.PinkLightning);
    else if (e.code === 'Digit6') this.selectWukongPower(WukongPower.Potion);
  }

  private handlePointerDown(e: PointerEvent) {
    if (e.button === 2) {
      this.triggerSwingOrStaffSwing();
      return;
    }
    if (e.pointerType === 'mouse' && e.button === 0) {
      this.isDraggingCam = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  }

  private handlePointerMove(e: PointerEvent) {
    if (!this.isDraggingCam) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, 0.12, 0.92);
  }

  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // --- Combat & FX Helpers ---
  private findNearestEnemy(origin: THREE.Vector3, maxRange: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = origin.distanceTo(e.pos);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private damageEnemy(enemy: EnemyEntity, amount: number, knockback: THREE.Vector3) {
    if (enemy.dead) return;
    enemy.hp -= amount;
    enemy.hurtTimer = 0.25;
    enemy.vel.add(knockback);
    enemy.vel.y = Math.max(enemy.vel.y, 4.5);
    this.comboCount++;
    this.comboDisplayTimer = 3.0;
    this.spawnBurst(enemy.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffd166, 6);

    if (enemy.hp <= 0) {
      enemy.dead = true;
      enemy.rig.root.visible = false;
      this.spawnBurst(enemy.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x5e358f, 12);
      this.spawnStuds(enemy.pos, 5);
      if (this.missionStage === MissionStageId.Survive) {
        this.surviveKills++;
      }
      if (this.activeChar === CharacterId.Wukong) {
        this.wukongEmotion = EmotionState.Feliz;
      }
    }
  }

  private damagePlayer(amount: number) {
    const s = this.activeState;
    if (s.hurtTimer > 0 || s.dodgeTimer > 0) return;
    s.hurtTimer = 0.6;
    s.hp -= amount;
    this.camShake = Math.max(this.camShake, 0.26);

    if (this.activeChar === CharacterId.Wukong) {
      this.wukongEmotion = s.hp < 35 ? EmotionState.Triste : EmotionState.Irritado;
      if (s.hp < 35) this.setStaffMode(StaffMode.Sad, 3.0);
    }

    if (s.hp <= 0) {
      if (this.activeChar === CharacterId.Wukong && this.wukongImmortality > 0) {
        // Wukong's Immortality Protection Seal saves him!
        this.wukongImmortality--;
        s.hp = s.maxHp;
        this.wukongEnergy = this.wukongMaxEnergy;
        this.immortalityFlash = 1.0;
        this.spawnBurst(s.pos, 0x52ffb8, 22);
        this.spawnBurst(s.pos, 0xffd166, 14);
        this.queueDialogue([
          {
            line: {
              speaker: 'Príncipe Macaco',
              character: CharacterId.Wukong,
              text: `Haha! Proteção mágica ativada! Ainda me restam ${this.wukongImmortality}.`,
              emotion: EmotionState.Feliz,
            },
            duration: 3.5,
          },
        ]);
        for (const e of this.enemies) {
          if (!e.dead && e.pos.distanceTo(s.pos) < 10) {
            e.vel.add(e.pos.clone().sub(s.pos).normalize().multiplyScalar(14));
            e.vel.y = 7;
          }
        }
      } else {
        // Gentle prototype respawn at full HP (no dead-end menus!)
        s.hp = s.maxHp;
        this.spawnBurst(s.pos, 0x38bdf8, 12);
      }
    }
  }

  private breakDestructible(d: WorldData['destructibles'][number]) {
    if (d.destroyed) return;
    d.destroyed = true;
    d.mesh.visible = false;
    this.spawnBurst(d.position.clone().add(new THREE.Vector3(0, 0.7, 0)), d.color, 10);
    this.spawnStuds(d.position, 3);
  }

  private spawnProjectile(
    origin: THREE.Vector3,
    vel: THREE.Vector3,
    kind: Projectile['kind'],
    damage: number,
    target?: EnemyEntity | null
  ) {
    const color = kind === 'web' ? 0xf8fafc : kind === 'pink' ? 0xff4ddb : 0xffd166;
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(this.projGeo, mat);
    mesh.position.copy(origin);
    if (kind === 'magic') mesh.scale.setScalar(0.85);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, pos: origin.clone(), vel, life: 2.0, damage, kind, targetEnemy: target });
  }

  private spawnPinkBolt(start: THREE.Vector3, end: THREE.Vector3) {
    const pts: THREE.Vector3[] = [];
    const segs = 10;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 1.4;
        p.y += (Math.random() - 0.5) * 1.1;
        p.z += (Math.random() - 0.5) * 1.4;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: 0xff3ec9 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.bolts.push({ line, life: 0.36 });
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: number, count: number) {
    const cap = this.qualityTier === 'leve' ? 6 : count;
    for (let i = 0; i < cap; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.15 });
      const mesh = new THREE.Mesh(this.brickGeo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 8;
      this.particles.push({
        mesh,
        pos: origin.clone(),
        vel: new THREE.Vector3(Math.cos(a) * spd, 4 + Math.random() * 7, Math.sin(a) * spd),
        rotVel: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
        life: 0.9 + Math.random() * 0.5,
        maxLife: 1.4,
        gravity: 22,
      });
    }
  }

  private spawnStuds(origin: THREE.Vector3, count: number) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffd23f,
        emissive: 0xff9f1c,
        emissiveIntensity: 0.5,
        roughness: 0.2,
        metalness: 0.8,
      });
      const mesh = new THREE.Mesh(this.studGeo, mat);
      mesh.position.copy(origin).add(new THREE.Vector3(0, 0.8, 0));
      this.scene.add(mesh);
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      this.particles.push({
        mesh,
        pos: mesh.position.clone(),
        vel: new THREE.Vector3(Math.cos(a) * 4.5, 7 + Math.random() * 3, Math.sin(a) * 4.5),
        rotVel: new THREE.Vector3(0, 8, 6),
        life: 9.0,
        maxLife: 9.0,
        gravity: 20,
        isStud: true,
      });
    }
  }

  private spawnCloudPuff(origin: THREE.Vector3) {
    if (this.particles.length > 90) return;
    const mat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.72 });
    const mesh = new THREE.Mesh(this.puffGeo, mat);
    mesh.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 1.1, -0.15, (Math.random() - 0.5) * 1.1));
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      pos: mesh.position.clone(),
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.4, (Math.random() - 0.5) * 0.8),
      rotVel: new THREE.Vector3(0, 0, 0),
      life: 0.45,
      maxLife: 0.45,
      gravity: 0,
    });
  }

  // --- Mission & Dialogue ---
  private queueDialogue(items: { line: DialogueLine; duration: number }[]) {
    this.dialogueQueue.push(...items);
  }

  private advanceMission(next: MissionStageId) {
    if (this.missionStage === next) return;
    this.missionStage = next;

    if (next === MissionStageId.LearnWeb) {
      this.queueDialogue([
        {
          line: {
            speaker: 'Homem-Aranha',
            character: CharacterId.SpiderMan,
            text: 'Beleza! Agora aperta E para balançar de teia entre os prédios!',
          },
          duration: 4.5,
        },
      ]);
    } else if (next === MissionStageId.MeetWukong) {
      this.queueDialogue([
        {
          line: {
            speaker: 'Homem-Aranha',
            character: CharacterId.SpiderMan,
            text: 'Olha aquele garoto com cauda e um bastão dourado brilhando na praça! Vou lá falar com ele.',
          },
          duration: 5.0,
        },
      ]);
    } else if (next === MissionStageId.SwitchHero) {
      this.queueDialogue([
        {
          line: {
            speaker: 'Príncipe Macaco',
            character: CharacterId.Wukong,
            text: 'Ei! Belo pijama vermelho! Quer ver o que meu bastão mágico sabe fazer?',
            emotion: EmotionState.Feliz,
          },
          duration: 4.5,
        },
        {
          line: {
            speaker: 'Homem-Aranha',
            character: CharacterId.SpiderMan,
            text: 'Ei, é traje tático de alta costura! Aperte Tab ou Trocar para jogar com o Príncipe Macaco.',
          },
          duration: 4.8,
        },
      ]);
    } else if (next === MissionStageId.TestPowers) {
      this.queueDialogue([
        {
          line: {
            speaker: 'Príncipe Macaco',
            character: CharacterId.Wukong,
            text: 'Aperte 1 a 6 para testar meus poderes! Ou G para ver o bastão ficar triste, feliz ou líquido!',
            emotion: EmotionState.Feliz,
          },
          duration: 5.5,
        },
      ]);
    } else if (next === MissionStageId.DefeatEnemies) {
      this.queueDialogue([
        {
          line: {
            speaker: 'Homem-Aranha',
            character: CharacterId.SpiderMan,
            text: 'Opa, Capangas da Neblina invadindo a praça! Hora de mostrar trabalho em equipe!',
          },
          duration: 4.5,
        },
        {
          line: {
            speaker: 'Príncipe Macaco',
            character: CharacterId.Wukong,
            text: 'Deixa comigo! Meu bastão tava mesmo doido para esticar um pouco!',
            emotion: EmotionState.Irritado,
          },
          duration: 4.5,
        },
      ]);
    } else if (next === MissionStageId.ReachPlatform) {
      this.queueDialogue([
        {
          line: {
            speaker: 'Príncipe Macaco',
            character: CharacterId.Wukong,
            text: 'Olha o sinal dourado lá no alto da Torre! Vou usar o bastão mágico (3) para subir até lá.',
            emotion: EmotionState.Feliz,
          },
          duration: 5.2,
        },
      ]);
    } else if (next === MissionStageId.TestFlight) {
      this.queueDialogue([
        {
          line: {
            speaker: 'Homem-Aranha',
            character: CharacterId.SpiderMan,
            text: 'Uau, bela vista! Mostra agora aquela nuvem voadora que você comentou!',
          },
          duration: 4.5,
        },
        {
          line: {
            speaker: 'Príncipe Macaco',
            character: CharacterId.Wukong,
            text: 'Aperte V para voar livremente e N para chamar minha Nuvem Voadora!',
            emotion: EmotionState.Feliz,
          },
          duration: 4.8,
        },
      ]);
    } else if (next === MissionStageId.FinishPlaza) {
      this.queueDialogue([
        {
          line: {
            speaker: 'Príncipe Macaco',
            character: CharacterId.Wukong,
            text: 'Isso sim é passeio! Bora pousar lá no Parque Central Aberto para comemorar.',
            emotion: EmotionState.Feliz,
          },
          duration: 5.0,
        },
      ]);
    } else if (next === MissionStageId.Survive) {
      this.surviveKills = 0;
      this.surviveTime = 0;
      this.surviveSpawnTimer = 0.4;
      this.wukongEmotion = EmotionState.Feliz;
      this.setStaffMode(StaffMode.Happy, 4);
      this.spawnBurst(this.activeState.pos, 0xffd23f, 20);
      this.queueDialogue([
        {
          line: {
            speaker: 'Homem-Aranha',
            character: CharacterId.SpiderMan,
            text: 'Tutorial concluído! Espera... por que mais capangas estão chegando sem parar?!',
          },
          duration: 4.5,
        },
        {
          line: {
            speaker: 'Príncipe Macaco',
            character: CharacterId.Wukong,
            text: 'Modo Sobrevivência ativado! Vamos ver quantos a gente derruba juntos!',
            emotion: EmotionState.Feliz,
          },
          duration: 4.8,
        },
      ]);
    } else if (next === MissionStageId.Complete) {
      this.wukongEmotion = EmotionState.Feliz;
      this.setStaffMode(StaffMode.Happy, 8);
      this.spawnBurst(this.activeState.pos, 0xffd23f, 22);
      this.queueDialogue([
        {
          line: {
            speaker: 'Homem-Aranha',
            character: CharacterId.SpiderMan,
            text: 'Missão cumprida! E eu achando que Nova York já não podia ficar mais maluca!',
          },
          duration: 5.0,
        },
        {
          line: {
            speaker: 'Príncipe Macaco',
            character: CharacterId.Wukong,
            text: 'Haha! Isso foi só o começo, Aranha. Vamos continuar explorando!',
            emotion: EmotionState.Feliz,
          },
          duration: 5.0,
        },
      ]);
    }
  }

  private getCurrentMarkerTarget(): THREE.Vector3 | null {
    switch (this.missionStage) {
      case MissionStageId.MeetWukong:
        return this.wukongState.pos;
      case MissionStageId.ReachPlatform:
        return WORLD_SPOTS.elevatedPlatform;
      case MissionStageId.FinishPlaza:
        return WORLD_SPOTS.finalPark;
      default:
        return null;
    }
  }

  private updateMission() {
    const p = this.activeState.pos;
    if (this.missionStage === MissionStageId.Explore && this.movedDistance > 10) {
      this.advanceMission(MissionStageId.LearnWeb);
    } else if (this.missionStage === MissionStageId.LearnWeb && this.didWebSwing) {
      this.advanceMission(MissionStageId.MeetWukong);
    } else if (
      this.missionStage === MissionStageId.MeetWukong &&
      this.spiderState.pos.distanceTo(this.wukongState.pos) < 6.5
    ) {
      this.advanceMission(MissionStageId.SwitchHero);
    } else if (
      this.missionStage === MissionStageId.DefeatEnemies &&
      this.enemies.every((e) => e.dead)
    ) {
      this.advanceMission(MissionStageId.ReachPlatform);
    } else if (this.missionStage === MissionStageId.ReachPlatform) {
      if (p.distanceTo(WORLD_SPOTS.elevatedPlatform) < 7.5 || p.y >= 11.2) {
        this.advanceMission(MissionStageId.TestFlight);
      }
    } else if (this.missionStage === MissionStageId.TestFlight && this.triedFly && this.triedCloud) {
      this.advanceMission(MissionStageId.FinishPlaza);
    } else if (
      this.missionStage === MissionStageId.FinishPlaza &&
      p.distanceTo(WORLD_SPOTS.finalPark) < 12
    ) {
      this.advanceMission(MissionStageId.Survive);
    }
  }

  private stepSurviveMode(dt: number) {
    if (this.missionStage !== MissionStageId.Survive) return;
    this.surviveTime += dt;

    // Clean up dead enemy rigs so infinite waves don't leak memory
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].dead) {
        this.scene.remove(this.enemies[i].rig.root);
        this.enemies[i].rig.dispose();
        this.enemies.splice(i, 1);
      }
    }

    if (this.enemies.length < this.maxSurviveEnemies) {
      this.surviveSpawnTimer -= dt;
      if (this.surviveSpawnTimer <= 0) {
        this.spawnSingleEnemyNearPlayer();
        this.surviveSpawnTimer = 1.65;
      }
    }
  }

  // --- Main Simulation Tick ---
  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += rawDt;

    // Adaptive FPS quality scaler
    const instantFps = 1 / rawDt;
    this.fpsEma = this.fpsEma * 0.92 + instantFps * 0.08;
    if (!this.isSoftwareGl && this.elapsed > 4) {
      if (this.fpsEma < 28 && this.qualityTier !== 'leve') {
        this.qualityTier = 'leve';
        this.renderer.setPixelRatio(1);
      } else if (this.fpsEma < 42 && this.qualityTier === 'alta') {
        this.qualityTier = 'media';
        this.renderer.setPixelRatio(1.25);
      }
    }

    this.stepSimulation(rawDt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  }

  private stepSimulation(dt: number) {
    // 1. Update dialogue queue
    if (this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) this.activeDialogue = null;
    }
    if (!this.activeDialogue && this.dialogueQueue.length > 0) {
      const next = this.dialogueQueue.shift()!;
      this.activeDialogue = next.line;
      this.dialogueTimer = next.duration;
    }

    // 2. Timers & Wukong energy regeneration
    this.wukongEnergy = Math.min(this.wukongMaxEnergy, this.wukongEnergy + dt * 11.5);
    if (this.potionBuffTimer > 0) this.potionBuffTimer = Math.max(0, this.potionBuffTimer - dt);
    if (this.immortalityFlash > 0) this.immortalityFlash = Math.max(0, this.immortalityFlash - dt * 1.8);
    if (this.comboDisplayTimer > 0) {
      this.comboDisplayTimer -= dt;
      if (this.comboDisplayTimer <= 0) this.comboCount = 0;
    }
    if (this.laserActiveTimer > 0) this.laserActiveTimer = Math.max(0, this.laserActiveTimer - dt);
    if (this.staffModeTimer > 0) {
      this.staffModeTimer -= dt;
      if (this.staffModeTimer <= 0 && this.staffMode !== StaffMode.Swing) {
        this.staffMode = this.wukongEmotion === EmotionState.Triste
          ? StaffMode.Sad
          : this.wukongEmotion === EmotionState.Feliz
          ? StaffMode.Happy
          : StaffMode.Normal;
      }
    }

    // 3. Thrown & returning staff physics
    if (this.staffMode === StaffMode.Thrown) {
      this.staffThrowPos.addScaledVector(this.staffThrowVel, dt);
      this.staffThrowVel.multiplyScalar(Math.pow(0.28, dt));
      this.staffThrowTimer -= dt;
      // Hit enemies while flying!
      for (const e of this.enemies) {
        if (!e.dead && e.pos.distanceTo(this.staffThrowPos) < 2.8) {
          this.damageEnemy(e, 18 * dt * 4, this.staffThrowVel.clone().normalize().multiplyScalar(5));
        }
      }
      if (this.staffThrowTimer <= 0) {
        this.staffMode = StaffMode.Returning;
      }
    } else if (this.staffMode === StaffMode.Returning) {
      const handTarget = this.wukongState.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
      const toHand = handTarget.sub(this.staffThrowPos);
      const dist = toHand.length();
      if (dist < 1.3) {
        this.staffMode = StaffMode.Happy;
        this.staffModeTimer = 1.5;
        this.wukongEmotion = EmotionState.Feliz;
        this.spawnBurst(this.wukongState.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xffd166, 6);
      } else {
        this.staffThrowPos.addScaledVector(toHand.normalize(), Math.min(dist, dt * 36));
      }
    }

    // 4. Input vector relative to camera yaw
    let ix = this.virtualInput.moveX;
    let iz = this.virtualInput.moveZ;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz -= 1;
    const inputLen = Math.hypot(ix, iz);
    if (inputLen > 1) { ix /= inputLen; iz /= inputLen; }

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualInput.sprint;

    // Camera horizontal forward & right
    this._fwd.set(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
    this._rgt.set(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw));
    const moveDirX = this._fwd.x * iz + this._rgt.x * ix;
    const moveDirZ = this._fwd.z * iz + this._rgt.z * ix;

    // 5. Update active player character
    const p = this.activeState;
    const prevX = p.pos.x;
    const prevZ = p.pos.z;
    this.stepActor(p, moveDirX, moveDirZ, inputLen, sprinting, dt, true);
    this.movedDistance += Math.hypot(p.pos.x - prevX, p.pos.z - prevZ);

    // 6. Update inactive ally hero (follows along gently when meeting/after!)
    const ally = this.activeChar === CharacterId.SpiderMan ? this.wukongState : this.spiderState;
    if (this.missionStage !== MissionStageId.Explore && this.missionStage !== MissionStageId.LearnWeb && this.missionStage !== MissionStageId.MeetWukong) {
      const toPlayerX = p.pos.x - ally.pos.x;
      const toPlayerZ = p.pos.z - ally.pos.z;
      const dist = Math.hypot(toPlayerX, toPlayerZ);
      if (dist > 4.8 && dist < 40) {
        this.stepActor(ally, toPlayerX / dist, toPlayerZ / dist, 0.85, dist > 12, dt, false);
      } else {
        this.stepActor(ally, 0, 0, 0, false, dt, false);
      }
      // Match altitude if player flies/climbs far away
      if (Math.abs(p.pos.y - ally.pos.y) > 8 && dist > 16) {
        ally.pos.lerp(this._v1.set(p.pos.x + 2.5, p.pos.y, p.pos.z + 2.0), dt * 2);
      }
    } else {
      // Idle gently waiting in plaza
      this.stepActor(ally, 0, 0, 0, false, dt, false);
    }

    // 7. Interactive potion pickups
    for (const pot of this.world.potions) {
      if (pot.collected) continue;
      if (p.pos.distanceTo(pot.position) < 2.2) {
        pot.collected = true;
        pot.respawnTimer = 18;
        pot.mesh.visible = false;
        if (pot.kind === 'strength') {
          this.potionBuffTimer = 9.0;
          p.hp = Math.min(p.maxHp, p.hp + 35);
          this.spawnBurst(pot.position, 0x22e58b, 14);
        } else {
          this.triggerPotionExplosion(pot.position);
        }
      }
    }

    // 8. Update city world, enemies, projectiles, particles, lightning bolts
    const marker = this.getCurrentMarkerTarget();
    this.world.update(dt, this.elapsed, marker);
    this.stepSurviveMode(dt);
    this.stepEnemies(dt);
    this.stepProjectiles(dt);
    this.stepParticles(dt);
    this.stepBolts(dt);
    this.updateMission();

    // 9. Animate both articulated 3D LEGO character rigs
    this.animateHeroRig(this.spiderRig, this.spiderState, false, dt);
    this.animateHeroRig(this.wukongRig, this.wukongState, true, dt);

    // Wukong face, tail, immortality orbs, buff aura, flying cloud puffs & magical staff
    this.wukongRig.updateEmotionFace(this.wukongEmotion, this.elapsed, dt);
    for (let i = 0; i < 5; i++) {
      const orb = this.wukongRig.immortalityOrbs[i];
      orb.visible = i < this.wukongImmortality;
      if (orb.visible) {
        const a = this.elapsed * 2.1 + (i / 5) * Math.PI * 2;
        orb.position.set(Math.cos(a) * 1.15, 1.55 + Math.sin(this.elapsed * 3 + i) * 0.2, Math.sin(a) * 1.15);
        orb.rotation.y = this.elapsed * 3;
      }
    }
    this.wukongRig.buffAura.visible = this.potionBuffTimer > 0;
    if (this.potionBuffTimer > 0) {
      const pulse = 0.95 + Math.sin(this.elapsed * 10) * 0.14;
      this.wukongRig.buffAura.scale.setScalar(pulse);
    }
    this.wukongRig.cloudGroup.visible = this.isOnCloud;
    if (this.isOnCloud) {
      this.wukongRig.cloudGroup.position.y = -0.18 + Math.sin(this.elapsed * 6) * 0.08;
      if (Math.random() < 0.35) this.spawnCloudPuff(this.wukongState.pos);
    }
    this.wukongRig.updateStaff(
      this.staffMode,
      this.wukongEmotion,
      this.elapsed,
      dt,
      this.isSwinging && this.activeChar === CharacterId.Wukong ? this.webAnchor : null,
      this.staffMode === StaffMode.Thrown || this.staffMode === StaffMode.Returning ? this.staffThrowPos : null,
      this.laserActiveTimer > 0
    );

    // Update Spider-Man web strand visual
    if (this.isSwinging && this.activeChar === CharacterId.SpiderMan) {
      const attr = this.webLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      attr.setXYZ(0, this.spiderState.pos.x, this.spiderState.pos.y + 1.55, this.spiderState.pos.z);
      attr.setXYZ(1, this.webAnchor.x, this.webAnchor.y, this.webAnchor.z);
      attr.needsUpdate = true;
      this.webLine.visible = true;
    } else {
      this.webLine.visible = false;
    }

    // 10. Third-person camera follow + shadow tracking
    this.updateCamera(dt, inputLen > 0.1 ? ix : 0);
    this.sunLight.position.set(p.pos.x + 32, p.pos.y + 52, p.pos.z + 28);
    this.sunLight.target.position.copy(p.pos);

    // 11. Throttled HUD push (~15Hz)
    this.hudThrottle -= dt;
    if (this.hudThrottle <= 0) {
      this.hudThrottle = 0.066;
      this.pushHud();
    }
  }

  private stepActor(
    s: ActorState,
    moveDirX: number,
    moveDirZ: number,
    inputLen: number,
    sprinting: boolean,
    dt: number,
    isPlayer: boolean
  ) {
    s.animTime += dt;
    if (s.attackTimer > 0) s.attackTimer = Math.max(0, s.attackTimer - dt);
    if (s.comboResetTimer > 0) {
      s.comboResetTimer -= dt;
      if (s.comboResetTimer <= 0) s.comboStep = 0;
    }
    if (s.dodgeTimer > 0) s.dodgeTimer = Math.max(0, s.dodgeTimer - dt);
    if (s.hurtTimer > 0) s.hurtTimer = Math.max(0, s.hurtTimer - dt);
    if (s.flipTimer > 0) s.flipTimer = Math.max(0, s.flipTimer - dt);
    if (s.landSquash > 0) s.landSquash = Math.max(0, s.landSquash - dt * 5);

    const flyingActive = isPlayer && this.activeChar === CharacterId.Wukong && this.isFlying;
    const swingingActive = isPlayer && this.isSwinging;

    const maxSpeed = flyingActive
      ? (this.isOnCloud ? 24 : 18)
      : sprinting
      ? 14.5
      : 9.2;

    if (s.dodgeTimer <= 0 && !swingingActive) {
      const targetVx = moveDirX * maxSpeed;
      const targetVz = moveDirZ * maxSpeed;
      const accel = s.grounded || flyingActive ? 11 : 5;
      s.vel.x = THREE.MathUtils.damp(s.vel.x, targetVx, accel, dt);
      s.vel.z = THREE.MathUtils.damp(s.vel.z, targetVz, accel, dt);
    }

    if (inputLen > 0.08 && !s.isClimbing) {
      const desiredYaw = Math.atan2(moveDirX, moveDirZ);
      let diff = desiredYaw - s.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      s.yaw += diff * Math.min(1, dt * 12);
    }

    // Swinging pendulum physics
    if (swingingActive) {
      s.vel.y -= 20 * dt;
      // Extra forward swing boost
      s.vel.x += moveDirX * 14 * dt;
      s.vel.z += moveDirZ * 14 * dt;
      s.pos.addScaledVector(s.vel, dt);

      const toAnchor = this._v1.subVectors(s.pos, this.webAnchor);
      const dist = toAnchor.length();
      if (dist > this.swingRopeLen) {
        toAnchor.divideScalar(dist);
        s.pos.copy(this.webAnchor).addScaledVector(toAnchor, this.swingRopeLen);
        const radialVel = s.vel.dot(toAnchor);
        if (radialVel > 0) {
          s.vel.addScaledVector(toAnchor, -radialVel);
        }
      }
      if (dist < 4 || s.pos.y <= this.world.getGroundHeight(s.pos.x, s.pos.z, s.pos.y) + 0.5) {
        this.releaseSwing(true);
      }
    } else if (flyingActive) {
      // Smooth free-flight & flying cloud vertical steering
      let vy = 0;
      if (this.keys.has('Space') || this.virtualInput.flyUp) vy += 13;
      if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyC') || this.virtualInput.flyDown) vy -= 11;
      s.vel.y = THREE.MathUtils.damp(s.vel.y, vy, 8, dt);
      s.pos.addScaledVector(s.vel, dt);
      s.grounded = false;
      s.isClimbing = false;
    } else if (s.isClimbing) {
      // Wall climbing up building facade!
      const upSpeed = inputLen > 0.1 || this.keys.has('Space') ? 9.5 : 0;
      s.vel.y = upSpeed;
      s.pos.y += upSpeed * dt;
      // Check if wall still adjacent
      const wc = this.world.findWallContact(s.pos.x, s.pos.y, s.pos.z, 1.05);
      if (!wc.hit) {
        // Reached rooftop! Hop cleanly on top!
        s.isClimbing = false;
        s.vel.y = 8.5;
        s.pos.x -= s.climbNormal.x * 1.4;
        s.pos.z -= s.climbNormal.z * 1.4;
      } else {
        s.climbNormal.set(wc.normalX, 0, wc.normalZ);
        s.yaw = Math.atan2(-wc.normalX, -wc.normalZ);
        if (isPlayer && this.activeChar === CharacterId.Wukong && upSpeed > 0 && Math.random() < 0.25) {
          this.spawnBurst(s.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffd166, 1);
        }
      }
    } else {
      // Normal gravity & motion
      s.vel.y -= 28 * dt;
      s.pos.addScaledVector(s.vel, dt);
    }

    // Wall collision & auto-climb detection (both Spider-Man and Wukong climb facades!)
    if (!s.isClimbing && !swingingActive) {
      const wc = this.world.findWallContact(s.pos.x, s.pos.y, s.pos.z, 0.72);
      if (wc.hit) {
        s.pos.x += wc.pushX;
        s.pos.z += wc.pushZ;
        // Pushing forward against climbable facade initiates wall climb!
        const pushInto = -(moveDirX * wc.normalX + moveDirZ * wc.normalZ);
        if (isPlayer && wc.building?.climbable && pushInto > 0.45 && !flyingActive) {
          s.isClimbing = true;
          s.grounded = false;
          s.climbNormal.set(wc.normalX, 0, wc.normalZ);
          s.vel.set(0, 7, 0);
        }
      }
    }

    // City boundary clamp (generous open NYC arena)
    s.pos.x = THREE.MathUtils.clamp(s.pos.x, -56, 56);
    s.pos.z = THREE.MathUtils.clamp(s.pos.z, -94, 54);
    s.pos.y = THREE.MathUtils.clamp(s.pos.y, 0.02, 58);

    // Ground & rooftop landing check
    const gY = this.world.getGroundHeight(s.pos.x, s.pos.z, s.pos.y);
    if (!swingingActive && s.pos.y <= gY && s.vel.y <= 0) {
      if (!s.grounded && s.vel.y < -8) {
        s.landSquash = 1.0;
        this.spawnBurst(s.pos, 0xd8dee9, 4);
      }
      s.pos.y = gY;
      s.vel.y = 0;
      s.grounded = true;
      s.jumpsLeft = 2;
      s.isClimbing = false;
      if (flyingActive && !this.isOnCloud && this.keys.has('ShiftLeft')) {
        this.isFlying = false;
      }
    } else if (s.pos.y > gY + 0.15 && !s.isClimbing && !flyingActive) {
      s.grounded = false;
    }
  }

  private stepEnemies(dt: number) {
    const p = this.activeState;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.hurtTimer > 0) {
        e.hurtTimer = Math.max(0, e.hurtTimer - dt);
        e.rig.bodyMat.emissive.setHex(0xffffff);
        e.rig.bodyMat.emissiveIntensity = 0.55;
      } else {
        e.rig.bodyMat.emissive.setHex(0x000000);
        e.rig.bodyMat.emissiveIntensity = 0;
      }
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
      } else {
        const dist = e.pos.distanceTo(p.pos);
        if (dist < 22 && Math.abs(p.pos.y - e.pos.y) < 4) {
          const dx = p.pos.x - e.pos.x;
          const dz = p.pos.z - e.pos.z;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          e.yaw = Math.atan2(dx, dz);
          if (dist > 2.2) {
            e.vel.x = THREE.MathUtils.damp(e.vel.x, (dx / len) * 5.2, 6, dt);
            e.vel.z = THREE.MathUtils.damp(e.vel.z, (dz / len) * 5.2, 6, dt);
          } else {
            e.vel.x *= 0.85;
            e.vel.z *= 0.85;
            e.attackCooldown -= dt;
            if (e.attackCooldown <= 0) {
              e.attackCooldown = 1.6;
              this.damagePlayer(10);
            }
          }
        } else {
          // Gentle patrol near plaza
          const tx = e.patrolOrigin.x + Math.sin(this.elapsed * 0.7 + e.phase) * 3.5;
          const tz = e.patrolOrigin.z + Math.cos(this.elapsed * 0.6 + e.phase) * 2.5;
          e.vel.x = THREE.MathUtils.damp(e.vel.x, (tx - e.pos.x) * 1.4, 5, dt);
          e.vel.z = THREE.MathUtils.damp(e.vel.z, (tz - e.pos.z) * 1.4, 5, dt);
          e.yaw = Math.atan2(e.vel.x, e.vel.z);
        }
      }

      e.vel.y -= 24 * dt;
      e.pos.addScaledVector(e.vel, dt);
      const gy = this.world.getGroundHeight(e.pos.x, e.pos.z, e.pos.y);
      if (e.pos.y < gy) { e.pos.y = gy; e.vel.y = 0; }
      e.vel.x *= Math.pow(0.25, dt);
      e.vel.z *= Math.pow(0.25, dt);

      e.rig.root.position.copy(e.pos);
      e.rig.root.rotation.y = e.yaw;
      const spd = Math.hypot(e.vel.x, e.vel.z);
      e.rig.leftLeg.rotation.x = Math.sin(this.elapsed * 9 + e.phase) * Math.min(0.6, spd * 0.12);
      e.rig.rightLeg.rotation.x = -e.rig.leftLeg.rotation.x;
      e.rig.rightArm.rotation.x = e.stunTimer > 0 ? -1.4 : -0.6 + Math.sin(this.elapsed * 6) * 0.25;
      e.rig.bodyPivot.rotation.z = e.stunTimer > 0 ? Math.sin(this.elapsed * 18) * 0.22 : 0;

      // Billboard HP bar
      e.rig.hpBarBg.lookAt(this.camera.position);
      e.rig.hpBarFill.lookAt(this.camera.position);
      const hpRatio = Math.max(0.01, e.hp / e.maxHp);
      e.rig.hpBarFill.scale.x = hpRatio;
    }
  }

  private stepProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);

      let hit = pr.life <= 0;
      if (!hit) {
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (pr.pos.distanceTo(this._v1.set(e.pos.x, e.pos.y + 1.1, e.pos.z)) < 1.35) {
            this.damageEnemy(e, pr.damage, pr.vel.clone().normalize().multiplyScalar(5));
            if (pr.kind === 'web') e.stunTimer = 1.6;
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const d of this.world.destructibles) {
          if (!d.destroyed && pr.pos.distanceTo(d.position) < 1.4) {
            this.breakDestructible(d);
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        this.scene.remove(pr.mesh);
        (pr.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private stepParticles(dt: number) {
    const p = this.activeState.pos;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vel.y -= pt.gravity * dt;
      pt.pos.addScaledVector(pt.vel, dt);

      const gY = this.world.getGroundHeight(pt.pos.x, pt.pos.z, pt.pos.y);
      if (pt.pos.y < gY + 0.1) {
        pt.pos.y = gY + 0.1;
        pt.vel.y = Math.abs(pt.vel.y) * 0.42;
        pt.vel.x *= 0.72;
        pt.vel.z *= 0.72;
      }

      if (pt.isStud && pt.pos.distanceTo(p) < 3.4) {
        // Magnetically pull LEGO studs to player!
        const pull = this._v1.subVectors(p, pt.pos).normalize();
        pt.pos.addScaledVector(pull, dt * 16);
        if (pt.pos.distanceTo(p) < 1.4) {
          this.studs += 10;
          pt.life = 0;
        }
      }

      pt.mesh.position.copy(pt.pos);
      pt.mesh.rotation.x += pt.rotVel.x * dt;
      pt.mesh.rotation.y += pt.rotVel.y * dt;
      pt.mesh.rotation.z += pt.rotVel.z * dt;
      if (pt.maxLife < 2) {
        pt.mesh.scale.setScalar(Math.max(0.05, pt.life / pt.maxLife));
      }

      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        (pt.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  private stepBolts(dt: number) {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      // Flicker pink electric arcs rapidly!
      b.line.visible = Math.floor(this.elapsed * 40 + i) % 2 === 0;
      if (b.life <= 0) {
        this.scene.remove(b.line);
        b.line.geometry.dispose();
        (b.line.material as THREE.Material).dispose();
        this.bolts.splice(i, 1);
      }
    }
  }

  private animateHeroRig(rig: CharacterRig, s: ActorState, isWukong: boolean, dt: number) {
    rig.root.position.copy(s.pos);
    rig.root.rotation.y = s.yaw;

    // Grounded contact shadow height offset
    const gY = this.world.getGroundHeight(s.pos.x, s.pos.z, s.pos.y);
    const heightAbove = Math.max(0, s.pos.y - gY);
    rig.shadow.position.y = -heightAbove + 0.04;
    const shadowScale = THREE.MathUtils.clamp(1 - heightAbove * 0.045, 0.28, 1.0);
    rig.shadow.scale.setScalar(shadowScale);
    (rig.shadow.material as THREE.MeshBasicMaterial).opacity = shadowScale * 0.55;

    const hSpeed = Math.hypot(s.vel.x, s.vel.z);
    const sq = 1 - s.landSquash * 0.22;
    rig.bodyPivot.scale.set(1 + s.landSquash * 0.14, sq, 1 + s.landSquash * 0.14);

    // Acrobatic front flip!
    if (s.flipTimer > 0) {
      rig.bodyPivot.rotation.x = (1 - s.flipTimer / 0.58) * Math.PI * 2;
    } else if (this.isSwinging && ((isWukong && this.activeChar === CharacterId.Wukong) || (!isWukong && this.activeChar === CharacterId.SpiderMan))) {
      rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, 0.55, 10, dt);
    } else if (s.isClimbing) {
      rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, -0.18, 10, dt);
    } else if (isWukong && this.isFlying && hSpeed > 1) {
      rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, 0.45, 8, dt);
    } else {
      const lean = Math.min(0.28, hSpeed * 0.018);
      rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, lean, 10, dt);
    }

    // Limb animation cycles
    if (s.isClimbing) {
      const c = Math.sin(this.elapsed * 12);
      rig.leftArm.rotation.x = -2.2 + c * 0.5;
      rig.rightArm.rotation.x = -2.2 - c * 0.5;
      rig.leftLeg.rotation.x = -0.6 - c * 0.4;
      rig.rightLeg.rotation.x = -0.6 + c * 0.4;
    } else if (this.isSwinging && ((isWukong && this.activeChar === CharacterId.Wukong) || (!isWukong && this.activeChar === CharacterId.SpiderMan))) {
      rig.rightArm.rotation.x = -2.6;
      rig.leftArm.rotation.x = -0.8;
      rig.leftLeg.rotation.x = 0.65;
      rig.rightLeg.rotation.x = 0.35;
    } else if (isWukong && this.staffMode === StaffMode.Returning) {
      // Open palm catch pose!
      rig.rightArm.rotation.x = -1.55;
      rig.rightArm.rotation.z = 0.12;
      rig.leftArm.rotation.x = 0.2;
      rig.leftLeg.rotation.x = 0;
      rig.rightLeg.rotation.x = 0;
    } else if (s.attackTimer > 0) {
      const p = s.attackTimer / 0.32;
      rig.rightArm.rotation.x = -1.8 + Math.sin(p * Math.PI) * -0.8;
      rig.leftArm.rotation.x = 0.6;
      rig.torso.rotation.y = Math.sin(p * Math.PI) * (s.comboStep % 2 === 0 ? -0.55 : 0.55);
    } else if (!s.grounded) {
      rig.leftArm.rotation.x = -0.9;
      rig.rightArm.rotation.x = -1.2;
      rig.leftLeg.rotation.x = 0.45;
      rig.rightLeg.rotation.x = -0.35;
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 10, dt);
    } else if (hSpeed > 0.6) {
      const freq = hSpeed > 10 ? 15 : 10;
      const sw = Math.sin(s.animTime * freq) * Math.min(0.85, hSpeed * 0.068);
      rig.leftLeg.rotation.x = sw;
      rig.rightLeg.rotation.x = -sw;
      rig.leftArm.rotation.x = -sw * 0.85;
      rig.rightArm.rotation.x = sw * 0.85;
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 10, dt);
      rig.bodyPivot.position.y = Math.abs(Math.cos(s.animTime * freq)) * 0.09;
    } else {
      // Lively idle breathing
      const b = Math.sin(this.elapsed * 3.0);
      rig.bodyPivot.position.y = b * 0.035;
      rig.leftArm.rotation.x = b * 0.06;
      rig.rightArm.rotation.x = isWukong ? -0.42 + b * 0.05 : -b * 0.06;
      rig.leftLeg.rotation.x = 0;
      rig.rightLeg.rotation.x = 0;
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 10, dt);
    }
  }

  private updateCamera(dt: number, steerX: number) {
    const p = this.activeState;
    if (!this.isDraggingCam && Math.abs(steerX) > 0.1) {
      this.camYaw -= steerX * dt * 1.15;
    }

    const speed = p.vel.length();
    const targetFov = THREE.MathUtils.clamp(58 + Math.max(0, speed - 9) * 0.85, 58, 74);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    const dist = this.isSwinging || this.isOnCloud ? 11.2 : 9.4;
    const height = Math.sin(this.camPitch) * dist + 1.8;
    const horiz = Math.cos(this.camPitch) * dist;

    this._v1.set(
      p.pos.x - Math.sin(this.camYaw) * horiz,
      p.pos.y + height,
      p.pos.z - Math.cos(this.camYaw) * horiz
    );
    // Keep camera above ground
    const camGround = this.world.getGroundHeight(this._v1.x, this._v1.z, this._v1.y);
    this._v1.y = Math.max(this._v1.y, camGround + 1.1);

    this.camPos.lerp(this._v1, 1 - Math.exp(-8.5 * dt));
    this._v2.set(p.pos.x, p.pos.y + 1.85, p.pos.z);
    this.camLook.lerp(this._v2, 1 - Math.exp(-11 * dt));

    if (this.camShake > 0) {
      this.camShake = Math.max(0, this.camShake - dt * 1.8);
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * this.camShake,
        this.camPos.y + (Math.random() - 0.5) * this.camShake,
        this.camPos.z
      );
    } else {
      this.camera.position.copy(this.camPos);
    }
    this.camera.lookAt(this.camLook);
  }

  private pushHud() {
    const markerWorld = this.getCurrentMarkerTarget();
    let targetMarkerScreen: HudSnapshot['targetMarkerScreen'] = null;
    if (markerWorld) {
      this._projScreen.copy(markerWorld).add(this._v3.set(0, 3.2, 0));
      const distance = Math.round(this.activeState.pos.distanceTo(markerWorld));
      this._projScreen.project(this.camera);
      const visible = this._projScreen.z < 1;
      const sx = (this._projScreen.x * 0.5 + 0.5) * 100;
      const sy = (-this._projScreen.y * 0.5 + 0.5) * 100;
      targetMarkerScreen = {
        x: THREE.MathUtils.clamp(sx, 8, 92),
        y: THREE.MathUtils.clamp(sy, 14, 82),
        visible,
        distance,
      };
    }

    const stageIdx = Math.min(MISSION_ORDER.indexOf(this.missionStage) + 1, 10);
    const aliveEnemies = this.enemies.filter((e) => !e.dead).length;
    const meta = MISSION_META[this.missionStage];

    let progressText = '';
    if (this.missionStage === MissionStageId.DefeatEnemies) {
      progressText = `${this.enemies.length - aliveEnemies}/${this.enemies.length}`;
    } else if (this.missionStage === MissionStageId.TestPowers) {
      progressText = `${Math.min(2, this.triedPowerCount)}/2`;
    } else if (this.missionStage === MissionStageId.TestFlight) {
      progressText = `${(this.triedFly ? 1 : 0) + (this.triedCloud ? 1 : 0)}/2`;
    } else if (this.missionStage === MissionStageId.Survive) {
      const mins = Math.floor(this.surviveTime / 60);
      const secs = Math.floor(this.surviveTime % 60).toString().padStart(2, '0');
      progressText = `Abates: ${this.surviveKills} · ${mins}:${secs} · Ativos: ${aliveEnemies}/${this.maxSurviveEnemies}`;
    }

    this.onHudUpdate({
      activeCharacter: this.activeChar,
      spiderHp: Math.round(this.spiderState.hp),
      spiderMaxHp: this.spiderState.maxHp,
      wukongHp: Math.round(this.wukongState.hp),
      wukongMaxHp: this.wukongState.maxHp,
      wukongEnergy: Math.round(this.wukongEnergy),
      wukongMaxEnergy: this.wukongMaxEnergy,
      wukongImmortality: this.wukongImmortality,
      wukongEmotion: this.wukongEmotion,
      staffMode: this.staffMode,
      activePower: this.activePower,
      isFlying: this.isFlying,
      isOnCloud: this.isOnCloud,
      isSwinging: this.isSwinging,
      isClimbing: this.activeState.isClimbing,
      potionBuffTimer: this.potionBuffTimer,
      comboCount: this.comboCount,
      studs: this.studs,
      enemiesRemaining: aliveEnemies,
      enemiesTotal: this.missionStage === MissionStageId.Survive ? this.maxSurviveEnemies : this.enemies.length,
      missionStage: this.missionStage,
      missionIndex: stageIdx,
      missionTotal: 10,
      missionTitle: meta.title,
      missionObjective: meta.objective,
      missionProgressText: progressText,
      surviveKills: this.surviveKills,
      surviveTime: this.surviveTime,
      dialogue: this.activeDialogue,
      qualityTier: this.qualityTier,
      targetMarkerScreen,
      immortalityFlash: this.immortalityFlash,
      controlsHint: this.isTouchLikely
        ? 'Use os botões virtuais'
        : 'WASD · Espaço · E Teia/Bastão · J Ataque · F Poder · Tab Trocar · V Voar · N Nuvem · G Humor',
      isTouchLikely: this.isTouchLikely,
      fps: Math.round(this.fpsEma),
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    window.removeEventListener('resize', this.resizeHandler);
    this.renderer.domElement.removeEventListener('pointerdown', this.pointerDownHandler);
    window.removeEventListener('pointermove', this.pointerMoveHandler);
    window.removeEventListener('pointerup', this.pointerUpHandler);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLostHandler);

    this.spiderRig.dispose();
    this.wukongRig.dispose();
    for (const e of this.enemies) e.rig.dispose();
    this.world.dispose();
    this.textures.disposeAll();
    this.brickGeo.dispose();
    this.studGeo.dispose();
    this.projGeo.dispose();
    this.puffGeo.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
