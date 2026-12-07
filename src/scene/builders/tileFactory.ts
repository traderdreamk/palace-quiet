import * as THREE from 'three';
import { TILE_SIZE } from '../../data/modules';
import type { MaidActivity, NeighborMask, Season, TileRecord } from '../../types/palace';
import { createWaterfallMaterial, createWaterMaterial } from '../shaders';
import type { TextureLibrary } from '../textures';
import {
  type AnimatedLantern,
  createCurvedImperialRoof,
  createGroundGlowPool,
  createHangingBell,
  createImperialHall,
  createIncenseBurner,
  createMarbleRailing,
  createPalaceLantern,
  createPalaceWall,
  createPoleLantern,
  createPolygonRoof,
  createStoneLantern,
  type MaterialLibrary,
} from './architecture';
import {
  createCopperVat,
  createGuardianLion,
  createLanternGarland,
} from './perimeter';
import {
  type AnimatedKoi,
  createBambooCluster,
  createKoiFish,
  createPlumTree,
  createSnowPine,
  createTaihuRock,
  type SwayTarget,
} from './nature';

export interface TileWaypoint {
  localPos: THREE.Vector3;
  activity: MaidActivity;
}

export interface BuiltTileInstance {
  key: string;
  neighborSig: string;
  builtSeason: Season;
  record: TileRecord;
  group: THREE.Group;
  contentGroup: THREE.Group;
  lanterns: AnimatedLantern[];
  windowMats: THREE.MeshStandardMaterial[];
  swayTargets: SwayTarget[];
  waterMats: THREE.ShaderMaterial[];
  waterfallMats: THREE.ShaderMaterial[];
  orbitLanterns: Array<{ obj: THREE.Object3D; radius: number; speed: number; phase: number; y: number }>;
  koiList: AnimatedKoi[];
  smokeAnchors: THREE.Vector3[];
  plumAnchors: THREE.Vector3[];
  garlandMats: THREE.MeshStandardMaterial[];
  snowmanPivots: THREE.Group[];
  bellPivot?: THREE.Group;
  waypoints: TileWaypoint[];
  revealProgress: number;
  dispose: () => void;
}

// 統一全皇城對接道路寬度與半格距離（確保任意兩塊地塊無縫對齊！）
const HALF = TILE_SIZE * 0.5; // 5.0
const ROAD_W = 2.2;
const CURB_W = 0.2;

type Cardinal = 'north' | 'south' | 'east' | 'west';

/** 無縫微縮地塊底座：僅在未連接的外緣繪製漢白玉邊條，內部拼接完全平整無黑縫 */
function addSeamlessBaseSlab(
  parent: THREE.Group,
  mats: MaterialLibrary,
  tileKey: string,
  surface: 'snow' | 'brick' | 'pond',
  neighbors: NeighborMask
): void {
  const slabH = 0.72;
  const sub = new THREE.Mesh(
    new THREE.BoxGeometry(TILE_SIZE + 0.02, slabH, TILE_SIZE + 0.02),
    mats.baseEarth
  );
  sub.position.y = -slabH * 0.5 - 0.02;
  sub.receiveShadow = true;
  parent.add(sub);

  if (surface !== 'pond') {
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE + 0.02, 0.08, TILE_SIZE + 0.02),
      surface === 'brick' ? mats.brickSnow : mats.snow
    );
    top.position.y = -0.02;
    top.receiveShadow = true;
    top.userData = { kind: 'ground', tileKey };
    parent.add(top);
  }

  // 僅在外側懸空邊緣加漢白玉圍邊
  const rimThick = 0.14;
  const rimH = 0.11;
  if (!neighbors.north) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE + 0.04, rimH, rimThick), mats.marble);
    r.position.set(0, -0.04, -HALF);
    parent.add(r);
  }
  if (!neighbors.south) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE + 0.04, rimH, rimThick), mats.marble);
    r.position.set(0, -0.04, HALF);
    parent.add(r);
  }
  if (!neighbors.east) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(rimThick, rimH, TILE_SIZE + 0.04), mats.marble);
    r.position.set(HALF, -0.04, 0);
    parent.add(r);
  }
  if (!neighbors.west) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(rimThick, rimH, TILE_SIZE + 0.04), mats.marble);
    r.position.set(-HALF, -0.04, 0);
    parent.add(r);
  }
}

/** 世界座標向指定方位延伸一條標準寬度（2.2）的青石宮道臂，精準接齊 ±5.0 */
function addRoadArm(
  worldParent: THREE.Group,
  mats: MaterialLibrary,
  tileKey: string,
  dir: Cardinal,
  options: { startDist?: number; style?: 'brick' | 'marble' | 'stepping'; withCurbs?: boolean; y?: number } = {}
): void {
  const { startDist = 0, style = 'brick', withCurbs = true, y = 0.024 } = options;
  const len = HALF - startDist + 0.03;
  if (len <= 0.1) return;
  const mid = startDist + len * 0.5;
  const isNS = dir === 'north' || dir === 'south';
  const sign = dir === 'south' || dir === 'east' ? 1 : -1;

  if (style === 'stepping') {
    // 園林雅致青石汀步（仍保證邊緣有一塊標準接頭與鄰格對齊）
    const edgePad = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? ROAD_W : 1.05, 0.052, isNS ? 1.05 : ROAD_W),
      mats.brickSnow
    );
    edgePad.position.set(isNS ? 0 : sign * (HALF - 0.5), y, isNS ? sign * (HALF - 0.5) : 0);
    edgePad.receiveShadow = true;
    edgePad.userData = { kind: 'ground', tileKey };
    worldParent.add(edgePad);

    const steps = Math.max(2, Math.floor((len - 0.9) / 1.15));
    for (let i = 0; i < steps; i++) {
      const d = startDist + 0.55 + ((i + 0.5) / steps) * (len - 1.45);
      const jitter = (i % 2 === 0 ? -0.18 : 0.18);
      const stone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.58, 0.055, 7),
        i % 2 === 0 ? mats.marble : mats.brickSnow
      );
      stone.position.set(isNS ? jitter : sign * d, y + 0.005, isNS ? sign * d : jitter);
      stone.receiveShadow = true;
      stone.userData = { kind: 'ground', tileKey };
      worldParent.add(stone);
    }
    return;
  }

  const mat = style === 'marble' ? mats.marble : mats.brickSnow;
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(isNS ? ROAD_W : len, 0.056, isNS ? len : ROAD_W),
    mat
  );
  deck.position.set(isNS ? 0 : sign * mid, y, isNS ? sign * mid : 0);
  deck.receiveShadow = true;
  deck.userData = { kind: 'ground', tileKey };
  worldParent.add(deck);

  if (withCurbs) {
    const curbOffset = ROAD_W * 0.5 + CURB_W * 0.5;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? CURB_W : len, 0.088, isNS ? len : CURB_W),
        mats.marble
      );
      curb.position.set(
        isNS ? side * curbOffset : sign * mid,
        y + 0.015,
        isNS ? sign * mid : side * curbOffset
      );
      curb.receiveShadow = true;
      worldParent.add(curb);
    }
  }
}

/** 繪製一段抄手長廊的單向延伸臂（從中心 hub 延伸至 ±5.0） */
function addCorridorArm(
  worldParent: THREE.Group,
  mats: MaterialLibrary,
  tex: TextureLibrary,
  tileKey: string,
  dir: Cardinal,
  lightsOn: boolean,
  lanterns: AnimatedLantern[],
  startDist = 1.25
): void {
  const len = HALF - startDist + 0.04;
  const w = 2.4;
  const platH = 0.24;
  const colH = 2.15;
  const mid = startDist + len * 0.5;

  const arm = new THREE.Group();
  const rotMap: Record<Cardinal, number> = {
    east: 0,
    west: Math.PI,
    north: Math.PI / 2,
    south: -Math.PI / 2,
  };
  arm.rotation.y = rotMap[dir];

  // 台基與青磚廊道
  const rim = new THREE.Mesh(new THREE.BoxGeometry(len, platH, w + 0.24), mats.marble);
  rim.position.set(mid, platH * 0.44, 0);
  rim.receiveShadow = true;
  arm.add(rim);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, platH, w), mats.brickSnow);
  floor.position.set(mid, platH * 0.5, 0);
  floor.receiveShadow = true;
  floor.userData = { kind: 'ground', tileKey };
  arm.add(floor);

  // 朱漆廊柱
  for (const cx of [startDist + len * 0.48, HALF - 0.36]) {
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, colH, 8), mats.woodPillar);
      col.position.set(cx, platH + colH * 0.5, side * (w * 0.42));
      col.castShadow = true;
      arm.add(col);
    }
  }

  // 彩畫橫枋 + 美人靠矮欄
  for (const side of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(len, 0.25, 0.16), mats.eavePainting);
    beam.position.set(mid, platH + colH - 0.12, side * (w * 0.42));
    arm.add(beam);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(len - 0.2, 0.075, 0.22), mats.woodPillar);
    seat.position.set(mid, platH + 0.34, side * (w * 0.44));
    arm.add(seat);
  }

  // 翡翠綠琉璃雪頂長廊屋面
  const roof = createCurvedImperialRoof(mats, {
    width: len + 0.4,
    depth: w + 1.25,
    ridgeWidth: len + 0.15,
    height: 0.96,
    flare: 0.1,
    tileType: 'green',
    snowCap: true,
    icicles: false,
  });
  roof.position.set(mid, platH + colH + 0.01, 0);
  arm.add(roof);

  // 廊下懸掛宮燈
  const lan = createPalaceLantern(mats, tex, {
    scale: 0.78,
    withLight: false,
    tileKey,
    isOn: lightsOn,
    phase: mid + rotMap[dir],
  });
  lan.group.position.set(startDist + len * 0.55, platH + colH - 0.1, 0);
  arm.add(lan.group);

  const pool = createGroundGlowPool(tex, 1.75, '#ff9a3a', lightsOn ? 0.28 : 0);
  pool.position.set(startDist + len * 0.55, platH + 0.03, 0);
  arm.add(pool);
  lan.anim.groundPool = pool;
  lan.anim.basePoolOpacity = 0.28;
  lanterns.push(lan.anim);

  worldParent.add(arm);
}

/** 將局部座標點轉為世界座標 */
function toWorldWaypoint(
  localPos: THREE.Vector3,
  rotationRad: number,
  tileWorldOrigin: THREE.Vector3,
  activity: MaidActivity
): TileWaypoint {
  return {
    activity,
    localPos: localPos
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotationRad)
      .add(tileWorldOrigin),
  };
}

export function buildTileInstance(
  record: TileRecord,
  neighbors: NeighborMask,
  mats: MaterialLibrary,
  tex: TextureLibrary,
  animateReveal: boolean,
  season: Season = 'winter'
): BuiltTileInstance {
  const { gx, gz, key, moduleId, rotation, lightsOn } = record;
  const group = new THREE.Group();
  group.position.set(gx * TILE_SIZE, 0, gz * TILE_SIZE);

  // contentGroup 承載破霧升起動畫（不旋轉，供世界座標自動接路使用）
  const contentGroup = new THREE.Group();
  group.add(contentGroup);

  // rotatedGroup 承載支援手動 90° 旋轉的主體建築
  const rotRad = (rotation * Math.PI) / 2;
  const rotatedGroup = new THREE.Group();
  rotatedGroup.rotation.y = rotRad;
  contentGroup.add(rotatedGroup);

  const lanterns: AnimatedLantern[] = [];
  const windowMats: THREE.MeshStandardMaterial[] = [];
  const swayTargets: SwayTarget[] = [];
  const waterMats: THREE.ShaderMaterial[] = [];
  const waterfallMats: THREE.ShaderMaterial[] = [];
  const orbitLanterns: Array<{ obj: THREE.Object3D; radius: number; speed: number; phase: number; y: number }> = [];
  const koiList: AnimatedKoi[] = [];
  const smokeAnchors: THREE.Vector3[] = [];
  const plumAnchors: THREE.Vector3[] = [];
  const garlandMats: THREE.MeshStandardMaterial[] = [];
  const snowmanPivots: THREE.Group[] = [];
  let bellPivot: THREE.Group | undefined;
  const waypoints: TileWaypoint[] = [];
  const seedBase = (gx + 7) * 31 + (gz + 11) * 17;

  const pushRotatedSmoke = (local: THREE.Vector3) => {
    const r = local.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), rotRad);
    smokeAnchors.push(r.add(group.position));
  };

  const openDirs: Cardinal[] = [];
  if (neighbors.north) openDirs.push('north');
  if (neighbors.south) openDirs.push('south');
  if (neighbors.east) openDirs.push('east');
  if (neighbors.west) openDirs.push('west');

  switch (moduleId) {
    case 'main_courtyard': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'brick', neighbors);

      // 四角柔白積雪堆（若有東西鄰居則自動避讓通道）
      const snowPatches: Array<[number, number, number, number]> = [
        [-3.55, 3.15, 2.4, 2.1],
        [3.55, 3.15, 2.4, 2.1],
        [-3.9, -2.15, 1.85, 2.8],
        [3.9, -2.15, 1.85, 2.8],
      ];
      for (const [sx, sz, sw, sd] of snowPatches) {
        const patch = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.048, sd), mats.snow);
        patch.position.set(sx, 0.022, sz);
        patch.receiveShadow = true;
        patch.userData = { kind: 'ground', tileKey: key };
        contentGroup.add(patch);
      }

      // 統一寬度的南向漢白玉主道，精準對齊 +5.0
      addRoadArm(contentGroup, mats, key, 'south', {
        startDist: 0.4,
        style: 'marble',
        withCurbs: false,
        y: 0.028,
      });
      // 若東西側有闢開新院，自動拉出標準寬度對接青石小道
      if (neighbors.east) {
        addRoadArm(contentGroup, mats, key, 'east', {
          startDist: 1.0,
          style: 'marble',
          withCurbs: false,
          y: 0.028,
        });
      }
      if (neighbors.west) {
        addRoadArm(contentGroup, mats, key, 'west', {
          startDist: 1.0,
          style: 'marble',
          withCurbs: false,
          y: 0.028,
        });
      }

      // 主殿：三開間「入夢」暖閣
      const hall = createImperialHall(mats, tex, {
        width: 5.5,
        depth: 3.1,
        wallHeight: 2.35,
        roofHeight: 1.85,
        plaqueText: '入夢',
        tileType: 'yellow',
        bays: 3,
        tileKey: key,
        lightsOn,
        withInteriorLight: true,
      });
      hall.group.position.set(0, 0, -1.75);
      contentGroup.add(hall.group);
      lanterns.push(...hall.lanterns);
      windowMats.push(...hall.windowMats);

      // 北側故宮紅牆背屏（若北邊已闢開新境，則改為左右短屏留出後門月洞過道感）
      if (neighbors.north) {
        for (const dir of [-1, 1]) {
          const wing = createPalaceWall(mats, 3.3, 2.05);
          wing.position.set(dir * 3.15, 0, -4.62);
          contentGroup.add(wing);
        }
        addRoadArm(contentGroup, mats, key, 'north', {
          startDist: 3.3,
          style: 'marble',
          withCurbs: false,
          y: 0.028,
        });
      } else {
        const backWall = createPalaceWall(mats, TILE_SIZE - 0.08, 2.15);
        backWall.position.set(0, 0, -4.62);
        contentGroup.add(backWall);
      }

      // 東西側紅牆僅在該方向未開通時加長
      for (const dir of [-1, 1]) {
        const open = dir === 1 ? neighbors.east : neighbors.west;
        const wLen = open ? 2.8 : 4.1;
        const sideWall = createPalaceWall(mats, wLen, 1.85);
        sideWall.rotation.y = Math.PI / 2;
        sideWall.position.set(dir * 4.62, 0, -4.55 + wLen * 0.5);
        contentGroup.add(sideWall);
      }

      // 左前老紅梅樹
      const plum = createPlumTree(mats, { seed: 42, scale: 1.06, variant: 'crimson', season });
      plum.group.position.set(-3.25, 0, 2.75);
      contentGroup.add(plum.group);
      swayTargets.push(plum.sway);

      // 右前覆雪石桌石凳與青銅小茶壺
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.5, 0.09, 8), mats.marble);
      table.position.set(3.05, 0.58, 2.85);
      table.castShadow = true;
      const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.56, 8), mats.marble);
      tableLeg.position.set(3.05, 0.28, 2.85);
      const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mats.bronze);
      teapot.position.set(3.0, 0.69, 2.82);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.03, 0.05, 6), mats.marble);
      cup.position.set(3.19, 0.65, 2.92);
      contentGroup.add(table, tableLeg, teapot, cup);
      for (const a of [0.4, 2.5, 4.6]) {
        const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.36, 8), mats.marble);
        stool.position.set(3.05 + Math.cos(a) * 0.86, 0.18, 2.85 + Math.sin(a) * 0.86);
        stool.castShadow = true;
        contentGroup.add(stool);
      }

      // 庭院立柱宮燈 + 石燈籠
      const poleL = createPoleLantern(mats, tex, {
        withLight: true,
        height: 2.3,
        tileKey: key,
        isOn: lightsOn,
        phase: 2.1,
      });
      poleL.group.position.set(2.05, 0, 3.85);
      poleL.group.rotation.y = Math.PI;
      contentGroup.add(poleL.group);
      lanterns.push(poleL.anim);

      const stoneL = createStoneLantern(mats, tex, {
        withLight: false,
        tileKey: key,
        isOn: lightsOn,
      });
      stoneL.group.position.set(-2.05, 0, 3.7);
      contentGroup.add(stoneL.group);
      lanterns.push(stoneL.anim);

      // 中庭青銅香爐
      const burner = createIncenseBurner(mats);
      burner.group.position.set(0, 0, 1.9);
      contentGroup.add(burner.group);
      smokeAnchors.push(burner.smokeLocalPos.clone().add(burner.group.position).add(group.position));

      // 階前雙尊漢白玉小石獅＋故宮經典「太平銅缸（門海）」
      for (const dir of [-1, 1]) {
        const lion = createGuardianLion(mats, 0.72, false);
        lion.position.set(dir * 1.48, 0, 1.02);
        contentGroup.add(lion);

        const vat = createCopperVat(mats, 0.85);
        vat.position.set(dir * 3.15, 0, 0.55);
        contentGroup.add(vat);
      }

      // 暖閣前簷連串小紅宮燈
      const garland = createLanternGarland(mats, 5.1, 6, lightsOn);
      garland.group.position.set(0, 2.7, -0.02);
      contentGroup.add(garland.group);
      garlandMats.push(...garland.matsList);

      plumAnchors.push(new THREE.Vector3(-3.2, 2.3, 2.75).add(group.position));

      // 右側白梅襯景
      const plum2 = createPlumTree(mats, { seed: 88, scale: 0.78, variant: 'white', season });
      plum2.group.position.set(3.75, 0, -0.95);
      contentGroup.add(plum2.group);
      swayTargets.push(plum2.sway);

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 3.45), 0, group.position, 'idle'),
        toWorldWaypoint(new THREE.Vector3(-1.85, 0, 2.65), 0, group.position, 'plum'),
        toWorldWaypoint(new THREE.Vector3(1.45, 0, 3.1), 0, group.position, 'lantern'),
        toWorldWaypoint(new THREE.Vector3(-1.45, 0, 1.15), 0, group.position, 'eaves'),
        toWorldWaypoint(new THREE.Vector3(1.55, 0, 1.15), 0, group.position, 'eaves')
      );
      break;
    }

    case 'blank_snow': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'snow', neighbors);
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 0.4, style: 'stepping' });
      }
      const centerStone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.72, 0.052, 7),
        mats.brickSnow
      );
      centerStone.position.y = 0.025;
      centerStone.receiveShadow = true;
      centerStone.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(centerStone);

      const stoneL = createStoneLantern(mats, tex, { tileKey: key, isOn: lightsOn });
      stoneL.group.position.set(2.9, 0, -2.7);
      contentGroup.add(stoneL.group);
      lanterns.push(stoneL.anim);

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 0), 0, group.position, 'stroll'),
        toWorldWaypoint(new THREE.Vector3(-1.8, 0, 1.5), 0, group.position, 'idle')
      );
      break;
    }

    case 'courtyard_path': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'snow', neighbors);

      // 自動四鄰接路：有哪個鄰居就接哪個方向（直道 / L 轉角 / T 路口 / 十字御道）
      const activeDirs: Cardinal[] =
        openDirs.length >= 2
          ? [...openDirs]
          : openDirs.length === 1
            ? (() => {
                // 只有 1 個鄰居時，依手動 rotation 延伸成直道或 L 轉角，方便玩家預鋪方向
                const d = openDirs[0];
                const opp: Record<Cardinal, Cardinal> = {
                  north: 'south',
                  south: 'north',
                  east: 'west',
                  west: 'east',
                };
                const all: Cardinal[] = ['north', 'east', 'south', 'west'];
                const extra = rotation % 2 === 0 ? opp[d] : all[(all.indexOf(d) + 1) % 4];
                return [d, extra];
              })()
            : rotation % 2 === 0
              ? ['north', 'south']
              : ['east', 'west'];

      // 中央交會廣場方磚
      const hubSize = ROAD_W + CURB_W * 2;
      const hubBase = new THREE.Mesh(new THREE.BoxGeometry(hubSize, 0.052, hubSize), mats.marble);
      hubBase.position.y = 0.02;
      hubBase.receiveShadow = true;
      contentGroup.add(hubBase);

      const hubTop = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 0.02, 0.058, ROAD_W + 0.02), mats.brickSnow);
      hubTop.position.y = 0.0245;
      hubTop.receiveShadow = true;
      hubTop.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(hubTop);

      for (const d of activeDirs) {
        addRoadArm(contentGroup, mats, key, d, {
          startDist: ROAD_W * 0.5,
          style: 'brick',
          withCurbs: true,
        });
      }

      // 僅在沒有路的背側（優先北側或西側）加上矮紅宮牆，避免擋住鏡頭與道路
      if (!activeDirs.includes('north') && activeDirs.length <= 2) {
        const wall = createPalaceWall(mats, TILE_SIZE - 0.12, 1.55);
        wall.position.set(0, 0, -3.95);
        contentGroup.add(wall);
      } else if (!activeDirs.includes('west') && activeDirs.length <= 2) {
        const wall = createPalaceWall(mats, TILE_SIZE - 0.12, 1.55);
        wall.rotation.y = Math.PI / 2;
        wall.position.set(-3.95, 0, 0);
        contentGroup.add(wall);
      }

      // 兩隅對稱宮燈（永不擋路）
      const l1 = createPoleLantern(mats, tex, {
        withLight: true,
        tileKey: key,
        isOn: lightsOn,
        phase: seedBase * 0.1,
      });
      l1.group.position.set(-2.3, 0, -2.3);
      l1.group.rotation.y = -Math.PI / 4;
      contentGroup.add(l1.group);
      lanterns.push(l1.anim);

      const l2 = createPoleLantern(mats, tex, {
        withLight: false,
        tileKey: key,
        isOn: lightsOn,
        phase: seedBase * 0.2 + 1.5,
      });
      l2.group.position.set(2.3, 0, 2.3);
      l2.group.rotation.y = (3 * Math.PI) / 4;
      contentGroup.add(l2.group);
      lanterns.push(l2.anim);

      const smallPlum = createPlumTree(mats, { seed: seedBase + 3, scale: 0.78, variant: 'crimson', season });
      smallPlum.group.position.set(3.25, 0, -2.7);
      contentGroup.add(smallPlum.group);
      swayTargets.push(smallPlum.sway);

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 0), 0, group.position, 'lantern'),
        toWorldWaypoint(new THREE.Vector3(activeDirs.includes('east') ? 2.6 : 0, 0, activeDirs.includes('south') ? 2.6 : 0), 0, group.position, 'stroll')
      );
      break;
    }

    case 'plum_garden': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'snow', neighbors);

      // 中央梅庭圓石 + 自動往所有已闢鄰居延伸汀步小徑
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.22, 0.056, 8), mats.marble);
      hub.position.y = 0.028;
      hub.receiveShadow = true;
      hub.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(hub);

      const dirs = openDirs.length > 0 ? openDirs : (['north', 'south'] as Cardinal[]);
      for (const dir of dirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 0.9, style: 'stepping' });
      }

      // 四隅錯落紅白冬梅（留出中央十字路徑不擋行）
      const trees: Array<[number, number, number, 'crimson' | 'white']> = [
        [-2.95, -2.65, 1.15, 'crimson'],
        [2.85, -2.55, 1.0, 'white'],
        [-2.75, 2.85, 0.95, 'white'],
        [3.0, 2.75, 1.12, 'crimson'],
      ];
      trees.forEach(([tx, tz, sc, v], idx) => {
        const p = createPlumTree(mats, { seed: seedBase + idx * 11, scale: sc, variant: v, season });
        p.group.position.set(tx, 0, tz);
        contentGroup.add(p.group);
        swayTargets.push(p.sway);
      });

      const rock = createTaihuRock(mats, { seed: seedBase + 5, scale: 0.95 });
      rock.position.set(-2.7, 0, 1.6);
      contentGroup.add(rock);

      const sl = createStoneLantern(mats, tex, { withLight: true, tileKey: key, isOn: lightsOn });
      sl.group.position.set(1.85, 0, 1.75);
      contentGroup.add(sl.group);
      lanterns.push(sl.anim);

      plumAnchors.push(
        new THREE.Vector3(-2.6, 2.4, -2.2).add(group.position),
        new THREE.Vector3(2.6, 2.3, 2.2).add(group.position)
      );
      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 0), 0, group.position, 'plum'),
        toWorldWaypoint(new THREE.Vector3(0.65, 0, 0.75), 0, group.position, 'plum')
      );
      break;
    }

    case 'bamboo_grove': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'snow', neighbors);
      const hub = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.056, 2.3), mats.brickSnow);
      hub.position.y = 0.026;
      hub.receiveShadow = true;
      hub.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(hub);

      const dirs = openDirs.length > 0 ? openDirs : (['north', 'south'] as Cardinal[]);
      for (const dir of dirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 1.0, style: 'brick', withCurbs: false });
      }

      const spots: Array<[number, number, number]> = [
        [-3.05, -2.9, 7],
        [-3.0, 2.75, 6],
        [3.0, -2.8, 6],
        [2.95, 2.85, 7],
      ];
      spots.forEach(([bx, bz, c], idx) => {
        const b = createBambooCluster(mats, { seed: seedBase + idx * 9, count: c });
        b.group.position.set(bx, 0, bz);
        contentGroup.add(b.group);
        swayTargets.push(b.sway);
      });

      // 覆霜古井（置於右前象限不擋路）
      const well = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.56, 10, 1, false), mats.marble);
      rim.position.y = 0.28;
      rim.castShadow = true;
      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.58, 10),
        new THREE.MeshBasicMaterial({ color: '#0d2936' })
      );
      hole.position.y = 0.29;
      const wellSnow = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.08, 5, 10), mats.snowRoof);
      wellSnow.rotation.x = Math.PI / 2;
      wellSnow.position.y = 0.57;
      well.add(rim, hole, wellSnow);
      well.position.set(2.3, 0, 1.95);
      contentGroup.add(well);

      const sl = createStoneLantern(mats, tex, { withLight: true, tileKey: key, isOn: lightsOn });
      sl.group.position.set(-1.95, 0, -1.85);
      contentGroup.add(sl.group);
      lanterns.push(sl.anim);

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 0), 0, group.position, 'idle'),
        toWorldWaypoint(new THREE.Vector3(0.4, 0, 1.8), 0, group.position, 'stroll')
      );
      break;
    }

    case 'pine_rockery': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'snow', neighbors);

      // 往所有已闢鄰居延伸汀步小徑，讓蒼松疊石也能自然連通
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.18, 0.05, 8), mats.brickSnow);
      hub.position.y = 0.024;
      hub.receiveShadow = true;
      hub.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(hub);
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 0.9, style: 'stepping' });
      }

      const p1 = createSnowPine(mats, { seed: seedBase + 1, scale: 1.18, season });
      p1.group.position.set(-2.85, 0, -2.7);
      const p2 = createSnowPine(mats, { seed: seedBase + 2, scale: 0.96, season });
      p2.group.position.set(2.9, 0, -2.5);
      const p3 = createSnowPine(mats, { seed: seedBase + 3, scale: 0.9, season });
      p3.group.position.set(2.85, 0, 2.75);
      contentGroup.add(p1.group, p2.group, p3.group);
      swayTargets.push(p1.sway, p2.sway, p3.sway);

      const r1 = createTaihuRock(mats, { seed: seedBase + 8, scale: 1.35 });
      r1.position.set(-2.55, 0, 2.45);
      const r2 = createTaihuRock(mats, { seed: seedBase + 12, scale: 0.85 });
      r2.position.set(2.15, 0, -1.75);
      contentGroup.add(r1, r2);

      const sl = createStoneLantern(mats, tex, { withLight: true, tileKey: key, isOn: lightsOn });
      sl.group.position.set(-1.7, 0, 1.75);
      contentGroup.add(sl.group);
      lanterns.push(sl.anim);

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 0.2), 0, group.position, 'idle'),
        toWorldWaypoint(new THREE.Vector3(1.1, 0, 1.2), 0, group.position, 'stroll')
      );
      break;
    }

    case 'corridor': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'snow', neighbors);

      // 偵測相鄰長廊：自動長成直廊、L 轉角廊、T 字廊、十字迴廊！
      const cDirs: Cardinal[] = [];
      if (neighbors.northCorridor) cDirs.push('north');
      if (neighbors.southCorridor) cDirs.push('south');
      if (neighbors.eastCorridor) cDirs.push('east');
      if (neighbors.westCorridor) cDirs.push('west');

      // 若周圍只有 0~1 個長廊，依手動 rotation 與已闢鄰居補足主軸兩端
      if (cDirs.length === 0) {
        if (rotation % 2 === 0) cDirs.push('east', 'west');
        else cDirs.push('north', 'south');
      } else if (cDirs.length === 1) {
        const opp: Record<Cardinal, Cardinal> = {
          north: 'south',
          south: 'north',
          east: 'west',
          west: 'east',
        };
        const d = cDirs[0];
        // 若另一側有已闢非長廊鄰居則優先朝向該側，否則拉成直線
        const altCandidates: Cardinal[] = [opp[d], ...openDirs.filter((x) => x !== d)];
        const picked =
          rotation % 2 === 1 && altCandidates.length > 1
            ? altCandidates[1]
            : altCandidates[0];
        if (!cDirs.includes(picked)) cDirs.push(picked);
      }

      const platH = 0.24;
      const colH = 2.15;
      const hubW = 2.68;

      const isStraightEW = cDirs.length === 2 && cDirs.includes('east') && cDirs.includes('west');
      const isStraightNS = cDirs.length === 2 && cDirs.includes('north') && cDirs.includes('south');

      if (isStraightEW || isStraightNS) {
        // 直線長廊：一整條流暢翡翠綠琉璃雪頂
        const straight = new THREE.Group();
        if (isStraightNS) straight.rotation.y = Math.PI / 2;

        const len = TILE_SIZE + 0.04;
        const w = 2.4;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(len, platH, w + 0.24), mats.marble);
        rim.position.y = platH * 0.44;
        rim.receiveShadow = true;
        straight.add(rim);

        const floor = new THREE.Mesh(new THREE.BoxGeometry(len, platH, w), mats.brickSnow);
        floor.position.y = platH * 0.5;
        floor.receiveShadow = true;
        floor.userData = { kind: 'ground', tileKey: key };
        straight.add(floor);

        for (const cx of [-4.2, -1.6, 1.6, 4.2]) {
          for (const side of [-1, 1]) {
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, colH, 8), mats.woodPillar);
            col.position.set(cx, platH + colH * 0.5, side * (w * 0.42));
            col.castShadow = true;
            straight.add(col);
          }
        }
        for (const side of [-1, 1]) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(len, 0.25, 0.16), mats.eavePainting);
          beam.position.set(0, platH + colH - 0.12, side * (w * 0.42));
          straight.add(beam);

          // 若側邊有已闢非長廊鄰居，中間留出缺口供青石路進出！
          const sideWorldDir: Cardinal = isStraightEW
            ? side === -1
              ? 'north'
              : 'south'
            : side === -1
              ? 'west'
              : 'east';
          const hasSideDoor = openDirs.includes(sideWorldDir);
          if (hasSideDoor) {
            for (const bx of [-3.2, 3.2]) {
              const seg = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.075, 0.22), mats.woodPillar);
              seg.position.set(bx, platH + 0.34, side * (w * 0.44));
              straight.add(seg);
            }
          } else {
            const seat = new THREE.Mesh(new THREE.BoxGeometry(len - 0.4, 0.075, 0.22), mats.woodPillar);
            seat.position.set(0, platH + 0.34, side * (w * 0.44));
            straight.add(seat);
          }
        }

        const joinedBoth = isStraightEW
          ? neighbors.eastCorridor && neighbors.westCorridor
          : neighbors.northCorridor && neighbors.southCorridor;
        const joinedAny = isStraightEW
          ? neighbors.eastCorridor || neighbors.westCorridor
          : neighbors.northCorridor || neighbors.southCorridor;
        const roof = createCurvedImperialRoof(mats, {
          width: joinedAny ? TILE_SIZE + 0.14 : len + 0.25,
          depth: w + 1.35,
          ridgeWidth: joinedBoth ? TILE_SIZE + 0.16 : joinedAny ? TILE_SIZE + 0.08 : len - 0.2,
          height: 1.05,
          flare: joinedAny ? 0.0 : 0.14,
          tileType: 'green',
          snowCap: true,
          icicles: true,
          seamlessEnds: joinedAny,
        });
        roof.position.y = platH + colH + 0.02;
        straight.add(roof);

        [-2.8, 0, 2.8].forEach((lx, i) => {
          const lan = createPalaceLantern(mats, tex, {
            scale: 0.82,
            withLight: i === 1,
            lightIntensity: 4.2,
            tileKey: key,
            isOn: lightsOn,
            phase: i * 1.4,
          });
          lan.group.position.set(lx, platH + colH - 0.1, 0);
          straight.add(lan.group);
          const pool = createGroundGlowPool(tex, 1.9, '#ff9a38', lightsOn ? 0.3 : 0);
          pool.position.set(lx, platH + 0.03, 0);
          straight.add(pool);
          lan.anim.groundPool = pool;
          lan.anim.basePoolOpacity = 0.3;
          lanterns.push(lan.anim);
        });

        contentGroup.add(straight);
      } else {
        // L 轉角 / T 字口 / 十字迴廊：中央交會台基＋精緻翡翠綠攢尖方亭接頭，避免屋簷穿幫與地板重疊
        const hubRim = new THREE.Mesh(new THREE.BoxGeometry(hubW + 0.24, platH, hubW + 0.24), mats.marble);
        hubRim.position.y = platH * 0.44;
        hubRim.receiveShadow = true;
        contentGroup.add(hubRim);

        const hubFloor = new THREE.Mesh(new THREE.BoxGeometry(hubW, platH + 0.004, hubW), mats.brickSnow);
        hubFloor.position.y = platH * 0.5;
        hubFloor.receiveShadow = true;
        hubFloor.userData = { kind: 'ground', tileKey: key };
        contentGroup.add(hubFloor);

        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, colH, 8), mats.woodPillar);
            col.position.set(sx * 1.08, platH + colH * 0.5, sz * 1.08);
            col.castShadow = true;
            contentGroup.add(col);
          }
        }
        for (const d of cDirs) {
          addCorridorArm(contentGroup, mats, tex, key, d, lightsOn, lanterns, 1.2);
        }
        const hubBeam = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.28, 2.55), mats.eavePainting);
        hubBeam.position.y = platH + colH - 0.1;
        contentGroup.add(hubBeam);

        const cornerRoof = createPolygonRoof(mats, 4, 2.72, 1.42, 0.34, 'green', true);
        cornerRoof.rotation.y = Math.PI / 4;
        cornerRoof.position.y = platH + colH + 0.06;
        contentGroup.add(cornerRoof);

        const cLan = createPalaceLantern(mats, tex, {
          scale: 0.92,
          withLight: true,
          lightIntensity: 4.4,
          tileKey: key,
          isOn: lightsOn,
          phase: seedBase * 0.3,
        });
        cLan.group.position.set(0, platH + colH - 0.12, 0);
        contentGroup.add(cLan.group);
        const pool = createGroundGlowPool(tex, 2.3, '#ff9a38', lightsOn ? 0.34 : 0);
        pool.position.set(0, platH + 0.035, 0);
        contentGroup.add(pool);
        cLan.anim.groundPool = pool;
        cLan.anim.basePoolOpacity = 0.34;
        lanterns.push(cLan.anim);
      }

      // 朝向非長廊的已闢鄰居，自動補一段標準寬度青石引道與矮台階
      for (const d of openDirs) {
        if (!cDirs.includes(d)) {
          addRoadArm(contentGroup, mats, key, d, {
            startDist: 1.25,
            style: 'brick',
            withCurbs: true,
          });
        }
      }

      // 角落點綴梅花與翠竹（永遠避開十字軸）
      const plum = createPlumTree(mats, { seed: seedBase + 19, scale: 0.78, variant: 'crimson', season });
      plum.group.position.set(-3.2, 0, 3.2);
      contentGroup.add(plum.group);
      swayTargets.push(plum.sway);

      const bam = createBambooCluster(mats, { seed: seedBase + 23, count: 5 });
      bam.group.position.set(3.15, 0, -3.15);
      contentGroup.add(bam.group);
      swayTargets.push(bam.sway);

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, platH, 0), 0, group.position, 'lantern'),
        toWorldWaypoint(
          new THREE.Vector3(cDirs.includes('east') ? 2.5 : -2.2, platH, cDirs.includes('south') ? 2.5 : 0),
          0,
          group.position,
          'eaves'
        )
      );
      break;
    }

    case 'hex_pavilion': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'snow', neighbors);

      // 僅向已闢開的相鄰地塊延伸統一寬度（2.2）青石徑，不再出現突兀死路！
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, {
          startDist: 2.3,
          style: 'brick',
          withCurbs: true,
        });
      }

      const platH = 0.42;
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(2.88, 3.08, platH, 6), mats.marble);
      plat.position.y = platH * 0.5;
      plat.castShadow = true;
      plat.receiveShadow = true;
      contentGroup.add(plat);

      const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.58, 2.58, 0.05, 6), mats.brickSnow);
      floor.position.y = platH + 0.01;
      floor.receiveShadow = true;
      contentGroup.add(floor);

      const colH = 2.3;
      const colR = 2.15;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, colH, 8), mats.woodPillar);
        col.position.set(Math.cos(a) * colR, platH + colH * 0.5, Math.sin(a) * colR);
        col.castShadow = true;
        contentGroup.add(col);
      }

      const lowerRoof = createPolygonRoof(mats, 6, 3.25, 1.0, 0.34, 'yellow', false);
      lowerRoof.position.y = platH + colH - 0.02;
      contentGroup.add(lowerRoof);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.58, 6), mats.eavePainting);
      neck.position.y = platH + colH + 0.85;
      contentGroup.add(neck);

      const upperRoof = createPolygonRoof(mats, 6, 2.35, 1.55, 0.32, 'yellow', true);
      upperRoof.position.y = platH + colH + 1.05;
      contentGroup.add(upperRoof);

      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.56, 0.1, 8), mats.marble);
      table.position.y = platH + 0.62;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.58, 8), mats.marble);
      leg.position.y = platH + 0.3;
      contentGroup.add(table, leg);

      const centerLan = createPalaceLantern(mats, tex, {
        scale: 1.05,
        withLight: true,
        lightIntensity: 5.2,
        tileKey: key,
        isOn: lightsOn,
        phase: seedBase,
      });
      centerLan.group.position.set(0, platH + colH - 0.06, 0);
      contentGroup.add(centerLan.group);
      const pool = createGroundGlowPool(tex, 2.6, '#ffa03c', lightsOn ? 0.44 : 0);
      pool.position.y = platH + 0.045;
      contentGroup.add(pool);
      centerLan.anim.groundPool = pool;
      centerLan.anim.basePoolOpacity = 0.44;
      lanterns.push(centerLan.anim);

      const plum = createPlumTree(mats, { seed: seedBase + 7, scale: 0.88, variant: 'crimson', season });
      plum.group.position.set(-3.35, 0, -3.2);
      contentGroup.add(plum.group);
      swayTargets.push(plum.sway);

      const plumW = createPlumTree(mats, { seed: seedBase + 14, scale: 0.72, variant: 'white', season });
      plumW.group.position.set(3.35, 0, 3.25);
      contentGroup.add(plumW.group);
      swayTargets.push(plumW.sway);

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 3.6), 0, group.position, 'eaves'),
        toWorldWaypoint(new THREE.Vector3(3.55, 0, 0), 0, group.position, 'idle')
      );
      break;
    }

    case 'lotus_pond': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'pond', neighbors);

      // 透亮青玉石池底（讓清透水面與橘白錦鯉有層次，不再黑成一片）
      const pondBottom = new THREE.Mesh(
        new THREE.BoxGeometry(TILE_SIZE - 0.04, 0.12, TILE_SIZE - 0.04),
        new THREE.MeshStandardMaterial({
          color: '#298396',
          emissive: new THREE.Color('#145666'),
          emissiveIntensity: 0.65,
          roughness: 0.9,
        })
      );
      pondBottom.position.y = -0.44;
      pondBottom.receiveShadow = true;
      contentGroup.add(pondBottom);

      // 四周漢白玉池岸與雪邊
      const bankW = 0.96;
      const sides: Array<[number, number, number, number]> = [
        [0, -(TILE_SIZE - bankW) * 0.5, TILE_SIZE + 0.02, bankW],
        [0, (TILE_SIZE - bankW) * 0.5, TILE_SIZE + 0.02, bankW],
        [-(TILE_SIZE - bankW) * 0.5, 0, bankW, TILE_SIZE - bankW * 2 + 0.02],
        [(TILE_SIZE - bankW) * 0.5, 0, bankW, TILE_SIZE - bankW * 2 + 0.02],
      ];
      for (const [bx, bz, bw, bd] of sides) {
        const bank = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.54, bd), mats.marble);
        bank.position.set(bx, -0.22, bz);
        bank.receiveShadow = true;
        bank.userData = { kind: 'ground', tileKey: key };
        contentGroup.add(bank);

        const sn = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.9, 0.055, bd * 0.9), mats.snow);
        sn.position.set(bx, 0.065, bz);
        sn.receiveShadow = true;
        contentGroup.add(sn);
      }

      // 校準後清透翡翠 GLSL 水面
      const waterMat = createWaterMaterial();
      waterMats.push(waterMat);
      const waterPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(TILE_SIZE - bankW * 1.82, TILE_SIZE - bankW * 1.82, 16, 16),
        waterMat
      );
      waterPlane.rotation.x = -Math.PI / 2;
      waterPlane.position.y = -0.05;
      contentGroup.add(waterPlane);

      // 春夏秋漂浮荷葉（夏季盛開粉紅荷花！）
      if (season !== 'winter') {
        const padMat = new THREE.MeshStandardMaterial({
          color: season === 'autumn' ? '#5e6b3f' : '#2e6e48',
          roughness: 0.72,
        });
        const flowerMat = new THREE.MeshStandardMaterial({
          color: '#f7a6bd',
          emissive: new THREE.Color('#c44d6f'),
          emissiveIntensity: 0.25,
          roughness: 0.55,
        });
        const pads: Array<[number, number, number, boolean]> = [
          [-2.6, -2.5, 0.42, true],
          [-2.0, -2.9, 0.3, false],
          [2.5, 2.4, 0.44, true],
          [1.9, 2.8, 0.28, false],
          [-2.5, 2.5, 0.36, true],
          [2.6, -2.2, 0.34, false],
        ];
        for (const [px, pz, pr, hasFlower] of pads) {
          const pad = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, 0.02, 9), padMat);
          pad.position.set(px, -0.02, pz);
          contentGroup.add(pad);
          if (hasFlower && season === 'summer') {
            const bud = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), flowerMat);
            bud.position.set(px, 0.08, pz);
            contentGroup.add(bud);
          }
        }
      }

      // 自動決定拱橋連接方位：主軸依 rotation（橫/縱），若有垂直側已闢鄰居自動長出八角觀魚台＋支橋！
      const primaryDirs: Cardinal[] = rotation % 2 === 0 ? ['east', 'west'] : ['north', 'south'];
      const bridgeDirs = new Set<Cardinal>(primaryDirs);
      for (const d of openDirs) bridgeDirs.add(d);

      // 中央八角白玉觀魚小台
      const hasSpur = bridgeDirs.size > 2;
      const centerY = hasSpur ? 0.42 : 0.56;
      if (hasSpur) {
        const island = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.56, 0.18, 8), mats.marble);
        island.position.y = centerY;
        island.castShadow = true;
        island.receiveShadow = true;
        island.userData = { kind: 'ground', tileKey: key };
        contentGroup.add(island);

        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.85, 8), mats.marble);
        pier.position.y = centerY - 0.5;
        contentGroup.add(pier);
      }

      // 每條連接方向都用標準寬度（ROAD_W = 2.2）漢白玉拱橋精準對齊 ±5.0
      for (const dir of bridgeDirs) {
        const isNS = dir === 'north' || dir === 'south';
        const sign = dir === 'south' || dir === 'east' ? 1 : -1;
        const startR = hasSpur ? 1.15 : 0.0;
        const segs = hasSpur ? 4 : 5;
        for (let i = 0; i < segs; i++) {
          const u = (i + 0.5) / segs; // 0 = 中心, 1 = 邊界
          const dist = THREE.MathUtils.lerp(startR, HALF - 0.32, u);
          const segLen = (HALF - startR) / segs + 0.14;
          const by = THREE.MathUtils.lerp(centerY, 0.04, Math.pow(u, 1.35));
          const slope = (centerY - 0.04) * 0.24 * sign;

          const deck = new THREE.Mesh(
            new THREE.BoxGeometry(isNS ? ROAD_W : segLen, 0.15, isNS ? segLen : ROAD_W),
            mats.marble
          );
          deck.position.set(isNS ? 0 : sign * dist, by, isNS ? sign * dist : 0);
          if (isNS) deck.rotation.x = slope;
          else deck.rotation.z = -slope;
          deck.castShadow = true;
          deck.receiveShadow = true;
          deck.userData = { kind: 'ground', tileKey: key };
          contentGroup.add(deck);

          for (const side of [-1, 1]) {
            const pOff = ROAD_W * 0.5 - 0.08;
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.11), mats.marble);
            post.position.set(
              isNS ? side * pOff : sign * dist,
              by + 0.25,
              isNS ? sign * dist : side * pOff
            );
            contentGroup.add(post);
          }
        }
        // 邊界平整石板接頭（確保跟宮道／長廊／亭子零縫隙銜接）
        const apron = new THREE.Mesh(
          new THREE.BoxGeometry(isNS ? ROAD_W : 0.65, 0.06, isNS ? 0.65 : ROAD_W),
          mats.marble
        );
        apron.position.set(isNS ? 0 : sign * (HALF - 0.31), 0.072, isNS ? sign * (HALF - 0.31) : 0);
        apron.receiveShadow = true;
        contentGroup.add(apron);
      }

      // 5 尾亮橘／金白緩游錦鯉
      const koiColors = ['#ff5e2b', '#ffaa38', '#fff4e6', '#ff4726', '#ffc652'];
      koiColors.forEach((col, i) => {
        const koi = createKoiFish(col);
        koi.scale.setScalar(1.18);
        contentGroup.add(koi);
        const qx = i % 2 === 0 ? -2.2 : 2.2;
        const qz = i < 2 ? -2.2 : i < 4 ? 2.2 : -1.9;
        koiList.push({
          mesh: koi,
          center: new THREE.Vector3(qx, -0.19, qz),
          radiusX: 0.95 + (i % 2) * 0.28,
          radiusZ: 0.78 + (i % 3) * 0.18,
          speed: 0.45 + i * 0.08,
          phase: i * 1.45,
        });
      });

      // 三角暖燈與太湖石（與水面 Shader 碎金倒影位置呼應）
      const l1 = createPoleLantern(mats, tex, {
        withLight: true,
        height: 2.15,
        tileKey: key,
        isOn: lightsOn,
        phase: 0.7,
      });
      l1.group.position.set(-3.75, 0.06, -3.65);
      l1.group.rotation.y = -Math.PI / 4;
      contentGroup.add(l1.group);
      lanterns.push(l1.anim);

      const l2 = createPoleLantern(mats, tex, {
        withLight: false,
        height: 2.05,
        tileKey: key,
        isOn: lightsOn,
        phase: 2.4,
      });
      l2.group.position.set(3.75, 0.06, 3.65);
      l2.group.rotation.y = (3 * Math.PI) / 4;
      contentGroup.add(l2.group);
      lanterns.push(l2.anim);

      const l3 = createStoneLantern(mats, tex, { withLight: false, tileKey: key, isOn: lightsOn });
      l3.group.position.set(-3.75, 0.06, 3.65);
      contentGroup.add(l3.group);
      lanterns.push(l3.anim);

      const rock = createTaihuRock(mats, { seed: seedBase + 15, scale: 0.86 });
      rock.position.set(3.65, 0.06, -3.65);
      contentGroup.add(rock);

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, centerY + 0.1, 0), 0, group.position, 'pond'),
        toWorldWaypoint(new THREE.Vector3(bridgeDirs.has('west') ? -3.7 : 0, 0.1, bridgeDirs.has('north') ? -3.7 : 0), 0, group.position, 'pond')
      );
      break;
    }

    case 'lantern_plaza': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'brick', neighbors);
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 2.7, style: 'marble', withCurbs: false });
      }

      const dais = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 5.6), mats.marble);
      dais.position.y = 0.08;
      dais.receiveShadow = true;
      dais.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(dais);

      const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.06, 8), mats.brickSnow);
      inner.position.y = 0.19;
      contentGroup.add(inner);

      const burner = createIncenseBurner(mats);
      burner.group.scale.setScalar(1.22);
      burner.group.position.set(0, 0.2, 0);
      contentGroup.add(burner.group);
      smokeAnchors.push(burner.smokeLocalPos.clone().multiplyScalar(1.22).add(burner.group.position).add(group.position));

      const corners: Array<[number, number, number]> = [
        [-2.75, -2.75, -Math.PI / 4],
        [2.75, -2.75, (-3 * Math.PI) / 4],
        [-2.75, 2.75, Math.PI / 4],
        [2.75, 2.75, (3 * Math.PI) / 4],
      ];
      corners.forEach(([cx, cz, ry], idx) => {
        const pl = createPoleLantern(mats, tex, {
          withLight: idx === 0,
          height: 2.65,
          tileKey: key,
          isOn: lightsOn,
          phase: idx * 1.3,
        });
        pl.group.position.set(cx, 0.12, cz);
        pl.group.rotation.y = ry;
        contentGroup.add(pl.group);
        lanterns.push(pl.anim);
      });

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(-1.4, 0.16, 1.5), 0, group.position, 'lantern'),
        toWorldWaypoint(new THREE.Vector3(1.5, 0.16, -1.4), 0, group.position, 'lantern')
      );
      break;
    }

    case 'side_hall': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'brick', neighbors);

      // 依朝向自動連通前方與兩側鄰居
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 2.6, style: 'marble', withCurbs: false });
      }

      const hall = createImperialHall(mats, tex, {
        width: 4.5,
        depth: 2.9,
        wallHeight: 2.15,
        roofHeight: 1.55,
        plaqueText: '暖香',
        tileType: 'green',
        bays: 2,
        tileKey: key,
        lightsOn,
        withInteriorLight: true,
      });
      hall.group.position.set(0, 0, -1.25);
      rotatedGroup.add(hall.group);
      lanterns.push(...hall.lanterns);
      windowMats.push(...hall.windowMats);

      // 只有殿背方向沒有已闢鄰居時才加背牆，避免擋路
      const backDirByRot: Cardinal[] = ['north', 'west', 'south', 'east'];
      if (!neighbors[backDirByRot[rotation]]) {
        const backWall = createPalaceWall(mats, TILE_SIZE - 0.12, 1.85);
        backWall.position.set(0, 0, -4.5);
        rotatedGroup.add(backWall);
      }

      const burner = createIncenseBurner(mats);
      burner.group.position.set(-1.75, 0, 2.55);
      rotatedGroup.add(burner.group);
      const vat = createCopperVat(mats, 0.82);
      vat.position.set(2.35, 0, 1.05);
      rotatedGroup.add(vat);
      pushRotatedSmoke(burner.smokeLocalPos.clone().add(burner.group.position));

      const pine = createSnowPine(mats, { seed: seedBase + 31, scale: 0.88, season });
      pine.group.position.set(3.25, 0, 2.55);
      rotatedGroup.add(pine.group);
      swayTargets.push(pine.sway);

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 2.65), rotRad, group.position, 'eaves'),
        toWorldWaypoint(new THREE.Vector3(1.4, 0, 3.2), rotRad, group.position, 'idle')
      );
      break;
    }

    case 'bell_tower': {
      addSeamlessBaseSlab(contentGroup, mats, key, 'brick', neighbors);
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 2.8, style: 'marble', withCurbs: false });
      }

      const baseH = 2.05;
      const bastion = new THREE.Mesh(new THREE.BoxGeometry(5.6, baseH, 5.6), mats.redWall);
      bastion.position.y = baseH * 0.5;
      bastion.castShadow = true;
      bastion.receiveShadow = true;
      rotatedGroup.add(bastion);

      const bastionRim = new THREE.Mesh(new THREE.BoxGeometry(5.95, 0.24, 5.95), mats.marble);
      bastionRim.position.y = baseH + 0.08;
      bastionRim.receiveShadow = true;
      rotatedGroup.add(bastionRim);

      for (let i = 0; i < 4; i++) {
        const r = createMarbleRailing(mats, 5.4, 4);
        const a = (i * Math.PI) / 2;
        r.rotation.y = a;
        r.position.set(Math.sin(a) * 2.72, baseH + 0.2, Math.cos(a) * 2.72);
        rotatedGroup.add(r);
      }

      const arch = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 1.35, 0.25),
        new THREE.MeshStandardMaterial({ color: '#1b1112', roughness: 0.9 })
      );
      arch.position.set(0, 0.68, 2.76);
      rotatedGroup.add(arch);

      const levelY = baseH + 0.2;
      const colH = 2.15;
      for (const dx of [-1.65, 1.65]) {
        for (const dz of [-1.65, 1.65]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, colH, 8), mats.woodPillar);
          col.position.set(dx, levelY + colH * 0.5, dz);
          col.castShadow = true;
          rotatedGroup.add(col);
        }
      }

      const bell = createHangingBell(mats);
      bell.group.position.set(0, levelY + colH - 0.15, 0);
      rotatedGroup.add(bell.group);
      bellPivot = bell.bellPivot;

      const r1 = createPolygonRoof(mats, 4, 3.65, 1.1, 0.42, 'yellow', false);
      r1.rotation.y = Math.PI / 4;
      r1.position.y = levelY + colH - 0.04;
      rotatedGroup.add(r1);

      const neck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 2.3), mats.eavePainting);
      neck.position.y = levelY + colH + 0.9;
      rotatedGroup.add(neck);

      const r2 = createPolygonRoof(mats, 4, 2.85, 1.85, 0.38, 'yellow', true);
      r2.rotation.y = Math.PI / 4;
      r2.position.y = levelY + colH + 1.18;
      rotatedGroup.add(r2);

      const lCoords: Array<[number, number]> = [
        [-1.95, 1.95],
        [1.95, 1.95],
        [-1.95, -1.95],
        [1.95, -1.95],
      ];
      lCoords.forEach(([lx, lz], i) => {
        const lan = createPalaceLantern(mats, tex, {
          scale: 0.85,
          withLight: i === 0,
          lightIntensity: 5.5,
          tileKey: key,
          isOn: lightsOn,
          phase: i * 1.1,
        });
        lan.group.position.set(lx, levelY + colH - 0.1, lz);
        rotatedGroup.add(lan.group);
        lanterns.push(lan.anim);
      });

      const bellPool = createGroundGlowPool(tex, 3.2, '#ffa03c', lightsOn ? 0.38 : 0);
      bellPool.position.y = levelY + 0.04;
      rotatedGroup.add(bellPool);
      lanterns[0].groundPool = bellPool;
      lanterns[0].basePoolOpacity = 0.38;

      for (const dir of [-1, 1]) {
        const p = createSnowPine(mats, { seed: seedBase + dir * 4, scale: 0.78, season });
        p.group.position.set(dir * 3.6, 0, 3.55);
        rotatedGroup.add(p.group);
        swayTargets.push(p.sway);
      }

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 3.75), rotRad, group.position, 'bell'),
        toWorldWaypoint(new THREE.Vector3(-3.6, 0, 0.5), rotRad, group.position, 'idle')
      );
      break;
    }

    case 'archway_gate': {
      // 四柱三樓漢白玉朱紅琉璃牌坊（自動銜接四鄰御道）
      addSeamlessBaseSlab(contentGroup, mats, key, 'snow', neighbors);
      const dirs = openDirs.length > 0 ? openDirs : (rotation % 2 === 0 ? (['north', 'south'] as Cardinal[]) : (['east', 'west'] as Cardinal[]));
      const hub = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 2.6), mats.marble);
      hub.position.y = 0.025;
      hub.receiveShadow = true;
      hub.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(hub);
      for (const dir of dirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 1.1, style: 'marble', withCurbs: true });
      }

      const gate = new THREE.Group();
      const xs = [-3.1, -1.35, 1.35, 3.1];
      xs.forEach((px, i) => {
        const isInner = i === 1 || i === 2;
        const h = isInner ? 3.55 : 2.85;
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.62, 0.85), mats.marble);
        base.position.set(px, 0.31, 0);
        base.castShadow = true;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, h, 8), mats.woodPillar);
        col.position.set(px, h * 0.5 + 0.25, 0);
        col.castShadow = true;
        gate.add(base, col);
      });

      // 主樓與左右次樓彩畫額枋＋黃琉璃小頂
      const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.42, 0.36), mats.eavePainting);
      mainBeam.position.set(0, 3.45, 0);
      gate.add(mainBeam);
      const mainPlqTex = tex.getPlaqueTexture('清晏');
      const mainPlqMat = new THREE.MeshStandardMaterial({
        map: mainPlqTex,
        emissive: new THREE.Color('#ffd37a'),
        emissiveMap: mainPlqTex,
        emissiveIntensity: lightsOn ? 0.42 : 0.05,
        roughness: 0.3,
      });
      windowMats.push(mainPlqMat);
      const plq = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 0.14), mainPlqMat);
      plq.position.set(0, 3.05, 0);
      gate.add(plq);

      const mainRoof = createCurvedImperialRoof(mats, {
        width: 3.7,
        depth: 1.6,
        ridgeWidth: 2.5,
        height: 0.95,
        flare: 0.3,
        tileType: 'yellow',
        snowCap: true,
      });
      mainRoof.position.set(0, 3.72, 0);
      gate.add(mainRoof);

      for (const dir of [-1, 1]) {
        const sb = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.32, 0.28), mats.eavePainting);
        sb.position.set(dir * 2.22, 2.82, 0);
        gate.add(sb);
        const sr = createCurvedImperialRoof(mats, {
          width: 2.25,
          depth: 1.3,
          ridgeWidth: 1.45,
          height: 0.68,
          flare: 0.24,
          tileType: 'yellow',
          snowCap: true,
        });
        sr.position.set(dir * 2.22, 3.02, 0);
        gate.add(sr);

        const lan = createPalaceLantern(mats, tex, {
          scale: 0.88,
          withLight: dir === -1,
          lightIntensity: 4.0,
          tileKey: key,
          isOn: lightsOn,
          phase: dir * 1.4,
        });
        lan.group.position.set(dir * 2.22, 2.75, 0);
        gate.add(lan.group);
        lanterns.push(lan.anim);

        const lion = createGuardianLion(mats, 0.78, false);
        lion.position.set(dir * 1.85, 0, 1.35);
        gate.add(lion);
      }
      const gPool = createGroundGlowPool(tex, 3.2, '#ff9c3e', lightsOn ? 0.36 : 0);
      gPool.position.set(0, 0.06, 0);
      gate.add(gPool);
      lanterns[0].groundPool = gPool;
      lanterns[0].basePoolOpacity = 0.36;

      rotatedGroup.add(gate);
      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 1.9), rotRad, group.position, 'lantern'),
        toWorldWaypoint(new THREE.Vector3(0, 0, -1.9), rotRad, group.position, 'stroll')
      );
      break;
    }

    case 'snowman_yard': {
      // 瑞雪嬉庭：戴紅圍巾與小斗笠的雙雪人（可點擊抖雪）、成串紅燈籠、梅花與溫茶
      addSeamlessBaseSlab(contentGroup, mats, key, 'snow', neighbors);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.18, 0.05, 8), mats.brickSnow);
      hub.position.y = 0.024;
      hub.receiveShadow = true;
      hub.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(hub);
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 0.9, style: 'stepping' });
      }

      const makeSnowman = (scale: number, scarfColor: string, x: number, z: number, ry: number) => {
        const sm = new THREE.Group();
        sm.position.set(x, 0, z);
        sm.rotation.y = ry;

        const bot = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), mats.snowRoof);
        bot.position.y = 0.44;
        bot.castShadow = true;
        bot.userData = { kind: 'snowman' };
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), mats.snowRoof);
        top.position.y = 1.12;
        top.castShadow = true;
        top.userData = { kind: 'snowman' };
        const scarf = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.085, 7, 14),
          new THREE.MeshStandardMaterial({ color: scarfColor, roughness: 0.78 })
        );
        scarf.rotation.x = Math.PI / 2;
        scarf.position.y = 0.86;
        const tail = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.34, 0.06),
          new THREE.MeshStandardMaterial({ color: scarfColor, roughness: 0.78 })
        );
        tail.position.set(0.24, 0.68, 0.24);
        tail.rotation.z = -0.22;
        // 迷你小斗笠
        const hat = new THREE.Mesh(
          new THREE.ConeGeometry(0.46, 0.22, 10),
          new THREE.MeshStandardMaterial({ color: '#c49d5d', roughness: 0.8 })
        );
        hat.position.y = 1.5;
        // 豆豆眼與胡蘿蔔鼻
        const eyeM = new THREE.MeshBasicMaterial({ color: '#1b1818' });
        for (const d of [-1, 1]) {
          const e = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 5), eyeM);
          e.position.set(d * 0.12, 1.18, 0.34);
          sm.add(e);
        }
        const nose = new THREE.Mesh(
          new THREE.ConeGeometry(0.045, 0.18, 6),
          new THREE.MeshStandardMaterial({ color: '#e86f28', roughness: 0.5 })
        );
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, 1.1, 0.42);
        sm.add(bot, top, scarf, tail, hat, nose);
        sm.scale.setScalar(scale);
        contentGroup.add(sm);
        snowmanPivots.push(sm);
      };

      makeSnowman(1.08, '#b82e2a', -2.4, -2.2, 0.55);
      makeSnowman(0.76, '#2d6b75', -1.45, -2.7, 0.25);

      // 兩根木柱拉起一串暖紅小燈籠
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.35, 6), mats.woodPillar);
      pL.position.set(-3.4, 1.18, 2.4);
      const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.35, 6), mats.woodPillar);
      pR.position.set(3.4, 1.18, 2.4);
      contentGroup.add(pL, pR);

      const garland = createLanternGarland(mats, 6.7, 8, lightsOn);
      garland.group.position.set(0, 2.28, 2.4);
      contentGroup.add(garland.group);
      garlandMats.push(...garland.matsList);

      const gPool = createGroundGlowPool(tex, 3.2, '#ff9438', lightsOn ? 0.32 : 0);
      gPool.position.set(0, 0.055, 2.4);
      contentGroup.add(gPool);
      lanterns.push({
        pivot: new THREE.Object3D(),
        bodyMat: garland.matsList[0],
        groundPool: gPool,
        basePoolOpacity: 0.32,
        phase: 0.9,
        baseLightIntensity: 0,
        baseEmissive: 2.1,
        isOn: lightsOn,
      });
      const dummyLan = createStoneLantern(mats, tex, { withLight: true, tileKey: key, isOn: lightsOn });
      dummyLan.group.position.set(2.4, 0, -2.2);
      contentGroup.add(dummyLan.group);
      lanterns.push(dummyLan.anim);

      const plum = createPlumTree(mats, { seed: seedBase + 41, scale: 1.05, variant: 'crimson', season });
      plum.group.position.set(3.0, 0, -2.9);
      contentGroup.add(plum.group);
      swayTargets.push(plum.sway);
      plumAnchors.push(new THREE.Vector3(3.0, 2.3, -2.9).add(group.position));

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(-0.9, 0, -1.2), 0, group.position, 'idle'),
        toWorldWaypoint(new THREE.Vector3(0.4, 0, 1.4), 0, group.position, 'lantern')
      );
      break;
    }

    case 'study_pavilion': {
      // 藏書靜閣：二層重簷方閣「枕雪閣」，四面茜紗書窗微亮
      addSeamlessBaseSlab(contentGroup, mats, key, 'brick', neighbors);
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 2.6, style: 'marble', withCurbs: false });
      }

      const platH = 0.44;
      const plat = new THREE.Mesh(new THREE.BoxGeometry(5.3, platH, 5.3), mats.marble);
      plat.position.y = platH * 0.5;
      plat.castShadow = true;
      plat.receiveShadow = true;
      rotatedGroup.add(plat);

      const winMat = new THREE.MeshStandardMaterial({
        map: lightsOn ? tex.windowLitMap : tex.windowDarkMap,
        emissive: new THREE.Color('#ffaa42'),
        emissiveMap: tex.windowLitEmissive,
        emissiveIntensity: lightsOn ? 1.4 : 0,
        roughness: 0.42,
      });
      windowMats.push(winMat);

      // 一層書閣
      const f1H = 2.05;
      const f1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, f1H, 3.8), mats.redWall);
      f1.position.y = platH + f1H * 0.5;
      f1.castShadow = true;
      f1.userData = { kind: 'light_toggle', tileKey: key };
      rotatedGroup.add(f1);

      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const w = new THREE.Mesh(new THREE.PlaneGeometry(2.4, f1H * 0.72), winMat);
        w.rotation.y = a;
        w.position.set(Math.sin(a) * 1.93, platH + f1H * 0.48, Math.cos(a) * 1.93);
        w.userData = { kind: 'light_toggle', tileKey: key };
        rotatedGroup.add(w);
      }
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 4.2), mats.eavePainting);
      b1.position.y = platH + f1H - 0.1;
      rotatedGroup.add(b1);

      const plqTex = tex.getPlaqueTexture('枕雪閣');
      const plqMat = new THREE.MeshStandardMaterial({
        map: plqTex,
        emissive: new THREE.Color('#ffd37a'),
        emissiveMap: plqTex,
        emissiveIntensity: lightsOn ? 0.38 : 0.05,
        roughness: 0.32,
      });
      windowMats.push(plqMat);
      const plq = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.48, 0.08), plqMat);
      plq.position.set(0, platH + f1H - 0.28, 2.15);
      plq.rotation.x = 0.2;
      rotatedGroup.add(plq);

      const r1 = createPolygonRoof(mats, 4, 3.9, 0.95, 0.36, 'green', false);
      r1.rotation.y = Math.PI / 4;
      r1.position.y = platH + f1H + 0.04;
      rotatedGroup.add(r1);

      // 二層藏書樓
      const f2Y = platH + f1H + 0.85;
      const f2H = 1.65;
      const f2 = new THREE.Mesh(new THREE.BoxGeometry(2.75, f2H, 2.75), mats.redWall);
      f2.position.y = f2Y + f2H * 0.5;
      f2.castShadow = true;
      f2.userData = { kind: 'light_toggle', tileKey: key };
      rotatedGroup.add(f2);

      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const w = new THREE.Mesh(new THREE.PlaneGeometry(1.75, f2H * 0.68), winMat);
        w.rotation.y = a;
        w.position.set(Math.sin(a) * 1.4, f2Y + f2H * 0.48, Math.cos(a) * 1.4);
        w.userData = { kind: 'light_toggle', tileKey: key };
        rotatedGroup.add(w);
      }

      const r2 = createPolygonRoof(mats, 4, 3.0, 1.55, 0.38, 'green', true);
      r2.rotation.y = Math.PI / 4;
      r2.position.y = f2Y + f2H + 0.04;
      rotatedGroup.add(r2);

      const lan = createPalaceLantern(mats, tex, {
        scale: 0.85,
        withLight: true,
        lightIntensity: 4.5,
        tileKey: key,
        isOn: lightsOn,
        phase: seedBase,
      });
      lan.group.position.set(1.8, platH + f1H - 0.1, 2.05);
      rotatedGroup.add(lan.group);
      const pool = createGroundGlowPool(tex, 3.4, '#ff9c3e', lightsOn ? 0.4 : 0);
      pool.position.set(0, 0.06, 2.9);
      rotatedGroup.add(pool);
      lan.anim.groundPool = pool;
      lan.anim.basePoolOpacity = 0.4;
      lanterns.push(lan.anim);

      const bam1 = createBambooCluster(mats, { seed: seedBase + 51, count: 5 });
      bam1.group.position.set(-3.55, 0, -3.4);
      const bam2 = createBambooCluster(mats, { seed: seedBase + 52, count: 5 });
      bam2.group.position.set(3.55, 0, -3.4);
      rotatedGroup.add(bam1.group, bam2.group);
      swayTargets.push(bam1.sway, bam2.sway);

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 3.55), rotRad, group.position, 'eaves'),
        toWorldWaypoint(new THREE.Vector3(3.4, 0, 1.2), rotRad, group.position, 'idle')
      );
      break;
    }

    case 'grand_hall': {
      // 崇明大殿：三層漢白玉須彌座、丹陛御路、石獅銅缸、重簷黃琉璃廡殿大頂（太和清晏）
      addSeamlessBaseSlab(contentGroup, mats, key, 'brick', neighbors);
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 3.4, style: 'marble', withCurbs: false });
      }

      // 三層漢白玉須彌座
      const tiers: Array<[number, number, number, number]> = [
        [8.4, 0.36, 6.8, 0.18],
        [7.7, 0.34, 6.1, 0.53],
        [7.0, 0.32, 5.4, 0.86],
      ];
      for (const [tw, th, td, ty] of tiers) {
        const tier = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), mats.marble);
        tier.position.set(0, ty, -0.55);
        tier.castShadow = true;
        tier.receiveShadow = true;
        rotatedGroup.add(tier);
      }
      const baseTop = 1.02;

      // 中央丹陛御路石階
      for (let s = 0; s < 5; s++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 0.4), mats.marble);
        step.position.set(0, 0.1 + s * 0.2, 3.55 - s * 0.3);
        step.receiveShadow = true;
        rotatedGroup.add(step);
      }
      // 漢白玉雕花斜坡御路
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 1.85), mats.gold);
      ramp.position.set(0, 0.56, 2.9);
      ramp.rotation.x = 0.55;
      rotatedGroup.add(ramp);

      // 雙尊鎏金石獅 + 雙太平銅缸 + 大香爐
      for (const dir of [-1, 1]) {
        const lion = createGuardianLion(mats, 0.95, true);
        lion.position.set(dir * 1.9, 0, 3.65);
        rotatedGroup.add(lion);

        const vat = createCopperVat(mats, 1.05);
        vat.position.set(dir * 3.15, baseTop, 1.55);
        rotatedGroup.add(vat);
      }
      const burner = createIncenseBurner(mats);
      burner.group.scale.setScalar(1.3);
      burner.group.position.set(0, 0, 4.1);
      rotatedGroup.add(burner.group);
      pushRotatedSmoke(burner.smokeLocalPos.clone().multiplyScalar(1.3).add(burner.group.position));

      // 主殿紅牆與五開間暖窗
      const hallW = 6.2;
      const hallD = 3.8;
      const hallH = 2.6;
      const hallZ = -0.65;
      const body = new THREE.Mesh(new THREE.BoxGeometry(hallW - 0.3, hallH, hallD - 0.5), mats.redWall);
      body.position.set(0, baseTop + hallH * 0.5, hallZ - 0.15);
      body.castShadow = true;
      body.userData = { kind: 'light_toggle', tileKey: key };
      rotatedGroup.add(body);

      const winMat = new THREE.MeshStandardMaterial({
        map: lightsOn ? tex.windowLitMap : tex.windowDarkMap,
        emissive: new THREE.Color('#ffaa42'),
        emissiveMap: tex.windowLitEmissive,
        emissiveIntensity: lightsOn ? 1.55 : 0,
        roughness: 0.4,
      });
      windowMats.push(winMat);
      for (let i = -2; i <= 2; i++) {
        const wm = new THREE.Mesh(new THREE.PlaneGeometry(0.92, hallH * 0.74), winMat);
        wm.position.set(i * 1.12, baseTop + hallH * 0.46, hallZ + (hallD - 0.5) * 0.5 - 0.12);
        wm.userData = { kind: 'light_toggle', tileKey: key };
        rotatedGroup.add(wm);
      }

      // 六根朱漆前柱 + 彩畫額枋
      for (let i = 0; i < 6; i++) {
        const cx = (i / 5 - 0.5) * (hallW - 0.2);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.135, hallH, 10), mats.woodPillar);
        col.position.set(cx, baseTop + hallH * 0.5, hallZ + hallD * 0.5);
        col.castShadow = true;
        rotatedGroup.add(col);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(hallW + 0.25, 0.38, 0.32), mats.eavePainting);
      beam.position.set(0, baseTop + hallH - 0.12, hallZ + hallD * 0.5);
      rotatedGroup.add(beam);

      const plqTex = tex.getPlaqueTexture('太和清晏');
      const plqMat = new THREE.MeshStandardMaterial({
        map: plqTex,
        emissive: new THREE.Color('#ffd37a'),
        emissiveMap: plqTex,
        emissiveIntensity: lightsOn ? 0.45 : 0.06,
        roughness: 0.28,
      });
      windowMats.push(plqMat);
      const plq = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.56, 0.1), plqMat);
      plq.position.set(0, baseTop + hallH - 0.32, hallZ + hallD * 0.5 + 0.24);
      plq.rotation.x = 0.22;
      rotatedGroup.add(plq);

      // 重簷廡殿黃琉璃大頂（下簷 + 上層彩畫頸 + 上簷）
      const roof1 = createCurvedImperialRoof(mats, {
        width: hallW + 2.2,
        depth: hallD + 2.1,
        ridgeWidth: hallW * 0.78,
        height: 1.25,
        flare: 0.42,
        tileType: 'yellow',
        snowCap: true,
        icicles: true,
      });
      roof1.position.set(0, baseTop + hallH + 0.08, hallZ);
      rotatedGroup.add(roof1);

      const upperNeck = new THREE.Mesh(new THREE.BoxGeometry(hallW * 0.72, 0.78, hallD * 0.6), mats.eavePainting);
      upperNeck.position.set(0, baseTop + hallH + 1.22, hallZ);
      rotatedGroup.add(upperNeck);

      const roof2 = createCurvedImperialRoof(mats, {
        width: hallW * 0.94,
        depth: hallD * 0.9,
        ridgeWidth: hallW * 0.58,
        height: 1.85,
        flare: 0.44,
        tileType: 'yellow',
        snowCap: true,
      });
      roof2.position.set(0, baseTop + hallH + 1.56, hallZ);
      rotatedGroup.add(roof2);

      // 前簷雙宮燈 + 地面暖光暈
      for (const dir of [-1, 1]) {
        const lan = createPalaceLantern(mats, tex, {
          scale: 1.0,
          withLight: dir === -1,
          lightIntensity: 6.0,
          tileKey: key,
          isOn: lightsOn,
          phase: dir * 1.1,
        });
        lan.group.position.set(dir * 2.15, baseTop + hallH - 0.16, hallZ + hallD * 0.5 + 0.14);
        rotatedGroup.add(lan.group);
        lanterns.push(lan.anim);
      }
      const bigPool = createGroundGlowPool(tex, 4.6, '#ff9c3e', lightsOn ? 0.48 : 0);
      bigPool.position.set(0, baseTop + 0.04, hallZ + hallD * 0.5 + 0.9);
      rotatedGroup.add(bigPool);
      lanterns[0].groundPool = bigPool;
      lanterns[0].basePoolOpacity = 0.48;

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(-2.6, 0, 3.85), rotRad, group.position, 'lantern'),
        toWorldWaypoint(new THREE.Vector3(2.6, 0, 3.85), rotRad, group.position, 'eaves')
      );
      break;
    }

    case 'floating_lotus': {
      // 曲水流觴：環形清透翡翠水渠＋青石島心＋6 盞漂流發光蓮花河燈
      addSeamlessBaseSlab(contentGroup, mats, key, 'pond', neighbors);
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(TILE_SIZE - 0.04, 0.12, TILE_SIZE - 0.04),
        new THREE.MeshStandardMaterial({ color: '#144c59', roughness: 0.9 })
      );
      bed.position.y = -0.42;
      contentGroup.add(bed);

      const bankW = 1.0;
      const bSides: Array<[number, number, number, number]> = [
        [0, -(TILE_SIZE - bankW) * 0.5, TILE_SIZE + 0.02, bankW],
        [0, (TILE_SIZE - bankW) * 0.5, TILE_SIZE + 0.02, bankW],
        [-(TILE_SIZE - bankW) * 0.5, 0, bankW, TILE_SIZE - bankW * 2 + 0.02],
        [(TILE_SIZE - bankW) * 0.5, 0, bankW, TILE_SIZE - bankW * 2 + 0.02],
      ];
      for (const [bx, bz, bw, bd] of bSides) {
        const bank = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.52, bd), mats.marble);
        bank.position.set(bx, -0.22, bz);
        bank.receiveShadow = true;
        contentGroup.add(bank);
        const top = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.9, 0.055, bd * 0.9), mats.snow);
        top.position.set(bx, 0.065, bz);
        top.receiveShadow = true;
        contentGroup.add(top);
      }

      const wm = createWaterMaterial(false);
      waterMats.push(wm);
      const wPlane = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2, 12, 12), wm);
      wPlane.rotation.x = -Math.PI / 2;
      wPlane.position.y = -0.05;
      contentGroup.add(wPlane);

      // 中心漢白玉圓島＋小石桌茶盞
      const island = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.55, 12), mats.marble);
      island.position.y = -0.14;
      island.receiveShadow = true;
      island.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(island);
      const islandTop = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.05, 12), mats.brickSnow);
      islandTop.position.y = 0.14;
      contentGroup.add(islandTop);

      const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.08, 8), mats.marble);
      tbl.position.y = 0.58;
      const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.42, 8), mats.marble);
      tLeg.position.y = 0.35;
      contentGroup.add(tbl, tLeg);

      // 連通各已闢鄰居的平整石橋
      const bDirs = openDirs.length > 0 ? openDirs : (['north', 'south'] as Cardinal[]);
      for (const dir of bDirs) {
        addRoadArm(contentGroup, mats, key, dir, {
          startDist: 1.55,
          style: 'marble',
          withCurbs: false,
          y: 0.1,
        });
      }

      // 6 盞隨水慢旋的發光蓮花河燈
      const lotusColors = ['#ff9db4', '#ffbe6b', '#ffdbe5', '#ffaa54', '#ffb3c6', '#ffe3a3'];
      const padM = new THREE.MeshStandardMaterial({ color: '#2b6147', roughness: 0.7 });
      lotusColors.forEach((col, i) => {
        const lg = new THREE.Group();
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.025, 8), padM);
        const petalMat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: new THREE.Color(col),
          emissiveIntensity: lightsOn ? 1.85 : 0.15,
          roughness: 0.35,
        });
        garlandMats.push(petalMat);
        const lotus = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), petalMat);
        lotus.position.y = 0.09;
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: tex.softGlowMap,
            color: col,
            transparent: true,
            opacity: lightsOn ? 0.52 : 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        glow.scale.set(0.95, 0.95, 1);
        glow.position.y = 0.1;
        lg.add(pad, lotus, glow);
        contentGroup.add(lg);
        orbitLanterns.push({
          obj: lg,
          radius: 2.65 + (i % 2) * 0.45,
          speed: 0.22 + (i % 3) * 0.04,
          phase: (i / lotusColors.length) * Math.PI * 2,
          y: -0.01,
        });
      });

      const bam = createBambooCluster(mats, { seed: seedBase + 61, count: 5 });
      bam.group.position.set(-3.95, 0.06, -3.95);
      contentGroup.add(bam.group);
      swayTargets.push(bam.sway);

      const sl = createStoneLantern(mats, tex, { withLight: true, tileKey: key, isOn: lightsOn });
      sl.group.position.set(3.9, 0.06, -3.9);
      contentGroup.add(sl.group);
      lanterns.push(sl.anim);

      waypoints.push(toWorldWaypoint(new THREE.Vector3(0, 0.18, 0.7), 0, group.position, 'pond'));
      break;
    }

    case 'rockery_waterfall': {
      // 疊石飛瀑：巍峨假山峰＋動態 GLSL 銀白飛瀑＋山腳碧潭
      addSeamlessBaseSlab(contentGroup, mats, key, 'snow', neighbors);
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 2.8, style: 'stepping' });
      }

      // 山腳翡翠碧潭
      const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.8, 0.24, 14), mats.marble);
      poolRim.position.set(0, 0.06, 1.35);
      poolRim.receiveShadow = true;
      rotatedGroup.add(poolRim);

      const pWaterMat = createWaterMaterial(false);
      waterMats.push(pWaterMat);
      const pWater = new THREE.Mesh(new THREE.CircleGeometry(2.38, 16), pWaterMat);
      pWater.rotation.x = -Math.PI / 2;
      pWater.position.set(0, 0.19, 1.35);
      rotatedGroup.add(pWater);

      // 層疊巍峨太湖石主峰與副峰
      const mainPeak = createTaihuRock(mats, { seed: seedBase + 71, scale: 2.35 });
      mainPeak.position.set(0, 0, -1.75);
      const leftPeak = createTaihuRock(mats, { seed: seedBase + 72, scale: 1.55 });
      leftPeak.position.set(-2.25, 0, -1.1);
      const rightPeak = createTaihuRock(mats, { seed: seedBase + 73, scale: 1.45 });
      rightPeak.position.set(2.15, 0, -1.25);
      rotatedGroup.add(mainPeak, leftPeak, rightPeak);

      // 動態 GLSL 瀑布水流曲面
      const wfMat = createWaterfallMaterial();
      waterfallMats.push(wfMat);
      const wfMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.95, 1, 6), wfMat);
      wfMesh.position.set(0, 1.55, -0.35);
      wfMesh.rotation.x = -0.22;
      rotatedGroup.add(wfMesh);

      // 山腳水霧煙點
      pushRotatedSmoke(new THREE.Vector3(0, 0.3, 0.2));

      // 山崖古松與紅梅
      const pine = createSnowPine(mats, { seed: seedBase + 74, scale: 1.05, season });
      pine.group.position.set(-2.9, 0, -2.85);
      const plum = createPlumTree(mats, { seed: seedBase + 75, scale: 0.9, variant: 'crimson', season });
      plum.group.position.set(3.05, 0, 1.85);
      rotatedGroup.add(pine.group, plum.group);
      swayTargets.push(pine.sway, plum.sway);

      const sl = createStoneLantern(mats, tex, { withLight: true, tileKey: key, isOn: lightsOn });
      sl.group.position.set(-2.35, 0, 2.35);
      rotatedGroup.add(sl.group);
      lanterns.push(sl.anim);

      waypoints.push(toWorldWaypoint(new THREE.Vector3(0.4, 0, 3.85), rotRad, group.position, 'pond'));
      break;
    }

    case 'imperial_kitchen': {
      // 暖灶茶寮「煮雪」：精巧茶屋＋煙囪暖白炊煙＋門前紅泥小火爐
      addSeamlessBaseSlab(contentGroup, mats, key, 'brick', neighbors);
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 2.3, style: 'brick', withCurbs: true });
      }

      const hut = createImperialHall(mats, tex, {
        width: 3.9,
        depth: 2.8,
        wallHeight: 1.95,
        roofHeight: 1.38,
        plaqueText: '煮雪',
        tileType: 'green',
        bays: 2,
        tileKey: key,
        lightsOn,
        withInteriorLight: true,
      });
      hut.group.position.set(-0.35, 0, -1.2);
      rotatedGroup.add(hut.group);
      lanterns.push(...hut.lanterns);
      windowMats.push(...hut.windowMats);

      // 青磚小煙囪（源源不斷冒出溫馨炊煙！）
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.35, 0.52), mats.brickSnow);
      chimney.position.set(1.1, 3.45, -1.65);
      chimney.castShadow = true;
      const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.68), mats.marble);
      chimCap.position.set(1.1, 4.14, -1.65);
      rotatedGroup.add(chimney, chimCap);
      pushRotatedSmoke(new THREE.Vector3(1.1, 4.28, -1.65));

      // 門前紅泥小火爐＋茶壺＋石凳
      const stove = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.42, 10),
        new THREE.MeshStandardMaterial({ color: '#7a3528', roughness: 0.85 })
      );
      stove.position.set(1.85, 0.21, 2.25);
      stove.userData = { kind: 'incense' };
      const fire = new THREE.Mesh(
        new THREE.CircleGeometry(0.24, 10),
        new THREE.MeshBasicMaterial({ color: '#ff7d26' })
      );
      fire.rotation.x = -Math.PI / 2;
      fire.position.set(1.85, 0.43, 2.25);
      const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mats.bronze);
      kettle.position.set(1.85, 0.54, 2.25);
      rotatedGroup.add(stove, fire, kettle);
      pushRotatedSmoke(new THREE.Vector3(1.85, 0.72, 2.25));

      const fPool = createGroundGlowPool(tex, 1.6, '#ff8b33', lightsOn ? 0.34 : 0);
      fPool.position.set(1.85, 0.06, 2.25);
      rotatedGroup.add(fPool);
      lanterns[0].groundPool = fPool;
      lanterns[0].basePoolOpacity = 0.34;

      const plum = createPlumTree(mats, { seed: seedBase + 81, scale: 0.9, variant: 'white', season });
      plum.group.position.set(-3.1, 0, 2.45);
      rotatedGroup.add(plum.group);
      swayTargets.push(plum.sway);

      waypoints.push(toWorldWaypoint(new THREE.Vector3(0.4, 0, 2.75), rotRad, group.position, 'eaves'));
      break;
    }

    case 'opera_stage': {
      // 暢音戲樓「暢音閣」：仿故宮雙層大戲台，點擊可奏古典五聲雅樂！
      addSeamlessBaseSlab(contentGroup, mats, key, 'brick', neighbors);
      for (const dir of openDirs) {
        addRoadArm(contentGroup, mats, key, dir, { startDist: 3.1, style: 'marble', withCurbs: false });
      }

      const stageH = 0.92;
      const stageBase = new THREE.Mesh(new THREE.BoxGeometry(6.0, stageH, 4.8), mats.marble);
      stageBase.position.set(0, stageH * 0.5, -0.75);
      stageBase.castShadow = true;
      stageBase.receiveShadow = true;
      stageBase.userData = { kind: 'opera' };
      rotatedGroup.add(stageBase);

      // 暖色木質戲台地板
      const stageFloor = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 0.08, 4.3),
        new THREE.MeshStandardMaterial({ color: '#6e3626', roughness: 0.48 })
      );
      stageFloor.position.set(0, stageH + 0.02, -0.75);
      stageFloor.userData = { kind: 'opera' };
      rotatedGroup.add(stageFloor);

      // 後台紅金屏風布幕（發光柔和金韻）
      const backCurtain = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 2.45, 0.32),
        new THREE.MeshStandardMaterial({
          color: '#8f1e1a',
          emissive: new THREE.Color('#6b1f12'),
          emissiveIntensity: lightsOn ? 0.65 : 0.05,
          roughness: 0.6,
        })
      );
      backCurtain.position.set(0, stageH + 1.25, -2.45);
      backCurtain.userData = { kind: 'opera' };
      rotatedGroup.add(backCurtain);
      const goldFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.55, 0.08), mats.gold);
      goldFrame.position.set(0, stageH + 1.4, -2.26);
      goldFrame.userData = { kind: 'opera' };
      rotatedGroup.add(goldFrame);

      // 四根開放式朱紅前柱（保留三面看戲視線）
      const colH = 2.65;
      for (const cx of [-2.45, 2.45]) {
        for (const cz of [-2.45, 1.05]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.14, colH, 8), mats.woodPillar);
          col.position.set(cx, stageH + colH * 0.5, cz);
          col.castShadow = true;
          rotatedGroup.add(col);
        }
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.36, 4.0), mats.eavePainting);
      beam.position.set(0, stageH + colH - 0.1, -0.7);
      rotatedGroup.add(beam);

      const plqTex = tex.getPlaqueTexture('暢音閣');
      const plqMat = new THREE.MeshStandardMaterial({
        map: plqTex,
        emissive: new THREE.Color('#ffd37a'),
        emissiveMap: plqTex,
        emissiveIntensity: lightsOn ? 0.52 : 0.08,
        roughness: 0.28,
      });
      windowMats.push(plqMat);
      const plq = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.54, 0.1), plqMat);
      plq.position.set(0, stageH + colH - 0.3, 1.38);
      plq.rotation.x = 0.2;
      rotatedGroup.add(plq);

      // 雙層黃琉璃戲樓大頂
      const r1 = createCurvedImperialRoof(mats, {
        width: 7.4,
        depth: 5.8,
        ridgeWidth: 4.8,
        height: 1.05,
        flare: 0.42,
        tileType: 'yellow',
        snowCap: true,
      });
      r1.position.set(0, stageH + colH + 0.08, -0.7);
      rotatedGroup.add(r1);

      const uWall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.25, 2.8), mats.redWall);
      uWall.position.set(0, stageH + colH + 1.35, -0.7);
      rotatedGroup.add(uWall);

      const r2 = createCurvedImperialRoof(mats, {
        width: 5.4,
        depth: 4.2,
        ridgeWidth: 3.4,
        height: 1.48,
        flare: 0.4,
        tileType: 'yellow',
        snowCap: true,
      });
      r2.position.set(0, stageH + colH + 1.98, -0.7);
      rotatedGroup.add(r2);

      // 戲台前簷連串紅宮燈＋雙大宮燈
      const gar = createLanternGarland(mats, 4.8, 7, lightsOn);
      gar.group.position.set(0, stageH + colH - 0.22, 1.08);
      rotatedGroup.add(gar.group);
      garlandMats.push(...gar.matsList);

      for (const dir of [-1, 1]) {
        const lan = createPalaceLantern(mats, tex, {
          scale: 0.96,
          withLight: dir === -1,
          lightIntensity: 5.8,
          tileKey: key,
          isOn: lightsOn,
          phase: dir * 1.2,
        });
        lan.group.position.set(dir * 2.15, stageH + colH - 0.14, 1.15);
        rotatedGroup.add(lan.group);
        lanterns.push(lan.anim);
      }
      const sPool = createGroundGlowPool(tex, 4.0, '#ff9a38', lightsOn ? 0.5 : 0);
      sPool.position.set(0, stageH + 0.08, -0.5);
      rotatedGroup.add(sPool);
      lanterns[0].groundPool = sPool;
      lanterns[0].basePoolOpacity = 0.5;

      // 台前觀戲石桌雙凳
      for (const tx of [-1.7, 1.7]) {
        const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 0.08, 8), mats.marble);
        tbl.position.set(tx, 0.52, 3.05);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.48, 8), mats.marble);
        leg.position.set(tx, 0.24, 3.05);
        rotatedGroup.add(tbl, leg);
      }

      waypoints.push(
        toWorldWaypoint(new THREE.Vector3(0, 0, 3.35), rotRad, group.position, 'lantern'),
        toWorldWaypoint(new THREE.Vector3(-2.4, 0, 3.1), rotRad, group.position, 'idle')
      );
      break;
    }
  }

  if (animateReveal) {
    contentGroup.position.y = -2.4;
    contentGroup.scale.set(0.92, 0.92, 0.92);
  }

  return {
    key,
    neighborSig: neighbors.signature,
    builtSeason: season,
    record,
    group,
    contentGroup,
    lanterns,
    windowMats,
    swayTargets,
    waterMats,
    waterfallMats,
    orbitLanterns,
    koiList,
    smokeAnchors,
    plumAnchors,
    garlandMats,
    snowmanPivots,
    bellPivot,
    waypoints,
    revealProgress: animateReveal ? 0 : 1,
    dispose: () => {
      for (const wm of waterMats) wm.dispose();
      for (const wfm of waterfallMats) wfm.dispose();
      for (const m of windowMats) m.dispose();
      for (const gm of garlandMats) gm.dispose();
      for (const l of lanterns) {
        if (l.glowSprite) l.glowSprite.material.dispose();
        if (l.groundPool) (l.groundPool.material as THREE.Material).dispose();
        if (!windowMats.includes(l.bodyMat) && !garlandMats.includes(l.bodyMat)) l.bodyMat.dispose();
      }
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
    },
  };
}
