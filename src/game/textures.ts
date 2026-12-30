import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

export interface TextureLibrary {
  studSidewalk: THREE.CanvasTexture;
  studRoof: THREE.CanvasTexture;
  roadAsphalt: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  brickFacade: THREE.CanvasTexture;
  glassFacade: THREE.CanvasTexture;
  artDecoFacade: THREE.CanvasTexture;
  terracottaFacade: THREE.CanvasTexture;
  spiderHead: THREE.CanvasTexture;
  spiderTorso: THREE.CanvasTexture;
  wukongHead: THREE.CanvasTexture;
  wukongPants: THREE.CanvasTexture;
  enemyTorso: THREE.CanvasTexture;
  enemyHead: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  plazaTile: THREE.CanvasTexture;
  grassStud: THREE.CanvasTexture;
  disposeAll: () => void;
}

export function createTextureLibrary(maxAnisotropy: number): TextureLibrary {
  const textures: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    textures.push(t);
    return t;
  };

  // 1. Studded LEGO sidewalk baseplate
  const drawStudPattern = (
    baseHex: string,
    lightHex: string,
    darkHex: string,
    grid = 4,
    size = 256
  ) => {
    const [c, ctx] = makeCanvas(size, size);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    const step = size / grid;
    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        const cx = x * step + step * 0.5;
        const cy = y * step + step * 0.5;
        const r = step * 0.28;
        ctx.fillStyle = darkHex;
        ctx.beginPath();
        ctx.arc(cx + 2, cy + 3, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = lightHex;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx - 1, cy - 1, r * 0.72, Math.PI * 0.9, Math.PI * 1.85);
        ctx.stroke();
      }
    }
    // Subtle tile seam
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
    return c;
  };

  const studSidewalk = reg(
    finalizeTexture(drawStudPattern('#bfc6cf', '#d5dbe3', '#969faa', 4, 256), maxAnisotropy, 1, 1)
  );
  const studRoof = reg(
    finalizeTexture(drawStudPattern('#7f8a99', '#94a0b0', '#5e6875', 4, 256), maxAnisotropy, 2, 2)
  );
  const grassStud = reg(
    finalizeTexture(drawStudPattern('#4e9b47', '#61b558', '#397834', 4, 256), maxAnisotropy, 4, 4)
  );

  // 2. Plaza checkered LEGO mosaic
  const [plazaC, plazaCtx] = makeCanvas(256, 256);
  plazaCtx.fillStyle = '#d9ccb8';
  plazaCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      plazaCtx.fillStyle = (x + y) % 2 === 0 ? '#e3d7c3' : '#cfc0aa';
      plazaCtx.fillRect(x * 64, y * 64, 64, 64);
      plazaCtx.strokeStyle = 'rgba(80,68,52,0.16)';
      plazaCtx.lineWidth = 2;
      plazaCtx.strokeRect(x * 64 + 1, y * 64 + 1, 62, 62);
      // Corner micro studs
      plazaCtx.fillStyle = 'rgba(255,255,255,0.22)';
      plazaCtx.beginPath();
      plazaCtx.arc(x * 64 + 32, y * 64 + 32, 8, 0, Math.PI * 2);
      plazaCtx.fill();
    }
  }
  const plazaTile = reg(finalizeTexture(plazaC, maxAnisotropy, 3, 3));

  // 3. Road Asphalt
  const [roadC, roadCtx] = makeCanvas(256, 256);
  roadCtx.fillStyle = '#2d333d';
  roadCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 38 + Math.floor(Math.random() * 26);
    roadCtx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    roadCtx.fillRect(x, y, 2, 2);
  }
  // Subtle road lane sheen & double yellow center line
  roadCtx.fillStyle = '#f2be2e';
  roadCtx.fillRect(120, 0, 5, 256);
  roadCtx.fillRect(131, 0, 5, 256);
  const roadAsphalt = reg(finalizeTexture(roadC, maxAnisotropy, 1, 1));

  // 4. Crosswalk
  const [cwC, cwCtx] = makeCanvas(256, 256);
  cwCtx.fillStyle = '#2d333d';
  cwCtx.fillRect(0, 0, 256, 256);
  cwCtx.fillStyle = '#f1f3f5';
  for (let i = 0; i < 6; i++) {
    cwCtx.fillRect(16 + i * 40, 24, 24, 208);
  }
  const crosswalk = reg(finalizeTexture(cwC, maxAnisotropy, 1, 1));

  // 5. Building Facades (brick, glass, art deco, terracotta)
  const makeFacade = (
    wallHex: string,
    mortarHex: string,
    winDark: string,
    winLit: string,
    trimHex: string,
    cols: number,
    rows: number,
    style: 'brick' | 'glass' | 'deco'
  ) => {
    const [c, ctx] = makeCanvas(256, 512);
    ctx.fillStyle = wallHex;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle LEGO brick horizontal seams
    ctx.strokeStyle = mortarHex;
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    if (style === 'brick') {
      for (let y = 0; y < 512; y += 32) {
        const offset = (y / 32) % 2 === 0 ? 0 : 32;
        for (let x = offset; x < 256; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 32);
          ctx.stroke();
        }
      }
    }

    const cw = 256 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const padX = style === 'glass' ? 4 : 9;
        const padY = style === 'glass' ? 5 : 10;
        const x = col * cw + padX;
        const y = r * rh + padY;
        const w = cw - padX * 2;
        const h = rh - padY * 2;

        // Window frame
        ctx.fillStyle = trimHex;
        ctx.fillRect(x - 3, y - 3, w + 6, h + 6);

        // Glass pane with pseudo-random sunlit reflection
        const lit = ((col * 7 + r * 13) % 5 === 0);
        const grad = ctx.createLinearGradient(x, y, x + w, y + h);
        if (lit) {
          grad.addColorStop(0, winLit);
          grad.addColorStop(1, winDark);
        } else {
          grad.addColorStop(0, winDark);
          grad.addColorStop(1, '#1d2d44');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, w, h);

        // Specular diagonal streak
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 2);
        ctx.lineTo(x + w * 0.55, y + 2);
        ctx.lineTo(x + 2, y + h * 0.6);
        ctx.closePath();
        ctx.fill();

        if (style === 'brick') {
          // Cross mullions
          ctx.fillStyle = trimHex;
          ctx.fillRect(x, y + h * 0.5 - 1.5, w, 3);
          ctx.fillRect(x + w * 0.5 - 1.5, y, 3, h);
        }
      }
      if (style === 'deco') {
        ctx.fillStyle = trimHex;
        ctx.fillRect(0, r * rh, 256, 4);
      }
    }
    return c;
  };

  const brickFacade = reg(
    finalizeTexture(
      makeFacade('#b85c3e', 'rgba(70,25,15,0.25)', '#32485c', '#ffd996', '#e0d6c6', 4, 6, 'brick'),
      maxAnisotropy
    )
  );
  const glassFacade = reg(
    finalizeTexture(
      makeFacade('#456e94', 'rgba(255,255,255,0.16)', '#274d6e', '#9bd4f5', '#2a4158', 5, 8, 'glass'),
      maxAnisotropy
    )
  );
  const artDecoFacade = reg(
    finalizeTexture(
      makeFacade('#d8c8ad', 'rgba(110,92,68,0.22)', '#3b5368', '#ffe3a8', '#c9a66b', 4, 7, 'deco'),
      maxAnisotropy
    )
  );
  const terracottaFacade = reg(
    finalizeTexture(
      makeFacade('#c98552', 'rgba(90,45,20,0.22)', '#334a5d', '#ffcb88', '#f0dec4', 4, 6, 'brick'),
      maxAnisotropy
    )
  );

  // 6. Spider-Man Head Texture (wrapped around cylindrical head)
  const [shC, shCtx] = makeCanvas(512, 256);
  shCtx.fillStyle = '#d62229';
  shCtx.fillRect(0, 0, 512, 256);
  // Black webbing grid
  shCtx.strokeStyle = '#18191f';
  shCtx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 32) {
    shCtx.beginPath();
    shCtx.moveTo(x, 0);
    shCtx.lineTo(x, 256);
    shCtx.stroke();
  }
  for (let y = 32; y < 256; y += 36) {
    shCtx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const wave = Math.sin((x / 32) * Math.PI) * 5;
      if (x === 0) shCtx.moveTo(x, y + wave);
      else shCtx.lineTo(x, y + wave);
    }
    shCtx.stroke();
  }
  // Eyes centered at U=0.5 (x=256)
  const drawSpiderEye = (cx: number, cy: number, flip: number) => {
    shCtx.save();
    shCtx.translate(cx, cy);
    shCtx.scale(flip, 1);
    shCtx.fillStyle = '#14151a';
    shCtx.beginPath();
    shCtx.moveTo(-26, -8);
    shCtx.quadraticCurveTo(0, -48, 36, -34);
    shCtx.quadraticCurveTo(22, 20, -14, 24);
    shCtx.quadraticCurveTo(-28, 12, -26, -8);
    shCtx.closePath();
    shCtx.fill();

    shCtx.fillStyle = '#f8fafc';
    shCtx.beginPath();
    shCtx.moveTo(-18, -5);
    shCtx.quadraticCurveTo(2, -36, 26, -26);
    shCtx.quadraticCurveTo(15, 11, -10, 14);
    shCtx.quadraticCurveTo(-20, 6, -18, -5);
    shCtx.closePath();
    shCtx.fill();
    shCtx.restore();
  };
  drawSpiderEye(212, 128, -1);
  drawSpiderEye(300, 128, 1);
  const spiderHead = reg(finalizeTexture(shC, maxAnisotropy));

  // 7. Spider-Man Torso Texture
  const [stC, stCtx] = makeCanvas(256, 256);
  stCtx.fillStyle = '#1d4ea6';
  stCtx.fillRect(0, 0, 256, 256);
  // Red center chest panel
  stCtx.fillStyle = '#d62229';
  stCtx.beginPath();
  stCtx.moveTo(42, 0);
  stCtx.lineTo(214, 0);
  stCtx.lineTo(178, 256);
  stCtx.lineTo(78, 256);
  stCtx.closePath();
  stCtx.fill();
  // Web lines
  stCtx.strokeStyle = '#14161c';
  stCtx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const x = 66 + i * 25;
    stCtx.beginPath();
    stCtx.moveTo(x, 0);
    stCtx.lineTo(128 + (x - 128) * 0.5, 256);
    stCtx.stroke();
  }
  for (let y = 26; y < 256; y += 34) {
    stCtx.beginPath();
    stCtx.moveTo(46, y);
    stCtx.quadraticCurveTo(128, y + 12, 210, y);
    stCtx.stroke();
  }
  // Spider emblem
  stCtx.fillStyle = '#101218';
  stCtx.beginPath();
  stCtx.ellipse(128, 108, 14, 22, 0, 0, Math.PI * 2);
  stCtx.fill();
  stCtx.beginPath();
  stCtx.arc(128, 82, 9, 0, Math.PI * 2);
  stCtx.fill();
  stCtx.lineWidth = 4;
  for (let s = -1; s <= 1; s += 2) {
    const legPaths = [
      [128 + s * 10, 88, 128 + s * 36, 56, 128 + s * 46, 36],
      [128 + s * 12, 96, 128 + s * 46, 76, 128 + s * 54, 58],
      [128 + s * 12, 110, 128 + s * 48, 126, 128 + s * 52, 152],
      [128 + s * 10, 118, 128 + s * 36, 146, 128 + s * 38, 178],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of legPaths) {
      stCtx.beginPath();
      stCtx.moveTo(x1, y1);
      stCtx.lineTo(x2, y2);
      stCtx.lineTo(x3, y3);
      stCtx.stroke();
    }
  }
  // Red belt stripe
  stCtx.fillStyle = '#d62229';
  stCtx.fillRect(0, 226, 256, 30);
  const spiderTorso = reg(finalizeTexture(stC, maxAnisotropy));

  // 8. Wukong Head Texture (monkey-humanoid peach muzzle + golden eyes)
  const [whC, whCtx] = makeCanvas(512, 256);
  // Warm chestnut monkey fur
  whCtx.fillStyle = '#7e4c28';
  whCtx.fillRect(0, 0, 512, 256);
  // Fur tufts subtle stripes
  whCtx.fillStyle = '#653b1c';
  for (let i = 0; i < 36; i++) {
    whCtx.fillRect(i * 15, 0, 5, 58);
  }
  // Peach heart-shaped humanoid monkey face mask centered at x=256
  whCtx.fillStyle = '#f2c89d';
  whCtx.beginPath();
  whCtx.ellipse(222, 116, 48, 44, -0.15, 0, Math.PI * 2);
  whCtx.ellipse(290, 116, 48, 44, 0.15, 0, Math.PI * 2);
  whCtx.ellipse(256, 162, 68, 52, 0, 0, Math.PI * 2);
  whCtx.fill();
  // Cute cheeky blush
  whCtx.fillStyle = 'rgba(235, 110, 95, 0.25)';
  whCtx.beginPath();
  whCtx.ellipse(198, 152, 16, 10, 0, 0, Math.PI * 2);
  whCtx.ellipse(314, 152, 16, 10, 0, 0, Math.PI * 2);
  whCtx.fill();
  // Nose
  whCtx.fillStyle = '#a86b42';
  whCtx.beginPath();
  whCtx.ellipse(256, 146, 11, 7, 0, 0, Math.PI * 2);
  whCtx.fill();
  // Friendly wide smile (dynamic eyebrows are 3D meshes!)
  whCtx.strokeStyle = '#3b2414';
  whCtx.lineWidth = 5;
  whCtx.lineCap = 'round';
  whCtx.beginPath();
  whCtx.arc(256, 164, 24, Math.PI * 0.18, Math.PI * 0.82);
  whCtx.stroke();
  // Expressive golden-amber eyes
  for (const ex of [224, 288]) {
    whCtx.fillStyle = '#fff9eb';
    whCtx.beginPath();
    whCtx.ellipse(ex, 116, 17, 19, 0, 0, Math.PI * 2);
    whCtx.fill();
    whCtx.fillStyle = '#f2a41e';
    whCtx.beginPath();
    whCtx.arc(ex, 118, 11, 0, Math.PI * 2);
    whCtx.fill();
    whCtx.fillStyle = '#1b1410';
    whCtx.beginPath();
    whCtx.arc(ex, 118, 6.5, 0, Math.PI * 2);
    whCtx.fill();
    whCtx.fillStyle = '#ffffff';
    whCtx.beginPath();
    whCtx.arc(ex - 4, 112, 3.5, 0, Math.PI * 2);
    whCtx.fill();
  }
  const wukongHead = reg(finalizeTexture(whC, maxAnisotropy));

  // 9. Wukong White Pants subtle fabric weave
  const [wpC, wpCtx] = makeCanvas(256, 256);
  wpCtx.fillStyle = '#f2f0ea';
  wpCtx.fillRect(0, 0, 256, 256);
  wpCtx.strokeStyle = 'rgba(180,174,162,0.28)';
  wpCtx.lineWidth = 2;
  for (let y = 0; y < 256; y += 16) {
    wpCtx.beginPath();
    wpCtx.moveTo(0, y);
    wpCtx.lineTo(256, y);
    wpCtx.stroke();
  }
  // Subtle stitch crease
  wpCtx.strokeStyle = 'rgba(120,115,105,0.25)';
  wpCtx.setLineDash([6, 6]);
  wpCtx.beginPath();
  wpCtx.moveTo(128, 0);
  wpCtx.lineTo(128, 256);
  wpCtx.stroke();
  const wukongPants = reg(finalizeTexture(wpC, maxAnisotropy));

  // 10. Enemy Torso & Head
  const [etC, etCtx] = makeCanvas(256, 256);
  etCtx.fillStyle = '#2d243b';
  etCtx.fillRect(0, 0, 256, 256);
  etCtx.fillStyle = '#5e358f';
  etCtx.fillRect(24, 24, 208, 170);
  // Hazard yellow-black stripe belt
  etCtx.fillStyle = '#f5c22c';
  etCtx.fillRect(0, 208, 256, 48);
  etCtx.fillStyle = '#1b1a1f';
  for (let x = -32; x < 288; x += 36) {
    etCtx.beginPath();
    etCtx.moveTo(x, 208);
    etCtx.lineTo(x + 18, 208);
    etCtx.lineTo(x + 2, 256);
    etCtx.lineTo(x - 16, 256);
    etCtx.closePath();
    etCtx.fill();
  }
  // Glowing neon core emblem
  etCtx.fillStyle = '#9ef01a';
  etCtx.beginPath();
  etCtx.moveTo(128, 62);
  etCtx.lineTo(164, 112);
  etCtx.lineTo(128, 152);
  etCtx.lineTo(92, 112);
  etCtx.closePath();
  etCtx.fill();
  const enemyTorso = reg(finalizeTexture(etC, maxAnisotropy));

  const [ehC, ehCtx] = makeCanvas(512, 256);
  ehCtx.fillStyle = '#e8c456';
  ehCtx.fillRect(0, 0, 512, 256);
  // Visor & scowl
  ehCtx.fillStyle = '#20192b';
  ehCtx.fillRect(160, 88, 192, 52);
  ehCtx.fillStyle = '#9ef01a';
  ehCtx.beginPath();
  ehCtx.moveTo(188, 102);
  ehCtx.lineTo(242, 114);
  ehCtx.lineTo(192, 126);
  ehCtx.closePath();
  ehCtx.fill();
  ehCtx.beginPath();
  ehCtx.moveTo(324, 102);
  ehCtx.lineTo(270, 114);
  ehCtx.lineTo(320, 126);
  ehCtx.closePath();
  ehCtx.fill();
  // Grumpy frown
  ehCtx.strokeStyle = '#1b1a1f';
  ehCtx.lineWidth = 7;
  ehCtx.beginPath();
  ehCtx.arc(256, 192, 28, Math.PI * 1.15, Math.PI * 1.85);
  ehCtx.stroke();
  const enemyHead = reg(finalizeTexture(ehC, maxAnisotropy));

  // 11. Soft radial contact shadow
  const [csC, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(12,18,28,0.58)');
  csGrad.addColorStop(0.55, 'rgba(12,18,28,0.22)');
  csGrad.addColorStop(1, 'rgba(12,18,28,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = reg(finalizeTexture(csC, maxAnisotropy, 1, 1));

  return {
    studSidewalk,
    studRoof,
    roadAsphalt,
    crosswalk,
    brickFacade,
    glassFacade,
    artDecoFacade,
    terracottaFacade,
    spiderHead,
    spiderTorso,
    wukongHead,
    wukongPants,
    enemyTorso,
    enemyHead,
    contactShadow,
    plazaTile,
    grassStud,
    disposeAll: () => {
      for (const t of textures) t.dispose();
    },
  };
}
