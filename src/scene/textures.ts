import * as THREE from 'three';

export interface TextureLibrary {
  brickSnowMap: THREE.CanvasTexture;
  brickSnowBump: THREE.CanvasTexture;
  brickSnowRough: THREE.CanvasTexture;
  snowMap: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  redWallMap: THREE.CanvasTexture;
  redWallBump: THREE.CanvasTexture;
  yellowTileMap: THREE.CanvasTexture;
  yellowTileBump: THREE.CanvasTexture;
  greenTileMap: THREE.CanvasTexture;
  marbleMap: THREE.CanvasTexture;
  marbleBump: THREE.CanvasTexture;
  windowLitMap: THREE.CanvasTexture;
  windowLitEmissive: THREE.CanvasTexture;
  windowDarkMap: THREE.CanvasTexture;
  eavePaintingMap: THREE.CanvasTexture;
  woodPillarMap: THREE.CanvasTexture;
  snowFlakeMap: THREE.CanvasTexture;
  softGlowMap: THREE.CanvasTexture;
  getPlaqueTexture: (title: string) => THREE.CanvasTexture;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createTextureLibrary(maxAnisotropy: number): TextureLibrary {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const tracked: THREE.Texture[] = [];
  const plaqueCache = new Map<string, THREE.CanvasTexture>();

  const track = <T extends THREE.Texture>(t: T): T => {
    tracked.push(t);
    return t;
  };

  // 1. 青灰墁地宮磚（縫隙帶細雪＋微濕冰面高光）
  const brickSize = 512;
  const brickC = document.createElement('canvas');
  const brickB = document.createElement('canvas');
  const brickR = document.createElement('canvas');
  brickC.width = brickB.width = brickR.width = brickSize;
  brickC.height = brickB.height = brickR.height = brickSize;
  const bc = brickC.getContext('2d')!;
  const bb = brickB.getContext('2d')!;
  const br = brickR.getContext('2d')!;
  const randBrick = seededRandom(101);

  // 縫隙積雪底色
  bc.fillStyle = '#c8d4e3';
  bc.fillRect(0, 0, brickSize, brickSize);
  bb.fillStyle = '#404040';
  bb.fillRect(0, 0, brickSize, brickSize);
  br.fillStyle = '#e0e0e0';
  br.fillRect(0, 0, brickSize, brickSize);

  const rows = 8;
  const cols = 4;
  const cellH = brickSize / rows;
  const cellW = brickSize / cols;
  const gap = 4;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset + gap * 0.5;
      const y = r * cellH + gap * 0.5;
      const w = cellW - gap;
      const h = cellH - gap;
      const shade = 74 + Math.floor(randBrick() * 26);
      const blueTint = 10 + Math.floor(randBrick() * 10);
      bc.fillStyle = `rgb(${shade - 4}, ${shade + 2}, ${shade + blueTint})`;
      bc.fillRect(x, y, w, h);

      // 細微石紋
      for (let k = 0; k < 20; k++) {
        const px = x + randBrick() * w;
        const py = y + randBrick() * h;
        const s = 3 + randBrick() * 14;
        bc.fillStyle = randBrick() > 0.5 ? 'rgba(210,224,240,0.09)' : 'rgba(25,32,44,0.12)';
        bc.fillRect(px, py, s, s * 0.6);
      }

      // 磚面隨機薄霜
      if (randBrick() > 0.45) {
        const grad = bc.createRadialGradient(
          x + randBrick() * w,
          y + randBrick() * h,
          2,
          x + w * 0.5,
          y + h * 0.5,
          w * 0.65
        );
        grad.addColorStop(0, 'rgba(220,232,245,0.42)');
        grad.addColorStop(1, 'rgba(220,232,245,0)');
        bc.fillStyle = grad;
        bc.fillRect(x, y, w, h);
      }

      const bVal = 175 + Math.floor(randBrick() * 45);
      bb.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bb.fillRect(x + 1, y + 1, w - 2, h - 2);

      // 微濕結霜青磚：在燈籠下反射柔美橘光
      const rVal = 85 + Math.floor(randBrick() * 95);
      br.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      br.fillRect(x, y, w, h);
    }
  }

  const brickSnowMap = track(configureTexture(brickC, 2, 2, aniso, true));
  const brickSnowBump = track(configureTexture(brickB, 2, 2, aniso, false));
  const brickSnowRough = track(configureTexture(brickR, 2, 2, aniso, false));

  // 2. 柔白積雪（帶藍灰微陰影與細碎晶粒）
  const snowC = document.createElement('canvas');
  const snowB = document.createElement('canvas');
  snowC.width = snowB.width = 512;
  snowC.height = snowB.height = 512;
  const sc = snowC.getContext('2d')!;
  const sb = snowB.getContext('2d')!;
  const randSnow = seededRandom(202);

  sc.fillStyle = '#dde7f2';
  sc.fillRect(0, 0, 512, 512);
  sb.fillStyle = '#888888';
  sb.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 65; i++) {
    const x = randSnow() * 512;
    const y = randSnow() * 512;
    const rad = 28 + randSnow() * 88;
    const light = randSnow() > 0.45;
    const g = sc.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(0, light ? 'rgba(248,252,255,0.42)' : 'rgba(176,198,224,0.28)');
    g.addColorStop(1, 'rgba(220,232,245,0)');
    sc.fillStyle = g;
    sc.fillRect(0, 0, 512, 512);

    const gb = sb.createRadialGradient(x, y, 2, x, y, rad);
    gb.addColorStop(0, light ? 'rgba(235,235,235,0.35)' : 'rgba(65,65,65,0.3)');
    gb.addColorStop(1, 'rgba(128,128,128,0)');
    sb.fillStyle = gb;
    sb.fillRect(0, 0, 512, 512);
  }
  for (let i = 0; i < 1800; i++) {
    const x = randSnow() * 512;
    const y = randSnow() * 512;
    sc.fillStyle = randSnow() > 0.25 ? 'rgba(255,255,255,0.48)' : 'rgba(165,190,220,0.3)';
    sc.fillRect(x, y, 1.5, 1.5);
  }
  const snowMap = track(configureTexture(snowC, 2, 2, aniso, true));
  const snowBump = track(configureTexture(snowB, 2, 2, aniso, false));

  // 3. 故宮朱紅宮牆（沉穩赭朱紅＋灰泥質感＋牆腳微霜）
  const wallC = document.createElement('canvas');
  const wallB = document.createElement('canvas');
  wallC.width = wallB.width = 512;
  wallC.height = wallB.height = 512;
  const wc = wallC.getContext('2d')!;
  const wb = wallB.getContext('2d')!;
  const randWall = seededRandom(303);

  const wGrad = wc.createLinearGradient(0, 0, 0, 512);
  wGrad.addColorStop(0, '#8d2621');
  wGrad.addColorStop(0.65, '#80211c');
  wGrad.addColorStop(0.92, '#621a16');
  wGrad.addColorStop(1, '#4f1b18');
  wc.fillStyle = wGrad;
  wc.fillRect(0, 0, 512, 512);

  wb.fillStyle = '#808080';
  wb.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 320; i++) {
    const x = randWall() * 512;
    const y = randWall() * 512;
    const rad = 10 + randWall() * 38;
    const g = wc.createRadialGradient(x, y, 1, x, y, rad);
    g.addColorStop(0, randWall() > 0.5 ? 'rgba(175,62,48,0.09)' : 'rgba(46,11,10,0.11)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    wc.fillStyle = g;
    wc.fillRect(0, 0, 512, 512);

    wb.fillStyle = randWall() > 0.5 ? 'rgba(180,180,180,0.08)' : 'rgba(70,70,70,0.08)';
    wb.fillRect(x, y, rad * 0.5, rad * 0.5);
  }
  // 牆腳淡淡積雪白霜
  const frostG = wc.createLinearGradient(0, 445, 0, 512);
  frostG.addColorStop(0, 'rgba(218,230,244,0)');
  frostG.addColorStop(1, 'rgba(218,230,244,0.34)');
  wc.fillStyle = frostG;
  wc.fillRect(0, 445, 512, 67);

  const redWallMap = track(configureTexture(wallC, 1, 1, aniso, true));
  const redWallBump = track(configureTexture(wallB, 1, 1, aniso, false));

  // 4. 琉璃筒瓦（黃琉璃 & 翡翠綠琉璃 + 凹槽積雪）
  const makeRoofTile = (
    baseHex: string,
    highlightHex: string,
    shadowHex: string,
    seed: number
  ): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } => {
    const tc = document.createElement('canvas');
    const tb = document.createElement('canvas');
    tc.width = tb.width = 512;
    tc.height = tb.height = 512;
    const c = tc.getContext('2d')!;
    const b = tb.getContext('2d')!;
    const rnd = seededRandom(seed);

    const strips = 16;
    const sw = 512 / strips;
    for (let i = 0; i < strips; i++) {
      const x = i * sw;
      const g = c.createLinearGradient(x, 0, x + sw, 0);
      g.addColorStop(0, shadowHex);
      g.addColorStop(0.28, baseHex);
      g.addColorStop(0.5, highlightHex);
      g.addColorStop(0.75, baseHex);
      g.addColorStop(1, shadowHex);
      c.fillStyle = g;
      c.fillRect(x, 0, sw + 0.5, 512);

      const gb = b.createLinearGradient(x, 0, x + sw, 0);
      gb.addColorStop(0, '#222');
      gb.addColorStop(0.5, '#f2f2f2');
      gb.addColorStop(1, '#222');
      b.fillStyle = gb;
      b.fillRect(x, 0, sw + 0.5, 512);

      // 瓦隴凹槽薄雪線
      c.fillStyle = `rgba(228,238,248,${0.32 + rnd() * 0.25})`;
      c.fillRect(x - 1, 0, 3.5, 512);
    }

    // 橫向瓦片疊壓線
    const tiers = 14;
    const th = 512 / tiers;
    for (let r = 0; r < tiers; r++) {
      const y = r * th;
      c.fillStyle = 'rgba(20,16,12,0.22)';
      c.fillRect(0, y, 512, 2.2);
      c.fillStyle = 'rgba(235,244,252,0.28)';
      c.fillRect(0, y - 2, 512, 2);
      b.fillStyle = '#333';
      b.fillRect(0, y, 512, 2.5);
    }

    // 屋坡上半覆雪，下半充分露出黃／翡翠綠琉璃筒瓦光澤
    const snowCap = c.createLinearGradient(0, 0, 0, 512);
    snowCap.addColorStop(0, 'rgba(235,244,252,0.72)');
    snowCap.addColorStop(0.32, 'rgba(232,242,252,0.34)');
    snowCap.addColorStop(0.55, 'rgba(228,238,248,0.06)');
    snowCap.addColorStop(1, 'rgba(228,238,248,0.0)');
    c.fillStyle = snowCap;
    c.fillRect(0, 0, 512, 512);

    return {
      map: track(configureTexture(tc, 1, 1, aniso, true)),
      bump: track(configureTexture(tb, 1, 1, aniso, false)),
    };
  };

  const yellow = makeRoofTile('#d69c29', '#f5cb5c', '#7a520e', 404);
  const green = makeRoofTile('#2c7a69', '#4fa893', '#154238', 405);

  // 5. 漢白玉（溫潤青白大理石紋）
  const marC = document.createElement('canvas');
  const marB = document.createElement('canvas');
  marC.width = marB.width = 512;
  marC.height = marB.height = 512;
  const mc = marC.getContext('2d')!;
  const mb = marB.getContext('2d')!;
  const randMar = seededRandom(505);

  mc.fillStyle = '#dfe5ea';
  mc.fillRect(0, 0, 512, 512);
  mb.fillStyle = '#a0a0a0';
  mb.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 42; i++) {
    mc.strokeStyle = `rgba(148,162,175,${0.08 + randMar() * 0.14})`;
    mc.lineWidth = 1 + randMar() * 3.5;
    mc.beginPath();
    let x = randMar() * 512;
    let y = randMar() * 512;
    mc.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (randMar() - 0.35) * 90;
      y += (randMar() - 0.5) * 65;
      mc.lineTo(x, y);
    }
    mc.stroke();
  }
  // 細微石塊接縫
  mc.strokeStyle = 'rgba(115,128,142,0.28)';
  mc.lineWidth = 2;
  mb.strokeStyle = '#505050';
  mb.lineWidth = 3;
  for (let i = 1; i < 4; i++) {
    const p = i * 128;
    mc.beginPath();
    mc.moveTo(p, 0);
    mc.lineTo(p, 512);
    mc.stroke();
    mb.beginPath();
    mb.moveTo(p, 0);
    mb.lineTo(p, 512);
    mb.stroke();
  }
  const marbleMap = track(configureTexture(marC, 1, 1, aniso, true));
  const marbleBump = track(configureTexture(marB, 1, 1, aniso, false));

  // 6. 雕花茜紗格柵窗（亮燈 / 自發光 / 熄燈）
  const makeWindow = (lit: boolean, emissiveOnly: boolean): THREE.CanvasTexture => {
    const w = 256;
    const h = 320;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d')!;

    if (lit) {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.58, 12, w * 0.5, h * 0.52, h * 0.65);
      g.addColorStop(0, emissiveOnly ? '#ffdf9e' : '#ffebbd');
      g.addColorStop(0.55, emissiveOnly ? '#ffaa47' : '#f7b459');
      g.addColorStop(1, emissiveOnly ? '#c45a16' : '#c46422');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // 窗紙微微燭影層次
      ctx.fillStyle = 'rgba(255,244,210,0.18)';
      ctx.fillRect(24, 30, w - 48, h * 0.55);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2a3647');
      g.addColorStop(1, '#1b2431');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // 朱漆木格柵（三交六椀 / 簡化步步錦紋）
    const frameColor = emissiveOnly ? '#080402' : '#531814';
    ctx.strokeStyle = frameColor;
    ctx.fillStyle = frameColor;

    // 外框
    const border = 14;
    ctx.lineWidth = border;
    ctx.strokeRect(border / 2, border / 2, w - border, h - border);

    // 底部檻板（裙板）
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    if (!emissiveOnly) {
      ctx.strokeStyle = '#9a7132';
      ctx.lineWidth = 3;
      ctx.strokeRect(20, h * 0.76, w - 40, h * 0.18);
    }

    // 上窗格菱花網紋
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 5;
    const gridCols = 4;
    const gridRows = 5;
    const gx0 = border;
    const gy0 = border;
    const gw = w - border * 2;
    const gh = h * 0.72 - border;
    for (let i = 1; i < gridCols; i++) {
      const x = gx0 + (gw / gridCols) * i;
      ctx.beginPath();
      ctx.moveTo(x, gy0);
      ctx.lineTo(x, gy0 + gh);
      ctx.stroke();
    }
    for (let j = 1; j < gridRows; j++) {
      const y = gy0 + (gh / gridRows) * j;
      ctx.beginPath();
      ctx.moveTo(gx0, y);
      ctx.lineTo(gx0 + gw, y);
      ctx.stroke();
    }
    // 細菱紋點綴
    ctx.lineWidth = 2.6;
    for (let i = 0; i < gridCols; i++) {
      for (let j = 0; j < gridRows; j++) {
        const cx = gx0 + (i + 0.5) * (gw / gridCols);
        const cy = gy0 + (j + 0.5) * (gh / gridRows);
        const rx = (gw / gridCols) * 0.34;
        const ry = (gh / gridRows) * 0.34;
        ctx.beginPath();
        ctx.moveTo(cx, cy - ry);
        ctx.lineTo(cx + rx, cy);
        ctx.lineTo(cx, cy + ry);
        ctx.lineTo(cx - rx, cy);
        ctx.closePath();
        ctx.stroke();
      }
    }

    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = aniso;
    t.colorSpace = THREE.SRGBColorSpace;
    return track(t);
  };

  const windowLitMap = makeWindow(true, false);
  const windowLitEmissive = makeWindow(true, true);
  const windowDarkMap = makeWindow(false, false);

  // 7. 額枋彩畫（石青、石綠、泥金）
  const ep = document.createElement('canvas');
  ep.width = 512;
  ep.height = 96;
  const ec = ep.getContext('2d')!;
  ec.fillStyle = '#183652'; // 石青底
  ec.fillRect(0, 0, 512, 96);
  ec.fillStyle = '#20594d'; // 石綠中帶
  ec.fillRect(0, 18, 512, 60);
  // 泥金框線與藻頭紋
  ec.strokeStyle = '#d9b154';
  ec.lineWidth = 4;
  ec.strokeRect(4, 8, 504, 80);
  ec.lineWidth = 2.5;
  ec.strokeRect(14, 18, 484, 60);
  for (let i = 0; i < 8; i++) {
    const cx = 32 + i * 64;
    ec.fillStyle = i % 2 === 0 ? '#183652' : '#7c221d';
    ec.beginPath();
    ec.arc(cx, 48, 17, 0, Math.PI * 2);
    ec.fill();
    ec.strokeStyle = '#e5c166';
    ec.lineWidth = 2.5;
    ec.stroke();
    ec.beginPath();
    ec.arc(cx, 48, 7, 0, Math.PI * 2);
    ec.stroke();
  }
  const eavePaintingMap = track(configureTexture(ep, 1, 1, aniso, true));

  // 8. 朱漆木柱
  const wp = document.createElement('canvas');
  wp.width = 128;
  wp.height = 256;
  const wpc = wp.getContext('2d')!;
  wpc.fillStyle = '#751c17';
  wpc.fillRect(0, 0, 128, 256);
  const randW = seededRandom(606);
  for (let i = 0; i < 60; i++) {
    wpc.fillStyle = randW() > 0.5 ? 'rgba(130,36,28,0.22)' : 'rgba(42,9,7,0.22)';
    wpc.fillRect(randW() * 128, 0, 2 + randW() * 3, 256);
  }
  const woodPillarMap = track(configureTexture(wp, 1, 1, aniso, true));

  // 9. 雪花粒子貼圖
  const sf = document.createElement('canvas');
  sf.width = sf.height = 64;
  const sfc = sf.getContext('2d')!;
  const sg = sfc.createRadialGradient(32, 32, 2, 32, 32, 30);
  sg.addColorStop(0, 'rgba(255,255,255,1)');
  sg.addColorStop(0.45, 'rgba(240,248,255,0.82)');
  sg.addColorStop(1, 'rgba(220,238,255,0)');
  sfc.fillStyle = sg;
  sfc.fillRect(0, 0, 64, 64);
  const snowFlakeMap = track(new THREE.CanvasTexture(sf));

  // 10. 柔光暈貼圖
  const gl = document.createElement('canvas');
  gl.width = gl.height = 128;
  const glc = gl.getContext('2d')!;
  const gg = glc.createRadialGradient(64, 64, 2, 64, 64, 62);
  gg.addColorStop(0, 'rgba(255,232,175,0.95)');
  gg.addColorStop(0.32, 'rgba(255,172,72,0.45)');
  gg.addColorStop(0.7, 'rgba(225,112,34,0.1)');
  gg.addColorStop(1, 'rgba(225,112,34,0)');
  glc.fillStyle = gg;
  glc.fillRect(0, 0, 128, 128);
  const softGlowMap = track(new THREE.CanvasTexture(gl));
  softGlowMap.colorSpace = THREE.SRGBColorSpace;

  // 11. 匾額（黑漆泥金字）
  const getPlaqueTexture = (title: string): THREE.CanvasTexture => {
    const cached = plaqueCache.get(title);
    if (cached) return cached;
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 112;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#111926';
    ctx.fillRect(0, 0, 256, 112);

    // 雙層泥金框
    ctx.strokeStyle = '#dfb556';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 104);
    ctx.strokeStyle = '#8b6925';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, 228, 84);

    // 書法宋體金字
    ctx.fillStyle = '#f6d67a';
    ctx.font = '600 50px "Noto Serif TC", "DFKai-SB", "PMingLiU", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255,198,92,0.45)';
    ctx.shadowBlur = 8;
    ctx.fillText(title, 128, 59);

    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = aniso;
    t.colorSpace = THREE.SRGBColorSpace;
    plaqueCache.set(title, t);
    tracked.push(t);
    return t;
  };

  return {
    brickSnowMap,
    brickSnowBump,
    brickSnowRough,
    snowMap,
    snowBump,
    redWallMap,
    redWallBump,
    yellowTileMap: yellow.map,
    yellowTileBump: yellow.bump,
    greenTileMap: green.map,
    marbleMap,
    marbleBump,
    windowLitMap,
    windowLitEmissive,
    windowDarkMap,
    eavePaintingMap,
    woodPillarMap,
    snowFlakeMap,
    softGlowMap,
    getPlaqueTexture,
    dispose: () => {
      for (const t of tracked) t.dispose();
      plaqueCache.clear();
    },
  };
}
