import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { EXPANDED_GRID_RADIUS, TILE_SIZE } from '../data/modules';
import { ACTIVITY_WHISPERS, CLICK_WHISPERS, pickRandom } from '../data/whispers';
import {
  buildSelectedPlot,
  getAllGridCoords,
  getGridRadius,
  getNeighborMask,
  isPlotReachable,
  isWithinBounds,
} from '../state/palaceState';
import type {
  CameraMode,
  CompanionId,
  EngineCallbacks,
  LanternColor,
  PalaceSaveState,
  QualityPreset,
  Season,
  SnowIntensity,
  TileRecord,
  TimeOfDay,
} from '../types/palace';
import { createMaterialLibrary, type MaterialLibrary } from './builders/architecture';
import { PalaceCompanionManager } from './builders/npcs';
import { PalaceCatManager } from './builders/palaceCats';
import { PalaceMaid } from './builders/palaceMaid';
import { type BuiltPerimeter, createPalacePerimeter } from './builders/perimeter';
import { buildTileInstance, type BuiltTileInstance, type TileWaypoint } from './builders/tileFactory';
import { MOOD_CONFIGS, SEASON_PALETTES } from './lighting';
import { createFireflyMaterial, createMistTileMaterial, createSkyMaterial, createSnowMaterial } from './shaders';
import { createTextureLibrary, type TextureLibrary } from './textures';

interface EphemeralParticle {
  mesh: THREE.Sprite | THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  isRing?: boolean;
  spin?: number;
  gravity?: number;
}

interface FireworkShell {
  mesh: THREE.Sprite;
  velY: number;
  targetY: number;
  colorHex: string;
}

interface RisingSkyLantern {
  group: THREE.Group;
  velY: number;
  driftX: number;
  driftZ: number;
  phase: number;
  life: number;
  maxLife: number;
}

interface GlidingBird {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  radius: number;
  height: number;
  speed: number;
  phase: number;
}

interface MistSlot {
  gx: number;
  gz: number;
  key: string;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  hitMesh: THREE.Mesh;
}

export class PalaceEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;

  private readonly tex: TextureLibrary;
  private readonly mats: MaterialLibrary;

  // 環境與天體
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly fog: THREE.FogExp2;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly pointLightPool: THREE.PointLight[] = [];
  private readonly lightAnchorTemp = new THREE.Vector3();
  private readonly celestialMesh: THREE.Mesh;
  private readonly celestialGlow: THREE.Sprite;
  private readonly distantWorld: THREE.Group;
  private seaMat!: THREE.MeshStandardMaterial;

  // 外城牆與護城河
  private perimeter: BuiltPerimeter | null = null;
  private showPerimeter = true;

  // 雙層飄雪
  private readonly snowNearMat: THREE.ShaderMaterial;
  private readonly snowFarMat: THREE.ShaderMaterial;
  private snowNearPts: THREE.Points;
  private snowFarPts: THREE.Points;
  private readonly fireflyMat: THREE.ShaderMaterial;
  private readonly fireflyPts: THREE.Points;

  // 地塊與迷霧
  private readonly tilesGroup = new THREE.Group();
  private readonly mistGroup = new THREE.Group();
  private readonly builtTiles = new Map<string, BuiltTileInstance>();
  private readonly mistSlots = new Map<string, MistSlot>();
  private allWaypoints: TileWaypoint[] = [];
  private readonly selectionRing: THREE.Mesh;

  // 角色與生靈
  private readonly maid: PalaceMaid;
  private readonly catManager: PalaceCatManager;
  private readonly companionManager: PalaceCompanionManager;
  private readonly birds: GlidingBird[] = [];

  // 特效粒子與升空孔明燈
  private readonly particles: EphemeralParticle[] = [];
  private readonly skyLanterns: RisingSkyLantern[] = [];
  private readonly fireworkShells: FireworkShell[] = [];
  private smokeTimer = 0;
  private petalTimer = 0;
  private bellSwingAmp = 0;
  private bellSwingTime = 0;
  private snowmanShakeAmp = 0;
  private lastWhisper = '';
  private lastMaidClickMs = 0;
  private cruiseAngle = 0.72;

  // 狀態快取
  private currentState: PalaceSaveState;
  private quality: QualityPreset;
  private cameraMode: CameraMode = 'overview';
  private buildEditMode = false;
  private selectedKey: string | null = null;
  private hoveredMistKey: string | null = null;
  private useBloom = true;
  private targetSeason: Season = 'winter';
  private targetTimeOfDay: TimeOfDay = 'night';
  private targetSnow: SnowIntensity = 'light';
  private currentLanternScale = 1.35;
  private currentWindowScale = 1.45;

  // 指標與射線
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private isPointerDown = false;
  private lastHoverCheckMs = 0;

  // 迴圈控制
  private rafId: number | null = null;
  private lastFrameTime = performance.now();
  private elapsed = 0;
  private fpsFrames = 0;
  private fpsTimer = 0;
  private disposed = false;
  private readonly tempVec = new THREE.Vector3();
  private readonly tempDelta = new THREE.Vector3();

  constructor(container: HTMLElement, initialState: PalaceSaveState, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentState = initialState;
    this.quality = initialState.settings.quality;
    this.targetSeason = initialState.settings.season;
    this.targetTimeOfDay = initialState.settings.timeOfDay;
    this.targetSnow = initialState.settings.snow;
    this.useBloom = initialState.settings.bloom;
    this.showPerimeter = initialState.settings.showPerimeter;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = MOOD_CONFIGS[this.targetTimeOfDay].exposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const mood = MOOD_CONFIGS[this.targetTimeOfDay];
    this.fog = new THREE.FogExp2(mood.fogColor.getHex(), mood.fogDensity * 0.72);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.4, 300);
    const tileCount = Object.keys(initialState.tiles).length;
    const initDist = tileCount >= 16 ? 42 : tileCount >= 6 ? 26 : 16.5;
    this.camera.position.set(initDist * 0.84, initDist * 0.72, initDist * 0.96);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.target.set(0, 0.9, 0.2);
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 96;
    this.controls.minPolarAngle = 0.24;
    this.controls.maxPolarAngle = Math.PI * 0.465;
    this.controls.screenSpacePanning = false;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      mood.bloomStrength,
      0.55,
      mood.bloomThreshold
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.tex = createTextureLibrary(this.renderer.capabilities.getMaxAnisotropy());
    this.mats = createMaterialLibrary(this.tex);

    // 天穹
    this.skyMat = createSkyMaterial();
    this.skyMat.uniforms.uTopColor.value.copy(mood.skyTop);
    this.skyMat.uniforms.uMidColor.value.copy(mood.skyMid);
    this.skyMat.uniforms.uHorizonColor.value.copy(mood.skyHorizon);
    this.skyMat.uniforms.uStarIntensity.value = mood.starIntensity;
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(210, 32, 20), this.skyMat);
    this.scene.add(skyDome);

    // 天體
    this.celestialMesh = new THREE.Mesh(
      new THREE.SphereGeometry(mood.celestialSize, 20, 16),
      new THREE.MeshBasicMaterial({ color: mood.celestialColor, fog: false })
    );
    this.celestialGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex.softGlowMap,
        color: mood.celestialColor,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.celestialGlow.scale.set(26, 26, 1);
    this.celestialMesh.add(this.celestialGlow);
    this.celestialMesh.position.copy(mood.keyPosition).normalize().multiplyScalar(148);
    this.scene.add(this.celestialMesh);

    // 主燈與動態點光源池（恆定 3 + 小宮女 1 = 4 盞實體 PointLight，蓋滿 49 境也順！）
    this.hemiLight = new THREE.HemisphereLight(mood.hemiSky, mood.hemiGround, mood.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(mood.keyColor, mood.keyIntensity);
    this.keyLight.position.copy(mood.keyPosition);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 140;
    this.keyLight.shadow.bias = -0.00055;
    this.keyLight.shadow.normalBias = 0.035;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(mood.fillColor, mood.fillIntensity);
    this.fillLight.position.set(24, 16, 28);
    this.scene.add(this.fillLight);

    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight('#ff9c3e', 0, 13.5, 1.5);
      pl.position.set(0, -50, 0);
      this.scene.add(pl);
      this.pointLightPool.push(pl);
    }

    // 遠山雪海
    this.distantWorld = this.buildDistantHorizon();
    this.scene.add(this.distantWorld);

    this.scene.add(this.tilesGroup);
    this.scene.add(this.mistGroup);

    this.selectionRing = this.createSelectionRing();
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    // 預建 7×7 全部迷霧格位（外圈於 expandedGrid 時顯示）
    this.initMistSlots();
    this.applySeasonMaterialsImmediate(this.targetSeason);
    this.syncTiles(initialState.tiles, initialState.expandedGrid, false);
    this.syncPerimeter(getGridRadius(initialState.expandedGrid), initialState.settings.showPerimeter);

    // 提燈小宮女 + 御貓 + 可選訪客人物 + 高空雪鳥
    this.maid = new PalaceMaid(this.tex, this.scene);
    this.maid.setSnowIntensity(this.targetSnow);
    this.maid.setMoodLanternScale(mood.lanternScale);
    this.scene.add(this.maid.group);

    this.catManager = new PalaceCatManager();
    this.catManager.setConfig(initialState.settings.catsEnabled, tileCount);
    this.scene.add(this.catManager.group);

    this.companionManager = new PalaceCompanionManager(this.tex);
    this.companionManager.syncActive(initialState.activeCompanions, this.allWaypoints);
    this.scene.add(this.companionManager.group);

    this.initGlidingBirds();

    // 細緻雙層 GPU 飄雪
    this.snowNearMat = createSnowMaterial(this.tex.snowFlakeMap);
    this.snowFarMat = createSnowMaterial(this.tex.snowFlakeMap);
    this.snowNearPts = this.createSnowPoints(1050, this.snowNearMat, 0.95, 1.65);
    this.snowFarPts = this.createSnowPoints(1550, this.snowFarMat, 0.55, 1.0);
    this.scene.add(this.snowNearPts, this.snowFarPts);

    this.fireflyMat = createFireflyMaterial(this.tex.softGlowMap);
    this.fireflyPts = this.createFireflyPoints(85, this.fireflyMat);
    this.scene.add(this.fireflyPts);

    this.applyQuality(this.quality);
    this.applySnowUniforms(this.targetSnow);

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);

    this.lastFrameTime = performance.now();
    this.animate();
  }

  private buildDistantHorizon(): THREE.Group {
    const g = new THREE.Group();
    this.seaMat = new THREE.MeshStandardMaterial({
      color: '#1d2c42',
      roughness: 0.96,
      metalness: 0.02,
    });
    const sea = new THREE.Mesh(new THREE.CircleGeometry(190, 48), this.seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.82;
    sea.receiveShadow = true;
    g.add(sea);

    // 淡墨遠山環抱
    const mountainMat = new THREE.MeshStandardMaterial({
      color: '#17253a',
      roughness: 1.0,
      flatShading: true,
    });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.12;
      const dist = 102 + (i % 4) * 14;
      const h = 14 + (i % 5) * 6;
      const r = 20 + (i % 3) * 8;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mountainMat);
      peak.position.set(Math.cos(a) * dist, h * 0.34 - 2.6, Math.sin(a) * dist);
      peak.rotation.y = i * 0.85;
      g.add(peak);
    }

    return g;
  }

  private initGlidingBirds(): void {
    const birdMat = new THREE.MeshBasicMaterial({ color: '#eef4fc' });
    const wingGeo = new THREE.PlaneGeometry(0.42, 0.14);
    for (let i = 0; i < 4; i++) {
      const group = new THREE.Group();
      const wingL = new THREE.Mesh(wingGeo, birdMat);
      wingL.position.x = -0.2;
      wingL.rotation.x = -Math.PI / 2;
      const wingR = new THREE.Mesh(wingGeo, birdMat);
      wingR.position.x = 0.2;
      wingR.rotation.x = -Math.PI / 2;
      group.add(wingL, wingR);
      this.scene.add(group);
      this.birds.push({
        group,
        wingL,
        wingR,
        radius: 16 + i * 6.5,
        height: 11.5 + i * 2.2,
        speed: 0.18 + (i % 2) * 0.05,
        phase: i * 1.65,
      });
    }
  }

  private syncPerimeter(radius: number, visible: boolean): void {
    this.showPerimeter = visible;
    if (!visible) {
      if (this.perimeter) this.perimeter.group.visible = false;
      return;
    }
    if (!this.perimeter || this.perimeter.radius !== radius) {
      if (this.perimeter) {
        this.scene.remove(this.perimeter.group);
        this.perimeter.dispose();
      }
      this.perimeter = createPalacePerimeter(radius, this.mats, this.tex);
      this.scene.add(this.perimeter.group);
    }
    this.perimeter.group.visible = true;
  }

  private createSelectionRing(): THREE.Mesh {
    const half = TILE_SIZE * 0.49;
    const thick = 0.22;
    const outer = new THREE.Shape();
    outer.moveTo(-half, -half);
    outer.lineTo(half, -half);
    outer.lineTo(half, half);
    outer.lineTo(-half, half);
    outer.closePath();

    const hole = new THREE.Path();
    const ih = half - thick;
    hole.moveTo(-ih, -ih);
    hole.lineTo(ih, -ih);
    hole.lineTo(ih, ih);
    hole.lineTo(-ih, ih);
    hole.closePath();
    outer.holes.push(hole);

    const geom = new THREE.ShapeGeometry(outer);
    const mat = new THREE.MeshBasicMaterial({
      color: '#f2c166',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.16;
    return mesh;
  }

  private initMistSlots(): void {
    const coords = getAllGridCoords(EXPANDED_GRID_RADIUS);
    const planeGeo = new THREE.PlaneGeometry(TILE_SIZE * 1.06, TILE_SIZE * 1.06, 4, 4);
    const hitGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.96, TILE_SIZE * 0.96);

    for (const { gx, gz, key } of coords) {
      const mat = createMistTileMaterial();
      mat.uniforms.uSeed.value = gx * 3.7 + gz * 7.1 + 12.3;
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(gx * TILE_SIZE, 0.34, gz * TILE_SIZE);
      this.mistGroup.add(mesh);

      const hitMesh = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
      hitMesh.rotation.x = -Math.PI / 2;
      hitMesh.position.set(gx * TILE_SIZE, 0.12, gz * TILE_SIZE);
      hitMesh.userData = { kind: 'mist', gx, gz, key };
      this.mistGroup.add(hitMesh);

      this.mistSlots.set(key, { gx, gz, key, mesh, mat, hitMesh });
    }
  }

  private createSnowPoints(
    count: number,
    material: THREE.ShaderMaterial,
    minScale: number,
    maxScale: number
  ): THREE.Points {
    const box = material.uniforms.uBoxSize.value as THREE.Vector3;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * box.x;
      positions[i * 3 + 1] = Math.random() * box.y;
      positions[i * 3 + 2] = (Math.random() - 0.5) * box.z;
      scales[i] = minScale + Math.random() * (maxScale - minScale);
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.72 + Math.random() * 0.55;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geom.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    const pts = new THREE.Points(geom, material);
    pts.frustumCulled = false;
    return pts;
  }

  private createFireflyPoints(count: number, material: THREE.ShaderMaterial): THREE.Points {
    const pos = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 56;
      pos[i * 3 + 1] = 0.65 + Math.random() * 2.8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 56;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    const pts = new THREE.Points(g, material);
    pts.frustumCulled = false;
    return pts;
  }

  private applySeasonMaterialsImmediate(season: Season): void {
    const sp = SEASON_PALETTES[season];
    this.mats.snow.color.copy(sp.groundTint);
    this.mats.snow.roughness = sp.groundRoughness;
    this.mats.brickSnow.color.copy(sp.brickTint);
    this.mats.brickSnow.roughness = sp.brickRoughness;
    this.mats.snowRoof.visible = sp.showRoofSnow;
    this.mats.icicle.visible = sp.showRoofSnow;
    this.seaMat.color.copy(sp.seaColor);
  }

  /** 燃放柔和古風節慶煙火（泥金／胭脂／玉青流光，不刺眼） */
  public launchFirework(onBurst?: () => void): void {
    const colors = ['#f5c96b', '#ff8f82', '#7de0d0', '#ffe3a8', '#f2a6c2'];
    const colorHex = colors[Math.floor(Math.random() * colors.length)];
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex.softGlowMap,
        color: '#ffe5a3',
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.scale.set(0.95, 0.95, 1);
    const rx = (Math.random() - 0.5) * 26;
    const rz = -10 + (Math.random() - 0.5) * 20;
    sp.position.set(rx, 2.5, rz);
    this.scene.add(sp);
    const targetY = 17 + Math.random() * 8;
    this.fireworkShells.push({
      mesh: sp,
      velY: 14 + Math.random() * 4,
      targetY,
      colorHex,
    });
    if (onBurst) {
      const approxMs = Math.max(400, ((targetY - 2.5) / 15.5) * 1000);
      window.setTimeout(onBurst, approxMs);
    }
  }

  private burstFirework(origin: THREE.Vector3, colorHex: string): void {
    const count = 28;
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 3.2 + Math.random() * 3.8;
      const mat = new THREE.SpriteMaterial({
        map: this.tex.softGlowMap,
        color: i % 4 === 0 ? '#fff6dc' : colorHex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(origin);
      this.scene.add(sp);
      this.particles.push({
        mesh: sp,
        vel: new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed * 0.9 + 1.2,
          Math.sin(phi) * Math.sin(theta) * speed
        ),
        life: 0,
        maxLife: 1.7 + Math.random() * 0.9,
        startScale: 0.82 + Math.random() * 0.35,
        endScale: 0.05,
        baseOpacity: 0.95,
        gravity: 2.35,
      });
    }
  }

  /** 放飛一盞真實 3D 發光心情孔明燈，從聽雪偏院緩緩升向夜空 */
  public launchSkyLantern(color: LanternColor = 'amber', origin?: THREE.Vector3): void {
    const palette: Record<LanternColor, { body: string; glow: string }> = {
      amber: { body: '#ffbe62', glow: '#ff9e38' },
      crimson: { body: '#ff7d6b', glow: '#ff5238' },
      jade: { body: '#fff6e0', glow: '#ffe29c' },
    };
    const pal = palette[color];
    const g = new THREE.Group();
    const start = origin ?? this.maid.group.position;
    g.position.set(
      start.x + (Math.random() - 0.5) * 1.4,
      Math.max(1.4, start.y + 1.5),
      start.z + (Math.random() - 0.5) * 1.4
    );

    const paper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.19, 0.44, 6),
      new THREE.MeshBasicMaterial({ color: pal.body })
    );
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.018, 4, 6),
      new THREE.MeshBasicMaterial({ color: '#452212' })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.22;

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex.softGlowMap,
        color: pal.glow,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.scale.set(2.4, 2.4, 1);
    g.add(paper, rim, glow);
    this.scene.add(g);

    this.skyLanterns.push({
      group: g,
      velY: 1.05 + Math.random() * 0.35,
      driftX: 0.24 + (Math.random() - 0.5) * 0.25,
      driftZ: -0.15 + (Math.random() - 0.5) * 0.25,
      phase: Math.random() * Math.PI * 2,
      life: 0,
      maxLife: 28,
    });
  }

  /** 一鍵截取純淨無介面的高解析 PNG 桌布（零常駐效能負擔） */
  public captureSnapshot(): string {
    const prevRing = this.selectionRing.visible;
    this.selectionRing.visible = false;
    if (this.useBloom) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    const dataUrl = this.renderer.domElement.toDataURL('image/png');
    this.selectionRing.visible = prevRing;
    return dataUrl;
  }

  public applyState(nextState: PalaceSaveState): void {
    this.currentState = nextState;
    const seasonChanged = this.targetSeason !== nextState.settings.season;
    this.targetSeason = nextState.settings.season;
    this.targetTimeOfDay = nextState.settings.timeOfDay;
    this.useBloom = nextState.settings.bloom;

    if (seasonChanged) {
      this.mats.snowRoof.visible = SEASON_PALETTES[this.targetSeason].showRoofSnow;
      this.mats.icicle.visible = SEASON_PALETTES[this.targetSeason].showRoofSnow;
      this.applySnowUniforms(nextState.settings.snow);
    }
    if (this.targetSnow !== nextState.settings.snow || seasonChanged) {
      this.targetSnow = nextState.settings.snow;
      this.applySnowUniforms(this.targetSnow);
      // 冬天大雪或夏天細雨／驟雨時，小宮女都會優雅撐起朱紅油紙傘！
      const needsUmbrella =
        (this.targetSeason === 'winter' && this.targetSnow === 'heavy') ||
        (this.targetSeason === 'summer' && this.targetSnow !== 'calm');
      this.maid.setSnowIntensity(needsUmbrella ? 'heavy' : 'light');
    }
    if (this.quality !== nextState.settings.quality) {
      this.quality = nextState.settings.quality;
      this.applyQuality(this.quality);
    }

    this.syncTiles(nextState.tiles, nextState.expandedGrid, true);
    this.syncPerimeter(getGridRadius(nextState.expandedGrid), nextState.settings.showPerimeter);
    this.catManager.setConfig(nextState.settings.catsEnabled, Object.keys(nextState.tiles).length);
    this.companionManager.syncActive(nextState.activeCompanions, this.allWaypoints);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    if (mode === 'follow') {
      this.controls.minDistance = 4.2;
      this.controls.maxDistance = 16;
    } else {
      this.controls.minDistance = 6.2;
      this.controls.maxDistance = 96;
      if (mode === 'cruise') {
        this.cruiseAngle = Math.atan2(this.camera.position.x, this.camera.position.z);
      }
    }
  }

  public setBuildEditMode(enabled: boolean): void {
    this.buildEditMode = enabled;
    if (!enabled && this.selectedKey && this.builtTiles.has(this.selectedKey)) {
      this.setSelectedPlotKey(null);
    }
  }

  public setSelectedPlotKey(key: string | null): void {
    this.selectedKey = key;
    if (!key) {
      this.selectionRing.visible = false;
      return;
    }
    const [gx, gz] = key.split(',').map(Number);
    if (Number.isFinite(gx) && Number.isFinite(gz)) {
      this.selectionRing.position.set(gx * TILE_SIZE, 0.16, gz * TILE_SIZE);
      this.selectionRing.visible = true;
    }
  }

  public resetCamera(): void {
    this.cameraMode = 'overview';
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 96;
    const count = this.builtTiles.size;
    const base = this.currentState.expandedGrid ? 48 : count >= 16 ? 40 : 16.5 + Math.sqrt(count) * 4.5;
    this.camera.position.set(base * 0.85, base * 0.72, base * 0.96);
    this.controls.target.set(0, 0.9, 0.2);
    this.controls.update();
  }

  private computeSafeDpr(w: number, h: number, preset: QualityPreset): number {
    const rawDpr = window.devicePixelRatio || 1;
    const maxPixels =
      preset === 'ultra'
        ? 3840 * 2160
        : preset === 'high'
          ? 2560 * 1440
          : 1920 * 1080;
    const budgetDpr = Math.sqrt(maxPixels / Math.max(1, w * h));
    const cap = preset === 'ultra' ? 2.0 : preset === 'high' ? 1.5 : 1.0;
    return Math.max(0.75, Math.min(rawDpr, cap, budgetDpr));
  }

  private resizeBloomHalfRes(w: number, h: number): void {
    const bw = Math.max(256, Math.floor(w * 0.45));
    const bh = Math.max(256, Math.floor(h * 0.45));
    this.bloomPass.setSize(bw, bh);
  }

  private updateShadowFrustum(tiles: Record<string, TileRecord>): void {
    let maxExtent = 0;
    for (const rec of Object.values(tiles)) {
      maxExtent = Math.max(maxExtent, Math.abs(rec.gx), Math.abs(rec.gz));
    }
    const range = Math.min(44, maxExtent * TILE_SIZE + (this.showPerimeter ? 13 : 9.5));
    const cam = this.keyLight.shadow.camera;
    if (Math.abs(cam.right - range) > 0.2) {
      cam.left = -range;
      cam.right = range;
      cam.top = range;
      cam.bottom = -range;
      cam.updateProjectionMatrix();
    }
  }

  public applyQuality(preset: QualityPreset): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const dpr = this.computeSafeDpr(w, h, preset);
    let shadowSize = 1024;

    if (preset === 'ultra') {
      shadowSize = 2048;
      this.snowNearPts.visible = true;
      this.snowFarPts.visible = true;
      this.snowNearPts.geometry.setDrawRange(0, 1050);
      this.snowFarPts.geometry.setDrawRange(0, 1550);
    } else if (preset === 'high') {
      shadowSize = 1536;
      this.snowNearPts.visible = true;
      this.snowFarPts.visible = true;
      this.snowNearPts.geometry.setDrawRange(0, 720);
      this.snowFarPts.geometry.setDrawRange(0, 960);
    } else {
      shadowSize = 1024;
      this.snowNearPts.visible = true;
      this.snowFarPts.visible = false;
      this.snowNearPts.geometry.setDrawRange(0, 480);
    }

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.resizeBloomHalfRes(w, h);

    this.snowNearMat.uniforms.uPixelRatio.value = dpr;
    this.snowFarMat.uniforms.uPixelRatio.value = dpr;
    this.fireflyMat.uniforms.uPixelRatio.value = dpr;

    if (this.keyLight.shadow.mapSize.width !== shadowSize) {
      this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
      if (this.keyLight.shadow.map) {
        this.keyLight.shadow.map.dispose();
        this.keyLight.shadow.map = null;
      }
    }
    this.updateShadowFrustum(this.currentState.tiles);
  }

  private applySnowUniforms(snow: SnowIntensity): void {
    const sp = SEASON_PALETTES[this.targetSeason];
    const isRain = this.targetSeason === 'summer';
    this.snowNearMat.uniforms.uMode.value = sp.particleMode;
    this.snowFarMat.uniforms.uMode.value = sp.particleMode;
    (this.snowNearMat.uniforms.uColor.value as THREE.Color).copy(sp.particleColor);
    (this.snowNearMat.uniforms.uColorAlt.value as THREE.Color).copy(sp.particleColorAlt);
    (this.snowFarMat.uniforms.uColor.value as THREE.Color).copy(sp.particleColor);
    (this.snowFarMat.uniforms.uColorAlt.value as THREE.Color).copy(sp.particleColorAlt);

    if (snow === 'calm') {
      this.snowNearMat.uniforms.uOpacity.value = 0.0;
      this.snowFarMat.uniforms.uOpacity.value = 0.0;
    } else if (snow === 'light') {
      this.snowNearMat.uniforms.uOpacity.value = isRain ? 0.56 : 0.72;
      this.snowNearMat.uniforms.uFallSpeed.value = isRain ? 13.5 : 1.5;
      this.snowNearMat.uniforms.uWind.value.set(isRain ? -3.8 : 0.75, isRain ? 1.2 : 0.3);

      this.snowFarMat.uniforms.uOpacity.value = isRain ? 0.38 : 0.45;
      this.snowFarMat.uniforms.uFallSpeed.value = isRain ? 11.5 : 1.2;
      this.snowFarMat.uniforms.uWind.value.set(isRain ? -3.2 : 0.6, isRain ? 1.0 : 0.24);
    } else {
      this.snowNearMat.uniforms.uOpacity.value = isRain ? 0.8 : 0.88;
      this.snowNearMat.uniforms.uFallSpeed.value = isRain ? 19.0 : 2.8;
      this.snowNearMat.uniforms.uWind.value.set(isRain ? -5.8 : 2.2, isRain ? 1.8 : 0.85);

      this.snowFarMat.uniforms.uOpacity.value = isRain ? 0.62 : 0.72;
      this.snowFarMat.uniforms.uFallSpeed.value = isRain ? 16.0 : 2.25;
      this.snowFarMat.uniforms.uWind.value.set(isRain ? -4.8 : 1.9, isRain ? 1.5 : 0.72);
    }
  }

  private syncTiles(
    tiles: Record<string, TileRecord>,
    expandedGrid: boolean,
    animateNew: boolean
  ): void {
    const radius = getGridRadius(expandedGrid);

    for (const [key, inst] of this.builtTiles.entries()) {
      if (!tiles[key]) {
        this.tilesGroup.remove(inst.group);
        inst.dispose();
        this.builtTiles.delete(key);
      }
    }

    for (const [key, rec] of Object.entries(tiles)) {
      const existing = this.builtTiles.get(key);
      const neighbors = getNeighborMask(tiles, rec.gx, rec.gz);
      const isNewOrRemodel = !existing || existing.record.moduleId !== rec.moduleId;
      const isRotated = Boolean(existing && existing.record.rotation !== rec.rotation);
      const isNeighborChanged = Boolean(existing && existing.neighborSig !== neighbors.signature);
      const isSeasonChanged = Boolean(existing && existing.builtSeason !== this.targetSeason);

      if (isNewOrRemodel || isRotated || isNeighborChanged || isSeasonChanged) {
        if (existing) {
          this.tilesGroup.remove(existing.group);
          existing.dispose();
        }
        const shouldReveal = animateNew && isNewOrRemodel;
        const inst = buildTileInstance(rec, neighbors, this.mats, this.tex, shouldReveal, this.targetSeason);
        this.tilesGroup.add(inst.group);
        this.builtTiles.set(key, inst);
        if (shouldReveal) {
          this.spawnSparkles(new THREE.Vector3(rec.gx * TILE_SIZE, 0.8, rec.gz * TILE_SIZE), 24, '#f5b352');
        }
      } else if (existing.record.lightsOn !== rec.lightsOn) {
        existing.record = rec;
        this.updateTileLightsVisual(existing, rec.lightsOn);
      } else {
        existing.record = rec;
      }
    }

    for (const slot of this.mistSlots.values()) {
      const inRange = isWithinBounds(slot.gx, slot.gz, radius);
      const unlocked = Boolean(tiles[slot.key]);
      const show = inRange && !unlocked;
      slot.mesh.visible = show;
      slot.hitMesh.visible = show;
      const reachable = show && isPlotReachable(tiles, slot.gx, slot.gz, radius);
      slot.mat.uniforms.uReachable.value = reachable ? 1.0 : 0.0;
    }

    const list: TileWaypoint[] = [];
    for (const inst of this.builtTiles.values()) {
      list.push(...inst.waypoints);
    }
    this.allWaypoints = list;
    this.updateShadowFrustum(tiles);
  }

  private updateTileLightsVisual(inst: BuiltTileInstance, isOn: boolean): void {
    for (const l of inst.lanterns) l.isOn = isOn;
    for (const wm of inst.windowMats) {
      if (wm.emissiveMap === this.tex.windowLitEmissive) {
        wm.map = isOn ? this.tex.windowLitMap : this.tex.windowDarkMap;
        wm.needsUpdate = true;
      }
    }
  }

  private spawnSparkles(center: THREE.Vector3, count: number, colorHex: string, spread = 4.0): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.tex.softGlowMap,
        color: i % 3 === 0 ? '#fff4d2' : colorHex,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * spread;
      sp.position.set(center.x + Math.cos(a) * r, center.y + Math.random() * 0.9, center.z + Math.sin(a) * r);
      this.scene.add(sp);
      this.particles.push({
        mesh: sp,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 0.4),
        life: 0,
        maxLife: 1.3 + Math.random() * 0.9,
        startScale: 0.42 + Math.random() * 0.35,
        endScale: 0.04,
        baseOpacity: 0.9,
      });
    }
  }

  private spawnPlumPetal(origin: THREE.Vector3): void {
    if (this.particles.length > 90) return;
    const mat = new THREE.MeshBasicMaterial({
      color: Math.random() > 0.35 ? '#e8687a' : '#f7b2be',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.08), mat);
    mesh.position.copy(origin).add(
      new THREE.Vector3((Math.random() - 0.5) * 1.3, Math.random() * 0.5, (Math.random() - 0.5) * 1.3)
    );
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vel: new THREE.Vector3(0.28 + Math.random() * 0.25, -0.42 - Math.random() * 0.2, 0.12 + (Math.random() - 0.5) * 0.2),
      life: 0,
      maxLife: 4.5,
      startScale: 1,
      endScale: 0.7,
      baseOpacity: 0.85,
      spin: 2.2 + Math.random() * 2,
    });
  }

  private spawnRipple(pos: THREE.Vector3, colorHex = '#f5cb78', maxScale = 1.65): void {
    const geom = new THREE.RingGeometry(0.18, 0.27, 24);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.08, pos.z);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vel: new THREE.Vector3(0, 0, 0),
      life: 0,
      maxLife: 0.95,
      startScale: 0.4,
      endScale: maxScale,
      baseOpacity: 0.65,
      isRing: true,
    });
  }

  private spawnIncensePuff(origin: THREE.Vector3, burst = false): void {
    if (!burst && this.particles.length > 90) return;
    const count = burst ? 5 : 1;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.tex.snowFlakeMap,
        color: '#dce5f0',
        transparent: true,
        opacity: burst ? 0.34 : 0.2,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(origin).add(
        new THREE.Vector3((Math.random() - 0.5) * 0.12, Math.random() * 0.12, (Math.random() - 0.5) * 0.12)
      );
      this.scene.add(sp);
      this.particles.push({
        mesh: sp,
        vel: new THREE.Vector3(0.08 + (Math.random() - 0.5) * 0.08, 0.42 + Math.random() * 0.18, (Math.random() - 0.5) * 0.08),
        life: 0,
        maxLife: 3.0 + Math.random() * 1.2,
        startScale: 0.16,
        endScale: 0.88,
        baseOpacity: burst ? 0.34 : 0.2,
      });
    }
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const dpr = this.computeSafeDpr(w, h, this.quality);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.resizeBloomHalfRes(w, h);
    this.snowNearMat.uniforms.uPixelRatio.value = dpr;
    this.snowFarMat.uniforms.uPixelRatio.value = dpr;
    this.fireflyMat.uniforms.uPixelRatio.value = dpr;
  };

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.isPointerDown = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.isPointerDown) return;
    const now = performance.now();
    if (now - this.lastHoverCheckMs < 55) return;
    this.lastHoverCheckMs = now;
    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const mistHits = Array.from(this.mistSlots.values())
      .filter((s) => s.hitMesh.visible && s.mat.uniforms.uReachable.value > 0.5)
      .map((s) => s.hitMesh);
    const hits = this.raycaster.intersectObjects(mistHits, false);

    const prev = this.hoveredMistKey;
    if (hits.length > 0) {
      this.hoveredMistKey = hits[0].object.userData.key as string;
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.hoveredMistKey = null;
      const actorHits = this.raycaster.intersectObjects(
        [this.maid.group, this.catManager.group, this.companionManager.group],
        true
      );
      if (actorHits.length > 0) {
        this.renderer.domElement.style.cursor = 'pointer';
      } else {
        this.renderer.domElement.style.cursor = this.buildEditMode ? 'cell' : 'grab';
      }
    }

    if (prev && prev !== this.hoveredMistKey) {
      const slot = this.mistSlots.get(prev);
      if (slot) slot.mat.uniforms.uHover.value = 0;
    }
    if (this.hoveredMistKey) {
      const slot = this.mistSlots.get(this.hoveredMistKey);
      if (slot) slot.mat.uniforms.uHover.value = 1;
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.isPointerDown || e.button !== 0) return;
    this.isPointerDown = false;

    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moved > 6) return;

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // 1. 小宮女（雙擊開啟茶話對話框）
    const maidHits = this.raycaster.intersectObject(this.maid.group, true);
    if (maidHits.length > 0) {
      const now = performance.now();
      this.maid.triggerGreetingBow();
      this.spawnRipple(this.maid.group.position, '#ffd584', 1.4);
      if (now - this.lastMaidClickMs < 420) {
        this.lastMaidClickMs = 0;
        this.callbacks.onMaidDoubleClick();
        return;
      }
      this.lastMaidClickMs = now;
      const line = pickRandom(CLICK_WHISPERS, this.lastWhisper);
      this.lastWhisper = line;
      this.callbacks.onMaidClick(line);
      return;
    }

    // 2. 御貓（點擊撸貓！）
    const catHits = this.raycaster.intersectObject(this.catManager.group, true);
    const catTagged = catHits.find((h) => h.object.userData?.kind === 'cat');
    if (catTagged) {
      const res = this.catManager.petCat(catTagged.object.userData.catId as string);
      if (res) {
        this.spawnSparkles(res.pos.clone().add(new THREE.Vector3(0, 0.35, 0)), 8, '#ffae8a', 0.6);
        this.callbacks.onCatPet(res.name, res.line);
        return;
      }
    }

    // 3. 可選訪客人物
    const compHits = this.raycaster.intersectObject(this.companionManager.group, true);
    const compTagged = compHits.find((h) => h.object.userData?.kind === 'companion');
    if (compTagged) {
      const res = this.companionManager.clickCompanion(compTagged.object.userData.companionId as CompanionId);
      if (res) {
        this.spawnRipple(res.pos, '#f0cc82', 1.2);
        this.callbacks.onCompanionClick(res.name, res.line);
        return;
      }
    }

    // 4. 地塊物件互動
    const tileHits = this.raycaster.intersectObject(this.tilesGroup, true);
    const tagged = tileHits.find((h) => h.object.userData?.kind);
    if (tagged) {
      const data = tagged.object.userData as { kind: string; tileKey?: string };

      if (data.kind === 'bell') {
        this.bellSwingAmp = 0.38;
        this.bellSwingTime = 0;
        this.spawnRipple(tagged.point.clone().setY(tagged.point.y - 0.5), '#f5cb78', 4.8);
        this.callbacks.onBellRing();
        return;
      }

      if (data.kind === 'incense') {
        this.spawnIncensePuff(tagged.point.clone().add(new THREE.Vector3(0, 0.15, 0)), true);
        this.callbacks.onIncenseTouch();
        return;
      }

      if (data.kind === 'snowman') {
        this.snowmanShakeAmp = 0.28;
        this.spawnSparkles(tagged.point.clone().add(new THREE.Vector3(0, 0.5, 0)), 10, '#eef7ff', 0.85);
        this.callbacks.onSnowmanClick();
        return;
      }

      if (data.kind === 'opera') {
        this.spawnRipple(tagged.point.clone().setY(tagged.point.y + 0.08), '#ffd37a', 3.4);
        this.spawnSparkles(tagged.point.clone().add(new THREE.Vector3(0, 0.8, 0)), 14, '#ffbe62', 2.0);
        this.callbacks.onOperaClick();
        return;
      }

      if (this.buildEditMode || e.shiftKey) {
        const tk = data.tileKey;
        if (tk) {
          const [gx, gz] = tk.split(',').map(Number);
          this.setSelectedPlotKey(tk);
          this.callbacks.onSelectPlot(buildSelectedPlot(this.currentState, gx, gz));
          return;
        }
      }

      if (data.kind === 'light_toggle' && data.tileKey) {
        const rec = this.currentState.tiles[data.tileKey];
        if (rec) {
          this.callbacks.onToggleTileLight(data.tileKey, !rec.lightsOn);
          this.spawnRipple(tagged.point.clone().setY(0.15), '#ffba66', 1.2);
          return;
        }
      }

      if (data.kind === 'ground') {
        this.maid.walkTo(tagged.point.clone(), 'stroll');
        this.spawnRipple(tagged.point, '#e8f0ff', 0.95);
        return;
      }
    }

    // 5. 迷霧邊界地塊
    const mistMeshes = Array.from(this.mistSlots.values())
      .filter((s) => s.hitMesh.visible)
      .map((s) => s.hitMesh);
    const mistHits = this.raycaster.intersectObjects(mistMeshes, false);
    if (mistHits.length > 0) {
      const { gx, gz, key } = mistHits[0].object.userData as { gx: number; gz: number; key: string };
      const plot = buildSelectedPlot(this.currentState, gx, gz);
      if (plot.isReachable) {
        this.setSelectedPlotKey(key);
        this.callbacks.onSelectPlot(plot);
      } else {
        this.setSelectedPlotKey(null);
        this.callbacks.onSelectPlot(null);
      }
      return;
    }

    if (this.selectedKey) {
      this.setSelectedPlotKey(null);
      this.callbacks.onSelectPlot(null);
    }
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.elapsed += dt;

    this.fpsFrames++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 1.2) {
      this.callbacks.onFpsSample?.(Math.round(this.fpsFrames / this.fpsTimer));
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    const mood = MOOD_CONFIGS[this.targetTimeOfDay];
    const lerpRate = Math.min(1, dt * 1.9);

    this.skyMat.uniforms.uTime.value = this.elapsed;
    (this.skyMat.uniforms.uTopColor.value as THREE.Color).lerp(mood.skyTop, lerpRate);
    (this.skyMat.uniforms.uMidColor.value as THREE.Color).lerp(mood.skyMid, lerpRate);
    (this.skyMat.uniforms.uHorizonColor.value as THREE.Color).lerp(mood.skyHorizon, lerpRate);
    this.skyMat.uniforms.uStarIntensity.value = THREE.MathUtils.lerp(
      this.skyMat.uniforms.uStarIntensity.value as number,
      mood.starIntensity,
      lerpRate
    );

    this.fog.color.lerp(mood.fogColor, lerpRate);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, mood.fogDensity * 0.72, lerpRate);

    this.keyLight.color.lerp(mood.keyColor, lerpRate);
    this.keyLight.intensity = THREE.MathUtils.lerp(this.keyLight.intensity, mood.keyIntensity, lerpRate);
    this.keyLight.position.lerp(mood.keyPosition, lerpRate * 0.7);

    this.fillLight.color.lerp(mood.fillColor, lerpRate);
    this.fillLight.intensity = THREE.MathUtils.lerp(this.fillLight.intensity, mood.fillIntensity, lerpRate);

    this.hemiLight.color.lerp(mood.hemiSky, lerpRate);
    this.hemiLight.groundColor.lerp(mood.hemiGround, lerpRate);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, mood.hemiIntensity, lerpRate);

    this.celestialMesh.position.copy(this.keyLight.position).normalize().multiplyScalar(148);
    (this.celestialMesh.material as THREE.MeshBasicMaterial).color.lerp(mood.celestialColor, lerpRate);
    (this.celestialGlow.material as THREE.SpriteMaterial).color.lerp(mood.celestialColor, lerpRate);

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
      this.renderer.toneMappingExposure,
      mood.exposure,
      lerpRate
    );
    this.bloomPass.strength = THREE.MathUtils.lerp(this.bloomPass.strength, mood.bloomStrength, lerpRate);
    this.bloomPass.threshold = THREE.MathUtils.lerp(this.bloomPass.threshold, mood.bloomThreshold, lerpRate);

    this.currentLanternScale = THREE.MathUtils.lerp(this.currentLanternScale, mood.lanternScale, lerpRate);
    this.currentWindowScale = THREE.MathUtils.lerp(
      this.currentWindowScale,
      mood.windowEmissiveScale,
      lerpRate
    );
    this.maid.setMoodLanternScale(this.currentLanternScale);

    const sp = SEASON_PALETTES[this.targetSeason];
    this.mats.snow.color.lerp(sp.groundTint, lerpRate);
    this.mats.snow.roughness = THREE.MathUtils.lerp(this.mats.snow.roughness, sp.groundRoughness, lerpRate);
    this.mats.brickSnow.color.lerp(sp.brickTint, lerpRate);
    this.mats.brickSnow.roughness = THREE.MathUtils.lerp(this.mats.brickSnow.roughness, sp.brickRoughness, lerpRate);
    this.seaMat.color.lerp(sp.seaColor, lerpRate);

    if (this.targetSeason === 'winter') {
      (this.snowNearMat.uniforms.uColor.value as THREE.Color).lerp(mood.snowColor, lerpRate);
      (this.snowFarMat.uniforms.uColor.value as THREE.Color).lerp(mood.snowColor, lerpRate);
    }
    this.snowNearMat.uniforms.uTime.value = this.elapsed;
    this.snowFarMat.uniforms.uTime.value = this.elapsed;

    // 夏夜螢火蟲微光
    this.fireflyMat.uniforms.uTime.value = this.elapsed;
    const wantFireflies = sp.hasFireflies && (this.targetTimeOfDay === 'night' || this.targetTimeOfDay === 'dusk');
    this.fireflyMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      this.fireflyMat.uniforms.uOpacity.value as number,
      wantFireflies ? 0.92 : 0.0,
      lerpRate
    );

    // 迷霧面紗
    for (const slot of this.mistSlots.values()) {
      if (!slot.mesh.visible) continue;
      slot.mat.uniforms.uTime.value = this.elapsed;
      (slot.mat.uniforms.uMistColor.value as THREE.Color).lerp(mood.mistColor, lerpRate);
      slot.mat.uniforms.uSelected.value = this.selectedKey === slot.key ? 1.0 : 0.0;
    }

    if (this.selectionRing.visible) {
      (this.selectionRing.material as THREE.MeshBasicMaterial).opacity =
        0.58 + 0.3 * Math.sin(this.elapsed * 3.0);
    }

    const windPower = this.targetSnow === 'heavy' ? 1.8 : this.targetSnow === 'calm' ? 0.45 : 1.0;

    // 外廓城門宮燈與護城河水面
    if (this.perimeter && this.perimeter.group.visible) {
      for (const wm of this.perimeter.waterMats) {
        wm.uniforms.uTime.value = this.elapsed;
        wm.uniforms.uLanternGlow.value = this.currentLanternScale * 0.75;
        (wm.uniforms.uDeepColor.value as THREE.Color).lerp(sp.waterDeep, lerpRate);
        (wm.uniforms.uShallowColor.value as THREE.Color).lerp(sp.waterShallow, lerpRate);
        (wm.uniforms.uSkyTint.value as THREE.Color).lerp(mood.skyHorizon, lerpRate);
        wm.uniforms.uIceAmount.value = THREE.MathUtils.lerp(wm.uniforms.uIceAmount.value as number, sp.iceAmount, lerpRate);
      }
      for (const lan of this.perimeter.lanterns) {
        lan.pivot.rotation.z = Math.sin(this.elapsed * 1.4 + lan.phase) * 0.05 * windPower;
        const fl = 0.94 + Math.sin(this.elapsed * 4.5 + lan.phase) * 0.05;
        lan.bodyMat.emissiveIntensity = lan.baseEmissive * Math.max(0.35, this.currentLanternScale) * fl;
        if (lan.glowSprite) {
          (lan.glowSprite.material as THREE.SpriteMaterial).opacity = Math.min(0.75, 0.48 * this.currentLanternScale * fl);
        }
        if (lan.groundPool) {
          (lan.groundPool.material as THREE.MeshBasicMaterial).opacity = Math.min(
            0.52,
            (lan.basePoolOpacity ?? 0.3) * this.currentLanternScale * fl
          );
        }
      }
    }

    // 已建地塊更新
    this.smokeTimer -= dt;
    const emitSmokeNow = this.smokeTimer <= 0;
    if (emitSmokeNow) this.smokeTimer = 0.85;

    this.petalTimer -= dt;
    const emitPetalNow = this.petalTimer <= 0;
    if (emitPetalNow) this.petalTimer = 0.75;

    if (this.bellSwingAmp > 0.002) {
      this.bellSwingTime += dt * 4.4;
      this.bellSwingAmp *= Math.pow(0.45, dt);
    }
    if (this.snowmanShakeAmp > 0.002) {
      this.snowmanShakeAmp *= Math.pow(0.18, dt);
    }

    const candidates: Array<{ x: number; y: number; z: number; intensity: number; distSq: number }> = [];
    const focus = this.controls.target;

    for (const inst of this.builtTiles.values()) {
      if (inst.revealProgress < 1) {
        inst.revealProgress = Math.min(1, inst.revealProgress + dt * 1.15);
        const ease = 1 - Math.pow(1 - inst.revealProgress, 3);
        inst.contentGroup.position.y = THREE.MathUtils.lerp(-2.4, 0, ease);
        const sc = THREE.MathUtils.lerp(0.92, 1, ease);
        inst.contentGroup.scale.set(sc, sc, sc);
      }

      for (const lan of inst.lanterns) {
        lan.pivot.rotation.z = Math.sin(this.elapsed * 1.45 + lan.phase) * 0.055 * windPower;
        lan.pivot.rotation.x = Math.cos(this.elapsed * 1.15 + lan.phase) * 0.03 * windPower;
        const flicker = 0.93 + Math.sin(this.elapsed * 4.8 + lan.phase) * 0.05 + Math.sin(this.elapsed * 9.7 + lan.phase * 2) * 0.02;

        if (lan.glowSprite) {
          (lan.glowSprite.material as THREE.SpriteMaterial).opacity = lan.isOn
            ? Math.min(0.8, 0.52 * this.currentLanternScale * flicker)
            : 0;
        }
        if (lan.groundPool) {
          (lan.groundPool.material as THREE.MeshBasicMaterial).opacity = lan.isOn
            ? Math.min(0.62, (lan.basePoolOpacity ?? 0.32) * this.currentLanternScale * flicker)
            : 0;
        }
        if (!inst.windowMats.includes(lan.bodyMat)) {
          lan.bodyMat.emissiveIntensity = lan.isOn
            ? lan.baseEmissive * Math.max(0.35, this.currentLanternScale) * flicker
            : 0;
        }
        if (inst.record.lightsOn && lan.lightAnchor && lan.isOn) {
          lan.lightAnchor.getWorldPosition(this.lightAnchorTemp);
          const dx = this.lightAnchorTemp.x - focus.x;
          const dz = this.lightAnchorTemp.z - focus.z;
          candidates.push({
            x: this.lightAnchorTemp.x,
            y: this.lightAnchorTemp.y,
            z: this.lightAnchorTemp.z,
            intensity: lan.baseLightIntensity * this.currentLanternScale * flicker,
            distSq: dx * dx + dz * dz,
          });
        }
      }

      for (const wm of inst.windowMats) {
        if (wm.emissiveMap === this.tex.windowLitEmissive) {
          wm.emissiveIntensity = inst.record.lightsOn ? this.currentWindowScale : 0;
        } else {
          wm.emissiveIntensity = inst.record.lightsOn ? 0.4 * Math.max(0.25, this.currentWindowScale) : 0.05;
        }
      }

      for (const gm of inst.garlandMats) {
        gm.emissiveIntensity = inst.record.lightsOn ? 2.1 * Math.max(0.35, this.currentLanternScale) : 0;
      }

      for (const sw of inst.swayTargets) {
        sw.object.rotation.z = Math.sin(this.elapsed * 1.1 + sw.phase) * sw.amount * windPower;
        sw.object.rotation.x = Math.cos(this.elapsed * 0.85 + sw.phase) * sw.amount * 0.55 * windPower;
      }

      for (const sm of inst.snowmanPivots) {
        sm.rotation.z = this.snowmanShakeAmp > 0.002 ? Math.sin(this.elapsed * 26) * this.snowmanShakeAmp : 0;
      }

      for (const waterMat of inst.waterMats) {
        waterMat.uniforms.uTime.value = this.elapsed;
        waterMat.uniforms.uLanternGlow.value = inst.record.lightsOn ? this.currentLanternScale : 0.16;
        (waterMat.uniforms.uDeepColor.value as THREE.Color).lerp(sp.waterDeep, lerpRate);
        (waterMat.uniforms.uShallowColor.value as THREE.Color).lerp(sp.waterShallow, lerpRate);
        (waterMat.uniforms.uSkyTint.value as THREE.Color).lerp(mood.skyHorizon, lerpRate);
        waterMat.uniforms.uIceAmount.value = THREE.MathUtils.lerp(waterMat.uniforms.uIceAmount.value as number, sp.iceAmount, lerpRate);
      }

      for (const wfm of inst.waterfallMats) {
        wfm.uniforms.uTime.value = this.elapsed;
      }

      for (const ol of inst.orbitLanterns) {
        const a = this.elapsed * ol.speed + ol.phase;
        ol.obj.position.set(
          Math.cos(a) * ol.radius,
          ol.y + Math.sin(this.elapsed * 1.9 + ol.phase) * 0.02,
          Math.sin(a) * ol.radius
        );
        ol.obj.rotation.y = -a;
      }

      for (const koi of inst.koiList) {
        const t = this.elapsed * koi.speed + koi.phase;
        const nx = koi.center.x + Math.cos(t) * koi.radiusX;
        const nz = koi.center.z + Math.sin(t * 2) * koi.radiusZ * 0.5;
        const dx = nx - koi.mesh.position.x;
        const dz = nz - koi.mesh.position.z;
        koi.mesh.position.set(nx, koi.center.y, nz);
        if (Math.hypot(dx, dz) > 0.0001) {
          koi.mesh.rotation.y = Math.atan2(dx, dz);
        }
      }

      if (inst.bellPivot && this.bellSwingAmp > 0.002) {
        inst.bellPivot.rotation.z = Math.sin(this.bellSwingTime) * this.bellSwingAmp;
      }

      if (emitSmokeNow && inst.smokeAnchors.length > 0) {
        for (const anchor of inst.smokeAnchors) {
          if (Math.random() > 0.35) this.spawnIncensePuff(anchor, false);
        }
      }
      if (emitPetalNow && inst.plumAnchors.length > 0) {
        for (const anchor of inst.plumAnchors) {
          if (Math.random() > 0.55) this.spawnPlumPetal(anchor);
        }
      }
    }

    // 動態 3 盞實體點光源池
    candidates.sort((a, b) => a.distSq - b.distSq);
    for (let i = 0; i < this.pointLightPool.length; i++) {
      const pl = this.pointLightPool[i];
      const c = candidates[i];
      if (c) {
        pl.position.set(c.x, c.y, c.z);
        pl.intensity = THREE.MathUtils.lerp(pl.intensity, c.intensity, Math.min(1, dt * 8));
      } else {
        pl.intensity = THREE.MathUtils.lerp(pl.intensity, 0, Math.min(1, dt * 8));
      }
    }

    // 小宮女、御貓、可選訪客與高空雪鳥
    this.maid.update(
      dt,
      this.elapsed,
      this.allWaypoints,
      this.scene,
      (activity) => {
        const line = pickRandom(ACTIVITY_WHISPERS[activity], this.lastWhisper);
        this.lastWhisper = line;
        this.callbacks.onMaidWhisper(line, activity);
      },
      () => this.callbacks.onWalkStep()
    );
    this.catManager.update(dt, this.elapsed, this.allWaypoints, this.maid.group.position);
    this.companionManager.update(
      dt,
      this.elapsed,
      this.allWaypoints,
      this.maid.group.position,
      this.currentLanternScale
    );

    for (const b of this.birds) {
      const a = this.elapsed * b.speed + b.phase;
      const nx = Math.cos(a) * b.radius;
      const nz = Math.sin(a) * b.radius;
      b.group.position.set(nx, b.height + Math.sin(this.elapsed * 0.9 + b.phase) * 0.65, nz);
      b.group.rotation.y = -a;
      const flap = Math.sin(this.elapsed * 5.2 + b.phase * 3) * 0.35;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }

    // 升空孔明燈
    for (let i = this.skyLanterns.length - 1; i >= 0; i--) {
      const sl = this.skyLanterns[i];
      sl.life += dt;
      if (sl.life >= sl.maxLife) {
        this.scene.remove(sl.group);
        sl.group.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
            (o.material as THREE.Material).dispose();
          } else if (o instanceof THREE.Sprite) {
            o.material.dispose();
          }
        });
        this.skyLanterns.splice(i, 1);
        continue;
      }
      sl.group.position.y += sl.velY * dt;
      sl.group.position.x += (sl.driftX + Math.sin(this.elapsed * 0.7 + sl.phase) * 0.28) * dt;
      sl.group.position.z += (sl.driftZ + Math.cos(this.elapsed * 0.6 + sl.phase) * 0.22) * dt;
      sl.group.rotation.z = Math.sin(this.elapsed * 1.4 + sl.phase) * 0.08;
      const fade = sl.life > sl.maxLife - 4 ? (sl.maxLife - sl.life) / 4 : Math.min(1, sl.life * 1.2);
      sl.group.scale.setScalar(0.85 + 0.15 * fade);
    }

    // 升空煙火彈更新
    for (let i = this.fireworkShells.length - 1; i >= 0; i--) {
      const fw = this.fireworkShells[i];
      fw.mesh.position.y += fw.velY * dt;
      fw.velY *= Math.pow(0.72, dt);
      if (fw.mesh.position.y >= fw.targetY || fw.velY < 2.2) {
        this.burstFirework(fw.mesh.position.clone(), fw.colorHex);
        this.scene.remove(fw.mesh);
        fw.mesh.material.dispose();
        this.fireworkShells.splice(i, 1);
      }
    }

    // 跟隨視角與電影巡遊鏡頭
    if (this.cameraMode === 'follow') {
      this.tempVec.copy(this.maid.group.position);
      this.tempVec.y += 0.95;
      this.tempDelta.copy(this.tempVec).sub(this.controls.target).multiplyScalar(Math.min(1, dt * 3.2));
      this.controls.target.add(this.tempDelta);
      this.camera.position.add(this.tempDelta);
    } else if (this.cameraMode === 'cruise' && !this.isPointerDown) {
      this.cruiseAngle += dt * 0.085;
      const baseR = this.currentState.expandedGrid ? 48 : this.builtTiles.size >= 16 ? 38 : 22;
      const r = baseR + Math.sin(this.elapsed * 0.14) * 7.5;
      const camY = baseR * 0.56 + Math.cos(this.elapsed * 0.11) * 5.2;
      this.tempVec.set(Math.sin(this.cruiseAngle) * r, Math.max(10, camY), Math.cos(this.cruiseAngle) * r);
      this.camera.position.lerp(this.tempVec, Math.min(1, dt * 1.4));
      this.tempDelta.set(Math.sin(this.elapsed * 0.09) * 3, 1.2, Math.cos(this.elapsed * 0.09) * 3);
      this.controls.target.lerp(this.tempDelta, Math.min(1, dt * 1.4));
    }

    this.controls.update();

    const head = this.maid.getHeadWorldPosition(this.tempVec);
    head.project(this.camera);
    const inFront = head.z < 1 && head.z > -1;
    const sx = (head.x * 0.5 + 0.5) * this.container.clientWidth;
    const sy = (-head.y * 0.5 + 0.5) * this.container.clientHeight;
    this.callbacks.onMaidScreenPos(sx, sy, inFront);

    // 短暫特效粒子
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        if (p.mesh instanceof THREE.Sprite) {
          p.mesh.material.dispose();
        } else {
          p.mesh.geometry.dispose();
          (p.mesh.material as THREE.Material).dispose();
        }
        this.particles.splice(i, 1);
        continue;
      }
      const k = p.life / p.maxLife;
      if (p.gravity) p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.spin && p.mesh instanceof THREE.Mesh) {
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * 0.7 * dt;
      }
      const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, p.isRing ? 1 - Math.pow(1 - k, 2) : k);
      p.mesh.scale.setScalar(sc);
      if (p.mesh instanceof THREE.Sprite) {
        p.mesh.material.opacity = p.baseOpacity * Math.sin(Math.min(1, k) * Math.PI);
      } else {
        (p.mesh.material as THREE.MeshBasicMaterial).opacity =
          p.spin ? p.baseOpacity * (1 - k) : (1 - k) * p.baseOpacity;
      }
    }

    if (this.useBloom) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);

    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);

    if (this.perimeter) {
      this.scene.remove(this.perimeter.group);
      this.perimeter.dispose();
      this.perimeter = null;
    }

    for (const inst of this.builtTiles.values()) {
      this.tilesGroup.remove(inst.group);
      inst.dispose();
    }
    this.builtTiles.clear();

    for (const slot of this.mistSlots.values()) slot.mat.dispose();
    this.mistSlots.clear();

    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      if (p.mesh instanceof THREE.Sprite) p.mesh.material.dispose();
      else {
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
      }
    }
    this.particles.length = 0;

    for (const sl of this.skyLanterns) this.scene.remove(sl.group);
    this.skyLanterns.length = 0;

    this.maid.dispose(this.scene);
    this.catManager.dispose();
    this.companionManager.dispose();
    this.skyMat.dispose();
    this.snowNearMat.dispose();
    this.snowFarMat.dispose();
    this.snowNearPts.geometry.dispose();
    this.snowFarPts.geometry.dispose();
    this.fireflyMat.dispose();
    this.fireflyPts.geometry.dispose();
    for (const fw of this.fireworkShells) this.scene.remove(fw.mesh);
    this.fireworkShells.length = 0;
    this.mats.dispose();
    this.tex.dispose();
    this.controls.dispose();
    this.composer.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
