import * as THREE from 'three';
import type { Season } from '../../types/palace';
import { SEASON_PALETTES } from '../lighting';
import type { MaterialLibrary } from './architecture';

export interface SwayTarget {
  object: THREE.Object3D;
  phase: number;
  amount: number;
}

export interface AnimatedKoi {
  mesh: THREE.Group;
  center: THREE.Vector3;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
}

function makeRng(seed: number): () => number {
  let s = Math.abs(Math.floor(seed * 9973)) % 2147483647;
  if (s <= 0) s = 12345;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** 虬枝冬梅（紅梅／白梅，枝頭覆雪與細碎花苞） */
export function createPlumTree(
  mats: MaterialLibrary,
  options: { seed?: number; scale?: number; variant?: 'crimson' | 'white'; season?: Season } = {}
): { group: THREE.Group; sway: SwayTarget } {
  const { seed = 1, scale = 1, variant = 'crimson', season = 'winter' } = options;
  const rnd = makeRng(seed);
  const group = new THREE.Group();
  const pivot = new THREE.Group();
  group.add(pivot);

  const barkMat = new THREE.MeshStandardMaterial({
    color: '#2c2220',
    roughness: 0.92,
    metalness: 0.02,
  });

  const sp = SEASON_PALETTES[season];
  const blossomPalette = variant === 'white' ? sp.treeSecondary : sp.treePrimary;
  const blossomMats = blossomPalette.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        emissive: new THREE.Color(c),
        emissiveIntensity: season === 'summer' ? 0.12 : 0.2,
        roughness: 0.68,
      })
  );

  // 彎曲主幹
  const trunkPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3((rnd() - 0.5) * 0.28, 0.72, (rnd() - 0.5) * 0.22),
    new THREE.Vector3((rnd() - 0.5) * 0.55 + 0.18, 1.48, (rnd() - 0.5) * 0.35),
    new THREE.Vector3((rnd() - 0.5) * 0.4 + 0.08, 2.25, (rnd() - 0.5) * 0.35),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 10, 0.115, 6, false), barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  pivot.add(trunk);

  // 5 條蒼勁主枝 + 枝頭花簇與雪團
  const branchCount = 5;
  for (let i = 0; i < branchCount; i++) {
    const startT = 0.48 + (i / branchCount) * 0.48;
    const origin = trunkCurve.getPoint(startT);
    const angle = (i / branchCount) * Math.PI * 2 + rnd() * 0.8;
    const reach = 0.85 + rnd() * 0.75;
    const rise = 0.45 + rnd() * 0.75;

    const mid = origin
      .clone()
      .add(new THREE.Vector3(Math.cos(angle) * reach * 0.55, rise * 0.65, Math.sin(angle) * reach * 0.55));
    const tip = origin
      .clone()
      .add(new THREE.Vector3(Math.cos(angle) * reach, rise, Math.sin(angle) * reach));

    const bCurve = new THREE.QuadraticBezierCurve3(origin, mid, tip);
    const bMesh = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 7, 0.048, 5, false), barkMat);
    bMesh.castShadow = true;
    pivot.add(bMesh);

    // 細緻小梅花簇（低面數柔和花球）
    const flowerClusters = 12 + Math.floor(rnd() * 6);
    for (let f = 0; f < flowerClusters; f++) {
      const pt = bCurve.getPoint(0.28 + rnd() * 0.72);
      const offset = new THREE.Vector3(
        (rnd() - 0.5) * 0.48,
        (rnd() - 0.35) * 0.28,
        (rnd() - 0.5) * 0.48
      );
      const sizeBoost = season === 'summer' ? 1.9 : season === 'autumn' ? 1.55 : season === 'spring' ? 1.3 : 1.0;
      const rad = (0.045 + rnd() * 0.056) * sizeBoost;
      const mat = blossomMats[Math.floor(rnd() * blossomMats.length)];
      const bud = new THREE.Mesh(new THREE.SphereGeometry(rad, 5, 4), mat);
      bud.position.copy(pt).add(offset);
      pivot.add(bud);
    }

    // 枝背薄雪
    for (let s = 0; s < 3; s++) {
      const pt = bCurve.getPoint(0.35 + s * 0.28);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.11 + rnd() * 0.07, 6, 5), mats.snowRoof);
      puff.scale.set(1.3, 0.48, 1.0);
      puff.position.copy(pt).add(new THREE.Vector3(0, 0.08, 0));
      pivot.add(puff);
    }
  }

  // 樹根積雪堆
  const rootSnow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), mats.snow);
  rootSnow.scale.set(1.25, 0.32, 1.25);
  rootSnow.position.y = 0.04;
  group.add(rootSnow);

  group.scale.setScalar(scale);

  return {
    group,
    sway: {
      object: pivot,
      phase: rnd() * Math.PI * 2,
      amount: 0.018,
    },
  };
}

/** 覆雪古松（中式層疊松針雲片＋厚實雪冠） */
export function createSnowPine(
  mats: MaterialLibrary,
  options: { seed?: number; scale?: number; season?: Season } = {}
): { group: THREE.Group; sway: SwayTarget } {
  const { seed = 7, scale = 1, season = 'winter' } = options;
  const rnd = makeRng(seed);
  const group = new THREE.Group();
  const pivot = new THREE.Group();
  group.add(pivot);

  const barkMat = new THREE.MeshStandardMaterial({ color: '#3b2b23', roughness: 0.92 });
  const needleMat = new THREE.MeshStandardMaterial({
    color: SEASON_PALETTES[season].pineColor,
    emissive: new THREE.Color('#0c211a'),
    emissiveIntensity: 0.25,
    roughness: 0.84,
    metalness: 0.02,
  });

  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3((rnd() - 0.5) * 0.3, 1.0, (rnd() - 0.5) * 0.2),
    new THREE.Vector3((rnd() - 0.5) * 0.45, 2.2, (rnd() - 0.5) * 0.25),
    new THREE.Vector3(0, 3.15, 0),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.14, 7, false), barkMat);
  trunk.castShadow = true;
  pivot.add(trunk);

  const pads: Array<[number, number, number, number]> = [
    [0, 3.2, 0, 0.95],
    [-0.68, 2.55, 0.32, 0.88],
    [0.72, 2.35, -0.25, 0.92],
    [0.25, 1.85, 0.72, 0.8],
    [-0.58, 1.55, -0.58, 0.78],
  ];

  for (const [px, py, pz, r] of pads) {
    const foliage = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, 0.28, 7), needleMat);
    foliage.position.set(px, py, pz);
    foliage.rotation.y = rnd() * Math.PI;
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    pivot.add(foliage);

    const snowCap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.94, 0.16, 7), mats.snowRoof);
    snowCap.position.set(px, py + 0.17, pz);
    snowCap.rotation.y = foliage.rotation.y;
    snowCap.receiveShadow = true;
    pivot.add(snowCap);
  }

  group.scale.setScalar(scale);
  return {
    group,
    sway: { object: pivot, phase: rnd() * 6.28, amount: 0.012 },
  };
}

/** 棲雪翠竹叢 */
export function createBambooCluster(
  mats: MaterialLibrary,
  options: { seed?: number; count?: number } = {}
): { group: THREE.Group; sway: SwayTarget } {
  const { seed = 13, count = 6 } = options;
  const rnd = makeRng(seed);
  const group = new THREE.Group();
  const pivot = new THREE.Group();
  group.add(pivot);

  const stalkMat = new THREE.MeshStandardMaterial({ color: '#396850', roughness: 0.55 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2b5542', roughness: 0.75 });

  for (let i = 0; i < count; i++) {
    const h = 2.4 + rnd() * 1.5;
    const x = (rnd() - 0.5) * 1.1;
    const z = (rnd() - 0.5) * 1.1;
    const tiltX = (rnd() - 0.5) * 0.14;
    const tiltZ = (rnd() - 0.5) * 0.14;

    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, h, 6), stalkMat);
    stalk.position.set(x, h * 0.5, z);
    stalk.rotation.set(tiltX, 0, tiltZ);
    stalk.castShadow = true;
    pivot.add(stalk);

    // 竹節環
    for (let y = 0.5; y < h - 0.3; y += 0.52) {
      const node = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.012, 4, 6), stalkMat);
      node.rotation.x = Math.PI / 2;
      node.position.set(x + tiltZ * -y * 0.5, y, z + tiltX * y * 0.5);
      pivot.add(node);
    }

    // 頂部覆雪竹葉團
    for (let l = 0; l < 3; l++) {
      const ly = h * (0.62 + l * 0.16);
      const a = rnd() * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.14, 5), leafMat);
      leaf.scale.set(1.5, 0.8, 0.9);
      leaf.position.set(x + Math.cos(a) * 0.22, ly, z + Math.sin(a) * 0.22);
      leaf.rotation.y = a;
      pivot.add(leaf);

      if (l >= 1) {
        const sn = new THREE.Mesh(new THREE.SphereGeometry(0.16, 5, 4), mats.snowRoof);
        sn.scale.set(1.3, 0.35, 0.9);
        sn.position.copy(leaf.position).add(new THREE.Vector3(0, 0.06, 0));
        pivot.add(sn);
      }
    }
  }

  return {
    group,
    sway: { object: pivot, phase: rnd() * 6.28, amount: 0.032 },
  };
}

/** 覆雪太湖石假山 */
export function createTaihuRock(
  mats: MaterialLibrary,
  options: { seed?: number; scale?: number } = {}
): THREE.Group {
  const { seed = 21, scale = 1 } = options;
  const rnd = makeRng(seed);
  const group = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#5a6573',
    roughness: 0.86,
    metalness: 0.05,
    flatShading: true,
  });

  const pieces = 4;
  for (let i = 0; i < pieces; i++) {
    const r = (i === 0 ? 0.58 : 0.32 + rnd() * 0.26);
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), rockMat);
    mesh.scale.set(0.8 + rnd() * 0.5, 1.0 + rnd() * 0.9, 0.75 + rnd() * 0.45);
    const px = i === 0 ? 0 : (rnd() - 0.5) * 0.95;
    const py = i === 0 ? r * 0.75 : r * 0.55;
    const pz = i === 0 ? 0 : (rnd() - 0.5) * 0.75;
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rnd(), rnd(), rnd());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const snowCap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.78, 6, 5), mats.snowRoof);
    snowCap.scale.set(1.05, 0.32, 0.95);
    snowCap.position.set(px, py + r * mesh.scale.y * 0.62, pz);
    group.add(snowCap);
  }

  group.scale.setScalar(scale);
  return group;
}

/** 池中緩游錦鯉 */
export function createKoiFish(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.65,
    roughness: 0.28,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), bodyMat);
  body.scale.set(0.65, 0.55, 2.2);
  g.add(body);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 3), bodyMat);
  tail.rotation.x = Math.PI / 2;
  tail.position.z = -0.26;
  g.add(tail);
  return g;
}
