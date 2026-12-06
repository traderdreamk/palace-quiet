import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GRID_RADIUS, TILE_SIZE } from '../data/modules';
import { ACTIVITY_WHISPERS, CLICK_WHISPERS, pickRandom } from '../data/whispers';
import { buildSelectedPlot, getAllGridCoords, getNeighborMask, isPlotReachable } from '../state/palaceState';
import type {
  CameraMode,
  EngineCallbacks,
  PalaceSaveState,
  QualityPreset,
  SnowIntensity,
  TileRecord,
  TimeOfDay,
} from '../types/palace';
import { createMaterialLibrary, type MaterialLibrary } from './builders/architecture';
import { PalaceMaid } from './builders/palaceMaid';
import { buildTileInstance, type BuiltTileInstance, type TileWaypoint } from './builders/tileFactory';
import { MOOD_CONFIGS } from './lighting';
import { createMistTileMaterial, createSkyMaterial, createSnowMaterial } from './shaders';
import { createTextureLibrary, type TextureLibrary } from './textures';

interface EphemeralParticle {
  mesh: THREE.Sprite | THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  isRing?: boolean;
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

  // 雙層飄雪
  private readonly snowNearMat: THREE.ShaderMaterial;
  private readonly snowFarMat: THREE.ShaderMaterial;
  private snowNearPts: THREE.Points;
  private snowFarPts: THREE.Points;

  // 場景地塊與迷霧
  private readonly tilesGroup = new THREE.Group();
  private readonly mistGroup = new THREE.Group();
  private readonly builtTiles = new Map<string, BuiltTileInstance>();
  private readonly mistSlots = new Map<string, MistSlot>();
  private allWaypoints: TileWaypoint[] = [];
  private readonly selectionRing: THREE.Mesh;

  // 角色
  private readonly maid: PalaceMaid;

  // 互動與特效粒子
  private readonly particles: EphemeralParticle[] = [];
  private smokeTimer = 0;
  private bellSwingAmp = 0;
  private bellSwingTime = 0;
  private lastWhisper = '';

  // 狀態快取
  private currentState: PalaceSaveState;
  private quality: QualityPreset;
  private cameraMode: CameraMode = 'overview';
  private buildEditMode = false;
  private selectedKey: string | null = null;
  private hoveredMistKey: string | null = null;
  private useBloom = true;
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
  private readonly followTargetSmooth = new THREE.Vector3();

  constructor(container: HTMLElement, initialState: PalaceSaveState, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentState = initialState;
    this.quality = initialState.settings.quality;
    this.targetTimeOfDay = initialState.settings.timeOfDay;
    this.targetSnow = initialState.settings.snow;
    this.useBloom = initialState.settings.bloom;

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
    this.fog = new THREE.FogExp2(mood.fogColor.getHex(), mood.fogDensity);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.4, 240);
    this.camera.position.set(14.5, 13.5, 16.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.target.set(0, 0.9, 0.2);
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 58;
    this.controls.minPolarAngle = 0.28;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.screenSpacePanning = false;

    // 後處理（柔和絲絨 Bloom 光暈）
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      mood.bloomStrength,
      0.58,
      mood.bloomThreshold
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // 貼圖與材質庫
    this.tex = createTextureLibrary(this.renderer.capabilities.getMaxAnisotropy());
    this.mats = createMaterialLibrary(this.tex);

    // 天穹
    this.skyMat = createSkyMaterial();
    this.skyMat.uniforms.uTopColor.value.copy(mood.skyTop);
    this.skyMat.uniforms.uMidColor.value.copy(mood.skyMid);
    this.skyMat.uniforms.uHorizonColor.value.copy(mood.skyHorizon);
    this.skyMat.uniforms.uStarIntensity.value = mood.starIntensity;
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(165, 32, 20), this.skyMat);
    this.scene.add(skyDome);

    // 天體（冬夜清月／冬日暖陽）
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
    this.celestialGlow.scale.set(22, 22, 1);
    this.celestialMesh.add(this.celestialGlow);
    this.celestialMesh.position.copy(mood.keyPosition).normalize().multiplyScalar(118);
    this.scene.add(this.celestialMesh);

    // 燈光系統
    this.hemiLight = new THREE.HemisphereLight(mood.hemiSky, mood.hemiGround, mood.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(mood.keyColor, mood.keyIntensity);
    this.keyLight.position.copy(mood.keyPosition);
    this.keyLight.castShadow = true;
    const shadowRange = 32;
    this.keyLight.shadow.camera.left = -shadowRange;
    this.keyLight.shadow.camera.right = shadowRange;
    this.keyLight.shadow.camera.top = shadowRange;
    this.keyLight.shadow.camera.bottom = -shadowRange;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 110;
    this.keyLight.shadow.bias = -0.00055;
    this.keyLight.shadow.normalBias = 0.035;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(mood.fillColor, mood.fillIntensity);
    this.fillLight.position.set(20, 14, 24);
    this.scene.add(this.fillLight);

    // 固定 3 盞動態實體點光源池（+ 小宮女 1 盞 = 全場恆定 4 盞，蓋滿 25 境也不掉幀！）
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight('#ff9c3e', 0, 12.5, 1.55);
      pl.position.set(0, -50, 0);
      this.scene.add(pl);
      this.pointLightPool.push(pl);
    }

    // 無盡素雪雲海基底 + 遠處淡墨皇城角樓剪影
    this.distantWorld = this.buildDistantHorizon();
    this.scene.add(this.distantWorld);

    // 地塊與水墨迷霧容器
    this.scene.add(this.tilesGroup);
    this.scene.add(this.mistGroup);

    // 選取框金線
    this.selectionRing = this.createSelectionRing();
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    // 建立所有迷霧格位
    this.initMistSlots();

    // 同步初始地塊（不播破霧動畫）
    this.syncTiles(initialState.tiles, false);

    // 小宮女角色
    this.maid = new PalaceMaid(this.tex, this.scene);
    this.maid.setSnowIntensity(this.targetSnow);
    this.maid.setMoodLanternScale(mood.lanternScale);
    this.scene.add(this.maid.group);

    // 雙層 GPU 飄雪
    this.snowNearMat = createSnowMaterial(this.tex.snowFlakeMap);
    this.snowFarMat = createSnowMaterial(this.tex.snowFlakeMap);
    this.snowNearPts = this.createSnowPoints(1100, this.snowNearMat, 1.35, 2.4);
    this.snowFarPts = this.createSnowPoints(1600, this.snowFarMat, 0.65, 1.2);
    this.scene.add(this.snowNearPts, this.snowFarPts);

    this.applyQuality(this.quality);
    this.applySnowUniforms(this.targetSnow);

    // 綁定事件
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);

    this.lastFrameTime = performance.now();
    this.animate();
  }

  private buildDistantHorizon(): THREE.Group {
    const g = new THREE.Group();

    // 廣闊微藍雪海底座
    const sea = new THREE.Mesh(
      new THREE.CircleGeometry(145, 48),
      new THREE.MeshStandardMaterial({
        color: '#203047',
        roughness: 0.96,
        metalness: 0.02,
      })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.82;
    sea.receiveShadow = true;
    g.add(sea);

    // 遠景淡墨重山剪影
    const mountainMat = new THREE.MeshStandardMaterial({
      color: '#17253a',
      roughness: 1.0,
      flatShading: true,
    });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.14;
      const dist = 76 + (i % 4) * 11;
      const h = 11 + (i % 5) * 4.8;
      const r = 16 + (i % 3) * 7;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mountainMat);
      peak.position.set(Math.cos(a) * dist, h * 0.35 - 2.5, Math.sin(a) * dist);
      peak.rotation.y = i * 0.9;
      g.add(peak);
    }

    // 遠方極淡的宮牆角樓輪廓（讓玩家知道自己身在龐大皇城深處）
    const silMat = new THREE.MeshStandardMaterial({
      color: '#1e2c40',
      roughness: 0.95,
    });
    const distWallR = (GRID_RADIUS + 2.1) * TILE_SIZE;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const tower = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(5.5, 5.2, 5.5), silMat);
      base.position.y = 1.8;
      const r1 = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.2, 4), silMat);
      r1.rotation.y = Math.PI / 4;
      r1.position.y = 5.5;
      const r2 = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.4, 4), silMat);
      r2.rotation.y = Math.PI / 4;
      r2.position.y = 7.4;
      tower.add(base, r1, r2);
      tower.position.set(Math.cos(a) * distWallR, -0.8, Math.sin(a) * distWallR);
      g.add(tower);
    }

    return g;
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
    mesh.position.y = 0.14;
    return mesh;
  }

  private initMistSlots(): void {
    const coords = getAllGridCoords();
    const planeGeo = new THREE.PlaneGeometry(TILE_SIZE * 1.06, TILE_SIZE * 1.06, 4, 4);
    const hitGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.96, TILE_SIZE * 0.96);

    for (const { gx, gz, key } of coords) {
      const mat = createMistTileMaterial();
      mat.uniforms.uSeed.value = gx * 3.7 + gz * 7.1 + 12.3;
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(gx * TILE_SIZE, 0.35, gz * TILE_SIZE);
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
      speeds[i] = 0.72 + Math.random() * 0.6;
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

  public applyState(nextState: PalaceSaveState): void {
    this.currentState = nextState;
    this.targetTimeOfDay = nextState.settings.timeOfDay;
    if (this.targetSnow !== nextState.settings.snow) {
      this.targetSnow = nextState.settings.snow;
      this.applySnowUniforms(this.targetSnow);
      this.maid.setSnowIntensity(this.targetSnow);
    }
    this.useBloom = nextState.settings.bloom;
    if (this.quality !== nextState.settings.quality) {
      this.quality = nextState.settings.quality;
      this.applyQuality(this.quality);
    }
    this.syncTiles(nextState.tiles, true);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    if (mode === 'follow') {
      this.followTargetSmooth.copy(this.maid.group.position).add(new THREE.Vector3(0, 0.9, 0));
      this.controls.minDistance = 4.2;
      this.controls.maxDistance = 16;
    } else {
      this.controls.minDistance = 6.2;
      this.controls.maxDistance = 58;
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
      this.selectionRing.position.set(gx * TILE_SIZE, 0.14, gz * TILE_SIZE);
      this.selectionRing.visible = true;
    }
  }

  public resetCamera(): void {
    this.cameraMode = 'overview';
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 58;
    const count = this.builtTiles.size;
    const dist = 16.5 + Math.min(18, Math.sqrt(count) * 4.2);
    this.camera.position.set(dist * 0.85, dist * 0.78, dist * 0.95);
    this.controls.target.set(0, 0.9, 0.2);
    this.controls.update();
  }

  private computeSafeDpr(w: number, h: number, preset: QualityPreset): number {
    const rawDpr = window.devicePixelRatio || 1;
    // 依像素總量上限避免在 4K 高縮放螢幕上意外超採樣成 6K/8K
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
    // Bloom 本質是柔焦光暈，半解析度畫面更滑順且省下約 75% GPU 填充率
    const bw = Math.max(256, Math.floor(w * 0.45));
    const bh = Math.max(256, Math.floor(h * 0.45));
    this.bloomPass.setSize(bw, bh);
  }

  private updateShadowFrustum(tiles: Record<string, TileRecord>): void {
    let maxExtent = 0;
    for (const rec of Object.values(tiles)) {
      maxExtent = Math.max(maxExtent, Math.abs(rec.gx), Math.abs(rec.gz));
    }
    const range = maxExtent * TILE_SIZE + 9.5;
    const cam = this.keyLight.shadow.camera;
    if (Math.abs(cam.right - range) > 0.1) {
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
      this.snowNearPts.geometry.setDrawRange(0, 1100);
      this.snowFarPts.geometry.setDrawRange(0, 1600);
    } else if (preset === 'high') {
      shadowSize = 1536;
      this.snowNearPts.visible = true;
      this.snowFarPts.visible = true;
      this.snowNearPts.geometry.setDrawRange(0, 750);
      this.snowFarPts.geometry.setDrawRange(0, 1000);
    } else {
      shadowSize = 1024;
      this.snowNearPts.visible = true;
      this.snowFarPts.visible = false;
      this.snowNearPts.geometry.setDrawRange(0, 500);
    }

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.resizeBloomHalfRes(w, h);

    this.snowNearMat.uniforms.uPixelRatio.value = dpr;
    this.snowFarMat.uniforms.uPixelRatio.value = dpr;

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
    if (snow === 'calm') {
      this.snowNearMat.uniforms.uOpacity.value = 0.0;
      this.snowFarMat.uniforms.uOpacity.value = 0.0;
    } else if (snow === 'light') {
      this.snowNearMat.uniforms.uOpacity.value = 0.78;
      this.snowNearMat.uniforms.uFallSpeed.value = 1.65;
      this.snowNearMat.uniforms.uWind.value.set(0.65, 0.28);

      this.snowFarMat.uniforms.uOpacity.value = 0.52;
      this.snowFarMat.uniforms.uFallSpeed.value = 1.3;
      this.snowFarMat.uniforms.uWind.value.set(0.55, 0.22);
    } else {
      this.snowNearMat.uniforms.uOpacity.value = 0.96;
      this.snowNearMat.uniforms.uFallSpeed.value = 3.2;
      this.snowNearMat.uniforms.uWind.value.set(2.4, 0.95);

      this.snowFarMat.uniforms.uOpacity.value = 0.85;
      this.snowFarMat.uniforms.uFallSpeed.value = 2.6;
      this.snowFarMat.uniforms.uWind.value.set(2.1, 0.8);
    }
  }

  private syncTiles(tiles: Record<string, TileRecord>, animateNew: boolean): void {
    // 移除已不存在的地塊（例如重置存檔）
    for (const [key, inst] of this.builtTiles.entries()) {
      if (!tiles[key]) {
        this.tilesGroup.remove(inst.group);
        inst.dispose();
        this.builtTiles.delete(key);
      }
    }

    // 新增或更新地塊（含四鄰自動接路重建）
    for (const [key, rec] of Object.entries(tiles)) {
      const existing = this.builtTiles.get(key);
      const neighbors = getNeighborMask(tiles, rec.gx, rec.gz);
      const isNewOrRemodel =
        !existing || existing.record.moduleId !== rec.moduleId;
      const isRotated = Boolean(existing && existing.record.rotation !== rec.rotation);
      const isNeighborChanged = Boolean(existing && existing.neighborSig !== neighbors.signature);

      if (isNewOrRemodel || isRotated || isNeighborChanged) {
        if (existing) {
          this.tilesGroup.remove(existing.group);
          existing.dispose();
        }
        const shouldReveal = animateNew && isNewOrRemodel;
        const inst = buildTileInstance(rec, neighbors, this.mats, this.tex, shouldReveal);
        this.tilesGroup.add(inst.group);
        this.builtTiles.set(key, inst);
        if (shouldReveal) {
          this.spawnBuildSparkles(new THREE.Vector3(rec.gx * TILE_SIZE, 0.8, rec.gz * TILE_SIZE));
        }
      } else if (existing.record.lightsOn !== rec.lightsOn) {
        existing.record = rec;
        this.updateTileLightsVisual(existing, rec.lightsOn);
      } else {
        existing.record = rec;
      }
    }

    // 重建迷霧格位可見度與可拓荒狀態
    for (const slot of this.mistSlots.values()) {
      const unlocked = Boolean(tiles[slot.key]);
      slot.mesh.visible = !unlocked;
      slot.hitMesh.visible = !unlocked;
      const reachable = !unlocked && isPlotReachable(tiles, slot.gx, slot.gz);
      slot.mat.uniforms.uReachable.value = reachable ? 1.0 : 0.0;
    }

    // 彙整所有可供小宮女漫步的座標點
    const list: TileWaypoint[] = [];
    for (const inst of this.builtTiles.values()) {
      list.push(...inst.waypoints);
    }
    this.allWaypoints = list;
    this.updateShadowFrustum(tiles);
  }

  private updateTileLightsVisual(inst: BuiltTileInstance, isOn: boolean): void {
    for (const l of inst.lanterns) {
      l.isOn = isOn;
    }
    for (const wm of inst.windowMats) {
      if (wm.emissiveMap === this.tex.windowLitEmissive) {
        wm.map = isOn ? this.tex.windowLitMap : this.tex.windowDarkMap;
        wm.needsUpdate = true;
      }
    }
  }

  private spawnBuildSparkles(center: THREE.Vector3): void {
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.tex.softGlowMap,
        color: i % 3 === 0 ? '#fff4d2' : '#f5b352',
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 4.2;
      sp.position.set(center.x + Math.cos(a) * r, 0.25 + Math.random() * 1.4, center.z + Math.sin(a) * r);
      this.scene.add(sp);
      this.particles.push({
        mesh: sp,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.9 + Math.random() * 1.4, (Math.random() - 0.5) * 0.4),
        life: 0,
        maxLife: 1.5 + Math.random() * 1.1,
        startScale: 0.45 + Math.random() * 0.4,
        endScale: 0.04,
      });
    }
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
      isRing: true,
    });
  }

  private spawnIncensePuff(origin: THREE.Vector3, burst = false): void {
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
        maxLife: 3.2 + Math.random() * 1.4,
        startScale: 0.16,
        endScale: 0.92,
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
    if (now - this.lastHoverCheckMs < 50) return;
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
      // 檢查是否指到小宮女、鐘或香爐
      const inter = this.raycaster.intersectObjects([this.maid.group, this.tilesGroup], true);
      const top = inter.find((h) => h.object.userData?.kind && h.object.userData.kind !== 'ground');
      this.renderer.domElement.style.cursor = top ? 'pointer' : this.buildEditMode ? 'cell' : 'grab';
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
    if (moved > 6) return; // 視為旋轉鏡頭拖曳，不觸發點擊

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // 1. 優先偵測小宮女
    const maidHits = this.raycaster.intersectObject(this.maid.group, true);
    if (maidHits.length > 0) {
      this.maid.triggerGreetingBow();
      this.spawnRipple(this.maid.group.position, '#ffd584', 1.4);
      const line = pickRandom(CLICK_WHISPERS, this.lastWhisper);
      this.lastWhisper = line;
      this.callbacks.onMaidClick(line);
      return;
    }

    // 2. 偵測已建地塊上的互動物件
    const tileHits = this.raycaster.intersectObject(this.tilesGroup, true);
    const tagged = tileHits.find((h) => h.object.userData?.kind);
    if (tagged) {
      const data = tagged.object.userData as { kind: string; tileKey?: string };

      if (data.kind === 'bell') {
        this.bellSwingAmp = 0.36;
        this.bellSwingTime = 0;
        this.spawnRipple(tagged.point.clone().setY(tagged.point.y - 0.5), '#f5cb78', 4.5);
        this.callbacks.onBellRing();
        return;
      }

      if (data.kind === 'incense') {
        this.spawnIncensePuff(tagged.point.clone().add(new THREE.Vector3(0, 0.15, 0)), true);
        this.callbacks.onIncenseTouch();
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

    // 3. 偵測迷霧邊界地塊（撥霧拓城）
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

    // 點擊空白處取消選取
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

    // FPS 抽樣（供畫質設定顯示參考）
    this.fpsFrames++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 1.2) {
      if (this.callbacks.onFpsSample) {
        this.callbacks.onFpsSample(Math.round(this.fpsFrames / this.fpsTimer));
      }
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    // 1. 時辰光影平滑過渡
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
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, mood.fogDensity, lerpRate);

    this.keyLight.color.lerp(mood.keyColor, lerpRate);
    this.keyLight.intensity = THREE.MathUtils.lerp(this.keyLight.intensity, mood.keyIntensity, lerpRate);
    this.keyLight.position.lerp(mood.keyPosition, lerpRate * 0.7);

    this.fillLight.color.lerp(mood.fillColor, lerpRate);
    this.fillLight.intensity = THREE.MathUtils.lerp(this.fillLight.intensity, mood.fillIntensity, lerpRate);

    this.hemiLight.color.lerp(mood.hemiSky, lerpRate);
    this.hemiLight.groundColor.lerp(mood.hemiGround, lerpRate);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, mood.hemiIntensity, lerpRate);

    this.celestialMesh.position.copy(this.keyLight.position).normalize().multiplyScalar(118);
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

    // 雪花顏色與時間更新
    (this.snowNearMat.uniforms.uColor.value as THREE.Color).lerp(mood.snowColor, lerpRate);
    (this.snowFarMat.uniforms.uColor.value as THREE.Color).lerp(mood.snowColor, lerpRate);
    this.snowNearMat.uniforms.uTime.value = this.elapsed;
    this.snowFarMat.uniforms.uTime.value = this.elapsed;

    // 2. 更新所有迷霧面紗
    for (const slot of this.mistSlots.values()) {
      if (!slot.mesh.visible) continue;
      slot.mat.uniforms.uTime.value = this.elapsed;
      (slot.mat.uniforms.uMistColor.value as THREE.Color).lerp(mood.mistColor, lerpRate);
      slot.mat.uniforms.uSelected.value = this.selectedKey === slot.key ? 1.0 : 0.0;
    }

    // 選取框呼吸
    if (this.selectionRing.visible) {
      (this.selectionRing.material as THREE.MeshBasicMaterial).opacity =
        0.58 + 0.3 * Math.sin(this.elapsed * 3.0);
    }

    // 3. 更新已建地塊（破霧升起動畫、宮燈擺動閃爍、窗光、樹影、水面、錦鯉、古鐘）
    const windPower = this.targetSnow === 'heavy' ? 1.85 : this.targetSnow === 'calm' ? 0.45 : 1.0;
    this.smokeTimer -= dt;
    const emitSmokeNow = this.smokeTimer <= 0;
    if (emitSmokeNow) this.smokeTimer = 0.72;

    if (this.bellSwingAmp > 0.002) {
      this.bellSwingTime += dt * 4.4;
      this.bellSwingAmp *= Math.pow(0.45, dt);
    }

    for (const inst of this.builtTiles.values()) {
      if (inst.revealProgress < 1) {
        inst.revealProgress = Math.min(1, inst.revealProgress + dt * 1.15);
        const ease = 1 - Math.pow(1 - inst.revealProgress, 3);
        inst.contentGroup.position.y = THREE.MathUtils.lerp(-2.4, 0, ease);
        const sc = THREE.MathUtils.lerp(0.92, 1, ease);
        inst.contentGroup.scale.set(sc, sc, sc);
      }

      for (const lan of inst.lanterns) {
        const sway = Math.sin(this.elapsed * 1.45 + lan.phase) * 0.055 * windPower;
        lan.pivot.rotation.z = sway;
        lan.pivot.rotation.x = Math.cos(this.elapsed * 1.15 + lan.phase) * 0.03 * windPower;

        const flicker = 0.93 + Math.sin(this.elapsed * 4.8 + lan.phase) * 0.05 + Math.sin(this.elapsed * 9.7 + lan.phase * 2) * 0.02;
        if (lan.glowSprite) {
          (lan.glowSprite.material as THREE.SpriteMaterial).opacity = lan.isOn
            ? Math.min(0.8, 0.52 * this.currentLanternScale * flicker)
            : 0;
        }
        if (lan.groundPool) {
          const baseOp = lan.basePoolOpacity ?? 0.32;
          (lan.groundPool.material as THREE.MeshBasicMaterial).opacity = lan.isOn
            ? Math.min(0.62, baseOp * this.currentLanternScale * flicker)
            : 0;
        }
        if (!inst.windowMats.includes(lan.bodyMat)) {
          lan.bodyMat.emissiveIntensity = lan.isOn
            ? lan.baseEmissive * Math.max(0.35, this.currentLanternScale) * flicker
            : 0;
        }
      }

      for (const wm of inst.windowMats) {
        if (wm.emissiveMap === this.tex.windowLitEmissive) {
          wm.emissiveIntensity = inst.record.lightsOn ? this.currentWindowScale : 0;
        } else {
          wm.emissiveIntensity = inst.record.lightsOn ? 0.35 * Math.max(0.25, this.currentWindowScale) : 0.05;
        }
      }

      for (const sw of inst.swayTargets) {
        sw.object.rotation.z = Math.sin(this.elapsed * 1.1 + sw.phase) * sw.amount * windPower;
        sw.object.rotation.x = Math.cos(this.elapsed * 0.85 + sw.phase) * sw.amount * 0.55 * windPower;
      }

      for (const waterMat of inst.waterMats) {
        waterMat.uniforms.uTime.value = this.elapsed;
        waterMat.uniforms.uLanternGlow.value = inst.record.lightsOn ? this.currentLanternScale : 0.12;
        (waterMat.uniforms.uSkyTint.value as THREE.Color).lerp(mood.skyHorizon, lerpRate);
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
          if (Math.random() > 0.25) this.spawnIncensePuff(anchor, false);
        }
      }
    }

    // 3.5 動態光源池：挑選最靠近鏡頭焦點的 3 盞亮燈掛載實體 PointLight
    const candidates: Array<{ x: number; y: number; z: number; intensity: number; distSq: number }> = [];
    const focus = this.controls.target;
    for (const inst of this.builtTiles.values()) {
      if (!inst.record.lightsOn) continue;
      for (const lan of inst.lanterns) {
        if (!lan.lightAnchor || !lan.isOn) continue;
        lan.lightAnchor.getWorldPosition(this.lightAnchorTemp);
        const dx = this.lightAnchorTemp.x - focus.x;
        const dz = this.lightAnchorTemp.z - focus.z;
        const distSq = dx * dx + dz * dz;
        const flicker = 0.94 + Math.sin(this.elapsed * 4.8 + lan.phase) * 0.06;
        candidates.push({
          x: this.lightAnchorTemp.x,
          y: this.lightAnchorTemp.y,
          z: this.lightAnchorTemp.z,
          intensity: lan.baseLightIntensity * this.currentLanternScale * flicker,
          distSq,
        });
      }
    }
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

    // 4. 更新小宮女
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

    // 5. 跟隨視角平滑推進
    if (this.cameraMode === 'follow') {
      this.tempVec.copy(this.maid.group.position);
      this.tempVec.y += 0.95;
      this.tempDelta.copy(this.tempVec).sub(this.controls.target).multiplyScalar(Math.min(1, dt * 3.2));
      this.controls.target.add(this.tempDelta);
      this.camera.position.add(this.tempDelta);
    }

    this.controls.update();

    // 投影小宮女頭頂 2D 座標供氣泡呢喃使用
    const head = this.maid.getHeadWorldPosition(this.tempVec);
    head.project(this.camera);
    const inFront = head.z < 1 && head.z > -1;
    const sx = (head.x * 0.5 + 0.5) * this.container.clientWidth;
    const sy = (-head.y * 0.5 + 0.5) * this.container.clientHeight;
    this.callbacks.onMaidScreenPos(sx, sy, inFront);

    // 6. 更新短暫特效粒子（檀煙、破霧金星、水波/踏雪光圈）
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
      p.mesh.position.addScaledVector(p.vel, dt);
      const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, p.isRing ? 1 - Math.pow(1 - k, 2) : k);
      p.mesh.scale.setScalar(sc);
      if (p.mesh instanceof THREE.Sprite) {
        const baseOp = p.mesh.material.color.getHex() === 0xdce5f0 ? 0.24 : 0.9;
        p.mesh.material.opacity = baseOp * Math.sin(Math.min(1, k) * Math.PI);
      } else {
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.65;
      }
    }

    // 7. 渲染輸出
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

    for (const inst of this.builtTiles.values()) {
      this.tilesGroup.remove(inst.group);
      inst.dispose();
    }
    this.builtTiles.clear();

    for (const slot of this.mistSlots.values()) {
      slot.mat.dispose();
    }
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

    this.maid.dispose(this.scene);
    this.skyMat.dispose();
    this.snowNearMat.dispose();
    this.snowFarMat.dispose();
    this.snowNearPts.geometry.dispose();
    this.snowFarPts.geometry.dispose();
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
