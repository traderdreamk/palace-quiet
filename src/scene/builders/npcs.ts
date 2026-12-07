import * as THREE from 'three';
import { COMPANION_DEFS, type CompanionDefinition } from '../../data/companions';
import type { CompanionId } from '../../types/palace';
import type { TextureLibrary } from '../textures';
import type { TileWaypoint } from './tileFactory';

interface CompanionActor {
  def: CompanionDefinition;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  target: THREE.Vector3;
  walking: boolean;
  waitTimer: number;
  walkPhase: number;
  bowTimer: number;
  glowSprite?: THREE.Sprite;
}

function buildCompanionMesh(def: CompanionDefinition, tex: TextureLibrary): {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  glowSprite?: THREE.Sprite;
} {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 12),
    new THREE.MeshBasicMaterial({ color: '#0a1220', transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const robeMat = new THREE.MeshStandardMaterial({ color: def.cloakColor, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: def.id === 'musician' ? '#6f8ea8' : def.id === 'guard' ? '#d4a94c' : '#8a6f52',
    roughness: 0.6,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f3d8c6', roughness: 0.74 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: def.id === 'gardener' ? '#cbd2d9' : '#1b1a20',
    roughness: 0.65,
  });

  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.27, 0.78, 12), robeMat);
  robe.position.y = 0.42;
  robe.castShadow = true;
  bodyPivot.add(robe);

  const shoulder = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.048, 6, 12), trimMat);
  shoulder.rotation.x = Math.PI / 2;
  shoulder.position.y = 0.84;
  bodyPivot.add(shoulder);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10), skinMat);
  head.position.y = 1.03;
  head.castShadow = true;
  bodyPivot.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.184, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.set(0, 1.04, -0.01);
  bodyPivot.add(hair);

  // 眼點
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b1615' });
  for (const d of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 5), eyeMat);
    e.position.set(d * 0.056, 1.02, 0.16);
    bodyPivot.add(e);
  }

  let glowSprite: THREE.Sprite | undefined;

  if (def.id === 'gardener') {
    // 竹笠＋小竹帚
    const hat = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: '#c9a66b', roughness: 0.85 })
    );
    hat.position.y = 1.22;
    hat.castShadow = true;
    const hatSnow = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: '#eef5fc', roughness: 0.9 })
    );
    hatSnow.position.y = 1.27;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.95, 5),
      new THREE.MeshStandardMaterial({ color: '#694d32', roughness: 0.8 })
    );
    pole.position.set(0.24, 0.52, 0.06);
    pole.rotation.z = -0.18;
    const brush = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: '#b59255', roughness: 0.95 })
    );
    brush.position.set(0.16, 0.12, 0.06);
    bodyPivot.add(hat, hatSnow, pole, brush);
  } else if (def.id === 'musician') {
    // 髮髻＋懷抱古琴
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), hairMat);
    bun.position.set(0, 1.22, -0.02);
    const qin = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.68, 0.05),
      new THREE.MeshStandardMaterial({ color: '#3b1e16', roughness: 0.35 })
    );
    qin.position.set(0.06, 0.62, 0.22);
    qin.rotation.z = 0.52;
    bodyPivot.add(bun, qin);
  } else if (def.id === 'guard') {
    // 官帽＋手提硃紅更燈
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.22, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: '#1b2638', roughness: 0.5 })
    );
    cap.position.y = 1.18;
    const plume = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 6, 6),
      new THREE.MeshStandardMaterial({ color: '#c4362d', roughness: 0.4 })
    );
    plume.position.y = 1.26;
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.42, 4),
      new THREE.MeshStandardMaterial({ color: '#331c15' })
    );
    stick.rotation.x = Math.PI * 0.42;
    stick.position.set(0.22, 0.72, 0.22);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.078, 8, 6),
      new THREE.MeshStandardMaterial({
        color: '#ff6c3b',
        emissive: new THREE.Color('#ff722e'),
        emissiveIntensity: 2.3,
      })
    );
    bulb.position.set(0.22, 0.56, 0.38);
    glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex.softGlowMap,
        color: '#ff9648',
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glowSprite.scale.set(0.95, 0.95, 1);
    glowSprite.position.copy(bulb.position);
    bodyPivot.add(cap, plume, stick, bulb, glowSprite);
  } else if (def.id === 'teaboy') {
    // 雙小髻＋青瓷茶盤茶壺
    for (const d of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), hairMat);
      b.position.set(d * 0.14, 1.15, 0);
      bodyPivot.add(b);
    }
    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.03, 10),
      new THREE.MeshStandardMaterial({ color: '#5c3824', roughness: 0.6 })
    );
    tray.position.set(0, 0.64, 0.28);
    const pot = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 7, 6),
      new THREE.MeshStandardMaterial({ color: '#8ab8ad', roughness: 0.28 })
    );
    pot.position.set(0, 0.71, 0.28);
    bodyPivot.add(tray, pot);
  } else if (def.id === 'painter') {
    // 文士方巾＋背後畫卷筒
    const hat = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: '#243447', roughness: 0.6 })
    );
    hat.position.y = 1.2;
    const scroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.56, 8),
      new THREE.MeshStandardMaterial({ color: '#e6d8bd', roughness: 0.75 })
    );
    scroll.position.set(0, 0.78, -0.2);
    scroll.rotation.z = 0.45;
    bodyPivot.add(hat, scroll);
  }

  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(0.58, 6, 6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.y = 0.72;
  hit.userData = { kind: 'companion', companionId: def.id };
  group.add(hit);

  group.scale.setScalar(1.08);
  return { group, bodyPivot, glowSprite };
}

export class PalaceCompanionManager {
  public readonly group = new THREE.Group();
  private readonly actors = new Map<CompanionId, CompanionActor>();

  constructor(tex: TextureLibrary) {
    COMPANION_DEFS.forEach((def, idx) => {
      const built = buildCompanionMesh(def, tex);
      built.group.visible = false;
      built.group.position.set((idx - 1) * 2.4, 0, 2.8);
      this.group.add(built.group);
      this.actors.set(def.id, {
        def,
        ...built,
        target: built.group.position.clone(),
        walking: false,
        waitTimer: 2 + idx * 3,
        walkPhase: idx * 1.9,
        bowTimer: 0,
      });
    });
  }

  public syncActive(activeIds: CompanionId[], waypoints: TileWaypoint[]): void {
    for (const [id, actor] of this.actors.entries()) {
      const shouldShow = activeIds.includes(id);
      if (shouldShow && !actor.group.visible && waypoints.length > 0) {
        const wp = waypoints[Math.floor(Math.random() * waypoints.length)];
        actor.group.position.copy(wp.localPos);
        actor.target.copy(wp.localPos);
        actor.waitTimer = 1.5;
      }
      actor.group.visible = shouldShow;
    }
  }

  public clickCompanion(id: CompanionId): { name: string; line: string; pos: THREE.Vector3 } | null {
    const actor = this.actors.get(id);
    if (!actor || !actor.group.visible) return null;
    actor.bowTimer = 0.95;
    actor.walking = false;
    actor.waitTimer = 5;
    const line = actor.def.lines[Math.floor(Math.random() * actor.def.lines.length)];
    return { name: actor.def.name, line, pos: actor.group.position.clone() };
  }

  public update(dt: number, elapsed: number, waypoints: TileWaypoint[], maidPos: THREE.Vector3, lanternScale: number): void {
    for (const actor of this.actors.values()) {
      if (!actor.group.visible) continue;

      if (actor.glowSprite) {
        (actor.glowSprite.material as THREE.SpriteMaterial).opacity = Math.min(0.68, 0.45 * Math.max(0.25, lanternScale));
      }

      if (actor.bowTimer > 0) {
        actor.bowTimer = Math.max(0, actor.bowTimer - dt);
        actor.bodyPivot.rotation.x = Math.sin((actor.bowTimer / 0.95) * Math.PI) * 0.2;
      } else {
        actor.bodyPivot.rotation.x *= 0.88;
      }

      if (actor.walking) {
        const dx = actor.target.x - actor.group.position.x;
        const dz = actor.target.z - actor.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.16) {
          actor.walking = false;
          actor.waitTimer = 7 + Math.random() * 9;
        } else {
          const speed = actor.def.id === 'gardener' ? 0.92 : actor.def.id === 'musician' ? 1.05 : 1.28;
          const step = Math.min(dist, speed * dt);
          actor.group.position.x += (dx / dist) * step;
          actor.group.position.z += (dz / dist) * step;
          actor.group.position.y = THREE.MathUtils.lerp(actor.group.position.y, actor.target.y, Math.min(1, dt * 4));

          const yaw = Math.atan2(dx, dz);
          let diff = yaw - actor.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          actor.group.rotation.y += diff * Math.min(1, dt * 5);

          actor.walkPhase += dt * 6.4;
          actor.bodyPivot.position.y = Math.abs(Math.sin(actor.walkPhase)) * 0.038;

          // 與小宮女近距離偶遇時輕輕點頭示意
          if (actor.bowTimer <= 0 && actor.group.position.distanceTo(maidPos) < 1.35 && Math.random() < dt * 0.6) {
            actor.bowTimer = 0.7;
          }
        }
      } else {
        actor.bodyPivot.position.y = Math.sin(elapsed * 1.6) * 0.01;
        actor.waitTimer -= dt;
        if (actor.waitTimer <= 0 && waypoints.length > 0) {
          const wp = waypoints[Math.floor(Math.random() * waypoints.length)];
          actor.target.set(
            wp.localPos.x + (Math.random() - 0.5) * 0.8,
            wp.localPos.y,
            wp.localPos.z + (Math.random() - 0.5) * 0.8
          );
          actor.walking = true;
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
      } else if (obj instanceof THREE.Sprite) {
        obj.material.dispose();
      }
    });
  }
}
