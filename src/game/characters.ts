import * as THREE from 'three';
import { TextureLibrary } from './textures';
import { EmotionState, StaffMode } from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shadow: THREE.Mesh;
  dispose: () => void;
}

export interface WukongRig extends CharacterRig {
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  tailSegments: THREE.Group[];
  staffGroup: THREE.Group;
  staffSegments: THREE.Mesh[];
  staffCapA: THREE.Mesh;
  staffCapB: THREE.Mesh;
  laserBeam: THREE.Mesh;
  cloudGroup: THREE.Group;
  immortalityOrbs: THREE.Mesh[];
  buffAura: THREE.Mesh;
  rightHandAnchor: THREE.Object3D;
  staffWorldTip: THREE.Vector3;
  updateStaff: (
    mode: StaffMode,
    emotion: EmotionState,
    elapsed: number,
    dt: number,
    customTarget?: THREE.Vector3 | null,
    throwPos?: THREE.Vector3 | null,
    isLaserActive?: boolean
  ) => void;
  updateEmotionFace: (emotion: EmotionState, elapsed: number, dt: number) => void;
}

export interface EnemyRig extends CharacterRig {
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  bodyMat: THREE.MeshPhysicalMaterial;
}

function addContactShadow(
  parent: THREE.Group,
  textures: TextureLibrary,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  radius = 0.85
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  geos.push(geo);
  mats.push(mat);
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  parent.add(m);
  return m;
}

function createLegoHand(
  handColor: number,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  withClaws = false
): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: handColor,
    roughness: 0.28,
    metalness: 0.06,
    clearcoat: 0.65,
  });
  mats.push(mat);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 10), mat);
  wrist.position.y = -0.05;
  geos.push(wrist.geometry);
  g.add(wrist);

  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.055, 8, 12, Math.PI * 1.45), mat);
  grip.rotation.set(Math.PI / 2, 0, Math.PI * 0.28);
  grip.position.y = -0.18;
  geos.push(grip.geometry);
  g.add(grip);

  if (withClaws) {
    const clawMat = new THREE.MeshPhysicalMaterial({
      color: 0xede6d6,
      roughness: 0.2,
      metalness: 0.35,
      clearcoat: 0.8,
    });
    mats.push(clawMat);
    const clawGeo = new THREE.ConeGeometry(0.036, 0.2, 6);
    geos.push(clawGeo);
    for (const cx of [-0.08, 0, 0.08]) {
      const claw = new THREE.Mesh(clawGeo, clawMat);
      claw.position.set(cx, -0.26, 0.11);
      claw.rotation.x = Math.PI * 0.72;
      g.add(claw);
    }
  }
  return g;
}

export function createSpiderManRig(textures: TextureLibrary): CharacterRig {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const regG = <T extends THREE.BufferGeometry>(g: T) => { geos.push(g); return g; };
  const regM = <T extends THREE.Material>(m: T) => { mats.push(m); return m; };

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const matRed = regM(new THREE.MeshPhysicalMaterial({ color: 0xd62229, roughness: 0.24, metalness: 0.06, clearcoat: 0.75, clearcoatRoughness: 0.15 }));
  const matBlue = regM(new THREE.MeshPhysicalMaterial({ color: 0x1a4ca3, roughness: 0.28, metalness: 0.08, clearcoat: 0.65, clearcoatRoughness: 0.18 }));
  const matTorso = regM(new THREE.MeshPhysicalMaterial({ map: textures.spiderTorso, roughness: 0.25, metalness: 0.08, clearcoat: 0.72 }));
  const matHead = regM(new THREE.MeshPhysicalMaterial({ map: textures.spiderHead, roughness: 0.22, metalness: 0.06, clearcoat: 0.8 }));
  const matBlack = regM(new THREE.MeshStandardMaterial({ color: 0x181a20, roughness: 0.4, metalness: 0.5 }));

  // Hips (seated at y=0.82)
  const hips = new THREE.Mesh(regG(new THREE.BoxGeometry(0.76, 0.26, 0.44)), matRed);
  hips.position.y = 0.82;
  hips.castShadow = true;
  bodyPivot.add(hips);

  // Legs
  const makeLeg = (sx: number) => {
    const lg = new THREE.Group();
    lg.position.set(sx * 0.2, 0.76, 0);
    const upper = new THREE.Mesh(regG(new THREE.BoxGeometry(0.34, 0.46, 0.4)), matBlue);
    upper.position.y = -0.23;
    upper.castShadow = true;
    lg.add(upper);
    const boot = new THREE.Mesh(regG(new THREE.BoxGeometry(0.35, 0.32, 0.42)), matRed);
    boot.position.y = -0.59;
    boot.castShadow = true;
    lg.add(boot);
    const foot = new THREE.Mesh(regG(new THREE.BoxGeometry(0.35, 0.16, 0.52)), matRed);
    foot.position.set(0, -0.68, 0.06);
    foot.castShadow = true;
    lg.add(foot);
    bodyPivot.add(lg);
    return lg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.95;
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(regG(new THREE.BoxGeometry(0.82, 0.78, 0.46)), matTorso);
  chest.position.y = 0.39;
  chest.castShadow = true;
  torso.add(chest);

  const neck = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.18, 0.2, 0.14, 12)), matRed);
  neck.position.y = 0.83;
  torso.add(neck);

  // Head
  const head = new THREE.Group();
  head.position.y = 1.15;
  torso.add(head);

  const headCyl = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.32, 0.32, 0.52, 20)), matHead);
  headCyl.rotation.y = Math.PI; // face forward (+Z)
  headCyl.castShadow = true;
  head.add(headCyl);
  const headTop = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 20)), matRed);
  headTop.position.y = 0.28;
  head.add(headTop);
  const stud = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 16)), matRed);
  stud.position.y = 0.35;
  head.add(stud);

  // Arms with classic red cuffs / web-shooters
  const makeArm = (sx: number) => {
    const ag = new THREE.Group();
    ag.position.set(sx * 0.54, 0.68, 0);
    const shoulder = new THREE.Mesh(regG(new THREE.SphereGeometry(0.17, 12, 12)), matRed);
    ag.add(shoulder);
    const upper = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.14, 0.13, 0.34, 12)), matBlue);
    upper.position.y = -0.18;
    upper.castShadow = true;
    ag.add(upper);
    const forearm = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.13, 0.125, 0.28, 12)), matRed);
    forearm.position.y = -0.45;
    forearm.castShadow = true;
    ag.add(forearm);
    // Web shooter cuff
    const shooter = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.145, 0.145, 0.07, 10)), matBlack);
    shooter.position.y = -0.54;
    ag.add(shooter);
    const hand = createLegoHand(0xd62229, geos, mats, false);
    hand.position.y = -0.56;
    ag.add(hand);
    torso.add(ag);
    return ag;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const shadow = addContactShadow(root, textures, geos, mats, 0.85);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadow,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export function createWukongRig(textures: TextureLibrary): WukongRig {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const regG = <T extends THREE.BufferGeometry>(g: T) => { geos.push(g); return g; };
  const regM = <T extends THREE.Material>(m: T) => { mats.push(m); return m; };

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const matFur = regM(new THREE.MeshStandardMaterial({ color: 0x824f2a, roughness: 0.72, metalness: 0.03 }));
  const matSkinPeach = regM(new THREE.MeshPhysicalMaterial({ color: 0xf2c89d, roughness: 0.45, metalness: 0.02, clearcoat: 0.25 }));
  const matPants = regM(new THREE.MeshStandardMaterial({ map: textures.wukongPants, color: 0xf5f3ed, roughness: 0.78, metalness: 0.02 }));
  const matRope = regM(new THREE.MeshStandardMaterial({ color: 0xc9a36b, roughness: 0.88, metalness: 0.02 }));
  const matRopeDark = regM(new THREE.MeshStandardMaterial({ color: 0xa17c47, roughness: 0.9 }));
  const matHead = regM(new THREE.MeshPhysicalMaterial({ map: textures.wukongHead, roughness: 0.36, metalness: 0.04, clearcoat: 0.35 }));
  const matGold = regM(new THREE.MeshPhysicalMaterial({ color: 0xf7c331, roughness: 0.18, metalness: 0.88, clearcoat: 0.8 }));
  const matHolsterRed = regM(new THREE.MeshPhysicalMaterial({ color: 0xa61c24, roughness: 0.32, metalness: 0.25, clearcoat: 0.55 }));
  const matSteel = regM(new THREE.MeshStandardMaterial({ color: 0xd0d7e2, roughness: 0.22, metalness: 0.85 }));

  // Hips (white martial-arts pants waist)
  const hips = new THREE.Mesh(regG(new THREE.BoxGeometry(0.76, 0.28, 0.44)), matPants);
  hips.position.y = 0.84;
  hips.castShadow = true;
  bodyPivot.add(hips);

  // Braided hemp rope belt around waist with dangling knot tails
  const waistRope1 = new THREE.Mesh(regG(new THREE.TorusGeometry(0.44, 0.065, 8, 20)), matRope);
  waistRope1.rotation.x = Math.PI / 2;
  waistRope1.scale.set(1.0, 0.68, 1.0);
  waistRope1.position.y = 0.94;
  bodyPivot.add(waistRope1);
  const waistRope2 = new THREE.Mesh(regG(new THREE.TorusGeometry(0.45, 0.052, 8, 20)), matRopeDark);
  waistRope2.rotation.x = Math.PI / 2 + 0.14;
  waistRope2.scale.set(1.0, 0.68, 1.0);
  waistRope2.position.y = 0.89;
  bodyPivot.add(waistRope2);
  // Hanging rope knot tails
  for (const kx of [-0.08, 0.1]) {
    const tail = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.04, 0.032, 0.38, 6)), matRope);
    tail.position.set(kx, 0.72, 0.29);
    tail.rotation.z = kx * 2.2;
    tail.rotation.x = -0.15;
    bodyPivot.add(tail);
  }

  // Legs: White pants + ankle ropes + Daredevil-inspired thigh baton holster on right leg!
  const makeLeg = (sx: number) => {
    const lg = new THREE.Group();
    lg.position.set(sx * 0.2, 0.78, 0);
    const pantLeg = new THREE.Mesh(regG(new THREE.BoxGeometry(0.35, 0.56, 0.41)), matPants);
    pantLeg.position.y = -0.28;
    pantLeg.castShadow = true;
    lg.add(pantLeg);

    // Rope tied around ankle
    const ankleRope = new THREE.Mesh(regG(new THREE.TorusGeometry(0.21, 0.045, 8, 14)), matRope);
    ankleRope.rotation.x = Math.PI / 2;
    ankleRope.position.y = -0.54;
    lg.add(ankleRope);
    const ankleKnot = new THREE.Mesh(regG(new THREE.SphereGeometry(0.06, 6, 6)), matRopeDark);
    ankleKnot.position.set(sx * 0.21, -0.54, 0.14);
    lg.add(ankleKnot);

    // Bare monkey-humanoid foot with small claws
    const foot = new THREE.Mesh(regG(new THREE.BoxGeometry(0.31, 0.18, 0.48)), matSkinPeach);
    foot.position.set(0, -0.68, 0.06);
    foot.castShadow = true;
    lg.add(foot);

    // Daredevil-inspired thigh accessory on right leg!
    if (sx === 1) {
      const strap1 = new THREE.Mesh(regG(new THREE.BoxGeometry(0.41, 0.07, 0.45)), matHolsterRed);
      strap1.position.set(0, -0.16, 0);
      lg.add(strap1);
      const strap2 = new THREE.Mesh(regG(new THREE.BoxGeometry(0.41, 0.07, 0.45)), matHolsterRed);
      strap2.position.set(0, -0.32, 0);
      lg.add(strap2);
      const pouch = new THREE.Mesh(regG(new THREE.BoxGeometry(0.14, 0.28, 0.26)), matHolsterRed);
      pouch.position.set(0.23, -0.24, 0);
      pouch.castShadow = true;
      lg.add(pouch);
      // Twin metallic miniature batons clipped to thigh holster
      for (const bz of [-0.07, 0.07]) {
        const baton = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.036, 0.036, 0.34, 8)), matSteel);
        baton.position.set(0.26, -0.22, bz);
        lg.add(baton);
        const cap = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8)), matHolsterRed);
        cap.position.set(0.26, -0.07, bz);
        lg.add(cap);
      }
    }

    bodyPivot.add(lg);
    return lg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Articulated Monkey Tail (6 curved segments behind hips)
  const tailSegments: THREE.Group[] = [];
  let tailParent: THREE.Object3D = bodyPivot;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group();
    if (i === 0) seg.position.set(0, 0.88, -0.25);
    else seg.position.set(0, 0, -0.24);
    const r = 0.065 - i * 0.006;
    const cyl = new THREE.Mesh(regG(new THREE.CylinderGeometry(r, r * 0.9, 0.28, 8)), i === 5 ? matGold : matFur);
    cyl.rotation.x = Math.PI / 2;
    cyl.position.z = -0.12;
    cyl.castShadow = true;
    seg.add(cyl);
    tailParent.add(seg);
    tailSegments.push(seg);
    tailParent = seg;
  }

  // Torso (teen agile martial-artist look with open vest + fur chest)
  const torso = new THREE.Group();
  torso.position.y = 0.97;
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(regG(new THREE.BoxGeometry(0.8, 0.78, 0.44)), matFur);
  chest.position.y = 0.39;
  chest.castShadow = true;
  torso.add(chest);

  // Golden chest sash & subtle tan chest fur patch
  const chestPatch = new THREE.Mesh(regG(new THREE.BoxGeometry(0.46, 0.52, 0.06)), matSkinPeach);
  chestPatch.position.set(0, 0.42, 0.22);
  torso.add(chestPatch);

  const sash = new THREE.Mesh(regG(new THREE.BoxGeometry(0.86, 0.14, 0.5)), matHolsterRed);
  sash.position.set(0, 0.44, 0);
  sash.rotation.z = 0.58;
  torso.add(sash);

  const neck = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.17, 0.19, 0.15, 12)), matSkinPeach);
  neck.position.y = 0.84;
  torso.add(neck);

  // Expressive Monkey-Humanoid Head
  const head = new THREE.Group();
  head.position.y = 1.18;
  torso.add(head);

  const headCyl = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.33, 0.33, 0.54, 20)), matHead);
  headCyl.rotation.y = Math.PI;
  headCyl.castShadow = true;
  head.add(headCyl);

  // Monkey ears on both sides!
  for (const sx of [-1, 1]) {
    const earOuter = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12)), matFur);
    earOuter.rotation.z = Math.PI / 2;
    earOuter.position.set(sx * 0.36, 0.03, 0.0);
    earOuter.castShadow = true;
    head.add(earOuter);
    const earInner = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.085, 0.085, 0.095, 10)), matSkinPeach);
    earInner.rotation.z = Math.PI / 2;
    earInner.position.set(sx * 0.37, 0.03, 0.01);
    head.add(earInner);
  }

  // Golden circlet headband + spiky amber monkey fur crown
  const circlet = new THREE.Mesh(regG(new THREE.TorusGeometry(0.34, 0.035, 8, 20)), matGold);
  circlet.rotation.x = Math.PI / 2;
  circlet.position.y = 0.22;
  head.add(circlet);

  const furTop = new THREE.Mesh(regG(new THREE.SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)), matFur);
  furTop.position.y = 0.19;
  head.add(furTop);
  // Teen spiky hair tufts
  for (let i = 0; i < 4; i++) {
    const tuft = new THREE.Mesh(regG(new THREE.ConeGeometry(0.12, 0.32, 6)), matFur);
    tuft.position.set((i - 1.5) * 0.13, 0.44, -0.02 + (i % 2) * 0.08);
    tuft.rotation.set(-0.35, 0, (i - 1.5) * 0.28);
    head.add(tuft);
  }
  // Golden stud ornament at center of headband
  const jewel = new THREE.Mesh(regG(new THREE.OctahedronGeometry(0.075, 0)), matGold);
  jewel.position.set(0, 0.23, 0.34);
  head.add(jewel);

  // Dynamic 3D Eyebrows for emotional expressions!
  const browMat = regM(new THREE.MeshStandardMaterial({ color: 0x3b210e, roughness: 0.6 }));
  const leftBrow = new THREE.Mesh(regG(new THREE.BoxGeometry(0.18, 0.045, 0.05)), browMat);
  leftBrow.position.set(-0.13, 0.13, 0.32);
  head.add(leftBrow);
  const rightBrow = new THREE.Mesh(regG(new THREE.BoxGeometry(0.18, 0.045, 0.05)), browMat);
  rightBrow.position.set(0.13, 0.13, 0.32);
  head.add(rightBrow);

  // Arms with visible CLAWS on hands!
  const rightHandAnchor = new THREE.Object3D();
  const makeArm = (sx: number) => {
    const ag = new THREE.Group();
    ag.position.set(sx * 0.52, 0.69, 0);
    const shoulder = new THREE.Mesh(regG(new THREE.SphereGeometry(0.16, 12, 12)), matFur);
    ag.add(shoulder);
    const upper = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.13, 0.12, 0.36, 12)), matFur);
    upper.position.y = -0.19;
    upper.castShadow = true;
    ag.add(upper);
    // Wrist rope wrap
    const wristWrap = new THREE.Mesh(regG(new THREE.TorusGeometry(0.125, 0.032, 6, 12)), matRope);
    wristWrap.rotation.x = Math.PI / 2;
    wristWrap.position.y = -0.44;
    ag.add(wristWrap);
    const forearm = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.12, 0.115, 0.24, 12)), matSkinPeach);
    forearm.position.y = -0.46;
    forearm.castShadow = true;
    ag.add(forearm);
    const hand = createLegoHand(0xf2c89d, geos, mats, true); // CLAWS!
    hand.position.y = -0.56;
    ag.add(hand);
    if (sx === 1) {
      rightHandAnchor.position.set(0, -0.74, 0.12);
      ag.add(rightHandAnchor);
    }
    torso.add(ag);
    return ag;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // --- 5 Immortality Protection Orbs orbiting Wukong ---
  const immortalityOrbs: THREE.Mesh[] = [];
  const orbMat = regM(
    new THREE.MeshStandardMaterial({
      color: 0x52ffb8,
      emissive: 0x00d98b,
      emissiveIntensity: 1.0,
      roughness: 0.15,
      metalness: 0.3,
    })
  );
  const orbGeo = regG(new THREE.OctahedronGeometry(0.13, 1));
  for (let i = 0; i < 5; i++) {
    const orb = new THREE.Mesh(orbGeo, orbMat);
    root.add(orb);
    immortalityOrbs.push(orb);
  }

  // --- Potion Strength Buff Aura ---
  const buffAura = new THREE.Mesh(
    regG(new THREE.TorusGeometry(1.1, 0.06, 8, 28)),
    regM(
      new THREE.MeshBasicMaterial({
        color: 0x22e58b,
        transparent: true,
        opacity: 0.72,
      })
    )
  );
  buffAura.rotation.x = Math.PI / 2;
  buffAura.position.y = 0.25;
  buffAura.visible = false;
  root.add(buffAura);

  // --- Flying Cloud (Nuvem Voadora) ---
  const cloudGroup = new THREE.Group();
  cloudGroup.position.set(0, -0.15, 0);
  const cloudMat = regM(
    new THREE.MeshStandardMaterial({
      color: 0xfff8df,
      emissive: 0xffd166,
      emissiveIntensity: 0.35,
      roughness: 0.55,
      metalness: 0.05,
    })
  );
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 0.95],
    [-0.78, -0.05, 0.12, 0.72],
    [0.78, -0.05, -0.1, 0.74],
    [0.05, -0.08, -0.82, 0.72],
    [-0.08, -0.08, 0.85, 0.68],
    [-0.55, -0.12, -0.62, 0.58],
    [0.55, -0.12, 0.62, 0.58],
  ];
  for (const [px, py, pz, r] of puffs) {
    const puff = new THREE.Mesh(regG(new THREE.SphereGeometry(r, 12, 10)), cloudMat);
    puff.scale.set(1.15, 0.56, 1.15);
    puff.position.set(px, py, pz);
    puff.castShadow = true;
    cloudGroup.add(puff);
  }
  cloudGroup.visible = false;
  root.add(cloudGroup);

  // --- Dynamic Magical Apprentice Staff (18 deformable articulated segments!) ---
  const staffGroup = new THREE.Group();
  const STAFF_SEGS = 18;
  const staffSegments: THREE.Mesh[] = [];
  const staffCoreMat = regM(
    new THREE.MeshPhysicalMaterial({
      color: 0xc92a2a,
      emissive: 0x5c1111,
      emissiveIntensity: 0.25,
      roughness: 0.2,
      metalness: 0.45,
      clearcoat: 0.85,
    })
  );
  const segGeo = regG(new THREE.CylinderGeometry(0.068, 0.068, 1.0, 10));
  for (let i = 0; i < STAFF_SEGS; i++) {
    const m = new THREE.Mesh(segGeo, staffCoreMat);
    m.castShadow = true;
    staffGroup.add(m);
    staffSegments.push(m);
  }
  const capGeo = regG(new THREE.CylinderGeometry(0.115, 0.105, 0.36, 12));
  const staffCapA = new THREE.Mesh(capGeo, matGold);
  const staffCapB = new THREE.Mesh(capGeo, matGold);
  staffGroup.add(staffCapA, staffCapB);

  // Laser beam attached dynamically to staff tip
  const laserBeam = new THREE.Mesh(
    regG(new THREE.CylinderGeometry(0.24, 0.16, 1, 10)),
    regM(
      new THREE.MeshBasicMaterial({
        color: 0xff4ddb,
        transparent: true,
        opacity: 0.88,
      })
    )
  );
  laserBeam.visible = false;
  staffGroup.add(laserBeam);

  // Pre-allocated math helpers for zero-GC staff deformation
  const _pPrev = new THREE.Vector3();
  const _pCurr = new THREE.Vector3();
  const _pMid = new THREE.Vector3();
  const _pDir = new THREE.Vector3();
  const _upY = new THREE.Vector3(0, 1, 0);
  const _localHand = new THREE.Vector3();
  const _handWorld = new THREE.Vector3();
  const _staffColorTarget = new THREE.Color();
  const staffWorldTip = new THREE.Vector3();

  let droopAmt = 0;
  let liquidAmt = 0;
  let whipAmt = 0;
  let extendAmt = 0;

  const updateStaff = (
    mode: StaffMode,
    emotion: EmotionState,
    elapsed: number,
    dt: number,
    customTarget?: THREE.Vector3 | null,
    throwPos?: THREE.Vector3 | null,
    isLaserActive = false
  ) => {
    // Smooth transitions between staff physical states
    const targetDroop = mode === StaffMode.Sad || (mode === StaffMode.Normal && emotion === EmotionState.Triste) ? 1 : 0;
    const targetLiquid = mode === StaffMode.Liquid ? 1 : 0;
    const targetWhip = mode === StaffMode.Whip ? 1 : 0;
    const targetExtend = mode === StaffMode.Extend ? 1 : 0;

    droopAmt = THREE.MathUtils.damp(droopAmt, targetDroop, 7, dt);
    liquidAmt = THREE.MathUtils.damp(liquidAmt, targetLiquid, 8, dt);
    whipAmt = THREE.MathUtils.damp(whipAmt, targetWhip, 12, dt);
    extendAmt = THREE.MathUtils.damp(extendAmt, targetExtend, 10, dt);

    // Emotion-based staff glow color
    if (mode === StaffMode.Laser || isLaserActive) {
      _staffColorTarget.setHex(0xff3ec9);
      staffCoreMat.emissive.setHex(0xff1fa9);
      staffCoreMat.emissiveIntensity = 1.1;
    } else if (mode === StaffMode.Liquid) {
      _staffColorTarget.setHex(0x42e2ff);
      staffCoreMat.emissive.setHex(0x118ab2);
      staffCoreMat.emissiveIntensity = 0.7;
    } else if (mode === StaffMode.Happy || emotion === EmotionState.Feliz) {
      _staffColorTarget.setHex(0xf5a623);
      staffCoreMat.emissive.setHex(0x9e5f00);
      staffCoreMat.emissiveIntensity = 0.5;
    } else if (droopAmt > 0.35) {
      _staffColorTarget.setHex(0x6c757d);
      staffCoreMat.emissive.setHex(0x212529);
      staffCoreMat.emissiveIntensity = 0.1;
    } else {
      _staffColorTarget.setHex(0xc92a2a);
      staffCoreMat.emissive.setHex(0x5c1111);
      staffCoreMat.emissiveIntensity = 0.25;
    }
    staffCoreMat.color.lerp(_staffColorTarget, Math.min(1, dt * 8));

    // If thrown or returning, float freely in world space spinning!
    if ((mode === StaffMode.Thrown || mode === StaffMode.Returning) && throwPos) {
      const length = 3.2;
      const angle = elapsed * 24;
      for (let i = 0; i < STAFF_SEGS; i++) {
        const t = i / (STAFF_SEGS - 1) - 0.5;
        const seg = staffSegments[i];
        seg.position.set(
          throwPos.x + Math.cos(angle) * t * length,
          throwPos.y + Math.sin(elapsed * 12) * 0.15,
          throwPos.z + Math.sin(angle) * t * length
        );
        seg.scale.set(1.15, length / (STAFF_SEGS - 1) + 0.08, 1.15);
        seg.rotation.set(0, -angle, Math.PI / 2);
      }
      staffCapA.position.set(throwPos.x - Math.cos(angle) * length * 0.52, throwPos.y, throwPos.z - Math.sin(angle) * length * 0.52);
      staffCapB.position.set(throwPos.x + Math.cos(angle) * length * 0.52, throwPos.y, throwPos.z + Math.sin(angle) * length * 0.52);
      staffCapA.rotation.set(0, -angle, Math.PI / 2);
      staffCapB.rotation.set(0, -angle, Math.PI / 2);
      laserBeam.visible = false;
      staffWorldTip.copy(staffCapB.position);
      return;
    }

    rightHandAnchor.getWorldPosition(_handWorld);

    // If swinging on anchor, stretch taut between hand and world anchor!
    if (mode === StaffMode.Swing && customTarget) {
      const dist = _handWorld.distanceTo(customTarget);
      const segLen = dist / STAFF_SEGS;
      for (let i = 0; i < STAFF_SEGS; i++) {
        const t0 = i / STAFF_SEGS;
        const t1 = (i + 1) / STAFF_SEGS;
        _pPrev.lerpVectors(_handWorld, customTarget, t0);
        _pCurr.lerpVectors(_handWorld, customTarget, t1);
        _pMid.addVectors(_pPrev, _pCurr).multiplyScalar(0.5);
        _pDir.subVectors(_pCurr, _pPrev).normalize();
        const seg = staffSegments[i];
        seg.position.copy(_pMid);
        seg.quaternion.setFromUnitVectors(_upY, _pDir);
        seg.scale.set(0.92, segLen * 1.12, 0.92);
      }
      staffCapA.position.copy(_handWorld);
      staffCapB.position.copy(customTarget);
      staffCapA.quaternion.setFromUnitVectors(_upY, _pDir);
      staffCapB.quaternion.setFromUnitVectors(_upY, _pDir);
      laserBeam.visible = false;
      staffWorldTip.copy(customTarget);
      return;
    }

    // Standard / Emotional / Liquid / Whip / Extend spine computed in character root facing space
    const fwdX = Math.sin(root.rotation.y);
    const fwdZ = Math.cos(root.rotation.y);
    const rgtX = Math.cos(root.rotation.y);
    const rgtZ = -Math.sin(root.rotation.y);

    const isHappyPose = mode === StaffMode.Happy || (mode === StaffMode.Normal && emotion === EmotionState.Feliz);
    const baseLen = isHappyPose ? 4.4 : 3.2;
    const extLen = extendAmt > 0.05 ? baseLen + extendAmt * 16.5 : baseLen;
    const totalLen = whipAmt > 0.1 ? extLen + whipAmt * 5.8 : extLen;

    const getPoint = (t: number, out: THREE.Vector3) => {
      // Base grip offset near t = 0.25
      const s = t - 0.18;
      if (extendAmt > 0.05) {
        // Dramatic forward-and-upward extension pole!
        const d = t * totalLen;
        out.set(
          _handWorld.x + fwdX * d * 0.96,
          Math.max(0.2, _handWorld.y + d * 0.28),
          _handWorld.z + fwdZ * d * 0.96
        );
      } else if (whipAmt > 0.05) {
        // Elastic whip snapping outward in dynamic S-curve
        const d = t * totalLen;
        const wave = Math.sin(t * Math.PI * 3.2 - elapsed * 24) * t * 1.45 * whipAmt;
        const lift = Math.sin(t * Math.PI) * 0.75;
        out.set(
          _handWorld.x + fwdX * d + rgtX * wave,
          Math.max(0.25, _handWorld.y + lift * whipAmt),
          _handWorld.z + fwdZ * d + rgtZ * wave
        );
      } else if (liquidAmt > 0.05) {
        // Liquid undulating serpentine mercury staff floating smoothly!
        const d = s * (totalLen + 1.8);
        const waveX = Math.sin(t * 7.5 - elapsed * 9.0) * 0.65 * liquidAmt;
        const waveY = Math.cos(t * 6.0 - elapsed * 7.5) * 0.55 * liquidAmt;
        out.set(
          _handWorld.x + fwdX * d * 0.8 + rgtX * waveX,
          Math.max(0.25, _handWorld.y + 0.5 + t * 1.5 + waveY),
          _handWorld.z + fwdZ * d * 0.8 + rgtZ * waveX
        );
      } else {
        // Normal / Happy (proud upright) / Sad (limp drooping wet noodle!)
        const upAngle = isHappyPose ? 0.98 : 0.65;
        const fwdBias = isHappyPose ? 0.14 : 0.76;
        const lx = fwdX * s * totalLen * fwdBias;
        const lz = fwdZ * s * totalLen * fwdBias;
        const ly = s * totalLen * upAngle;

        // Sad droop bends downward quadratically with sad wobble
        const droopFactor = droopAmt * Math.max(0, t - 0.15);
        const wobble = droopAmt * Math.sin(elapsed * 4.5 + t * 4) * 0.14 * t;
        const sagY = -droopFactor * droopFactor * 3.6;
        const sagFwd = droopFactor * 1.35;

        out.set(
          _handWorld.x + lx + fwdX * sagFwd + rgtX * wobble,
          Math.max(0.12, _handWorld.y + ly + sagY),
          _handWorld.z + lz + fwdZ * sagFwd + rgtZ * wobble
        );
      }
      return out;
    };

    for (let i = 0; i < STAFF_SEGS; i++) {
      const t0 = i / STAFF_SEGS;
      const t1 = (i + 1) / STAFF_SEGS;
      getPoint(t0, _pPrev);
      getPoint(t1, _pCurr);
      _pMid.addVectors(_pPrev, _pCurr).multiplyScalar(0.5);
      _pDir.subVectors(_pCurr, _pPrev);
      const segLen = Math.max(0.05, _pDir.length());
      _pDir.divideScalar(segLen);

      const seg = staffSegments[i];
      seg.position.copy(_pMid);
      seg.quaternion.setFromUnitVectors(_upY, _pDir);
      // Liquid mode thickens/thins organically
      const rad = liquidAmt > 0.05
        ? 0.85 + Math.sin(t0 * 10 - elapsed * 10) * 0.45 * liquidAmt
        : (whipAmt > 0.05 ? THREE.MathUtils.lerp(1.15, 0.45, t0) : 1.0);
      seg.scale.set(rad, segLen * 1.15, rad);
    }

    getPoint(0, _localHand);
    staffCapA.position.copy(_localHand);
    getPoint(1, staffWorldTip);
    staffCapB.position.copy(staffWorldTip);
    staffCapA.quaternion.copy(staffSegments[0].quaternion);
    staffCapB.quaternion.copy(staffSegments[STAFF_SEGS - 1].quaternion);

    // Laser beam shooting straight forward from tip
    if (isLaserActive || mode === StaffMode.Laser) {
      const beamLen = 22;
      laserBeam.visible = true;
      _pDir.set(fwdX, 0, fwdZ);
      laserBeam.position.set(
        staffWorldTip.x + fwdX * beamLen * 0.5,
        staffWorldTip.y,
        staffWorldTip.z + fwdZ * beamLen * 0.5
      );
      laserBeam.quaternion.setFromUnitVectors(_upY, _pDir);
      const pulse = 0.8 + Math.sin(elapsed * 45) * 0.35;
      laserBeam.scale.set(pulse, beamLen, pulse);
    } else {
      laserBeam.visible = false;
    }
  };

  const updateEmotionFace = (emotion: EmotionState, elapsed: number, dt: number) => {
    let targetLY = 0.13;
    let targetRY = 0.13;
    let targetLZ = 0;
    let targetRZ = 0;
    if (emotion === EmotionState.Feliz) {
      targetLY = 0.17; targetRY = 0.17; targetLZ = 0.16; targetRZ = -0.16;
    } else if (emotion === EmotionState.Triste) {
      targetLY = 0.11; targetRY = 0.11; targetLZ = -0.36; targetRZ = 0.36;
    } else if (emotion === EmotionState.Irritado) {
      targetLY = 0.1; targetRY = 0.1; targetLZ = 0.38; targetRZ = -0.38;
    } else if (emotion === EmotionState.Focado) {
      targetLY = 0.11; targetRY = 0.11; targetLZ = 0.2; targetRZ = -0.2;
    }
    leftBrow.position.y = THREE.MathUtils.damp(leftBrow.position.y, targetLY, 10, dt);
    rightBrow.position.y = THREE.MathUtils.damp(rightBrow.position.y, targetRY, 10, dt);
    leftBrow.rotation.z = THREE.MathUtils.damp(leftBrow.rotation.z, targetLZ, 10, dt);
    rightBrow.rotation.z = THREE.MathUtils.damp(rightBrow.rotation.z, targetRZ, 10, dt);

    // Tail emotion animation!
    for (let i = 0; i < tailSegments.length; i++) {
      const seg = tailSegments[i];
      if (emotion === EmotionState.Triste) {
        seg.rotation.x = THREE.MathUtils.damp(seg.rotation.x, -0.26, 6, dt);
        seg.rotation.y = Math.sin(elapsed * 2 + i * 0.4) * 0.05;
      } else if (emotion === EmotionState.Feliz) {
        seg.rotation.x = THREE.MathUtils.damp(seg.rotation.x, 0.34, 8, dt);
        seg.rotation.y = Math.sin(elapsed * 6.5 + i * 0.65) * 0.2;
      } else {
        seg.rotation.x = THREE.MathUtils.damp(seg.rotation.x, 0.16, 7, dt);
        seg.rotation.y = Math.sin(elapsed * 3.8 + i * 0.55) * 0.14;
      }
    }
  };

  const shadow = addContactShadow(root, textures, geos, mats, 0.9);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadow,
    leftBrow,
    rightBrow,
    tailSegments,
    staffGroup,
    staffSegments,
    staffCapA,
    staffCapB,
    laserBeam,
    cloudGroup,
    immortalityOrbs,
    buffAura,
    rightHandAnchor,
    staffWorldTip,
    updateStaff,
    updateEmotionFace,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export function createEnemyRig(textures: TextureLibrary): EnemyRig {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const regG = <T extends THREE.BufferGeometry>(g: T) => { geos.push(g); return g; };
  const regM = <T extends THREE.Material>(m: T) => { mats.push(m); return m; };

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const bodyMat = regM(new THREE.MeshPhysicalMaterial({ map: textures.enemyTorso, roughness: 0.32, metalness: 0.25, clearcoat: 0.55 }));
  const darkMat = regM(new THREE.MeshStandardMaterial({ color: 0x261f33, roughness: 0.45, metalness: 0.35 }));
  const headMat = regM(new THREE.MeshPhysicalMaterial({ map: textures.enemyHead, roughness: 0.28, metalness: 0.15, clearcoat: 0.6 }));
  const neonMat = regM(new THREE.MeshStandardMaterial({ color: 0x9ef01a, emissive: 0x70e000, emissiveIntensity: 0.8 }));

  const hips = new THREE.Mesh(regG(new THREE.BoxGeometry(0.76, 0.26, 0.44)), darkMat);
  hips.position.y = 0.82;
  bodyPivot.add(hips);

  const makeLeg = (sx: number) => {
    const lg = new THREE.Group();
    lg.position.set(sx * 0.2, 0.76, 0);
    const l = new THREE.Mesh(regG(new THREE.BoxGeometry(0.35, 0.62, 0.42)), darkMat);
    l.position.y = -0.31;
    l.castShadow = true;
    lg.add(l);
    const foot = new THREE.Mesh(regG(new THREE.BoxGeometry(0.35, 0.16, 0.5)), darkMat);
    foot.position.set(0, -0.68, 0.05);
    lg.add(foot);
    bodyPivot.add(lg);
    return lg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const torso = new THREE.Group();
  torso.position.y = 0.95;
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(regG(new THREE.BoxGeometry(0.84, 0.78, 0.48)), bodyMat);
  chest.position.y = 0.39;
  chest.castShadow = true;
  torso.add(chest);

  const head = new THREE.Group();
  head.position.y = 1.15;
  torso.add(head);

  const hc = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.32, 0.32, 0.52, 16)), headMat);
  hc.rotation.y = Math.PI;
  hc.castShadow = true;
  head.add(hc);

  // Tactical helmet crest
  const helmet = new THREE.Mesh(regG(new THREE.BoxGeometry(0.72, 0.24, 0.66)), darkMat);
  helmet.position.set(0, 0.26, -0.02);
  head.add(helmet);
  const crest = new THREE.Mesh(regG(new THREE.BoxGeometry(0.14, 0.22, 0.52)), neonMat);
  crest.position.set(0, 0.4, 0);
  head.add(crest);

  const makeArm = (sx: number) => {
    const ag = new THREE.Group();
    ag.position.set(sx * 0.54, 0.68, 0);
    const a = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.135, 0.125, 0.58, 10)), darkMat);
    a.position.y = -0.28;
    a.castShadow = true;
    ag.add(a);
    const h = createLegoHand(0x9ef01a, geos, mats, false);
    h.position.y = -0.56;
    ag.add(h);
    if (sx === 1) {
      // Glowing purple-lime shock baton!
      const baton = new THREE.Mesh(regG(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8)), neonMat);
      baton.rotation.x = Math.PI / 2;
      baton.position.set(0, -0.74, 0.36);
      ag.add(baton);
    }
    torso.add(ag);
    return ag;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Floating enemy HP bar
  const hpBarBg = new THREE.Mesh(
    regG(new THREE.PlaneGeometry(1.15, 0.14)),
    regM(new THREE.MeshBasicMaterial({ color: 0x11151d, side: THREE.DoubleSide }))
  );
  hpBarBg.position.set(0, 2.75, 0);
  root.add(hpBarBg);

  const hpBarFill = new THREE.Mesh(
    regG(new THREE.PlaneGeometry(1.06, 0.09)),
    regM(new THREE.MeshBasicMaterial({ color: 0xff4d6d, side: THREE.DoubleSide }))
  );
  hpBarFill.position.set(0, 2.75, 0.01);
  root.add(hpBarFill);

  const shadow = addContactShadow(root, textures, geos, mats, 0.85);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadow,
    hpBarBg,
    hpBarFill,
    bodyMat,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
