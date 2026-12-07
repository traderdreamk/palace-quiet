import * as THREE from 'three';
import { CAT_PROFILES } from '../../data/companions';
import type { TileWaypoint } from './tileFactory';

interface CatInstance {
  id: string;
  name: string;
  unlockAt: number;
  petLines: string[];
  group: THREE.Group;
  bodyPivot: THREE.Group;
  tailPivot: THREE.Group;
  headGroup: THREE.Group;
  state: 'walk' | 'sit' | 'nap';
  timer: number;
  target: THREE.Vector3;
  walkPhase: number;
  hopTimer: number;
}

function buildCatMesh(profile: (typeof CAT_PROFILES)[number]): {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  tailPivot: THREE.Group;
  headGroup: THREE.Group;
} {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const furMat = new THREE.MeshStandardMaterial({ color: profile.furColor, roughness: 0.88 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: profile.bellyColor, roughness: 0.92 });
  const earInnerMat = new THREE.MeshBasicMaterial({ color: '#f2a2a8' });
  const eyeMat = new THREE.MeshBasicMaterial({ color: profile.id === 'moyu' ? '#f5cb52' : '#1b1615' });
  const collarMat = new THREE.MeshStandardMaterial({ color: profile.collarColor, roughness: 0.55 });
  const bellMat = new THREE.MeshStandardMaterial({
    color: '#f2c75b',
    metalness: 0.8,
    roughness: 0.25,
  });

  // 軟陰影圓片
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.24, 10),
    new THREE.MeshBasicMaterial({ color: '#0a1220', transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  // 圓滾滾貓身
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 8), furMat);
  body.scale.set(0.88, 0.82, 1.32);
  body.position.set(0, 0.19, 0);
  body.castShadow = true;
  bodyPivot.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 6), bellyMat);
  chest.position.set(0, 0.19, 0.14);
  bodyPivot.add(chest);

  // 四隻小短爪
  for (const sx of [-0.08, 0.08]) {
    for (const sz of [-0.11, 0.11]) {
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 5), bellyMat);
      paw.position.set(sx, 0.06, sz);
      bodyPivot.add(paw);
    }
  }

  // 絲綢項圈＋小金鈴
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 5, 10), collarMat);
  collar.rotation.x = Math.PI * 0.42;
  collar.position.set(0, 0.27, 0.14);
  bodyPivot.add(collar);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), bellMat);
  bell.position.set(0, 0.24, 0.24);
  bodyPivot.add(bell);

  // 圓圓貓頭與尖耳
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.34, 0.19);
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), furMat);
  head.scale.set(1.06, 0.94, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  for (const dir of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 4), furMat);
    ear.position.set(dir * 0.085, 0.12, 0.01);
    ear.rotation.z = -dir * 0.26;
    headGroup.add(ear);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.055, 3), earInnerMat);
    inner.position.set(dir * 0.085, 0.115, 0.032);
    inner.rotation.z = -dir * 0.26;
    headGroup.add(inner);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 5), eyeMat);
    eye.position.set(dir * 0.052, 0.01, 0.13);
    headGroup.add(eye);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 5, 4), earInnerMat);
  nose.position.set(0, -0.02, 0.14);
  headGroup.add(nose);

  // 會搖晃的小尾巴
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.22, -0.2);
  bodyPivot.add(tailPivot);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.14, -0.14),
    new THREE.Vector3(0, 0.3, -0.1),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 6, 0.032, 5, false), furMat);
  tailPivot.add(tail);

  // 隱形放大點擊球（方便在 4K 全景也能輕鬆撸貓！）
  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 6, 6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.set(0, 0.25, 0.04);
  hit.userData = { kind: 'cat', catId: profile.id };
  group.add(hit);

  group.scale.setScalar(1.22);
  return { group, bodyPivot, tailPivot, headGroup };
}

export class PalaceCatManager {
  public readonly group = new THREE.Group();
  private readonly cats: CatInstance[] = [];
  private enabled = true;
  private unlockedTileCount = 1;

  constructor() {
    CAT_PROFILES.forEach((profile, idx) => {
      const built = buildCatMesh(profile);
      built.group.position.set(idx === 0 ? -1.1 : idx === 1 ? 2.1 : -2.2, 0, idx === 0 ? 2.2 : idx === 1 ? 1.7 : -1.5);
      this.group.add(built.group);
      this.cats.push({
        id: profile.id,
        name: profile.name,
        unlockAt: profile.unlockAt,
        petLines: profile.petLines,
        ...built,
        state: idx === 0 ? 'sit' : 'nap',
        timer: 3.5 + idx * 4,
        target: built.group.position.clone(),
        walkPhase: idx * 2.1,
        hopTimer: 0,
      });
    });
    this.syncVisibility();
  }

  public setConfig(enabled: boolean, unlockedTileCount: number): void {
    this.enabled = enabled;
    this.unlockedTileCount = unlockedTileCount;
    this.syncVisibility();
  }

  private syncVisibility(): void {
    this.cats.forEach((cat, idx) => {
      // 橘圓常駐陪伴；闢滿 6 境後迎來第二隻白貓「雪團」
      cat.group.visible = this.enabled && this.unlockedTileCount >= cat.unlockAt;
      void idx;
    });
  }

  public petCat(catId: string): { name: string; line: string; pos: THREE.Vector3 } | null {
    const cat = this.cats.find((c) => c.id === catId && c.group.visible);
    if (!cat) return null;
    cat.hopTimer = 0.85;
    cat.state = 'sit';
    cat.timer = 5.5;
    const line = cat.petLines[Math.floor(Math.random() * cat.petLines.length)];
    return { name: cat.name, line, pos: cat.group.position.clone() };
  }

  public update(dt: number, elapsed: number, waypoints: TileWaypoint[], maidPos: THREE.Vector3): void {
    for (let i = 0; i < this.cats.length; i++) {
      const cat = this.cats[i];
      if (!cat.group.visible) continue;

      if (cat.hopTimer > 0) {
        cat.hopTimer = Math.max(0, cat.hopTimer - dt);
        const k = 1 - cat.hopTimer / 0.85;
        cat.bodyPivot.position.y = Math.sin(k * Math.PI) * 0.34;
        cat.bodyPivot.rotation.y = k * Math.PI * 2;
        cat.tailPivot.rotation.z = Math.sin(elapsed * 18) * 0.42;
        continue;
      } else {
        cat.bodyPivot.rotation.y = 0;
      }

      if (cat.state === 'walk') {
        const dx = cat.target.x - cat.group.position.x;
        const dz = cat.target.z - cat.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.16) {
          cat.state = Math.random() > 0.45 ? 'nap' : 'sit';
          cat.timer = 6 + Math.random() * 10;
        } else {
          const speed = 1.15;
          const step = Math.min(dist, speed * dt);
          cat.group.position.x += (dx / dist) * step;
          cat.group.position.z += (dz / dist) * step;
          cat.group.position.y = THREE.MathUtils.lerp(cat.group.position.y, cat.target.y, Math.min(1, dt * 5));

          const yaw = Math.atan2(dx, dz);
          let diff = yaw - cat.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          cat.group.rotation.y += diff * Math.min(1, dt * 6);

          cat.walkPhase += dt * 11;
          cat.bodyPivot.position.y = Math.abs(Math.sin(cat.walkPhase)) * 0.045;
          cat.bodyPivot.scale.y = 1;
          cat.tailPivot.rotation.z = Math.sin(elapsed * 5 + i) * 0.25;
        }
      } else if (cat.state === 'nap') {
        // 蜷成毛球打盹（柔和呼吸）
        cat.bodyPivot.position.y = -0.05;
        cat.bodyPivot.scale.y = 0.78 + Math.sin(elapsed * 1.8 + i) * 0.03;
        cat.headGroup.rotation.x = 0.32;
        cat.headGroup.rotation.y = 0.38;
        cat.tailPivot.rotation.z = Math.sin(elapsed * 1.2 + i) * 0.08;
        cat.timer -= dt;
      } else {
        // 坐著張望
        cat.bodyPivot.position.y = 0;
        cat.bodyPivot.scale.y = 1 + Math.sin(elapsed * 2.1 + i) * 0.02;
        cat.headGroup.rotation.x = 0;
        cat.headGroup.rotation.y = Math.sin(elapsed * 0.9 + i * 2) * 0.32;
        cat.tailPivot.rotation.z = Math.sin(elapsed * 3.1 + i) * 0.22;
        cat.timer -= dt;
      }

      if (cat.state !== 'walk' && cat.timer <= 0) {
        cat.state = 'walk';
        cat.headGroup.rotation.x = 0;
        // 橘圓常喜歡湊去小宮女附近踩雪
        if (i === 0 && Math.random() > 0.45) {
          const a = Math.random() * Math.PI * 2;
          cat.target.set(maidPos.x + Math.cos(a) * 1.15, maidPos.y, maidPos.z + Math.sin(a) * 1.15);
        } else if (waypoints.length > 0) {
          const wp = waypoints[Math.floor(Math.random() * waypoints.length)];
          cat.target.set(
            wp.localPos.x + (Math.random() - 0.5) * 1.1,
            wp.localPos.y,
            wp.localPos.z + (Math.random() - 0.5) * 1.1
          );
        }
      }
    }
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
