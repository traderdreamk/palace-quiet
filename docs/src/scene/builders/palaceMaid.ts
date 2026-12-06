import * as THREE from 'three';
import type { MaidActivity, SnowIntensity } from '../../types/palace';
import type { TextureLibrary } from '../textures';
import type { TileWaypoint } from './tileFactory';

export class PalaceMaid {
  public readonly group: THREE.Group;
  private readonly bodyPivot: THREE.Group;
  private readonly headGroup: THREE.Group;
  private readonly lanternPivot: THREE.Group;
  private readonly lanternLight: THREE.PointLight;
  private readonly lanternGlow: THREE.Sprite;
  private readonly ribbonPivot: THREE.Group;
  private readonly umbrellaGroup: THREE.Group;
  private readonly rightArmPivot: THREE.Group;
  private readonly leftArmPivot: THREE.Group;

  private targetPos = new THREE.Vector3(0, 0, 3.2);
  private targetActivity: MaidActivity = 'idle';
  private isWalking = false;
  private waitTimer = 3.2;
  private whisperTimer = 9.5;
  private walkPhase = 0;
  private stepAccum = 0;
  private bowTimer = 0;
  private umbrellaOpen = 0;
  private targetUmbrellaOpen = 0;
  private lanternMoodScale = 1.3;

  // 淡化雪地小腳印池
  private readonly footprints: Array<{ mesh: THREE.Mesh; life: number }> = [];
  private readonly footprintMat: THREE.MeshBasicMaterial;
  private readonly footprintGeo: THREE.CircleGeometry;
  private footLeft = true;

  constructor(tex: TextureLibrary, scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.position.set(0, 0, 3.25);

    this.bodyPivot = new THREE.Group();
    this.group.add(this.bodyPivot);

    // 柔和接地陰影圓片
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 14),
      new THREE.MeshBasicMaterial({
        color: '#0b1422',
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.03;
    this.group.add(shadowDisc);

    // 材質
    const skirtMat = new THREE.MeshStandardMaterial({
      color: '#2d5866', // 沉靜黛青冬裙
      roughness: 0.78,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: '#d9b25f',
      roughness: 0.42,
      metalness: 0.45,
    });
    const cloakMat = new THREE.MeshStandardMaterial({
      color: '#9c2c2b', // 溫暖胭脂紅冬日雪披風
      roughness: 0.76,
    });
    const furMat = new THREE.MeshStandardMaterial({
      color: '#f5f2ec', // 雪白毛領
      roughness: 0.95,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: '#f7dfd0',
      roughness: 0.72,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: '#1b181d',
      roughness: 0.55,
    });
    const blushMat = new THREE.MeshBasicMaterial({
      color: '#e88b88',
      transparent: true,
      opacity: 0.55,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b1414' });

    // 馬面長裙
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.29, 0.62, 14), skirtMat);
    skirt.position.y = 0.34;
    skirt.castShadow = true;
    skirt.userData = { kind: 'maid' };
    this.bodyPivot.add(skirt);

    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.018, 6, 16), goldTrimMat);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = 0.06;
    this.bodyPivot.add(hem);

    // 冬日胭脂雪披風（斗篷）
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.255, 0.4, 12), cloakMat);
    cloak.position.y = 0.72;
    cloak.castShadow = true;
    cloak.userData = { kind: 'maid' };
    this.bodyPivot.add(cloak);

    // 蓬鬆白毛領
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.052, 8, 14), furMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.91;
    collar.userData = { kind: 'maid' };
    this.bodyPivot.add(collar);

    // 頭部與古典雙丫髻
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 1.07;
    this.bodyPivot.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), skinMat);
    head.castShadow = true;
    head.userData = { kind: 'maid' };
    this.headGroup.add(head);

    // 髮冠與瀏海
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.196, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairCap.rotation.x = -0.22;
    hairCap.position.set(0, 0.015, -0.015);
    hairCap.userData = { kind: 'maid' };
    this.headGroup.add(hairCap);

    // 兩側雙髻（溫婉宮女髮式）+ 紅梅珍珠小簪
    for (const dir of [-1, 1]) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), hairMat);
      bun.position.set(dir * 0.165, 0.115, -0.02);
      bun.userData = { kind: 'maid' };
      this.headGroup.add(bun);

      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), furMat);
      pearl.position.set(dir * 0.135, 0.145, 0.06);
      this.headGroup.add(pearl);

      const pin = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, 6, 6),
        new THREE.MeshStandardMaterial({ color: '#db4658', roughness: 0.4 })
      );
      pin.position.set(dir * 0.195, 0.155, 0.03);
      this.headGroup.add(pin);
    }

    // 眉眼與腮紅（沉靜可愛的微縮瓷偶比例）
    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), eyeMat);
      eye.position.set(dir * 0.062, -0.01, 0.172);
      this.headGroup.add(eye);

      const blush = new THREE.Mesh(new THREE.CircleGeometry(0.032, 8), blushMat);
      blush.position.set(dir * 0.095, -0.045, 0.158);
      blush.rotation.y = dir * 0.42;
      this.headGroup.add(blush);
    }

    // 腦後隨風輕揚的紅絲帶
    this.ribbonPivot = new THREE.Group();
    this.ribbonPivot.position.set(0, 0.04, -0.18);
    const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.012), cloakMat);
    ribL.position.set(-0.04, -0.16, -0.01);
    ribL.rotation.z = -0.12;
    const ribR = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.3, 0.012), cloakMat);
    ribR.position.set(0.04, -0.14, -0.01);
    ribR.rotation.z = 0.14;
    this.ribbonPivot.add(ribL, ribR);
    this.headGroup.add(this.ribbonPivot);

    // 右手提燈
    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(0.18, 0.82, 0.05);
    this.bodyPivot.add(this.rightArmPivot);

    const sleeveR = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.072, 0.28, 8), cloakMat);
    sleeveR.rotation.x = -0.95;
    sleeveR.position.set(0.04, -0.06, 0.13);
    this.rightArmPivot.add(sleeveR);

    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.48, 5),
      new THREE.MeshStandardMaterial({ color: '#422017', roughness: 0.6 })
    );
    stick.rotation.x = Math.PI * 0.42;
    stick.position.set(0.06, -0.05, 0.32);
    this.rightArmPivot.add(stick);

    this.lanternPivot = new THREE.Group();
    this.lanternPivot.position.set(0.06, -0.01, 0.52);
    this.rightArmPivot.add(this.lanternPivot);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.1, 4),
      new THREE.MeshBasicMaterial({ color: '#2b1912' })
    );
    cord.position.y = -0.05;
    this.lanternPivot.add(cord);

    const lBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 10, 8),
      new THREE.MeshStandardMaterial({
        color: '#ffbe66',
        emissive: new THREE.Color('#ff9630'),
        emissiveIntensity: 2.8,
        roughness: 0.25,
      })
    );
    lBody.scale.set(0.95, 1.18, 0.95);
    lBody.position.y = -0.17;
    this.lanternPivot.add(lBody);

    const lCapT = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.032, 6), goldTrimMat);
    lCapT.position.y = -0.085;
    const lCapB = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.035, 0.028, 6), goldTrimMat);
    lCapB.position.y = -0.265;
    this.lanternPivot.add(lCapT, lCapB);

    // 隨她移動的真實暖橘光暈！走到哪就把雪地跟紅牆照亮到哪
    this.lanternLight = new THREE.PointLight('#ff9f42', 4.6, 8.8, 1.55);
    this.lanternLight.position.y = -0.17;
    this.lanternPivot.add(this.lanternLight);

    this.lanternGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex.softGlowMap,
        color: '#ffb45c',
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.lanternGlow.scale.set(1.05, 1.05, 1);
    this.lanternGlow.position.y = -0.17;
    this.lanternPivot.add(this.lanternGlow);

    // 左手油紙傘（大雪時自動撐開）
    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(-0.18, 0.82, 0.02);
    this.bodyPivot.add(this.leftArmPivot);

    const sleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.072, 0.26, 8), cloakMat);
    sleeveL.position.set(-0.03, -0.1, 0.04);
    sleeveL.rotation.x = -0.25;
    this.leftArmPivot.add(sleeveL);

    this.umbrellaGroup = new THREE.Group();
    this.umbrellaGroup.position.set(-0.05, 0.0, 0.02);
    this.umbrellaGroup.scale.setScalar(0.001);
    this.umbrellaGroup.visible = false;
    this.leftArmPivot.add(this.umbrellaGroup);

    const uHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.92, 6),
      new THREE.MeshStandardMaterial({ color: '#5c3420', roughness: 0.6 })
    );
    uHandle.position.y = 0.36;
    const uCanopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.56, 0.22, 12),
      new THREE.MeshStandardMaterial({
        color: '#b8322c',
        roughness: 0.62,
        side: THREE.DoubleSide,
      })
    );
    uCanopy.position.y = 0.82;
    uCanopy.castShadow = true;
    const uSnow = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: '#eff6fc', roughness: 0.9 })
    );
    uSnow.position.y = 0.89;
    this.umbrellaGroup.add(uHandle, uCanopy, uSnow);

    // 放大一點點擊碰撞球，讓在 4K 全景視角也能輕鬆點到她
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitSphere.position.y = 0.72;
    hitSphere.userData = { kind: 'maid' };
    this.group.add(hitSphere);

    // 稍微放大角色比例（1.12x）讓微縮沙盤裡更有存在感
    this.group.scale.setScalar(1.12);

    // 雪地腳印資源
    this.footprintGeo = new THREE.CircleGeometry(0.09, 8);
    this.footprintMat = new THREE.MeshBasicMaterial({
      color: '#50647c',
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    void scene;
  }

  public setSnowIntensity(snow: SnowIntensity): void {
    this.targetUmbrellaOpen = snow === 'heavy' ? 1 : 0;
  }

  public setMoodLanternScale(scale: number): void {
    this.lanternMoodScale = scale;
  }

  public walkTo(worldPos: THREE.Vector3, activity: MaidActivity = 'stroll'): void {
    this.targetPos.copy(worldPos);
    this.targetActivity = activity;
    this.isWalking = true;
  }

  public triggerGreetingBow(): void {
    this.bowTimer = 1.15;
    this.isWalking = false;
    this.waitTimer = 4.2;
  }

  public getHeadWorldPosition(out = new THREE.Vector3()): THREE.Vector3 {
    out.copy(this.group.position);
    out.y += 1.62;
    return out;
  }

  public update(
    dt: number,
    elapsed: number,
    waypoints: TileWaypoint[],
    scene: THREE.Scene,
    onWhisper: (activity: MaidActivity) => void,
    onStep: () => void
  ): void {
    // 1. 撐傘平滑過渡
    this.umbrellaOpen += (this.targetUmbrellaOpen - this.umbrellaOpen) * Math.min(1, dt * 3.5);
    if (this.umbrellaOpen > 0.02) {
      this.umbrellaGroup.visible = true;
      this.umbrellaGroup.scale.setScalar(this.umbrellaOpen);
      this.umbrellaGroup.rotation.z = 0.14 + Math.sin(elapsed * 1.4) * 0.03;
      this.leftArmPivot.rotation.x = -0.35 * this.umbrellaOpen;
    } else {
      this.umbrellaGroup.visible = false;
    }

    // 2. 自主漫步 AI
    if (this.isWalking) {
      const dx = this.targetPos.x - this.group.position.x;
      const dz = this.targetPos.z - this.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.14) {
        this.isWalking = false;
        this.waitTimer = 5.0 + Math.random() * 6.5;
        this.group.position.y = THREE.MathUtils.lerp(this.group.position.y, this.targetPos.y, 0.25);
      } else {
        const speed = 1.42; // 舒緩優雅的小宮女步速
        const step = Math.min(dist, speed * dt);
        this.group.position.x += (dx / dist) * step;
        this.group.position.z += (dz / dist) * step;
        this.group.position.y = THREE.MathUtils.lerp(
          this.group.position.y,
          this.targetPos.y,
          Math.min(1, dt * 5)
        );

        // 平滑轉身面向前進方向
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - this.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.group.rotation.y += diff * Math.min(1, dt * 6.2);

        this.walkPhase += dt * 7.5;
        this.bodyPivot.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.048;
        this.bodyPivot.rotation.z = Math.sin(this.walkPhase) * 0.035;

        // 留下雪地淡腳印 + 極輕踩雪聲
        this.stepAccum += step;
        if (this.stepAccum > 0.56) {
          this.stepAccum = 0;
          this.spawnFootprint(scene);
          onStep();
        }
      }
    } else {
      // 柔和呼吸與停步張望
      this.bodyPivot.position.y = Math.sin(elapsed * 1.9) * 0.012;
      this.bodyPivot.rotation.z *= 0.9;
      this.headGroup.rotation.y = Math.sin(elapsed * 0.65) * 0.22;

      this.waitTimer -= dt;
      if (this.waitTimer <= 0 && waypoints.length > 0) {
        const pick = waypoints[Math.floor(Math.random() * waypoints.length)];
        const jitter = new THREE.Vector3(
          (Math.random() - 0.5) * 0.45,
          0,
          (Math.random() - 0.5) * 0.45
        );
        this.walkTo(pick.localPos.clone().add(jitter), pick.activity);
      }
    }

    // 3. 被點擊時微微福身輕搖燈籠
    if (this.bowTimer > 0) {
      this.bowTimer = Math.max(0, this.bowTimer - dt);
      const t = Math.sin((this.bowTimer / 1.15) * Math.PI);
      this.bodyPivot.rotation.x = t * 0.2;
      this.rightArmPivot.rotation.x = -t * 0.28;
    } else {
      this.bodyPivot.rotation.x *= 0.88;
      this.rightArmPivot.rotation.x = this.isWalking ? Math.sin(this.walkPhase) * 0.08 : 0;
    }

    // 4. 提燈自然擺動與柔和燭火閃爍
    const swayBoost = this.isWalking ? 0.14 : 0.05;
    this.lanternPivot.rotation.x = Math.sin(elapsed * 2.4) * swayBoost;
    this.lanternPivot.rotation.z = Math.cos(elapsed * 2.1) * (swayBoost * 0.8);
    const flicker = 0.92 + Math.sin(elapsed * 5.7) * 0.05 + Math.sin(elapsed * 11.3) * 0.03;
    this.lanternLight.intensity = 4.6 * Math.max(0.35, this.lanternMoodScale) * flicker;
    (this.lanternGlow.material as THREE.SpriteMaterial).opacity = Math.min(
      0.78,
      0.55 * Math.max(0.3, this.lanternMoodScale) * flicker
    );

    // 絲帶飄動
    this.ribbonPivot.rotation.x = 0.18 + Math.sin(elapsed * 2.6) * 0.1 + (this.isWalking ? 0.2 : 0);

    // 5. 偶發古典小呢喃（克制頻率：每 22–38 秒一句）
    this.whisperTimer -= dt;
    if (this.whisperTimer <= 0) {
      this.whisperTimer = 24 + Math.random() * 16;
      onWhisper(this.isWalking ? 'stroll' : this.targetActivity);
    }

    // 6. 淡出舊腳印
    for (let i = this.footprints.length - 1; i >= 0; i--) {
      const fp = this.footprints[i];
      fp.life -= dt;
      if (fp.life <= 0) {
        scene.remove(fp.mesh);
        (fp.mesh.material as THREE.Material).dispose();
        this.footprints.splice(i, 1);
      } else {
        (fp.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.28, fp.life / 14 * 0.28);
      }
    }
  }

  private spawnFootprint(scene: THREE.Scene): void {
    if (this.footprints.length > 28) {
      const oldest = this.footprints.shift();
      if (oldest) {
        scene.remove(oldest.mesh);
        (oldest.mesh.material as THREE.Material).dispose();
      }
    }
    const mat = this.footprintMat.clone();
    const mesh = new THREE.Mesh(this.footprintGeo, mat);
    const side = this.footLeft ? -0.1 : 0.1;
    this.footLeft = !this.footLeft;
    const yaw = this.group.rotation.y;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(
      this.group.position.x + Math.cos(yaw) * side,
      this.group.position.y + 0.045,
      this.group.position.z - Math.sin(yaw) * side
    );
    scene.add(mesh);
    this.footprints.push({ mesh, life: 14 });
  }

  public dispose(scene: THREE.Scene): void {
    for (const fp of this.footprints) {
      scene.remove(fp.mesh);
      (fp.mesh.material as THREE.Material).dispose();
    }
    this.footprints.length = 0;
    this.footprintGeo.dispose();
    this.footprintMat.dispose();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
