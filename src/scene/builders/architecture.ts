import * as THREE from 'three';
import type { TextureLibrary } from '../textures';

export interface AnimatedLantern {
  pivot: THREE.Object3D;
  lightAnchor?: THREE.Object3D;
  bodyMat: THREE.MeshStandardMaterial;
  glowSprite?: THREE.Sprite;
  groundPool?: THREE.Mesh;
  basePoolOpacity?: number;
  phase: number;
  baseLightIntensity: number;
  baseEmissive: number;
  isOn: boolean;
  priorityLight?: boolean;
}

export interface MaterialLibrary {
  brickSnow: THREE.MeshStandardMaterial;
  snow: THREE.MeshStandardMaterial;
  snowRoof: THREE.MeshStandardMaterial;
  redWall: THREE.MeshStandardMaterial;
  woodPillar: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  yellowTile: THREE.MeshStandardMaterial;
  greenTile: THREE.MeshStandardMaterial;
  ridgeGold: THREE.MeshStandardMaterial;
  marble: THREE.MeshStandardMaterial;
  eavePainting: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  icicle: THREE.MeshStandardMaterial;
  baseEarth: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(tex: TextureLibrary): MaterialLibrary {
  const tracked: THREE.Material[] = [];
  const t = <M extends THREE.Material>(m: M): M => {
    tracked.push(m);
    return m;
  };

  return {
    brickSnow: t(
      new THREE.MeshStandardMaterial({
        map: tex.brickSnowMap,
        bumpMap: tex.brickSnowBump,
        bumpScale: 0.045,
        roughnessMap: tex.brickSnowRough,
        roughness: 0.72,
        metalness: 0.06,
      })
    ),
    snow: t(
      new THREE.MeshStandardMaterial({
        map: tex.snowMap,
        bumpMap: tex.snowBump,
        bumpScale: 0.06,
        color: '#e8f0f9',
        roughness: 0.88,
        metalness: 0.02,
      })
    ),
    snowRoof: t(
      new THREE.MeshStandardMaterial({
        map: tex.snowMap,
        bumpMap: tex.snowBump,
        bumpScale: 0.04,
        color: '#eff5fc',
        roughness: 0.84,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    ),
    redWall: t(
      new THREE.MeshStandardMaterial({
        map: tex.redWallMap,
        bumpMap: tex.redWallBump,
        bumpScale: 0.035,
        roughness: 0.82,
        metalness: 0.03,
      })
    ),
    woodPillar: t(
      new THREE.MeshStandardMaterial({
        map: tex.woodPillarMap,
        roughness: 0.42,
        metalness: 0.08,
      })
    ),
    darkWood: t(
      new THREE.MeshStandardMaterial({
        color: '#341714',
        roughness: 0.58,
        metalness: 0.06,
      })
    ),
    yellowTile: t(
      new THREE.MeshStandardMaterial({
        map: tex.yellowTileMap,
        bumpMap: tex.yellowTileBump,
        bumpScale: 0.07,
        roughness: 0.34,
        metalness: 0.16,
        side: THREE.DoubleSide,
      })
    ),
    greenTile: t(
      new THREE.MeshStandardMaterial({
        map: tex.greenTileMap,
        bumpMap: tex.yellowTileBump,
        bumpScale: 0.07,
        roughness: 0.36,
        metalness: 0.14,
        side: THREE.DoubleSide,
      })
    ),
    ridgeGold: t(
      new THREE.MeshStandardMaterial({
        color: '#c99732',
        roughness: 0.35,
        metalness: 0.32,
      })
    ),
    marble: t(
      new THREE.MeshStandardMaterial({
        map: tex.marbleMap,
        bumpMap: tex.marbleBump,
        bumpScale: 0.03,
        color: '#e5ebf0',
        roughness: 0.62,
        metalness: 0.05,
      })
    ),
    eavePainting: t(
      new THREE.MeshStandardMaterial({
        map: tex.eavePaintingMap,
        roughness: 0.55,
        metalness: 0.12,
      })
    ),
    bronze: t(
      new THREE.MeshStandardMaterial({
        color: '#3b4a42',
        roughness: 0.45,
        metalness: 0.68,
      })
    ),
    gold: t(
      new THREE.MeshStandardMaterial({
        color: '#e2b857',
        roughness: 0.3,
        metalness: 0.78,
      })
    ),
    icicle: t(
      new THREE.MeshStandardMaterial({
        color: '#dff3ff',
        emissive: new THREE.Color('#7cb4db'),
        emissiveIntensity: 0.22,
        roughness: 0.14,
        metalness: 0.15,
        transparent: true,
        opacity: 0.76,
      })
    ),
    baseEarth: t(
      new THREE.MeshStandardMaterial({
        color: '#222b38',
        roughness: 0.95,
        metalness: 0.02,
      })
    ),
    dispose: () => {
      for (const m of tracked) m.dispose();
    },
  };
}

/** 建立帶有真實「舉折弧度」與「飛簷翹角」的廡殿／歇山頂幾何體 */
function buildCurvedRoofGeometry(
  baseW: number,
  baseD: number,
  ridgeW: number,
  height: number,
  flare: number,
  segU = 18,
  segV = 12
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // 4 個梯形曲面：前(+z), 後(-z), 右(+x), 左(-x)
  const addSlope = (
    p00: THREE.Vector3, // 脊左
    p10: THREE.Vector3, // 脊右
    p01: THREE.Vector3, // 簷左
    p11: THREE.Vector3, // 簷右
    uRepeat: number
  ) => {
    const startIdx = positions.length / 3;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = 屋脊, 1 = 屋簷
      // 舉折凹曲線：靠近屋脊較陡、近屋簷平緩微翹
      const curveY = Math.pow(1 - v, 1.55);
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const top = new THREE.Vector3().lerpVectors(p00, p10, u);
        const bot = new THREE.Vector3().lerpVectors(p01, p11, u);
        const x = THREE.MathUtils.lerp(top.x, bot.x, v);
        const z = THREE.MathUtils.lerp(top.z, bot.z, v);

        // 角落飛簷翹起
        const cornerFactor = Math.pow(Math.abs(u - 0.5) * 2, 2.6) * Math.pow(v, 2.2);
        const y = bot.y + (top.y - bot.y) * curveY + cornerFactor * flare;

        positions.push(x, y, z);
        uvs.push(u * uRepeat, v);
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = startIdx + iv * (segU + 1) + iu;
        const b = a + 1;
        const c = a + (segU + 1);
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  };

  const hw = baseW * 0.5;
  const hd = baseD * 0.5;
  const rw = ridgeW * 0.5;

  const rL = new THREE.Vector3(-rw, height, 0);
  const rR = new THREE.Vector3(rw, height, 0);
  const cFL = new THREE.Vector3(-hw, 0, hd);
  const cFR = new THREE.Vector3(hw, 0, hd);
  const cBL = new THREE.Vector3(-hw, 0, -hd);
  const cBR = new THREE.Vector3(hw, 0, -hd);

  // 前後坡
  addSlope(rL, rR, cFL, cFR, Math.max(1.5, baseW * 0.35));
  addSlope(rR, rL, cBR, cBL, Math.max(1.5, baseW * 0.35));
  // 左右側坡（以退化的極短頂點聚於屋脊端點）
  addSlope(rR, rR, cFR, cBR, Math.max(1.0, baseD * 0.3));
  addSlope(rL, rL, cBL, cFL, Math.max(1.0, baseD * 0.3));

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/** 完整中式琉璃飛簷屋頂（含正脊、吻獸、積雪層與暗木椽底） */
export function createCurvedImperialRoof(
  mats: MaterialLibrary,
  options: {
    width: number;
    depth: number;
    ridgeWidth: number;
    height: number;
    flare?: number;
    tileType?: 'yellow' | 'green';
    snowCap?: boolean;
    icicles?: boolean;
    seamlessEnds?: boolean;
  }
): THREE.Group {
  const {
    width,
    depth,
    ridgeWidth,
    height,
    flare = 0.28,
    tileType = 'yellow',
    snowCap = true,
    icicles = false,
    seamlessEnds = false,
  } = options;

  const group = new THREE.Group();
  const tileMat = tileType === 'green' ? mats.greenTile : mats.yellowTile;

  // 琉璃瓦主屋面
  const roofGeom = buildCurvedRoofGeometry(width, depth, ridgeWidth, height, flare);
  const roofMesh = new THREE.Mesh(roofGeom, tileMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // 屋底暗木板防止仰視穿幫
  const soffit = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.94, 0.08, depth * 0.94),
    mats.darkWood
  );
  soffit.position.y = 0.02;
  soffit.receiveShadow = true;
  group.add(soffit);

  // 柔厚屋頂積雪覆層（收斂於屋坡中上半部，讓簷口黃／翡翠綠琉璃瓦清楚閃耀）
  if (snowCap) {
    const snowGeom = buildCurvedRoofGeometry(
      width * 0.78,
      depth * 0.74,
      ridgeWidth * 0.96,
      height * 0.82,
      flare * 0.28,
      12,
      7
    );
    const snowMesh = new THREE.Mesh(snowGeom, mats.snowRoof);
    snowMesh.position.y = height * 0.24 + 0.03;
    snowMesh.receiveShadow = true;
    group.add(snowMesh);
  }

  // 正脊（主屋脊）
  const ridge = new THREE.Mesh(
    new THREE.BoxGeometry(ridgeWidth + 0.14, 0.2, 0.18),
    tileType === 'green' ? mats.greenTile : mats.ridgeGold
  );
  ridge.position.y = height + 0.12;
  ridge.castShadow = true;
  group.add(ridge);

  // 正脊積雪細條
  if (snowCap) {
    const ridgeSnow = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeWidth + 0.04, 0.085, 0.16),
      mats.snowRoof
    );
    ridgeSnow.position.y = height + 0.24;
    group.add(ridgeSnow);
  }

  // 兩端吻獸（連排無縫長廊略過端點吻獸與垂脊，屋脊一氣呵成）
  if (!seamlessEnds)
  for (const dir of [-1, 1]) {
    const chiwen = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.16), mats.ridgeGold);
    base.position.y = 0.14;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 4), mats.gold);
    tail.position.set(dir * -0.06, 0.34, 0);
    tail.rotation.z = dir * 0.38;
    chiwen.add(base, tail);
    chiwen.position.set(dir * (ridgeWidth * 0.5 + 0.03), height + 0.15, 0);
    group.add(chiwen);
  }

  // 垂脊（四條斜向金脊＋簷角脊獸小點）
  const cornerCoords: Array<[number, number]> = [
    [-width * 0.5, depth * 0.5],
    [width * 0.5, depth * 0.5],
    [-width * 0.5, -depth * 0.5],
    [width * 0.5, -depth * 0.5],
  ];
  if (!seamlessEnds)
  for (const [cx, cz] of cornerCoords) {
    const start = new THREE.Vector3(Math.sign(cx) * ridgeWidth * 0.5, height + 0.11, 0);
    const mid = new THREE.Vector3(
      THREE.MathUtils.lerp(start.x, cx, 0.55),
      height * 0.34 + 0.06,
      cz * 0.55
    );
    const end = new THREE.Vector3(cx * 1.01, flare + 0.07, cz * 1.01);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 10, 0.055, 5, false),
      tileType === 'green' ? mats.ridgeGold : mats.ridgeGold
    );
    tube.castShadow = true;
    group.add(tube);

    // 簷角小瑞獸珠飾
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), mats.gold);
    finial.position.copy(end).add(new THREE.Vector3(0, 0.08, 0));
    group.add(finial);
  }

  // 簷下晶瑩小冰柱
  if (icicles) {
    const count = Math.max(4, Math.floor(width * 2));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count - 0.5;
      const len = 0.14 + Math.abs(Math.sin(i * 3.7)) * 0.18;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.022, len, 5), mats.icicle);
      cone.rotation.x = Math.PI;
      cone.position.set(t * width * 0.88, -len * 0.45 + 0.02, depth * 0.49);
      group.add(cone);
    }
  }

  return group;
}

/** 多邊形攢尖飛簷屋頂（用於六角亭、重簷角樓） */
export function createPolygonRoof(
  mats: MaterialLibrary,
  sides: number,
  radius: number,
  height: number,
  flare = 0.28,
  tileType: 'yellow' | 'green' = 'yellow',
  addFinial = true
): THREE.Group {
  const group = new THREE.Group();
  const segV = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a0 = (s / sides) * Math.PI * 2;
    const a1 = ((s + 1) / sides) * Math.PI * 2;
    const startIdx = positions.length / 3;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const r = radius * v;
      const curveY = Math.pow(1 - v, 1.55) * height;
      for (let iu = 0; iu <= 4; iu++) {
        const u = iu / 4;
        const x0 = Math.cos(a0) * r;
        const z0 = Math.sin(a0) * r;
        const x1 = Math.cos(a1) * r;
        const z1 = Math.sin(a1) * r;
        const x = THREE.MathUtils.lerp(x0, x1, u);
        const z = THREE.MathUtils.lerp(z0, z1, u);
        const corner = Math.pow(Math.abs(u - 0.5) * 2, 2.2) * Math.pow(v, 2.3);
        const y = curveY + corner * flare;
        positions.push(x, y, z);
        uvs.push(u * 1.4, v);
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < 4; iu++) {
        const a = startIdx + iv * 5 + iu;
        const b = a + 1;
        const c = a + 5;
        const d = c + 1;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const tileMesh = new THREE.Mesh(geom, tileType === 'green' ? mats.greenTile : mats.yellowTile);
  tileMesh.castShadow = true;
  tileMesh.receiveShadow = true;
  group.add(tileMesh);

  // 屋面上半柔雪層（保留下簷琉璃金邊與筒瓦層次）
  const snowMesh = new THREE.Mesh(geom, mats.snowRoof);
  snowMesh.scale.set(0.74, 0.76, 0.74);
  snowMesh.position.y = height * 0.28 + 0.04;
  snowMesh.receiveShadow = true;
  group.add(snowMesh);

  // 角脊與翹角金珠
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * Math.PI * 2;
    const start = new THREE.Vector3(0, height + 0.06, 0);
    const mid = new THREE.Vector3(Math.cos(a) * radius * 0.55, height * 0.32 + 0.08, Math.sin(a) * radius * 0.55);
    const end = new THREE.Vector3(Math.cos(a) * radius * 1.01, flare + 0.06, Math.sin(a) * radius * 1.01);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.045, 5, false), mats.ridgeGold);
    group.add(tube);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), mats.gold);
    bead.position.copy(end).add(new THREE.Vector3(0, 0.06, 0));
    group.add(bead);
  }

  // 暗木底板
  const soffit = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.9, radius * 0.9, 0.06, sides), mats.darkWood);
  soffit.rotation.y = Math.PI / sides;
  group.add(soffit);

  // 鎏金寶頂
  if (addFinial) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 0.16, sides), mats.gold);
    base.position.y = height + 0.1;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mats.gold);
    orb.position.y = height + 0.28;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 8), mats.gold);
    tip.position.y = height + 0.48;
    group.add(base, orb, tip);
  }

  return group;
}

/** 零效能負擔的地面暖光暈貼花（讓雪磚呈現插畫般溫潤的橘紅燈影） */
export function createGroundGlowPool(
  tex: TextureLibrary,
  radius: number,
  colorHex = '#ff9a38',
  opacity = 0.34
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex.softGlowMap,
    color: colorHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/** 懸掛式八角宮燈（帶實體擺動軸、發光絲綢、金色流蘇與選擇性點光源） */
export function createPalaceLantern(
  mats: MaterialLibrary,
  tex: TextureLibrary,
  options: {
    scale?: number;
    withLight?: boolean;
    lightIntensity?: number;
    lightDistance?: number;
    phase?: number;
    tileKey?: string;
    isOn?: boolean;
  } = {}
): { group: THREE.Group; anim: AnimatedLantern } {
  const {
    scale = 1,
    withLight = false,
    lightIntensity = 2.6,
    lightDistance = 7.5,
    phase = Math.random() * Math.PI * 2,
    tileKey,
    isOn = true,
  } = options;

  const group = new THREE.Group();
  const pivot = new THREE.Group();
  group.add(pivot);

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 4), mats.darkWood);
  cord.position.y = -0.11;
  pivot.add(cord);

  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 0.08, 6), mats.gold);
  capTop.position.y = -0.24;
  pivot.add(capTop);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#d94d26',
    emissive: new THREE.Color('#ff8e2b'),
    emissiveIntensity: isOn ? 2.1 : 0.0,
    roughness: 0.4,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.12, 0.28, 6), bodyMat);
  body.position.y = -0.41;
  if (tileKey) {
    body.userData = { kind: 'light_toggle', tileKey };
  }
  pivot.add(body);

  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.07, 0.06, 6), mats.gold);
  capBot.position.y = -0.57;
  pivot.add(capBot);

  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.2, 5), mats.redWall);
  tassel.position.y = -0.69;
  tassel.rotation.x = Math.PI;
  pivot.add(tassel);

  // 柔和外光暈精靈（極度省效能又讓 4K 畫面有電影絲絨感）
  const glowMat = new THREE.SpriteMaterial({
    map: tex.softGlowMap,
    color: '#ffb054',
    transparent: true,
    opacity: isOn ? 0.58 : 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowSprite = new THREE.Sprite(glowMat);
  glowSprite.scale.set(1.45, 1.45, 1);
  glowSprite.position.y = -0.41;
  pivot.add(glowSprite);

  void lightDistance;
  const lightAnchor = withLight ? new THREE.Object3D() : undefined;
  if (lightAnchor) {
    lightAnchor.position.y = -0.45;
    pivot.add(lightAnchor);
  }

  group.scale.setScalar(scale);

  return {
    group,
    anim: {
      pivot,
      lightAnchor,
      bodyMat,
      glowSprite,
      phase,
      baseLightIntensity: lightIntensity,
      baseEmissive: 2.1,
      isOn,
      priorityLight: withLight,
    },
  };
}

/** 庭院立柱宮燈 */
export function createPoleLantern(
  mats: MaterialLibrary,
  tex: TextureLibrary,
  options: { withLight?: boolean; height?: number; tileKey?: string; isOn?: boolean; phase?: number } = {}
): { group: THREE.Group; anim: AnimatedLantern } {
  const { withLight = false, height = 2.45, tileKey, isOn = true, phase = Math.random() * 6.28 } = options;
  const group = new THREE.Group();

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.24, 6), mats.marble);
  plinth.position.y = 0.12;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, height, 8), mats.woodPillar);
  pole.position.y = 0.2 + height * 0.5;
  pole.castShadow = true;
  group.add(pole);

  // 雕花橫臂
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.07), mats.darkWood);
  arm.position.set(0.24, height + 0.08, 0);
  group.add(arm);

  const roofCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), mats.ridgeGold);
  roofCap.position.set(0, height + 0.26, 0);
  group.add(roofCap);

  const snowDot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), mats.snowRoof);
  snowDot.scale.set(1.2, 0.45, 1.2);
  snowDot.position.set(0, height + 0.34, 0);
  group.add(snowDot);

  const lan = createPalaceLantern(mats, tex, {
    scale: 0.92,
    withLight,
    lightIntensity: 2.8,
    lightDistance: 8.5,
    tileKey,
    isOn,
    phase,
  });
  lan.group.position.set(0.46, height + 0.06, 0);
  group.add(lan.group);

  const pool = createGroundGlowPool(tex, 2.35, '#ff9836', isOn ? 0.34 : 0);
  pool.position.set(0.35, 0.06, 0);
  group.add(pool);
  lan.anim.groundPool = pool;
  lan.anim.basePoolOpacity = 0.34;

  return { group, anim: lan.anim };
}

/** 覆雪宮廷石燈籠 */
export function createStoneLantern(
  mats: MaterialLibrary,
  tex: TextureLibrary,
  options: { withLight?: boolean; tileKey?: string; isOn?: boolean } = {}
): { group: THREE.Group; anim: AnimatedLantern } {
  const { withLight = false, tileKey, isOn = true } = options;
  const group = new THREE.Group();

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.2, 6), mats.marble);
  base.position.y = 0.1;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.62, 6), mats.marble);
  stem.position.y = 0.51;
  stem.castShadow = true;
  group.add(stem);

  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.12, 6), mats.marble);
  tray.position.y = 0.88;
  group.add(tray);

  const pivot = new THREE.Group();
  pivot.position.y = 1.08;
  group.add(pivot);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#ffe0a8',
    emissive: new THREE.Color('#ff9d38'),
    emissiveIntensity: isOn ? 1.85 : 0,
    roughness: 0.3,
  });
  const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.28, 6), bodyMat);
  if (tileKey) chamber.userData = { kind: 'light_toggle', tileKey };
  pivot.add(chamber);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 6), mats.marble);
  cap.position.y = 1.34;
  cap.castShadow = true;
  group.add(cap);

  const snow = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.18, 6), mats.snowRoof);
  snow.position.y = 1.43;
  group.add(snow);

  const glowMat = new THREE.SpriteMaterial({
    map: tex.softGlowMap,
    color: '#ffba66',
    transparent: true,
    opacity: isOn ? 0.42 : 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowSprite = new THREE.Sprite(glowMat);
  glowSprite.scale.set(1.25, 1.25, 1);
  pivot.add(glowSprite);

  const pool = createGroundGlowPool(tex, 1.85, '#ff9f42', isOn ? 0.28 : 0);
  pool.position.y = 0.058;
  group.add(pool);

  return {
    group,
    anim: {
      pivot: new THREE.Object3D(), // 石燈籠不擺動
      lightAnchor: withLight ? pivot : undefined,
      bodyMat,
      glowSprite,
      groundPool: pool,
      basePoolOpacity: 0.28,
      phase: Math.random() * 6.28,
      baseLightIntensity: 2.6,
      baseEmissive: 1.95,
      isOn,
      priorityLight: withLight,
    },
  };
}

/** 故宮紅牆（含漢白玉牆基、琉璃牆瓦與頂部積雪） */
export function createPalaceWall(
  mats: MaterialLibrary,
  length: number,
  height = 2.0,
  thickness = 0.42
): THREE.Group {
  const group = new THREE.Group();

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(length, 0.28, thickness + 0.12),
    mats.marble
  );
  plinth.position.y = 0.14;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(length, height - 0.28, thickness),
    mats.redWall
  );
  body.position.y = 0.28 + (height - 0.28) * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 琉璃屋頂牆帽
  const capW = thickness + 0.34;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(length + 0.12, 0.14, capW), mats.yellowTile);
  cap.position.y = height + 0.06;
  cap.castShadow = true;
  group.add(cap);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(length + 0.14, 0.14, 0.2), mats.ridgeGold);
  ridge.position.y = height + 0.17;
  group.add(ridge);

  const snow = new THREE.Mesh(
    new THREE.BoxGeometry(length + 0.06, 0.11, capW * 0.92),
    mats.snowRoof
  );
  snow.position.y = height + 0.22;
  snow.receiveShadow = true;
  group.add(snow);

  return group;
}

/** 漢白玉望柱欄杆 */
export function createMarbleRailing(mats: MaterialLibrary, length: number, posts = 4): THREE.Group {
  const group = new THREE.Group();
  const railH = 0.48;

  const bottomBeam = new THREE.Mesh(new THREE.BoxGeometry(length, 0.09, 0.14), mats.marble);
  bottomBeam.position.y = 0.045;
  group.add(bottomBeam);

  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(length, 0.07, 0.12), mats.marble);
  topBeam.position.y = railH;
  topBeam.castShadow = true;
  group.add(topBeam);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(length - 0.1, railH - 0.16, 0.06), mats.marble);
  panel.position.y = railH * 0.52;
  panel.receiveShadow = true;
  group.add(panel);

  // 欄頂微雪
  const snowStrip = new THREE.Mesh(new THREE.BoxGeometry(length, 0.045, 0.11), mats.snowRoof);
  snowStrip.position.y = railH + 0.05;
  group.add(snowStrip);

  for (let i = 0; i < posts; i++) {
    const x = posts === 1 ? 0 : (i / (posts - 1) - 0.5) * length;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, railH + 0.24, 0.14), mats.marble);
    post.position.set(x, (railH + 0.24) * 0.5, 0);
    post.castShadow = true;
    const lotusHead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), mats.marble);
    lotusHead.position.set(x, railH + 0.27, 0);
    group.add(post, lotusHead);
  }

  return group;
}

/** 青銅鎏金三足香爐（可點擊升起檀煙） */
export function createIncenseBurner(mats: MaterialLibrary): {
  group: THREE.Group;
  smokeLocalPos: THREE.Vector3;
} {
  const group = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.22, 8), mats.marble);
  plinth.position.y = 0.11;
  plinth.receiveShadow = true;
  group.add(plinth);

  const legs = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.34, 6), mats.bronze);
    leg.position.set(Math.cos(a) * 0.2, 0.36, Math.sin(a) * 0.2);
    return leg;
  });
  group.add(...legs);

  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mats.bronze);
  bowl.scale.set(1, 0.68, 1);
  bowl.position.y = 0.58;
  bowl.castShadow = true;
  bowl.userData = { kind: 'incense' };
  group.add(bowl);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 14), mats.gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.72;
  group.add(rim);

  // 微微炭火暖紅
  const ember = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 10),
    new THREE.MeshBasicMaterial({ color: '#d96b2b' })
  );
  ember.rotation.x = -Math.PI / 2;
  ember.position.y = 0.725;
  ember.userData = { kind: 'incense' };
  group.add(ember);

  return { group, smokeLocalPos: new THREE.Vector3(0, 0.78, 0) };
}

/** 懸掛古銅鐘（可點擊敲響迴音） */
export function createHangingBell(mats: MaterialLibrary): {
  group: THREE.Group;
  bellPivot: THREE.Group;
} {
  const group = new THREE.Group();
  const bellPivot = new THREE.Group();
  group.add(bellPivot);

  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 6), mats.gold);
  hook.position.y = -0.14;
  bellPivot.add(hook);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.44, 0.82, 14), mats.bronze);
  body.position.y = -0.62;
  body.castShadow = true;
  body.userData = { kind: 'bell' };
  bellPivot.add(body);

  const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.025, 6, 14), mats.gold);
  band1.rotation.x = Math.PI / 2;
  band1.position.y = -0.62;
  bellPivot.add(band1);

  const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.032, 6, 14), mats.gold);
  band2.rotation.x = Math.PI / 2;
  band2.position.y = -0.96;
  bellPivot.add(band2);

  return { group, bellPivot };
}

/** 完整古典殿宇／暖閣建造器（三開間或二開間） */
export function createImperialHall(
  mats: MaterialLibrary,
  tex: TextureLibrary,
  options: {
    width: number;
    depth: number;
    wallHeight: number;
    roofHeight: number;
    plaqueText?: string;
    tileType?: 'yellow' | 'green';
    bays?: 2 | 3;
    tileKey: string;
    lightsOn: boolean;
    withInteriorLight?: boolean;
  }
): {
  group: THREE.Group;
  lanterns: AnimatedLantern[];
  windowMats: THREE.MeshStandardMaterial[];
} {
  const {
    width,
    depth,
    wallHeight,
    roofHeight,
    plaqueText = '入夢',
    tileType = 'yellow',
    bays = 3,
    tileKey,
    lightsOn,
    withInteriorLight = true,
  } = options;

  const group = new THREE.Group();
  const lanterns: AnimatedLantern[] = [];
  const windowMats: THREE.MeshStandardMaterial[] = [];

  // 1. 雙層漢白玉須彌座台基
  const platH1 = 0.28;
  const platH2 = 0.26;
  const platTotal = platH1 + platH2;

  const base1 = new THREE.Mesh(
    new THREE.BoxGeometry(width + 1.5, platH1, depth + 1.7),
    mats.marble
  );
  base1.position.y = platH1 * 0.5;
  base1.castShadow = true;
  base1.receiveShadow = true;
  group.add(base1);

  const base2 = new THREE.Mesh(
    new THREE.BoxGeometry(width + 1.12, platH2, depth + 1.32),
    mats.marble
  );
  base2.position.y = platH1 + platH2 * 0.5;
  base2.castShadow = true;
  base2.receiveShadow = true;
  group.add(base2);

  // 台基前廊雪緣
  const stepWidth = bays === 3 ? 1.85 : 1.35;
  for (let s = 0; s < 3; s++) {
    const sh = platTotal / 3;
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(stepWidth, sh, 0.34),
      mats.marble
    );
    step.position.set(0, sh * (s + 0.5), depth * 0.5 + 0.72 + (2 - s) * 0.26);
    step.castShadow = true;
    step.receiveShadow = true;
    group.add(step);
  }
  // 踏跺兩側斜抱鼓石
  for (const dir of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.18, platTotal * 0.75, 0.92), mats.marble);
    cheek.position.set(dir * (stepWidth * 0.5 + 0.1), platTotal * 0.35, depth * 0.5 + 0.98);
    cheek.rotation.x = 0.32;
    group.add(cheek);
  }

  // 台基左右前側漢白玉矮欄
  const sideRailW = (width + 1.0 - stepWidth - 0.5) * 0.5;
  if (sideRailW > 0.6) {
    for (const dir of [-1, 1]) {
      const rail = createMarbleRailing(mats, sideRailW, 3);
      rail.position.set(
        dir * (stepWidth * 0.5 + 0.24 + sideRailW * 0.5),
        platTotal,
        depth * 0.5 + 0.56
      );
      group.add(rail);
    }
  }

  // 2. 殿身紅牆主體（略內縮留出前廊）
  const bodyDepth = depth - 0.65;
  const bodyZ = -0.24;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.3, wallHeight, bodyDepth),
    mats.redWall
  );
  body.position.set(0, platTotal + wallHeight * 0.5, bodyZ);
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData = { kind: 'light_toggle', tileKey };
  group.add(body);

  // 3. 雕花茜紗暖光窗（可點擊切換明暗）
  const winMat = new THREE.MeshStandardMaterial({
    map: lightsOn ? tex.windowLitMap : tex.windowDarkMap,
    emissive: new THREE.Color('#ffaa42'),
    emissiveMap: tex.windowLitEmissive,
    emissiveIntensity: lightsOn ? 1.45 : 0.0,
    roughness: 0.45,
  });
  windowMats.push(winMat);

  const winH = wallHeight * 0.76;
  const winY = platTotal + winH * 0.5 + 0.05;
  const frontZ = bodyZ + bodyDepth * 0.5 + 0.025;

  if (bays === 3) {
    const bayW = (width - 0.6) / 3;
    for (const i of [-1, 0, 1]) {
      const wMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(bayW * (i === 0 ? 0.78 : 0.82), winH),
        winMat
      );
      wMesh.position.set(i * bayW, winY, frontZ);
      wMesh.userData = { kind: 'light_toggle', tileKey };
      group.add(wMesh);
    }
  } else {
    const bayW = (width - 0.6) / 2;
    for (const dir of [-0.5, 0.5]) {
      const wMesh = new THREE.Mesh(new THREE.PlaneGeometry(bayW * 0.78, winH), winMat);
      wMesh.position.set(dir * bayW, winY, frontZ);
      wMesh.userData = { kind: 'light_toggle', tileKey };
      group.add(wMesh);
    }
  }

  // 側牆暖窗（讓旋轉鏡頭時每一面都有溫度）
  for (const dir of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(bodyDepth * 0.46, winH * 0.62), winMat);
    sw.rotation.y = dir * (Math.PI / 2);
    sw.position.set(dir * ((width - 0.3) * 0.5 + 0.025), winY + 0.16, bodyZ);
    sw.userData = { kind: 'light_toggle', tileKey };
    group.add(sw);
  }

  // 4. 朱漆圓柱 + 漢白玉柱礎
  const colCount = bays + 1;
  const colZ = depth * 0.5 + 0.18;
  for (let i = 0; i < colCount; i++) {
    const cx = (i / (colCount - 1) - 0.5) * (width - 0.25);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.1, 10), mats.marble);
    pad.position.set(cx, platTotal + 0.05, colZ);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, wallHeight, 10), mats.woodPillar);
    col.position.set(cx, platTotal + wallHeight * 0.5, colZ);
    col.castShadow = true;
    group.add(pad, col);
  }
  // 後角柱
  for (const dir of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, wallHeight, 10), mats.woodPillar);
    col.position.set(dir * (width * 0.5 - 0.14), platTotal + wallHeight * 0.5, -depth * 0.5 + 0.1);
    col.castShadow = true;
    group.add(col);
  }

  // 5. 青綠泥金彩畫額枋 + 簡化斗拱帶
  const beamY = platTotal + wallHeight - 0.14;
  const frontBeam = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.1, 0.34, 0.26),
    mats.eavePainting
  );
  frontBeam.position.set(0, beamY, colZ);
  frontBeam.castShadow = true;
  group.add(frontBeam);

  const backBeam = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.1, 0.32, 0.24),
    mats.eavePainting
  );
  backBeam.position.set(0, beamY, -depth * 0.5 + 0.1);
  group.add(backBeam);

  for (const dir of [-1, 1]) {
    const sideBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.32, depth + 0.32),
      mats.eavePainting
    );
    sideBeam.position.set(dir * (width * 0.5 - 0.06), beamY, 0.04);
    group.add(sideBeam);
  }

  // 斗拱提示方塊列
  const dgCount = bays === 3 ? 7 : 5;
  for (let i = 0; i < dgCount; i++) {
    const dx = (i / (dgCount - 1) - 0.5) * (width - 0.4);
    const dg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.38), mats.darkWood);
    dg.position.set(dx, beamY + 0.22, colZ + 0.06);
    group.add(dg);
  }

  // 6. 黑漆泥金匾額
  if (plaqueText) {
    const plaqueTex = tex.getPlaqueTexture(plaqueText);
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: plaqueTex,
      emissive: new THREE.Color('#ffd37a'),
      emissiveMap: plaqueTex,
      emissiveIntensity: lightsOn ? 0.35 : 0.05,
      roughness: 0.32,
      metalness: 0.25,
    });
    windowMats.push(plaqueMat);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.52, 0.08), plaqueMat);
    plaque.position.set(0, beamY - 0.24, colZ + 0.24);
    plaque.rotation.x = 0.22; // 微微前傾且避開飛簷遮擋，俯瞰時字跡清晰
    group.add(plaque);
  }

  // 7. 琉璃飛簷積雪大屋頂
  const roof = createCurvedImperialRoof(mats, {
    width: width + 1.85,
    depth: depth + 1.85,
    ridgeWidth: width * 0.68,
    height: roofHeight,
    flare: 0.36,
    tileType,
    snowCap: true,
    icicles: true,
  });
  roof.position.set(0, platTotal + wallHeight + 0.1, 0.05);
  group.add(roof);

  // 8. 廊下懸掛雙宮燈
  const lanternX = bays === 3 ? width * 0.29 : width * 0.32;
  for (const dir of [-1, 1]) {
    const lan = createPalaceLantern(mats, tex, {
      scale: 0.88,
      withLight: withInteriorLight && dir === -1, // 每座殿掛 1 盞暖主點光源 + 兩盞自發光與光暈，兼顧效能與溫暖層次
      lightIntensity: 4.8,
      lightDistance: 10.5,
      tileKey,
      isOn: lightsOn,
      phase: dir * 1.1,
    });
    lan.group.position.set(dir * lanternX, platTotal + wallHeight - 0.18, colZ + 0.12);
    group.add(lan.group);
    lanterns.push(lan.anim);
  }

  // 門前窗光暖暈（地面暖橘光池貼花 + 動態實體光源錨點）
  if (withInteriorLight) {
    const anchor = new THREE.Object3D();
    anchor.position.set(0, platTotal + 1.25, colZ + 1.05);
    group.add(anchor);

    const porchPool = createGroundGlowPool(tex, width * 0.62, '#ff9a38', lightsOn ? 0.42 : 0);
    porchPool.position.set(0, 0.062, colZ + 1.45);
    group.add(porchPool);

    lanterns.push({
      pivot: new THREE.Object3D(),
      lightAnchor: anchor,
      bodyMat: winMat,
      groundPool: porchPool,
      basePoolOpacity: 0.42,
      phase: 0.4,
      baseLightIntensity: 5.4,
      baseEmissive: 1.5,
      isOn: lightsOn,
      priorityLight: true,
    });
  }

  return { group, lanterns, windowMats };
}
