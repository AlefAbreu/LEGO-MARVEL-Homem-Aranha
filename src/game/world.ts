import * as THREE from 'three';
import { TextureLibrary } from './textures';

export interface BuildingBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  climbable: boolean;
  isGoalPlatform?: boolean;
}

export interface DestructibleProp {
  id: number;
  mesh: THREE.Group;
  position: THREE.Vector3;
  radius: number;
  hp: number;
  destroyed: boolean;
  color: number;
  kind: 'crate' | 'barrel' | 'trash' | 'box';
}

export interface PotionPickup {
  id: number;
  mesh: THREE.Group;
  position: THREE.Vector3;
  kind: 'strength' | 'explosion';
  collected: boolean;
  respawnTimer: number;
}

export interface MovingCar {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  lanePos: number;
  pos: number;
  min: number;
  max: number;
  speed: number;
  dir: number;
}

export interface WorldData {
  group: THREE.Group;
  buildings: BuildingBox[];
  swingAnchors: THREE.Vector3[];
  destructibles: DestructibleProp[];
  potions: PotionPickup[];
  cars: MovingCar[];
  beaconGroup: THREE.Group;
  beaconRing: THREE.Mesh;
  fountainSpout: THREE.Mesh;
  update: (dt: number, elapsed: number, markerTarget: THREE.Vector3 | null) => void;
  getGroundHeight: (x: number, z: number, currentY: number) => number;
  findWallContact: (x: number, y: number, z: number, radius: number) => {
    hit: boolean;
    normalX: number;
    normalZ: number;
    building: BuildingBox | null;
    pushX: number;
    pushZ: number;
  };
  findBestSwingAnchor: (pos: THREE.Vector3, forward: THREE.Vector3, maxRange?: number) => THREE.Vector3 | null;
  dispose: () => void;
}

export const WORLD_SPOTS = {
  spiderStart: new THREE.Vector3(0, 0.25, 36),
  wukongMeet: new THREE.Vector3(0, 0.25, -4),
  plazaCenter: new THREE.Vector3(0, 0.25, -14),
  elevatedPlatform: new THREE.Vector3(24, 12.2, -24),
  finalPark: new THREE.Vector3(0, 0.25, -72),
};

export function createLegoCityWorld(textures: TextureLibrary): WorldData {
  const group = new THREE.Group();
  const buildings: BuildingBox[] = [];
  const swingAnchors: THREE.Vector3[] = [];
  const destructibles: DestructibleProp[] = [];
  const potions: PotionPickup[] = [];
  const cars: MovingCar[] = [];

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Glossy LEGO plastic & architectural materials
  const matRoad = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.roadAsphalt,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  const matCrosswalk = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.crosswalk,
      roughness: 0.72,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const matSidewalk = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.studSidewalk,
      roughness: 0.42,
      metalness: 0.04,
    })
  );
  const matRoof = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.studRoof,
      roughness: 0.46,
      metalness: 0.08,
    })
  );
  const matPlaza = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plazaTile,
      roughness: 0.36,
      metalness: 0.04,
    })
  );
  const matGrass = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.grassStud,
      roughness: 0.55,
      metalness: 0.02,
    })
  );

  // Far horizon ground (prevents any floating slab look)
  const horizonGround = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(520, 520)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4858, roughness: 0.88, metalness: 0.05 }))
  );
  horizonGround.rotation.x = -Math.PI / 2;
  horizonGround.position.y = -0.05;
  horizonGround.receiveShadow = true;
  group.add(horizonGround);

  // Main avenue road along Z axis (x: -8..8)
  const mainRoadGeo = trackGeo(new THREE.PlaneGeometry(16, 220));
  const mainRoad = new THREE.Mesh(mainRoadGeo, matRoad);
  mainRoad.rotation.x = -Math.PI / 2;
  mainRoad.position.set(0, 0.01, -15);
  mainRoad.receiveShadow = true;
  group.add(mainRoad);

  // Cross avenues along X axis
  for (const cz of [24, -14, -46]) {
    const crossRoad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 160)), matRoad);
    crossRoad.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    crossRoad.position.set(0, 0.02, cz);
    crossRoad.receiveShadow = true;
    group.add(crossRoad);

    // Crosswalks on main avenue
    for (const cwOffset of [-8.8, 8.8]) {
      const cw = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 3.6)), matCrosswalk);
      cw.rotation.x = -Math.PI / 2;
      cw.position.set(0, 0.035, cz + cwOffset);
      cw.receiveShadow = true;
      group.add(cw);
    }
  }

  // Sidewalks flanking main avenue
  const makeSlab = (x: number, z: number, w: number, d: number, h: number, mat: THREE.Material, yBase = 0) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, yBase + h * 0.5, z);
    m.receiveShadow = true;
    m.castShadow = false;
    group.add(m);
    return m;
  };

  makeSlab(-12, 34, 8, 22, 0.25, matSidewalk);
  makeSlab(12, 34, 8, 22, 0.25, matSidewalk);
  makeSlab(-12, 6, 8, 22, 0.25, matSidewalk);
  makeSlab(12, 6, 8, 22, 0.25, matSidewalk);

  // Central Combat Plaza (open arena around 0, -14)
  makeSlab(0, -14, 42, 34, 0.24, matPlaza);

  // Subtle decorative center medallion on combat plaza
  const medallion = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(5.6, 6.0, 0.08, 24)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xe8b948, roughness: 0.35, metalness: 0.35 }))
  );
  medallion.position.set(0, 0.26, -14);
  medallion.receiveShadow = true;
  group.add(medallion);
  const medallionInner = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.4, 4.4, 0.1, 24)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xc93b32, roughness: 0.38, metalness: 0.1 }))
  );
  medallionInner.position.set(0, 0.265, -14);
  medallionInner.receiveShadow = true;
  group.add(medallionInner);

  // Final Open Park / Central Plaza (North end, z: -72)
  makeSlab(0, -72, 64, 44, 0.25, matGrass);
  makeSlab(0, -72, 24, 24, 0.28, matPlaza);

  // Park Fountain (composite multi-part LEGO sculpture)
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0.28, -72);
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6e1d5, roughness: 0.52, metalness: 0.05 }));
  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x35b3eb,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1,
      transparent: true,
      opacity: 0.85,
    })
  );
  const basin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.5, 4.8, 1.1, 16)), stoneMat);
  basin.position.y = 0.55;
  basin.castShadow = true;
  basin.receiveShadow = true;
  fountainGroup.add(basin);
  const waterDisk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.0, 4.0, 0.85, 16)), waterMat);
  waterDisk.position.y = 0.62;
  fountainGroup.add(waterDisk);
  const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.65, 0.95, 2.8, 12)), stoneMat);
  pillar.position.y = 1.9;
  pillar.castShadow = true;
  fountainGroup.add(pillar);
  const topBowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.8, 0.9, 0.7, 12)), stoneMat);
  topBowl.position.y = 3.2;
  fountainGroup.add(topBowl);
  const fountainSpout = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.55, 2.6, 10)), waterMat);
  fountainSpout.position.y = 4.6;
  fountainSpout.rotation.x = Math.PI;
  fountainGroup.add(fountainSpout);
  group.add(fountainGroup);

  // Park celebratory golden arch at entrance of final plaza
  const archGold = trackMat(new THREE.MeshPhysicalMaterial({ color: 0xf5b726, roughness: 0.25, metalness: 0.65, clearcoat: 0.6 }));
  const archRed = trackMat(new THREE.MeshPhysicalMaterial({ color: 0xd62229, roughness: 0.28, metalness: 0.1, clearcoat: 0.6 }));
  for (const sx of [-6.5, 6.5]) {
    const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 9, 1.6)), archRed);
    col.position.set(sx, 4.75, -52);
    col.castShadow = true;
    group.add(col);
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.8, 2.1)), archGold);
    cap.position.set(sx, 9.4, -52);
    group.add(cap);
  }
  const archBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(15.2, 1.2, 1.8)), archGold);
  archBeam.position.set(0, 9.9, -52);
  archBeam.castShadow = true;
  group.add(archBeam);

  // Helper to build a rich composite LEGO Skyscraper
  const facadeMats = {
    brick: trackMat(new THREE.MeshStandardMaterial({ map: textures.brickFacade, roughness: 0.56, metalness: 0.05 })),
    glass: trackMat(
      new THREE.MeshPhysicalMaterial({
        map: textures.glassFacade,
        roughness: 0.18,
        metalness: 0.35,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      })
    ),
    deco: trackMat(new THREE.MeshStandardMaterial({ map: textures.artDecoFacade, roughness: 0.44, metalness: 0.12 })),
    terracotta: trackMat(new THREE.MeshStandardMaterial({ map: textures.terracottaFacade, roughness: 0.52, metalness: 0.06 })),
  };
  const matTrim = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.42, metalness: 0.08 }));
  const matDarkMetal = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4452, roughness: 0.35, metalness: 0.65 }));
  const matWoodTank = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f5b38, roughness: 0.72, metalness: 0.05 }));
  const matAwningRed = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9382e, roughness: 0.38, metalness: 0.05 }));
  const matAwningGreen = trackMat(new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.38, metalness: 0.05 }));

  const addBuilding = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    style: keyof typeof facadeMats,
    opts?: { waterTower?: boolean; spire?: boolean; awning?: boolean; isGoalPlatform?: boolean; climbable?: boolean }
  ) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(cx, 0, cz);

    // Base plinth
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.5, 1.4, d + 0.5)), matTrim);
    base.position.y = 0.7;
    base.receiveShadow = true;
    base.castShadow = true;
    bGroup.add(base);

    // Main shaft
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), facadeMats[style]);
    body.position.y = h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);

    // Cornice roof rim
    const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.8, 0.9, d + 0.8)), matTrim);
    cornice.position.y = h + 0.1;
    cornice.castShadow = true;
    cornice.receiveShadow = true;
    bGroup.add(cornice);

    // Accessible studded roof deck
    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.2, 0.25, d - 0.2)), matRoof);
    roof.position.y = h + 0.12;
    roof.receiveShadow = true;
    bGroup.add(roof);

    // Parapet rails (low visual rim)
    const paraH = 0.65;
    const pMat = opts?.isGoalPlatform
      ? trackMat(new THREE.MeshPhysicalMaterial({ color: 0xf5b726, roughness: 0.25, metalness: 0.6, clearcoat: 0.6 }))
      : matTrim;
    const pf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.5, paraH, 0.45)), pMat);
    pf.position.set(0, h + 0.45, d * 0.5);
    bGroup.add(pf);
    const pb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.5, paraH, 0.45)), pMat);
    pb.position.set(0, h + 0.45, -d * 0.5);
    bGroup.add(pb);

    // Rooftop details: AC unit
    const ac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.3, 1.8)), matDarkMetal);
    ac.position.set(-w * 0.22, h + 0.85, -d * 0.18);
    ac.castShadow = true;
    bGroup.add(ac);

    // Optional iconic NY water tower
    if (opts?.waterTower) {
      const wt = new THREE.Group();
      wt.position.set(w * 0.22, h + 0.25, d * 0.15);
      for (const lx of [-0.7, 0.7]) {
        for (const lz of [-0.7, 0.7]) {
          const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 2.2, 6)), matDarkMetal);
          leg.position.set(lx, 1.1, lz);
          wt.add(leg);
        }
      }
      const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.35, 1.35, 2.3, 12)), matWoodTank);
      barrel.position.y = 3.2;
      barrel.castShadow = true;
      wt.add(barrel);
      const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.55, 1.2, 12)), matDarkMetal);
      cone.position.y = 4.9;
      wt.add(cone);
      bGroup.add(wt);
    }

    // Optional spire / antenna
    if (opts?.spire) {
      const tier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.55, 4.2, d * 0.55)), facadeMats[style]);
      tier.position.y = h + 2.1;
      tier.castShadow = true;
      bGroup.add(tier);
      const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.55, 8.5, 8)), matDarkMetal);
      spire.position.y = h + 8.3;
      bGroup.add(spire);
    }

    // Street-level storefront awning
    if (opts?.awning) {
      const awnMat = cx < 0 ? matAwningRed : matAwningGreen;
      const awn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.7, 0.45, 2.4)), awnMat);
      awn.position.set(0, 3.8, d * 0.5 + 1.0);
      awn.rotation.x = 0.25;
      awn.castShadow = true;
      bGroup.add(awn);
    }

    // If this is the mission's Elevated Target Platform, highlight it with golden ring & glowing pad
    if (opts?.isGoalPlatform) {
      const pad = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(3.8, 4.2, 0.35, 24)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xffd147,
            emissive: 0xff9f1c,
            emissiveIntensity: 0.75,
            roughness: 0.25,
            metalness: 0.5,
          })
        )
      );
      pad.position.set(0, h + 0.36, 0);
      bGroup.add(pad);
    }

    group.add(bGroup);

    buildings.push({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      topY: h + 0.25,
      climbable: opts?.climbable !== false,
      isGoalPlatform: opts?.isGoalPlatform,
    });

    // Register web-swing anchors on building upper corners facing main avenue
    if (h >= 12) {
      const edgeX = cx < 0 ? cx + w * 0.5 : cx - w * 0.5;
      swingAnchors.push(new THREE.Vector3(edgeX, Math.min(h - 1, 22), cz - d * 0.28));
      swingAnchors.push(new THREE.Vector3(edgeX, Math.min(h - 1, 22), cz + d * 0.28));
      swingAnchors.push(new THREE.Vector3(edgeX, Math.min(h * 0.68, 15), cz));
    }
  };

  // --- City Blocks (playable canyon + combat plaza + elevated platform + skyline) ---
  // South Canyon (flanking Spider-Man start at z=36)
  addBuilding('sw_1', -20, 36, 15, 16, 28, 'brick', { waterTower: true, awning: true });
  addBuilding('se_1', 20, 36, 15, 16, 24, 'terracotta', { awning: true });
  addBuilding('sw_2', -20, 14, 15, 15, 32, 'glass', { spire: true });
  addBuilding('se_2', 20, 14, 15, 15, 22, 'deco', { waterTower: true, awning: true });

  // Stepping Ledge + Elevated Mission Tower (right side of plaza — ideal for Wukong's staff extend/vault!)
  addBuilding('step_ledge', 24, -10, 8, 7, 5.8, 'brick', { climbable: true });
  addBuilding('mission_tower', 24, -24, 12, 12, 12.0, 'deco', { isGoalPlatform: true, climbable: true });

  // West side framing Combat Plaza
  addBuilding('mw_1', -28, -14, 14, 18, 26, 'glass', { waterTower: true });
  addBuilding('nw_1', -24, -36, 14, 14, 30, 'terracotta', { spire: true });
  addBuilding('ne_1', 24, -40, 13, 12, 20, 'brick', { waterTower: true });

  // Flanking Final Park (west & east tall towers framing Central Park)
  addBuilding('pw_1', -40, -68, 15, 22, 34, 'deco', { spire: true });
  addBuilding('pw_2', -40, -94, 16, 16, 26, 'glass');
  addBuilding('pe_1', 40, -68, 15, 22, 29, 'brick', { waterTower: true });
  addBuilding('pe_2', 40, -94, 16, 16, 36, 'terracotta', { spire: true });

  // Distant decorative skyline backdrop (adds awesome NYC depth & horizon framing!)
  const farColors = [0x4c627a, 0x627386, 0x566474, 0x736c66, 0x3f546b];
  const farGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const farMat = trackMat(new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.15 }));
  const farCount = 34;
  const farSkyline = new THREE.InstancedMesh(farGeo, farMat, farCount);
  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();
  for (let i = 0; i < farCount; i++) {
    const angle = (i / farCount) * Math.PI * 2;
    const dist = 95 + (i % 4) * 18;
    const fx = Math.cos(angle) * dist;
    const fz = -24 + Math.sin(angle) * dist;
    const fw = 12 + (i % 3) * 5;
    const fd = 12 + ((i + 1) % 3) * 4;
    const fh = 26 + ((i * 7) % 44);
    dummy.position.set(fx, fh * 0.5, fz);
    dummy.scale.set(fw, fh, fd);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    farSkyline.setMatrixAt(i, dummy.matrix);
    colorObj.setHex(farColors[i % farColors.length]);
    farSkyline.setColorAt(i, colorObj);
  }
  farSkyline.instanceMatrix.needsUpdate = true;
  if (farSkyline.instanceColor) farSkyline.instanceColor.needsUpdate = true;
  farSkyline.computeBoundingSphere();
  group.add(farSkyline);

  // Additional swing anchors along the street lamp poles / park arch for smooth travel
  for (const az of [24, 10, -24, -40, -56]) {
    swingAnchors.push(new THREE.Vector3(-12, 16, az));
    swingAnchors.push(new THREE.Vector3(12, 16, az));
  }

  // --- LEGO Urban Props: Trees (composite), Street Lamps, Traffic Lights, Benches ---
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x734a2c, roughness: 0.78 }));
  const leafMat1 = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b9c3e, roughness: 0.45, metalness: 0.02 }));
  const leafMat2 = trackMat(new THREE.MeshStandardMaterial({ color: 0x52b545, roughness: 0.42, metalness: 0.02 }));

  const addLegoTree = (x: number, z: number, scale = 1) => {
    const t = new THREE.Group();
    t.position.set(x, 0.25, z);
    t.scale.setScalar(scale);
    const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 2.6, 8)), trunkMat);
    trunk.position.y = 1.3;
    trunk.castShadow = true;
    t.add(trunk);
    const c1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 1.3, 2.8)), leafMat1);
    c1.position.y = 3.0;
    c1.castShadow = true;
    t.add(c1);
    const c2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.1, 2.1)), leafMat2);
    c2.position.y = 4.1;
    c2.castShadow = true;
    t.add(c2);
    const c3 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.8, 1.1)), leafMat2);
    c3.position.y = 4.9;
    t.add(c3);
    group.add(t);
  };

  // Trees around plaza & park
  const treeCoords: [number, number, number][] = [
    [-16, -5, 0.95], [-16, -24, 1.05], [16, -4, 0.9],
    [-22, -62, 1.15], [-24, -76, 1.2], [-18, -86, 1.05],
    [22, -62, 1.1], [24, -76, 1.25], [18, -86, 1.0],
    [-10, -88, 1.1], [10, -88, 1.15], [-26, -55, 0.95], [26, -55, 1.0],
  ];
  for (const [tx, tz, sc] of treeCoords) addLegoTree(tx, tz, sc);

  // Street Lamps
  const lampPoleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a313c, roughness: 0.35, metalness: 0.72 }));
  const lampGlowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd275, emissiveIntensity: 1.1, roughness: 0.2 })
  );
  const addLamp = (x: number, z: number) => {
    const l = new THREE.Group();
    l.position.set(x, 0.25, z);
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.38, 0.6, 8)), lampPoleMat);
    base.position.y = 0.3;
    l.add(base);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 8)), lampPoleMat);
    pole.position.y = 3.0;
    pole.castShadow = true;
    l.add(pole);
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.16, 0.2)), lampPoleMat);
    arm.position.set(x < 0 ? 0.5 : -0.5, 5.5, 0);
    l.add(arm);
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 10, 10)), lampGlowMat);
    bulb.position.set(x < 0 ? 0.95 : -0.95, 5.3, 0);
    l.add(bulb);
    group.add(l);
  };
  for (const lz of [40, 28, 12, -2, -26, -42, -58, -80]) {
    addLamp(-8.8, lz);
    addLamp(8.8, lz);
  }

  // Fire Hydrants (cute classic red NYC LEGO hydrants)
  const hydrantMat = trackMat(new THREE.MeshPhysicalMaterial({ color: 0xe02826, roughness: 0.3, metalness: 0.15, clearcoat: 0.5 }));
  for (const [hx, hz] of [[-8.6, 33], [8.6, 17], [-8.6, -12], [8.6, -28]]) {
    const h = new THREE.Group();
    h.position.set(hx, 0.25, hz);
    const cyl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.3, 0.9, 8)), hydrantMat);
    cyl.position.y = 0.45;
    h.add(cyl);
    const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 8, 8)), hydrantMat);
    cap.position.y = 0.92;
    h.add(cap);
    const side = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.72, 6)), hydrantMat);
    side.rotation.z = Math.PI / 2;
    side.position.y = 0.62;
    h.add(side);
    group.add(h);
  }

  // --- Composite LEGO Cars (Yellow Taxis, Red Vans, Blue Sedans) ---
  const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.85 }));
  const rimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd0d7e2, roughness: 0.25, metalness: 0.8 }));
  const windshieldMat = trackMat(new THREE.MeshPhysicalMaterial({ color: 0x89c4f4, roughness: 0.08, metalness: 0.1, clearcoat: 1 }));
  const headLightMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffe48f, emissiveIntensity: 0.9 }));
  const tailLightMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xd9261c, emissiveIntensity: 0.7 }));

  const createLegoCar = (colorHex: number, isTaxi = false) => {
    const c = new THREE.Group();
    const bodyMat = trackMat(new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.26, metalness: 0.18, clearcoat: 0.75 }));
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.85, 4.4)), bodyMat);
    chassis.position.y = 0.8;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    c.add(chassis);

    const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.78, 2.2)), bodyMat);
    cabin.position.set(0, 1.55, -0.2);
    cabin.castShadow = true;
    c.add(cabin);

    const glassF = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.56, 2.26)), windshieldMat);
    glassF.position.set(0, 1.55, -0.2);
    c.add(glassF);

    if (isTaxi) {
      const sign = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.85, 0.3, 0.42)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xf7b801, emissiveIntensity: 0.8 }))
      );
      sign.position.set(0, 2.08, -0.15);
      c.add(sign);
    }

    // 4 wheels with shiny rims
    for (const wx of [-1.05, 1.05]) {
      for (const wz of [-1.3, 1.3]) {
        const w = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.34, 12)), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.45, wz);
        c.add(w);
        const rim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 10)), rimMat);
        rim.rotation.z = Math.PI / 2;
        rim.position.set(wx, 0.45, wz);
        c.add(rim);
      }
    }

    // Headlights & Taillights
    for (const lx of [-0.7, 0.7]) {
      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.24, 0.12)), headLightMat);
      hl.position.set(lx, 0.82, 2.22);
      c.add(hl);
      const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.22, 0.12)), tailLightMat);
      tl.position.set(lx, 0.82, -2.22);
      c.add(tl);
    }
    return c;
  };

  // Moving LEGO cars along the roads
  const spawnCar = (axis: 'x' | 'z', lanePos: number, start: number, min: number, max: number, speed: number, dir: number, color: number, taxi = false) => {
    const mesh = createLegoCar(color, taxi);
    if (axis === 'z') {
      mesh.position.set(lanePos, 0.02, start);
      mesh.rotation.y = dir > 0 ? 0 : Math.PI;
    } else {
      mesh.position.set(start, 0.02, lanePos);
      mesh.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    group.add(mesh);
    cars.push({ mesh, axis, lanePos, pos: start, min, max, speed, dir });
  };

  spawnCar('z', -3.8, 22, -45, 58, 9.5, -1, 0xf4c430, true);
  spawnCar('z', 3.8, -28, -45, 58, 8.2, 1, 0x2d7dd2, false);
  spawnCar('x', 24, -40, -60, 60, 10.0, 1, 0xf4c430, true);
  spawnCar('x', -46, 35, -60, 60, 8.8, -1, 0xd63230, false);

  // One parked iconic yellow taxi near Spider-Man's starting block
  const parkedTaxi = createLegoCar(0xf4c430, true);
  parkedTaxi.position.set(5.4, 0.02, 29);
  parkedTaxi.rotation.y = 0.08;
  group.add(parkedTaxi);

  // --- Destructible LEGO Props (Crates, Barrels, Trash Cans, News Boxes) ---
  let propId = 1;
  const addDestructible = (x: number, z: number, kind: DestructibleProp['kind'], yBase = 0.25) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(x, yBase, z);
    let color = 0xb57b3c;
    if (kind === 'crate') {
      color = 0xb57b3c;
      const box = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.4, 1.4, 1.4)),
        trackMat(new THREE.MeshStandardMaterial({ color, roughness: 0.62 }))
      );
      box.position.y = 0.7;
      box.castShadow = true;
      pGroup.add(box);
      const band = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.48, 0.22, 1.48)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x704820, roughness: 0.7 }))
      );
      band.position.y = 0.7;
      pGroup.add(band);
    } else if (kind === 'barrel') {
      color = 0xe03a2d;
      const cyl = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 1.5, 10)),
        trackMat(new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.3, clearcoat: 0.45 }))
      );
      cyl.position.y = 0.75;
      cyl.castShadow = true;
      pGroup.add(cyl);
      const stripe = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.65, 0.65, 0.26, 10)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf7c948, roughness: 0.35 }))
      );
      stripe.position.y = 0.75;
      pGroup.add(stripe);
    } else if (kind === 'trash') {
      color = 0x5c6f82;
      const can = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.55, 0.48, 1.35, 10)),
        trackMat(new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.55 }))
      );
      can.position.y = 0.68;
      can.castShadow = true;
      pGroup.add(can);
      const lid = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.6, 0.6, 0.16, 10)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.4, metalness: 0.6 }))
      );
      lid.position.y = 1.4;
      pGroup.add(lid);
    } else {
      color = 0x2f80ed;
      const nbox = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.0, 1.45, 0.8)),
        trackMat(new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.2, clearcoat: 0.5 }))
      );
      nbox.position.y = 0.72;
      nbox.castShadow = true;
      pGroup.add(nbox);
    }

    group.add(pGroup);
    destructibles.push({
      id: propId++,
      mesh: pGroup,
      position: new THREE.Vector3(x, yBase, z),
      radius: 1.0,
      hp: 1,
      destroyed: false,
      color,
      kind,
    });
  };

  const propSpots: [number, number, DestructibleProp['kind']][] = [
    [-9.5, 31, 'trash'], [9.5, 29, 'box'],
    [-9.5, 14, 'crate'], [9.5, 11, 'barrel'],
    [-12, -5, 'crate'], [12, -6, 'barrel'],
    [-14, -18, 'barrel'], [13, -19, 'crate'],
    [-10, -25, 'trash'], [10, -26, 'crate'],
    [16, -15, 'barrel'], [-18, -12, 'box'],
    [-8, -62, 'crate'], [8, -62, 'barrel'],
    [-14, -76, 'barrel'], [14, -76, 'crate'],
  ];
  for (const [px, pz, kind] of propSpots) addDestructible(px, pz, kind);

  // --- Interactive Magical Potion Pickups ---
  let potionId = 1;
  const addPotion = (x: number, y: number, z: number, kind: 'strength' | 'explosion') => {
    const pg = new THREE.Group();
    pg.position.set(x, y, z);
    const pColor = kind === 'strength' ? 0x22e58b : 0xff3ea5;
    const flaskMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: pColor,
        emissive: pColor,
        emissiveIntensity: 0.65,
        roughness: 0.12,
        metalness: 0.1,
        clearcoat: 1,
      })
    );
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 12, 12)), flaskMat);
    bulb.position.y = 0.7;
    pg.add(bulb);
    const neck = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.4, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xffe8c2, roughness: 0.3 }))
    );
    neck.position.y = 1.15;
    pg.add(neck);
    const cork = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.12, 0.18, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x8d5b34, roughness: 0.75 }))
    );
    cork.position.y = 1.38;
    pg.add(cork);
    group.add(pg);
    potions.push({
      id: potionId++,
      mesh: pg,
      position: new THREE.Vector3(x, y, z),
      kind,
      collected: false,
      respawnTimer: 0,
    });
  };
  addPotion(-7, 0.3, -10, 'strength');
  addPotion(7, 0.3, -18, 'explosion');
  addPotion(24, 12.6, -24, 'strength');
  addPotion(0, 0.3, -64, 'explosion');

  // --- Dynamic Golden Mission Beacon ---
  const beaconGroup = new THREE.Group();
  const beaconMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd23f,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const beaconColumn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.6, 2.2, 22, 16, 1, true)), beaconMat);
  beaconColumn.position.y = 11;
  beaconGroup.add(beaconColumn);
  const beaconRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.6, 0.22, 10, 28)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffa600, emissiveIntensity: 1.0, roughness: 0.2 }))
  );
  beaconRing.rotation.x = Math.PI / 2;
  beaconRing.position.y = 0.5;
  beaconGroup.add(beaconRing);
  group.add(beaconGroup);

  // Spatial helper: ground height directly beneath (x, z) if actor is above or near roof
  const getGroundHeight = (x: number, z: number, currentY: number): number => {
    let best = 0.02;
    // Raised plaza & park pads
    if (Math.abs(x) <= 21 && z >= -31 && z <= 3) best = Math.max(best, 0.24);
    if (Math.abs(x) <= 32 && z >= -94 && z <= -50) best = Math.max(best, 0.25);
    if (Math.abs(x) >= 8 && Math.abs(x) <= 16 && z >= -5 && z <= 45) best = Math.max(best, 0.25);

    for (const b of buildings) {
      if (x >= b.minX - 0.35 && x <= b.maxX + 0.35 && z >= b.minZ - 0.35 && z <= b.maxZ + 0.35) {
        if (currentY >= b.topY - 1.15) {
          best = Math.max(best, b.topY);
        }
      }
    }
    return best;
  };

  // Spatial helper: building wall collision & wall-climb normal
  const findWallContact = (x: number, y: number, z: number, radius: number) => {
    for (const b of buildings) {
      if (y >= b.topY - 0.5) continue;
      const closestX = Math.max(b.minX, Math.min(x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        // Inside or touching building box
        if (distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const pen = radius - dist;
          return {
            hit: true,
            normalX: nx,
            normalZ: nz,
            building: b,
            pushX: nx * pen,
            pushZ: nz * pen,
          };
        } else {
          // Deep inside — push out nearest face
          const dl = Math.abs(x - b.minX);
          const dr = Math.abs(b.maxX - x);
          const df = Math.abs(z - b.minZ);
          const db = Math.abs(b.maxZ - z);
          const minD = Math.min(dl, dr, df, db);
          if (minD === dl) return { hit: true, normalX: -1, normalZ: 0, building: b, pushX: -(dl + radius), pushZ: 0 };
          if (minD === dr) return { hit: true, normalX: 1, normalZ: 0, building: b, pushX: dr + radius, pushZ: 0 };
          if (minD === df) return { hit: true, normalX: 0, normalZ: -1, building: b, pushX: 0, pushZ: -(df + radius) };
          return { hit: true, normalX: 0, normalZ: 1, building: b, pushX: 0, pushZ: db + radius };
        }
      }
    }
    return { hit: false, normalX: 0, normalZ: 0, building: null, pushX: 0, pushZ: 0 };
  };

  // Spatial helper: pick the best elevated web/staff swing anchor ahead of player
  const _dir = new THREE.Vector3();
  const findBestSwingAnchor = (pos: THREE.Vector3, forward: THREE.Vector3, maxRange = 36): THREE.Vector3 | null => {
    let best: THREE.Vector3 | null = null;
    let bestScore = -Infinity;
    for (const a of swingAnchors) {
      if (a.y < pos.y + 3.0) continue;
      const dist = pos.distanceTo(a);
      if (dist < 6 || dist > maxRange) continue;
      _dir.subVectors(a, pos).normalize();
      const align = _dir.dot(forward);
      if (align < -0.2) continue;
      const score = align * 18 - Math.abs(dist - 19) * 0.45 + (a.y - pos.y) * 0.15;
      if (score > bestScore) {
        bestScore = score;
        best = a;
      }
    }
    return best;
  };

  const update = (dt: number, elapsed: number, markerTarget: THREE.Vector3 | null) => {
    // Move cars smoothly along lanes
    for (const car of cars) {
      car.pos += car.speed * car.dir * dt;
      if (car.pos > car.max) car.pos = car.min;
      if (car.pos < car.min) car.pos = car.max;
      if (car.axis === 'z') car.mesh.position.z = car.pos;
      else car.mesh.position.x = car.pos;
    }

    // Bob potions & handle respawn
    for (const p of potions) {
      if (p.collected) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.collected = false;
          p.mesh.visible = true;
        }
      } else {
        p.mesh.position.y = p.position.y + Math.sin(elapsed * 3 + p.id) * 0.25;
        p.mesh.rotation.y += dt * 1.8;
      }
    }

    // Fountain shimmer
    fountainSpout.scale.y = 0.9 + Math.sin(elapsed * 8) * 0.15;
    fountainSpout.scale.x = 0.92 + Math.cos(elapsed * 6) * 0.1;
    fountainSpout.scale.z = fountainSpout.scale.x;

    // Beacon pulse
    if (markerTarget) {
      beaconGroup.visible = true;
      beaconGroup.position.copy(markerTarget);
      const s = 0.92 + Math.sin(elapsed * 4) * 0.12;
      beaconRing.scale.set(s, s, s);
      beaconRing.rotation.z = elapsed * 1.2;
      beaconColumn.rotation.y = elapsed * 0.6;
    } else {
      beaconGroup.visible = false;
    }
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return {
    group,
    buildings,
    swingAnchors,
    destructibles,
    potions,
    cars,
    beaconGroup,
    beaconRing,
    fountainSpout,
    update,
    getGroundHeight,
    findWallContact,
    findBestSwingAnchor,
    dispose,
  };
}
