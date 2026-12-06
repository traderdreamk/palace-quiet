import * as THREE from 'three';
import { TILE_SIZE } from '../../data/modules';
import type { MaidActivity, TileRecord } from '../../types/palace';
import { createWaterMaterial } from '../shaders';
import type { TextureLibrary } from '../textures';
import {
  type AnimatedLantern,
  createCurvedImperialRoof,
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
  record: TileRecord;
  group: THREE.Group;
  contentGroup: THREE.Group;
  lanterns: AnimatedLantern[];
  windowMats: THREE.MeshStandardMaterial[];
  swayTargets: SwayTarget[];
  waterMats: THREE.ShaderMaterial[];
  koiList: AnimatedKoi[];
  smokeAnchors: THREE.Vector3[];
  bellPivot?: THREE.Group;
  waypoints: TileWaypoint[];
  revealProgress: number; // 0..1 破霧升起過場動畫
  dispose: () => void;
}

/** 基礎微縮地塊厚底座（漢白玉緣邊＋青磚或積雪表面） */
function addBaseSlab(
  parent: THREE.Group,
  mats: MaterialLibrary,
  tileKey: string,
  surface: 'snow' | 'brick' | 'pond'
): void {
  const slabH = 0.72;
  const sub = new THREE.Mesh(
    new THREE.BoxGeometry(TILE_SIZE - 0.04, slabH, TILE_SIZE - 0.04),
    mats.baseEarth
  );
  sub.position.y = -slabH * 0.5 - 0.02;
  sub.receiveShadow = true;
  parent.add(sub);

  if (surface !== 'pond') {
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE - 0.02, 0.08, TILE_SIZE - 0.02),
      surface === 'brick' ? mats.brickSnow : mats.snow
    );
    top.position.y = -0.02;
    top.receiveShadow = true;
    top.userData = { kind: 'ground', tileKey };
    parent.add(top);

    // 淡雅漢白玉邊條
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE, 0.06, TILE_SIZE),
      mats.marble
    );
    rim.position.y = -0.07;
    rim.receiveShadow = true;
    parent.add(rim);
  }
}

export function buildTileInstance(
  record: TileRecord,
  mats: MaterialLibrary,
  tex: TextureLibrary,
  animateReveal: boolean
): BuiltTileInstance {
  const { gx, gz, key, moduleId, rotation, lightsOn } = record;
  const group = new THREE.Group();
  group.position.set(gx * TILE_SIZE, 0, gz * TILE_SIZE);

  const contentGroup = new THREE.Group();
  contentGroup.rotation.y = (rotation * Math.PI) / 2;
  group.add(contentGroup);

  const lanterns: AnimatedLantern[] = [];
  const windowMats: THREE.MeshStandardMaterial[] = [];
  const swayTargets: SwayTarget[] = [];
  const waterMats: THREE.ShaderMaterial[] = [];
  const koiList: AnimatedKoi[] = [];
  const smokeAnchors: THREE.Vector3[] = [];
  let bellPivot: THREE.Group | undefined;
  const waypoints: TileWaypoint[] = [];
  const seedBase = (gx + 7) * 31 + (gz + 11) * 17;

  const pushLocalSmoke = (local: THREE.Vector3) => {
    const rotated = local.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (rotation * Math.PI) / 2);
    smokeAnchors.push(rotated.add(group.position));
  };

  switch (moduleId) {
    case 'main_courtyard': {
      addBaseSlab(contentGroup, mats, key, 'brick');

      // 四角柔白積雪堆，讓庭院保留「掃開一條路、旁有新雪」的日常感
      const snowPatches: Array<[number, number, number, number]> = [
        [-3.5, 2.7, 2.6, 2.8],
        [3.4, 2.6, 2.8, 3.0],
        [-3.9, -1.8, 1.9, 3.6],
        [3.9, -1.8, 1.9, 3.6],
      ];
      for (const [sx, sz, sw, sd] of snowPatches) {
        const patch = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.055, sd), mats.snow);
        patch.position.set(sx, 0.025, sz);
        patch.receiveShadow = true;
        patch.userData = { kind: 'ground', tileKey: key };
        contentGroup.add(patch);
      }

      // 中軸漢白玉御道石板
      const walkway = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 5.2), mats.marble);
      walkway.position.set(0, 0.025, 2.35);
      walkway.receiveShadow = true;
      walkway.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(walkway);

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

      // 北側故宮紅牆背屏（半包圍微縮構圖，前方留空不擋鏡頭）
      const backWall = createPalaceWall(mats, TILE_SIZE - 0.15, 2.15);
      backWall.position.set(0, 0, -4.62);
      contentGroup.add(backWall);

      for (const dir of [-1, 1]) {
        const sideWall = createPalaceWall(mats, 4.1, 1.85);
        sideWall.rotation.y = Math.PI / 2;
        sideWall.position.set(dir * 4.62, 0, -2.6);
        contentGroup.add(sideWall);
      }

      // 左前老紅梅樹（雪夜裡的一點嫣紅）
      const plum = createPlumTree(mats, { seed: 42, scale: 1.08, variant: 'crimson' });
      plum.group.position.set(-3.15, 0, 2.1);
      contentGroup.add(plum.group);
      swayTargets.push(plum.sway);

      // 右前覆雪石桌石凳與青銅小茶壺
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 0.09, 8), mats.marble);
      table.position.set(2.9, 0.58, 2.35);
      table.castShadow = true;
      const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.56, 8), mats.marble);
      tableLeg.position.set(2.9, 0.28, 2.35);
      const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mats.bronze);
      teapot.position.set(2.85, 0.69, 2.32);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.03, 0.05, 6), mats.marble);
      cup.position.set(3.04, 0.65, 2.42);
      contentGroup.add(table, tableLeg, teapot, cup);
      for (const a of [0.4, 2.5, 4.6]) {
        const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.36, 8), mats.marble);
        stool.position.set(2.9 + Math.cos(a) * 0.9, 0.18, 2.35 + Math.sin(a) * 0.9);
        stool.castShadow = true;
        contentGroup.add(stool);
      }

      // 右側庭院立柱宮燈
      const poleL = createPoleLantern(mats, tex, {
        withLight: true,
        height: 2.3,
        tileKey: key,
        isOn: lightsOn,
        phase: 2.1,
      });
      poleL.group.position.set(2.2, 0, 3.6);
      poleL.group.rotation.y = Math.PI;
      contentGroup.add(poleL.group);
      lanterns.push(poleL.anim);

      // 左側覆雪石燈籠
      const stoneL = createStoneLantern(mats, tex, {
        withLight: false,
        tileKey: key,
        isOn: lightsOn,
      });
      stoneL.group.position.set(-2.15, 0, 3.45);
      contentGroup.add(stoneL.group);
      lanterns.push(stoneL.anim);

      // 中庭青銅香爐（裊裊檀煙）
      const burner = createIncenseBurner(mats);
      burner.group.position.set(0, 0, 1.85);
      contentGroup.add(burner.group);
      pushLocalSmoke(burner.smokeLocalPos.clone().add(burner.group.position));

      // 右側矮白梅襯景
      const plum2 = createPlumTree(mats, { seed: 88, scale: 0.78, variant: 'white' });
      plum2.group.position.set(3.55, 0, 0.4);
      contentGroup.add(plum2.group);
      swayTargets.push(plum2.sway);

      waypoints.push(
        { localPos: new THREE.Vector3(0, 0, 3.35), activity: 'idle' },
        { localPos: new THREE.Vector3(-1.85, 0, 2.45), activity: 'plum' },
        { localPos: new THREE.Vector3(1.45, 0, 2.95), activity: 'lantern' },
        { localPos: new THREE.Vector3(-1.35, 0, 1.35), activity: 'eaves' },
        { localPos: new THREE.Vector3(1.55, 0, 1.45), activity: 'eaves' }
      );
      break;
    }

    case 'blank_snow': {
      addBaseSlab(contentGroup, mats, key, 'snow');
      // 幾塊淡淡露出積雪的青石踏步與一處小雪丘
      for (let i = 0; i < 4; i++) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.7), mats.brickSnow);
        st.position.set((i % 2 === 0 ? -0.4 : 0.4), 0.025, -2.4 + i * 1.6);
        st.receiveShadow = true;
        st.userData = { kind: 'ground', tileKey: key };
        contentGroup.add(st);
      }
      const stoneL = createStoneLantern(mats, tex, { tileKey: key, isOn: lightsOn });
      stoneL.group.position.set(2.8, 0, -2.6);
      contentGroup.add(stoneL.group);
      lanterns.push(stoneL.anim);

      waypoints.push(
        { localPos: new THREE.Vector3(0, 0, 0), activity: 'stroll' },
        { localPos: new THREE.Vector3(-1.8, 0, 1.5), activity: 'idle' }
      );
      break;
    }

    case 'courtyard_path': {
      addBaseSlab(contentGroup, mats, key, 'snow');
      // 縱向青磚宮道 + 漢白玉路緣
      const road = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, TILE_SIZE - 0.04), mats.brickSnow);
      road.position.y = 0.025;
      road.receiveShadow = true;
      road.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(road);

      for (const dir of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, TILE_SIZE - 0.04), mats.marble);
        curb.position.set(dir * 1.72, 0.05, 0);
        curb.receiveShadow = true;
        contentGroup.add(curb);
      }

      // 單側故宮紅牆矮垣（留出視覺透氣感）
      const wall = createPalaceWall(mats, TILE_SIZE - 0.2, 1.65);
      wall.rotation.y = Math.PI / 2;
      wall.position.set(-3.95, 0, 0);
      contentGroup.add(wall);

      // 兩盞立柱宮燈
      const l1 = createPoleLantern(mats, tex, {
        withLight: true,
        tileKey: key,
        isOn: lightsOn,
        phase: seedBase * 0.1,
      });
      l1.group.position.set(-2.35, 0, -2.4);
      contentGroup.add(l1.group);
      lanterns.push(l1.anim);

      const l2 = createPoleLantern(mats, tex, {
        withLight: false,
        tileKey: key,
        isOn: lightsOn,
        phase: seedBase * 0.2 + 1.5,
      });
      l2.group.position.set(2.35, 0, 2.4);
      l2.group.rotation.y = Math.PI;
      contentGroup.add(l2.group);
      lanterns.push(l2.anim);

      const smallPlum = createPlumTree(mats, { seed: seedBase + 3, scale: 0.75, variant: 'crimson' });
      smallPlum.group.position.set(3.2, 0, -2.5);
      contentGroup.add(smallPlum.group);
      swayTargets.push(smallPlum.sway);

      waypoints.push(
        { localPos: new THREE.Vector3(0, 0, -2.2), activity: 'lantern' },
        { localPos: new THREE.Vector3(0, 0, 2.2), activity: 'stroll' }
      );
      break;
    }

    case 'plum_garden': {
      addBaseSlab(contentGroup, mats, key, 'snow');
      // 曲折青石汀步
      const steps: Array<[number, number]> = [
        [0, -3.6],
        [-0.7, -2.1],
        [-0.2, -0.6],
        [0.8, 0.9],
        [0.4, 2.4],
        [0, 3.7],
      ];
      for (const [sx, sz] of steps) {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 0.07, 7), mats.marble);
        s.position.set(sx, 0.03, sz);
        s.receiveShadow = true;
        s.userData = { kind: 'ground', tileKey: key };
        contentGroup.add(s);
      }

      const trees: Array<[number, number, number, 'crimson' | 'white']> = [
        [-2.7, -2.1, 1.15, 'crimson'],
        [2.6, -1.6, 1.0, 'white'],
        [-2.4, 2.3, 0.95, 'white'],
        [2.9, 2.1, 1.12, 'crimson'],
      ];
      trees.forEach(([tx, tz, sc, v], idx) => {
        const p = createPlumTree(mats, { seed: seedBase + idx * 11, scale: sc, variant: v });
        p.group.position.set(tx, 0, tz);
        contentGroup.add(p.group);
        swayTargets.push(p.sway);
      });

      const rock = createTaihuRock(mats, { seed: seedBase + 5, scale: 1.05 });
      rock.position.set(-2.9, 0, 0.25);
      contentGroup.add(rock);

      const sl = createStoneLantern(mats, tex, { withLight: true, tileKey: key, isOn: lightsOn });
      sl.group.position.set(1.9, 0, 0.2);
      contentGroup.add(sl.group);
      lanterns.push(sl.anim);

      waypoints.push(
        { localPos: new THREE.Vector3(-0.2, 0, -0.6), activity: 'plum' },
        { localPos: new THREE.Vector3(0.8, 0, 0.9), activity: 'plum' }
      );
      break;
    }

    case 'bamboo_grove': {
      addBaseSlab(contentGroup, mats, key, 'snow');
      const path = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.05, TILE_SIZE - 0.8), mats.brickSnow);
      path.position.y = 0.02;
      path.receiveShadow = true;
      path.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(path);

      const spots: Array<[number, number, number]> = [
        [-2.8, -2.5, 7],
        [-2.9, 1.8, 6],
        [2.9, -2.2, 6],
        [2.7, 2.4, 7],
      ];
      spots.forEach(([bx, bz, c], idx) => {
        const b = createBambooCluster(mats, { seed: seedBase + idx * 9, count: c });
        b.group.position.set(bx, 0, bz);
        contentGroup.add(b.group);
        swayTargets.push(b.sway);
      });

      // 覆霜古井
      const well = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.58, 10, 1, false), mats.marble);
      rim.position.y = 0.29;
      rim.castShadow = true;
      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.48, 0.6, 10),
        new THREE.MeshBasicMaterial({ color: '#0b1924' })
      );
      hole.position.y = 0.3;
      const wellSnow = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 5, 10), mats.snowRoof);
      wellSnow.rotation.x = Math.PI / 2;
      wellSnow.position.y = 0.59;
      well.add(rim, hole, wellSnow);
      well.position.set(2.3, 0, 0.15);
      contentGroup.add(well);

      const sl = createStoneLantern(mats, tex, { withLight: true, tileKey: key, isOn: lightsOn });
      sl.group.position.set(-1.6, 0, 0.1);
      contentGroup.add(sl.group);
      lanterns.push(sl.anim);

      waypoints.push(
        { localPos: new THREE.Vector3(0, 0, 0.2), activity: 'idle' },
        { localPos: new THREE.Vector3(0.4, 0, -2.1), activity: 'stroll' }
      );
      break;
    }

    case 'pine_rockery': {
      addBaseSlab(contentGroup, mats, key, 'snow');
      const p1 = createSnowPine(mats, { seed: seedBase + 1, scale: 1.18 });
      p1.group.position.set(-2.2, 0, -1.8);
      const p2 = createSnowPine(mats, { seed: seedBase + 2, scale: 0.92 });
      p2.group.position.set(2.5, 0, -1.2);
      const p3 = createSnowPine(mats, { seed: seedBase + 3, scale: 0.85 });
      p3.group.position.set(2.2, 0, 2.5);
      contentGroup.add(p1.group, p2.group, p3.group);
      swayTargets.push(p1.sway, p2.sway, p3.sway);

      const r1 = createTaihuRock(mats, { seed: seedBase + 8, scale: 1.55 });
      r1.position.set(0.2, 0, -0.4);
      const r2 = createTaihuRock(mats, { seed: seedBase + 12, scale: 0.95 });
      r2.position.set(-1.8, 0, 1.9);
      contentGroup.add(r1, r2);

      const sl = createStoneLantern(mats, tex, { withLight: true, tileKey: key, isOn: lightsOn });
      sl.group.position.set(-0.2, 0, 2.35);
      contentGroup.add(sl.group);
      lanterns.push(sl.anim);

      waypoints.push(
        { localPos: new THREE.Vector3(-0.9, 0, 3.1), activity: 'idle' },
        { localPos: new THREE.Vector3(1.2, 0, 1.5), activity: 'stroll' }
      );
      break;
    }

    case 'corridor': {
      addBaseSlab(contentGroup, mats, key, 'snow');
      const len = TILE_SIZE - 0.04;
      const w = 2.6;
      const platH = 0.28;
      const colH = 2.15;

      const floor = new THREE.Mesh(new THREE.BoxGeometry(len, platH, w), mats.brickSnow);
      floor.position.y = platH * 0.5;
      floor.receiveShadow = true;
      floor.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(floor);

      const baseRim = new THREE.Mesh(new THREE.BoxGeometry(len, platH, w + 0.3), mats.marble);
      baseRim.position.y = platH * 0.42;
      contentGroup.add(baseRim);

      // 兩側四對朱柱與美人靠
      const xs = [-4.2, -1.4, 1.4, 4.2];
      for (const cx of xs) {
        for (const dir of [-1, 1]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, colH, 8), mats.woodPillar);
          col.position.set(cx, platH + colH * 0.5, dir * (w * 0.42));
          col.castShadow = true;
          contentGroup.add(col);
        }
      }
      // 彩畫橫枋
      for (const dir of [-1, 1]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(len, 0.26, 0.18), mats.eavePainting);
        beam.position.set(0, platH + colH - 0.12, dir * (w * 0.42));
        contentGroup.add(beam);

        // 矮欄（美人靠）
        const seat = new THREE.Mesh(new THREE.BoxGeometry(len - 0.4, 0.08, 0.24), mats.woodPillar);
        seat.position.set(0, platH + 0.36, dir * (w * 0.44));
        contentGroup.add(seat);
      }

      // 翡翠綠琉璃長廊雪頂
      const roof = createCurvedImperialRoof(mats, {
        width: len + 0.3,
        depth: w + 1.35,
        ridgeWidth: len - 0.6,
        height: 1.05,
        flare: 0.18,
        tileType: 'green',
        snowCap: true,
        icicles: true,
      });
      roof.position.y = platH + colH + 0.02;
      contentGroup.add(roof);

      // 廊下三盞暖燈
      [-2.8, 0, 2.8].forEach((lx, i) => {
        const lan = createPalaceLantern(mats, tex, {
          scale: 0.82,
          withLight: i === 1,
          lightIntensity: 4.0,
          lightDistance: 9.5,
          tileKey: key,
          isOn: lightsOn,
          phase: i * 1.4,
        });
        lan.group.position.set(lx, platH + colH - 0.1, 0);
        contentGroup.add(lan.group);
        lanterns.push(lan.anim);
      });

      // 廊外點綴小梅與翠竹
      const plum = createPlumTree(mats, { seed: seedBase + 19, scale: 0.82, variant: 'crimson' });
      plum.group.position.set(-2.5, 0, 3.0);
      contentGroup.add(plum.group);
      swayTargets.push(plum.sway);

      const bam = createBambooCluster(mats, { seed: seedBase + 23, count: 5 });
      bam.group.position.set(2.4, 0, -3.0);
      contentGroup.add(bam.group);
      swayTargets.push(bam.sway);

      waypoints.push(
        { localPos: new THREE.Vector3(-2.4, platH, 0), activity: 'eaves' },
        { localPos: new THREE.Vector3(0, platH, 0), activity: 'lantern' },
        { localPos: new THREE.Vector3(2.4, platH, 0), activity: 'eaves' }
      );
      break;
    }

    case 'hex_pavilion': {
      addBaseSlab(contentGroup, mats, key, 'snow');

      // 四向小雪徑連通
      for (const rot of [0, Math.PI / 2]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, TILE_SIZE - 0.2), mats.brickSnow);
        p.rotation.y = rot;
        p.position.y = 0.02;
        p.receiveShadow = true;
        p.userData = { kind: 'ground', tileKey: key };
        contentGroup.add(p);
      }

      // 漢白玉六角圓台
      const platH = 0.42;
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.05, platH, 6), mats.marble);
      plat.position.y = platH * 0.5;
      plat.castShadow = true;
      plat.receiveShadow = true;
      contentGroup.add(plat);

      const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, 0.05, 6), mats.brickSnow);
      floor.position.y = platH + 0.01;
      floor.receiveShadow = true;
      contentGroup.add(floor);

      // 六根朱柱
      const colH = 2.3;
      const colR = 2.15;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, colH, 8), mats.woodPillar);
        col.position.set(Math.cos(a) * colR, platH + colH * 0.5, Math.sin(a) * colR);
        col.castShadow = true;
        contentGroup.add(col);
      }

      // 雙層攢尖飛簷屋頂（重簷六角亭！）
      const lowerRoof = createPolygonRoof(mats, 6, 3.25, 1.0, 0.34, 'yellow', false);
      lowerRoof.position.y = platH + colH - 0.02;
      contentGroup.add(lowerRoof);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.58, 6), mats.eavePainting);
      neck.position.y = platH + colH + 0.85;
      contentGroup.add(neck);

      const upperRoof = createPolygonRoof(mats, 6, 2.35, 1.55, 0.32, 'yellow', true);
      upperRoof.position.y = platH + colH + 1.05;
      contentGroup.add(upperRoof);

      // 亭中石桌暖茶＋中央懸掛大宮燈
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.56, 0.1, 8), mats.marble);
      table.position.y = platH + 0.62;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.58, 8), mats.marble);
      leg.position.y = platH + 0.3;
      contentGroup.add(table, leg);

      const centerLan = createPalaceLantern(mats, tex, {
        scale: 1.05,
        withLight: true,
        lightIntensity: 5.2,
        lightDistance: 11.5,
        tileKey: key,
        isOn: lightsOn,
        phase: seedBase,
      });
      centerLan.group.position.set(0, platH + colH - 0.06, 0);
      contentGroup.add(centerLan.group);
      lanterns.push(centerLan.anim);

      // 角落紅梅襯托
      const plum = createPlumTree(mats, { seed: seedBase + 7, scale: 0.88, variant: 'crimson' });
      plum.group.position.set(-3.3, 0, -3.1);
      contentGroup.add(plum.group);
      swayTargets.push(plum.sway);

      waypoints.push(
        { localPos: new THREE.Vector3(0, 0, 3.55), activity: 'eaves' },
        { localPos: new THREE.Vector3(3.5, 0, 0), activity: 'idle' }
      );
      break;
    }

    case 'lotus_pond': {
      addBaseSlab(contentGroup, mats, key, 'pond');

      // 池底深翠石底
      const pondBottom = new THREE.Mesh(
        new THREE.BoxGeometry(TILE_SIZE - 0.1, 0.12, TILE_SIZE - 0.1),
        new THREE.MeshStandardMaterial({ color: '#0a2028', roughness: 0.95 })
      );
      pondBottom.position.y = -0.45;
      pondBottom.receiveShadow = true;
      contentGroup.add(pondBottom);

      // 四周漢白玉池岸與雪邊
      const bankW = 1.05;
      const sides: Array<[number, number, number, number]> = [
        [0, -(TILE_SIZE - bankW) * 0.5, TILE_SIZE, bankW],
        [0, (TILE_SIZE - bankW) * 0.5, TILE_SIZE, bankW],
        [-(TILE_SIZE - bankW) * 0.5, 0, bankW, TILE_SIZE - bankW * 2],
        [(TILE_SIZE - bankW) * 0.5, 0, bankW, TILE_SIZE - bankW * 2],
      ];
      for (const [bx, bz, bw, bd] of sides) {
        const bank = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.55, bd), mats.marble);
        bank.position.set(bx, -0.2, bz);
        bank.receiveShadow = true;
        bank.userData = { kind: 'ground', tileKey: key };
        contentGroup.add(bank);

        const sn = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.92, 0.06, bd * 0.92), mats.snow);
        sn.position.set(bx, 0.1, bz);
        sn.receiveShadow = true;
        contentGroup.add(sn);
      }

      // 自訂 GLSL 半結冰翡翠水面
      const waterMat = createWaterMaterial();
      waterMats.push(waterMat);
      const waterPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(TILE_SIZE - bankW * 1.85, TILE_SIZE - bankW * 1.85, 24, 24),
        waterMat
      );
      waterPlane.rotation.x = -Math.PI / 2;
      waterPlane.position.y = -0.06;
      contentGroup.add(waterPlane);

      // 漢白玉小拱橋（橫跨池面）
      const bridgeSegs = 9;
      for (let i = 0; i < bridgeSegs; i++) {
        const t = i / (bridgeSegs - 1) - 0.5;
        const bx = t * (TILE_SIZE - 1.2);
        const by = Math.cos(t * Math.PI) * 0.55 + 0.08;
        const slope = -Math.sin(t * Math.PI) * 0.22;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 1.85), mats.marble);
        deck.position.set(bx, by, 0);
        deck.rotation.z = slope;
        deck.castShadow = true;
        deck.receiveShadow = true;
        deck.userData = { kind: 'ground', tileKey: key };
        contentGroup.add(deck);

        for (const dir of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.12), mats.marble);
          post.position.set(bx, by + 0.28, dir * 0.85);
          contentGroup.add(post);
        }
      }

      // 4 尾緩游錦鯉
      const koiColors = ['#f05a28', '#ff9b38', '#f5e8dc', '#e04228'];
      koiColors.forEach((col, i) => {
        const koi = createKoiFish(col);
        contentGroup.add(koi);
        koiList.push({
          mesh: koi,
          center: new THREE.Vector3(i % 2 === 0 ? -1.4 : 1.5, -0.22, i < 2 ? -2.1 : 2.1),
          radiusX: 1.15 + (i % 2) * 0.4,
          radiusZ: 0.85 + (i % 3) * 0.2,
          speed: 0.45 + i * 0.08,
          phase: i * 1.7,
        });
      });

      // 兩角覆雪假山與暖燈（與水面 Shader 倒影位置呼應）
      const l1 = createPoleLantern(mats, tex, {
        withLight: true,
        height: 2.15,
        tileKey: key,
        isOn: lightsOn,
        phase: 0.7,
      });
      l1.group.position.set(-3.4, 0.08, -3.2);
      l1.group.rotation.y = -Math.PI / 4;
      contentGroup.add(l1.group);
      lanterns.push(l1.anim);

      const l2 = createStoneLantern(mats, tex, { withLight: false, tileKey: key, isOn: lightsOn });
      l2.group.position.set(3.4, 0.08, 3.2);
      contentGroup.add(l2.group);
      lanterns.push(l2.anim);

      const rock = createTaihuRock(mats, { seed: seedBase + 15, scale: 0.9 });
      rock.position.set(3.4, 0.08, -3.3);
      contentGroup.add(rock);

      waypoints.push(
        { localPos: new THREE.Vector3(0, 0.68, 0), activity: 'pond' },
        { localPos: new THREE.Vector3(-3.8, 0.14, 0), activity: 'pond' },
        { localPos: new THREE.Vector3(3.8, 0.14, 0), activity: 'pond' }
      );
      break;
    }

    case 'lantern_plaza': {
      addBaseSlab(contentGroup, mats, key, 'brick');
      // 中央漢白玉八卦／方庭紋台
      const dais = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 5.6), mats.marble);
      dais.position.y = 0.08;
      dais.receiveShadow = true;
      dais.userData = { kind: 'ground', tileKey: key };
      contentGroup.add(dais);

      const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.06, 8), mats.brickSnow);
      inner.position.y = 0.19;
      contentGroup.add(inner);

      // 中央香爐
      const burner = createIncenseBurner(mats);
      burner.group.scale.setScalar(1.22);
      burner.group.position.set(0, 0.2, 0);
      contentGroup.add(burner.group);
      pushLocalSmoke(burner.smokeLocalPos.clone().multiplyScalar(1.22).add(burner.group.position));

      // 四隅高柱宮燈
      const corners: Array<[number, number, number]> = [
        [-2.75, -2.75, -Math.PI / 4],
        [2.75, -2.75, (-3 * Math.PI) / 4],
        [-2.75, 2.75, Math.PI / 4],
        [2.75, 2.75, (3 * Math.PI) / 4],
      ];
      corners.forEach(([cx, cz, ry], idx) => {
        const pl = createPoleLantern(mats, tex, {
          withLight: idx === 0 || idx === 3,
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
        { localPos: new THREE.Vector3(-1.4, 0.16, 1.5), activity: 'lantern' },
        { localPos: new THREE.Vector3(1.5, 0.16, -1.4), activity: 'lantern' }
      );
      break;
    }

    case 'side_hall': {
      addBaseSlab(contentGroup, mats, key, 'brick');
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
      hall.group.position.set(0, 0, -1.35);
      contentGroup.add(hall.group);
      lanterns.push(...hall.lanterns);
      windowMats.push(...hall.windowMats);

      const backWall = createPalaceWall(mats, TILE_SIZE - 0.2, 1.9);
      backWall.position.set(0, 0, -4.5);
      contentGroup.add(backWall);

      const burner = createIncenseBurner(mats);
      burner.group.position.set(-1.7, 0, 2.5);
      contentGroup.add(burner.group);
      pushLocalSmoke(burner.smokeLocalPos.clone().add(burner.group.position));

      const pine = createSnowPine(mats, { seed: seedBase + 31, scale: 0.85 });
      pine.group.position.set(3.2, 0, 2.3);
      contentGroup.add(pine.group);
      swayTargets.push(pine.sway);

      waypoints.push(
        { localPos: new THREE.Vector3(0, 0, 2.6), activity: 'eaves' },
        { localPos: new THREE.Vector3(1.4, 0, 3.2), activity: 'idle' }
      );
      break;
    }

    case 'bell_tower': {
      addBaseSlab(contentGroup, mats, key, 'brick');

      // 高台紅牆城墩（微縮角樓／鐘樓感）
      const baseH = 2.05;
      const bastion = new THREE.Mesh(new THREE.BoxGeometry(5.6, baseH, 5.6), mats.redWall);
      bastion.position.y = baseH * 0.5;
      bastion.castShadow = true;
      bastion.receiveShadow = true;
      contentGroup.add(bastion);

      const bastionRim = new THREE.Mesh(new THREE.BoxGeometry(5.95, 0.24, 5.95), mats.marble);
      bastionRim.position.y = baseH + 0.08;
      bastionRim.receiveShadow = true;
      contentGroup.add(bastionRim);

      // 城墩四周漢白玉欄杆
      for (let i = 0; i < 4; i++) {
        const r = createMarbleRailing(mats, 5.4, 4);
        const a = (i * Math.PI) / 2;
        r.rotation.y = a;
        r.position.set(Math.sin(a) * 2.72, baseH + 0.2, Math.cos(a) * 2.72);
        contentGroup.add(r);
      }

      // 拱形券門裝飾
      const arch = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 1.35, 0.25),
        new THREE.MeshStandardMaterial({ color: '#1b1112', roughness: 0.9 })
      );
      arch.position.set(0, 0.68, 2.76);
      contentGroup.add(arch);

      // 二層鐘亭朱柱（開放四面，露出中央古銅鐘）
      const levelY = baseH + 0.2;
      const colH = 2.15;
      for (const dx of [-1.65, 1.65]) {
        for (const dz of [-1.65, 1.65]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, colH, 8), mats.woodPillar);
          col.position.set(dx, levelY + colH * 0.5, dz);
          col.castShadow = true;
          contentGroup.add(col);
        }
      }

      // 懸掛古銅鐘（可點擊敲響！）
      const bell = createHangingBell(mats);
      bell.group.position.set(0, levelY + colH - 0.15, 0);
      contentGroup.add(bell.group);
      bellPivot = bell.bellPivot;

      // 重簷四角攢尖琉璃頂
      const r1 = createPolygonRoof(mats, 4, 3.65, 1.1, 0.42, 'yellow', false);
      r1.rotation.y = Math.PI / 4;
      r1.position.y = levelY + colH - 0.04;
      contentGroup.add(r1);

      const neck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 2.3), mats.eavePainting);
      neck.position.y = levelY + colH + 0.9;
      contentGroup.add(neck);

      const r2 = createPolygonRoof(mats, 4, 2.85, 1.85, 0.38, 'yellow', true);
      r2.rotation.y = Math.PI / 4;
      r2.position.y = levelY + colH + 1.18;
      contentGroup.add(r2);

      // 鐘亭四角暖光宮燈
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
          lightDistance: 12,
          tileKey: key,
          isOn: lightsOn,
          phase: i * 1.1,
        });
        lan.group.position.set(lx, levelY + colH - 0.1, lz);
        contentGroup.add(lan.group);
        lanterns.push(lan.anim);
      });

      // 樓前雙松
      for (const dir of [-1, 1]) {
        const p = createSnowPine(mats, { seed: seedBase + dir * 4, scale: 0.78 });
        p.group.position.set(dir * 3.55, 0, 3.45);
        contentGroup.add(p.group);
        swayTargets.push(p.sway);
      }

      waypoints.push(
        { localPos: new THREE.Vector3(0, 0, 3.75), activity: 'bell' },
        { localPos: new THREE.Vector3(-3.6, 0, 0.5), activity: 'idle' }
      );
      break;
    }
  }

  // 把局部 waypoint 轉回旋轉後的世界座標
  const rotatedWaypoints = waypoints.map((wp) => ({
    activity: wp.activity,
    localPos: wp.localPos
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), (rotation * Math.PI) / 2)
      .add(group.position),
  }));

  if (animateReveal) {
    contentGroup.position.y = -2.4;
    contentGroup.scale.set(0.92, 0.92, 0.92);
  }

  return {
    key,
    record,
    group,
    contentGroup,
    lanterns,
    windowMats,
    swayTargets,
    waterMats,
    koiList,
    smokeAnchors,
    bellPivot,
    waypoints: rotatedWaypoints,
    revealProgress: animateReveal ? 0 : 1,
    dispose: () => {
      for (const wm of waterMats) wm.dispose();
      for (const m of windowMats) m.dispose();
      for (const l of lanterns) {
        if (l.glowSprite) l.glowSprite.material.dispose();
        if (!windowMats.includes(l.bodyMat)) l.bodyMat.dispose();
      }
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
    },
  };
}
