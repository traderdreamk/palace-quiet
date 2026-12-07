import * as THREE from 'three';
import { TILE_SIZE } from '../../data/modules';
import { createWaterMaterial } from '../shaders';
import type { TextureLibrary } from '../textures';
import {
  type AnimatedLantern,
  createCurvedImperialRoof,
  createGroundGlowPool,
  createPalaceLantern,
  createPolygonRoof,
  type MaterialLibrary,
} from './architecture';

export interface BuiltPerimeter {
  group: THREE.Group;
  radius: number;
  lanterns: AnimatedLantern[];
  waterMats: THREE.ShaderMaterial[];
  dispose: () => void;
}

/** 迷你漢白玉／鎏金石獅子（鎮守宮門與主殿階前） */
export function createGuardianLion(mats: MaterialLibrary, scale = 1, bronze = false): THREE.Group {
  const g = new THREE.Group();
  const mat = bronze ? mats.gold : mats.marble;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.56), mats.marble);
  plinth.position.y = 0.17;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 7), mat);
  body.scale.set(0.9, 1.15, 1.15);
  body.position.set(0, 0.48, -0.02);
  body.castShadow = true;
  g.add(body);

  const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mat);
  mane.position.set(0, 0.67, 0.08);
  g.add(mane);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 6), mat);
  head.position.set(0, 0.68, 0.14);
  g.add(head);

  // 頭頂一點微雪
  const snow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), mats.snowRoof);
  snow.scale.set(1.2, 0.45, 1.0);
  snow.position.set(0, 0.79, 0.11);
  g.add(snow);

  g.scale.setScalar(scale);
  return g;
}

/** 故宮經典「太平銅缸（門海）」鎏金大水缸 */
export function createCopperVat(mats: MaterialLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 10), mats.marble);
  base.position.y = 0.07;
  g.add(base);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), mats.gold);
  body.scale.set(1, 0.85, 1);
  body.position.y = 0.36;
  body.castShadow = true;
  g.add(body);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 6, 12), mats.bronze);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.61;
  g.add(rim);

  const ice = new THREE.Mesh(new THREE.CircleGeometry(0.26, 10), mats.snowRoof);
  ice.rotation.x = -Math.PI / 2;
  ice.position.y = 0.615;
  g.add(ice);

  g.scale.setScalar(scale);
  return g;
}

/** 連串小紅燈籠（掛於廊簷或庭院木架） */
export function createLanternGarland(
  mats: MaterialLibrary,
  length: number,
  count: number,
  isOn: boolean
): { group: THREE.Group; matsList: THREE.MeshStandardMaterial[] } {
  const group = new THREE.Group();
  const matsList: THREE.MeshStandardMaterial[] = [];

  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#e04528',
    emissive: new THREE.Color('#ff8828'),
    emissiveIntensity: isOn ? 2.2 : 0,
    roughness: 0.35,
  });
  matsList.push(bulbMat);

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= count + 1; i++) {
    const t = i / (count + 1);
    const x = (t - 0.5) * length;
    const sag = Math.sin(t * Math.PI) * -0.24;
    pts.push(new THREE.Vector3(x, sag, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.014, 4, false), mats.darkWood);
  group.add(cord);

  for (let i = 1; i <= count; i++) {
    const p = pts[i];
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 6), bulbMat);
    bulb.scale.set(0.95, 1.12, 0.95);
    bulb.position.set(p.x, p.y - 0.1, 0);
    group.add(bulb);
  }

  return { group, matsList };
}

/** 建立可隨 5x5 / 7x7 自動縮放的紫禁城外廓：朱紅城牆、四隅角樓、南向入夢門、北門、護城河與三座外金水橋 */
export function createPalacePerimeter(
  gridRadius: number,
  mats: MaterialLibrary,
  tex: TextureLibrary
): BuiltPerimeter {
  const group = new THREE.Group();
  const lanterns: AnimatedLantern[] = [];
  const waterMats: THREE.ShaderMaterial[] = [];

  const innerHalf = (gridRadius + 0.5) * TILE_SIZE; // 5x5 -> 25, 7x7 -> 35
  const walkwayMargin = 1.65; // 城牆內側雪道留白
  const wallR = innerHalf + walkwayMargin; // 城牆中心線距離
  const wallThick = 1.35;
  const moatInner = wallR + 2.35;
  const moatWidth = 5.4;
  const moatOuter = moatInner + moatWidth;

  // 1. 內側中空環城白雪馬道（絕不遮擋內部金水池與錦鯉！）
  const padSize = moatInner * 2;
  const ringSpan = moatInner - innerHalf + 0.06;
  const ringMid = innerHalf + (moatInner - innerHalf) * 0.5;
  const snowRingBands: Array<[number, number, number, number]> = [
    [0, -ringMid, padSize, ringSpan],
    [0, ringMid, padSize, ringSpan],
    [-ringMid, 0, ringSpan, innerHalf * 2 + 0.08],
    [ringMid, 0, ringSpan, innerHalf * 2 + 0.08],
  ];
  for (const [bx, bz, bw, bd] of snowRingBands) {
    const sub = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.68, bd), mats.baseEarth);
    sub.position.set(bx, -0.42, bz);
    sub.receiveShadow = true;
    group.add(sub);

    const s = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.08, bd), mats.snow);
    s.position.set(bx, -0.04, bz);
    s.receiveShadow = true;
    group.add(s);
  }

  // 2. 城牆建造輔助函式（朱紅城垣＋漢白玉須彌基＋黃琉璃頂＋積雪＋垛口）
  const addWallSpan = (x: number, z: number, len: number, height: number, isNS: boolean) => {
    if (len <= 0.4) return;
    const wg = new THREE.Group();
    wg.position.set(x, 0, z);
    if (isNS) wg.rotation.y = Math.PI / 2;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(len, 0.34, wallThick + 0.24), mats.marble);
    plinth.position.y = 0.14;
    plinth.receiveShadow = true;
    wg.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(len, height, wallThick), mats.redWall);
    body.position.y = 0.28 + height * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    wg.add(body);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.2, wallThick + 0.44), mats.yellowTile);
    cap.position.y = 0.28 + height + 0.08;
    wg.add(cap);

    const snow = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, wallThick + 0.1), mats.snowRoof);
    snow.position.y = 0.28 + height + 0.22;
    wg.add(snow);

    // 簡潔垛口堞牆
    const merlons = Math.max(2, Math.floor(len / 2.2));
    for (let i = 0; i < merlons; i++) {
      const mx = ((i + 0.5) / merlons - 0.5) * (len - 1.2);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 0.28), mats.redWall);
      m.position.set(mx, 0.28 + height + 0.26, wallThick * 0.45);
      wg.add(m);
    }

    group.add(wg);
  };

  // 北牆（中間留 7.6 寬給北門）、東牆、西牆、南牆（較低不擋俯視鏡頭，中間留 11.2 寬給南向入夢門）
  const cornerClear = 2.4;
  const fullSide = wallR * 2 - cornerClear * 2;
  const northGap = 7.2;
  const northSeg = (fullSide - northGap) * 0.5;
  addWallSpan(-(northGap * 0.5 + northSeg * 0.5), -wallR, northSeg, 2.35, false);
  addWallSpan(northGap * 0.5 + northSeg * 0.5, -wallR, northSeg, 2.35, false);

  addWallSpan(-wallR, 0, fullSide, 2.15, true);
  addWallSpan(wallR, 0, fullSide, 2.15, true);

  const southGap = 10.6;
  const southSeg = (fullSide - southGap) * 0.5;
  // 南牆略微低矮（1.45）確保預設 45° 斜角俯瞰時院落完全通透！
  addWallSpan(-(southGap * 0.5 + southSeg * 0.5), wallR, southSeg, 1.45, false);
  addWallSpan(southGap * 0.5 + southSeg * 0.5, wallR, southSeg, 1.45, false);

  // 3. 四隅重簷外角樓
  const cornerSigns: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  cornerSigns.forEach(([sx, sz], idx) => {
    const ct = new THREE.Group();
    ct.position.set(sx * wallR, 0, sz * wallR);

    const bH = sz === 1 ? 2.15 : 2.85;
    const bastion = new THREE.Mesh(new THREE.BoxGeometry(4.4, bH, 4.4), mats.redWall);
    bastion.position.y = bH * 0.5;
    bastion.castShadow = true;
    bastion.receiveShadow = true;
    ct.add(bastion);

    const rim = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.24, 4.75), mats.marble);
    rim.position.y = bH + 0.08;
    ct.add(rim);

    const core = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.55, 2.8), mats.redWall);
    core.position.y = bH + 0.95;
    ct.add(core);

    const band = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.26, 3.0), mats.eavePainting);
    band.position.y = bH + 1.65;
    ct.add(band);

    const r1 = createPolygonRoof(mats, 4, 3.15, 0.95, 0.38, 'yellow', false);
    r1.rotation.y = Math.PI / 4;
    r1.position.y = bH + 1.72;
    ct.add(r1);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.58, 1.85), mats.eavePainting);
    neck.position.y = bH + 2.55;
    ct.add(neck);

    const r2 = createPolygonRoof(mats, 4, 2.35, 1.5, 0.36, 'yellow', true);
    r2.rotation.y = Math.PI / 4;
    r2.position.y = bH + 2.8;
    ct.add(r2);

    // 角樓亮燈宮燈
    const lan = createPalaceLantern(mats, tex, { scale: 0.92, isOn: true, phase: idx * 1.5 });
    lan.group.position.set(-sx * 1.5, bH + 1.68, -sz * 1.5);
    ct.add(lan.group);
    lanterns.push(lan.anim);

    const pool = createGroundGlowPool(tex, 2.8, '#ff9836', 0.3);
    pool.position.y = bH + 0.22;
    ct.add(pool);
    lan.anim.groundPool = pool;
    lan.anim.basePoolOpacity = 0.3;

    group.add(ct);
  });

  // 4. 南向氣派「入夢門」（仿午門三券門闕樓）
  const southGate = new THREE.Group();
  southGate.position.set(0, 0, wallR);

  const gBaseH = 2.25;
  const gBaseW = 10.8;
  const gBase = new THREE.Mesh(new THREE.BoxGeometry(gBaseW, gBaseH, 3.2), mats.redWall);
  gBase.position.y = gBaseH * 0.5;
  gBase.castShadow = true;
  gBase.receiveShadow = true;
  southGate.add(gBase);

  const gRim = new THREE.Mesh(new THREE.BoxGeometry(gBaseW + 0.45, 0.25, 3.55), mats.marble);
  gRim.position.y = gBaseH + 0.1;
  southGate.add(gRim);

  // 三座券門洞（中門較寬，左右掖門略窄）
  const portalMat = new THREE.MeshStandardMaterial({ color: '#140c0d', roughness: 0.95 });
  for (const [px, pw, ph] of [
    [0, 2.1, 1.65],
    [-3.1, 1.35, 1.35],
    [3.1, 1.35, 1.35],
  ]) {
    const hole = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 3.32), portalMat);
    hole.position.set(px, ph * 0.5, 0);
    southGate.add(hole);
  }

  // 城門上層樓閣（重簷黃琉璃頂）
  const towerY = gBaseH + 0.22;
  const towerBody = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.65, 2.15), mats.redWall);
  towerBody.position.y = towerY + 0.82;
  towerBody.castShadow = true;
  southGate.add(towerBody);

  const towerBeam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.28, 2.4), mats.eavePainting);
  towerBeam.position.y = towerY + 1.56;
  southGate.add(towerBeam);

  // 「入夢門」泥金匾額（朝內外雙面皆可見）
  const gatePlaqueTex = tex.getPlaqueTexture('入夢門');
  const gatePlaqueMat = new THREE.MeshStandardMaterial({
    map: gatePlaqueTex,
    emissive: new THREE.Color('#ffd37a'),
    emissiveMap: gatePlaqueTex,
    emissiveIntensity: 0.42,
    roughness: 0.3,
  });
  for (const dir of [-1, 1]) {
    const plq = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.68, 0.1), gatePlaqueMat);
    plq.position.set(0, towerY + 1.15, dir * 1.24);
    if (dir === -1) plq.rotation.y = Math.PI;
    southGate.add(plq);
  }

  const gateRoof1 = createCurvedImperialRoof(mats, {
    width: 9.2,
    depth: 4.1,
    ridgeWidth: 6.2,
    height: 1.0,
    flare: 0.34,
    tileType: 'yellow',
    snowCap: true,
  });
  gateRoof1.position.y = towerY + 1.68;
  southGate.add(gateRoof1);

  const gateNeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.55, 1.45), mats.eavePainting);
  gateNeck.position.y = towerY + 2.52;
  southGate.add(gateNeck);

  const gateRoof2 = createCurvedImperialRoof(mats, {
    width: 6.8,
    depth: 3.1,
    ridgeWidth: 4.4,
    height: 1.35,
    flare: 0.36,
    tileType: 'yellow',
    snowCap: true,
  });
  gateRoof2.position.y = towerY + 2.75;
  southGate.add(gateRoof2);

  // 城門暖燈與雙尊鎏金石獅子
  for (const lx of [-2.4, 2.4]) {
    const lan = createPalaceLantern(mats, tex, { scale: 0.95, isOn: true, phase: lx });
    lan.group.position.set(lx, towerY + 1.55, 1.35);
    southGate.add(lan.group);
    lanterns.push(lan.anim);

    const lanIn = createPalaceLantern(mats, tex, { scale: 0.9, isOn: true, phase: lx + 2 });
    lanIn.group.position.set(lx, towerY + 1.55, -1.35);
    southGate.add(lanIn.group);
    lanterns.push(lanIn.anim);

    const lion = createGuardianLion(mats, 1.15, true);
    lion.position.set(lx * 0.72, 0, 1.92);
    southGate.add(lion);
  }
  const gatePool = createGroundGlowPool(tex, 4.4, '#ff9836', 0.36);
  gatePool.position.set(0, 0.04, 1.95);
  southGate.add(gatePool);
  lanterns[lanterns.length - 1].groundPool = gatePool;
  lanterns[lanterns.length - 1].basePoolOpacity = 0.36;

  group.add(southGate);

  // 5. 北向「神武門」單層門樓
  const northGate = new THREE.Group();
  northGate.position.set(0, 0, -wallR);
  const ngBase = new THREE.Mesh(new THREE.BoxGeometry(7.4, 2.6, 2.8), mats.redWall);
  ngBase.position.y = 1.3;
  ngBase.castShadow = true;
  northGate.add(ngBase);
  const ngHole = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.7, 2.9), portalMat);
  ngHole.position.y = 0.85;
  northGate.add(ngHole);
  const ngBody = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.5, 1.9), mats.redWall);
  ngBody.position.y = 3.35;
  northGate.add(ngBody);
  const ngRoof = createCurvedImperialRoof(mats, {
    width: 7.4,
    depth: 3.6,
    ridgeWidth: 4.8,
    height: 1.45,
    flare: 0.34,
    tileType: 'yellow',
    snowCap: true,
  });
  ngRoof.position.y = 4.1;
  northGate.add(ngRoof);
  for (const dir of [-1, 1]) {
    const l = createPalaceLantern(mats, tex, { scale: 0.88, isOn: true, phase: dir * 2.1 });
    l.group.position.set(dir * 1.8, 3.98, 1.15);
    northGate.add(l.group);
    lanterns.push(l.anim);
  }
  group.add(northGate);

  // 6. 環城翡翠護城河（筒子河）四條水帶 + 漢白玉堤岸
  const moatWaterMat = createWaterMaterial(true);
  moatWaterMat.uniforms.uLanternGlow.value = 0.85;
  waterMats.push(moatWaterMat);

  const moatMid = moatInner + moatWidth * 0.5;
  const moatBands: Array<[number, number, number, number]> = [
    [0, -moatMid, moatOuter * 2, moatWidth],
    [0, moatMid, moatOuter * 2, moatWidth],
    [-moatMid, 0, moatWidth, moatInner * 2],
    [moatMid, 0, moatWidth, moatInner * 2],
  ];
  for (const [mx, mz, mw, md] of moatBands) {
    const bed = new THREE.Mesh(
      new THREE.PlaneGeometry(mw, md),
      new THREE.MeshBasicMaterial({ color: '#092630' })
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(mx, -0.58, mz);
    group.add(bed);

    const surface = new THREE.Mesh(new THREE.PlaneGeometry(mw, md, 6, 6), moatWaterMat);
    surface.rotation.x = -Math.PI / 2;
    surface.position.set(mx, -0.22, mz);
    group.add(surface);
  }

  // 外側白雪河堤岸（讓護城河有真實凹槽立體感）
  const outerRimW = 2.8;
  const outerMid = moatOuter + outerRimW * 0.5;
  const outerTotal = (moatOuter + outerRimW) * 2;
  const outerBands: Array<[number, number, number, number]> = [
    [0, -outerMid, outerTotal, outerRimW],
    [0, outerMid, outerTotal, outerRimW],
    [-outerMid, 0, outerRimW, moatOuter * 2],
    [outerMid, 0, outerRimW, moatOuter * 2],
  ];
  for (const [ox, oz, ow, od] of outerBands) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ow, 0.72, od), mats.marble);
    wall.position.set(ox, -0.45, oz);
    wall.receiveShadow = true;
    group.add(wall);
    const sn = new THREE.Mesh(new THREE.BoxGeometry(ow, 0.08, od), mats.snow);
    sn.position.set(ox, -0.06, oz);
    sn.receiveShadow = true;
    group.add(sn);
  }

  // 南門中軸漢白玉御道（銜接城內最南排中心地塊與外金水橋）
  const gateWalk = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.06, moatInner - innerHalf + 0.35),
    mats.marble
  );
  gateWalk.position.set(0, 0.02, innerHalf + (moatInner - innerHalf) * 0.5);
  gateWalk.receiveShadow = true;
  group.add(gateWalk);

  // 7. 南門外「三座漢白玉外金水橋」橫跨護城河
  const bridges: Array<[number, number]> = [
    [0, 2.3],
    [-3.15, 1.45],
    [3.15, 1.45],
  ];
  for (const [bx, bw] of bridges) {
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const t = i / (segs - 1) - 0.5;
      const bz = moatMid + t * (moatWidth + 1.2);
      const by = Math.cos(t * Math.PI) * 0.48 - 0.04;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.18, (moatWidth + 1.4) / segs + 0.1), mats.marble);
      deck.position.set(bx, by, bz);
      deck.rotation.x = Math.sin(t * Math.PI) * 0.18;
      deck.castShadow = true;
      deck.receiveShadow = true;
      group.add(deck);

      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.11), mats.marble);
        post.position.set(bx + side * (bw * 0.5 - 0.07), by + 0.22, bz);
        group.add(post);
      }
    }
  }

  return {
    group,
    radius: gridRadius,
    lanterns,
    waterMats,
    dispose: () => {
      for (const wm of waterMats) wm.dispose();
      for (const l of lanterns) {
        if (l.glowSprite) l.glowSprite.material.dispose();
        if (l.groundPool) (l.groundPool.material as THREE.Material).dispose();
        l.bodyMat.dispose();
      }
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
    },
  };
}
