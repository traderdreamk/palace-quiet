import * as THREE from 'three';
import type { Season, TimeOfDay } from '../types/palace';

export interface MoodConfig {
  label: string;
  shichen: string;
  skyTop: THREE.Color;
  skyMid: THREE.Color;
  skyHorizon: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  mistColor: THREE.Color;
  snowColor: THREE.Color;
  keyColor: THREE.Color;
  keyIntensity: number;
  keyPosition: THREE.Vector3;
  fillColor: THREE.Color;
  fillIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  lanternScale: number;
  windowEmissiveScale: number;
  starIntensity: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
  celestialColor: THREE.Color;
  celestialSize: number;
}

export interface SeasonPalette {
  groundTint: THREE.Color;
  groundRoughness: number;
  brickRoughness: number;
  brickTint: THREE.Color;
  showRoofSnow: boolean;
  seaColor: THREE.Color;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  iceAmount: number;
  particleMode: number; // 0 snow, 1 petal, 2 rain, 3 leaf
  particleColor: THREE.Color;
  particleColorAlt: THREE.Color;
  treePrimary: string[];
  treeSecondary: string[];
  pineColor: string;
  hasLotusFlowers: boolean;
  hasFireflies: boolean;
}

export const SEASON_PALETTES: Record<Season, SeasonPalette> = {
  winter: {
    groundTint: new THREE.Color('#dde7f2'),
    groundRoughness: 0.88,
    brickRoughness: 0.68,
    brickTint: new THREE.Color('#cfd8e3'),
    showRoofSnow: true,
    seaColor: new THREE.Color('#1d2c42'),
    waterDeep: new THREE.Color('#0a3b4c'),
    waterShallow: new THREE.Color('#186e7d'),
    iceAmount: 1.0,
    particleMode: 0,
    particleColor: new THREE.Color('#dce9f8'),
    particleColorAlt: new THREE.Color('#f4f9ff'),
    treePrimary: ['#c9354d', '#e25c70', '#f499a8', '#b5283d'],
    treeSecondary: ['#fff5f7', '#fbe6ec', '#f3cbd6'],
    pineColor: '#2b5f4e',
    hasLotusFlowers: false,
    hasFireflies: false,
  },
  spring: {
    groundTint: new THREE.Color('#5a8058'), // 溫潤青苔春草
    groundRoughness: 0.92,
    brickRoughness: 0.72,
    brickTint: new THREE.Color('#c8ccc6'),
    showRoofSnow: false,
    seaColor: new THREE.Color('#233834'),
    waterDeep: new THREE.Color('#0e4b59'),
    waterShallow: new THREE.Color('#22848c'),
    iceAmount: 0.0,
    particleMode: 1,
    particleColor: new THREE.Color('#f8bfd0'),
    particleColorAlt: new THREE.Color('#fff0f5'),
    treePrimary: ['#f29ab2', '#f9c6d4', '#e87a98', '#ffdce6'],
    treeSecondary: ['#fff7fa', '#fce2eb', '#f5c4d4'],
    pineColor: '#367554',
    hasLotusFlowers: false,
    hasFireflies: false,
  },
  summer: {
    groundTint: new THREE.Color('#3b6344'), // 雨潤濃翠夏草
    groundRoughness: 0.52,
    brickRoughness: 0.26, // 濕潤青磚倒映暖橘宮燈（致敬雨夜漁港氛圍！）
    brickTint: new THREE.Color('#97a7b3'),
    showRoofSnow: false,
    seaColor: new THREE.Color('#162930'),
    waterDeep: new THREE.Color('#094252'),
    waterShallow: new THREE.Color('#167382'),
    iceAmount: 0.0,
    particleMode: 2,
    particleColor: new THREE.Color('#b8d7f0'),
    particleColorAlt: new THREE.Color('#e0f0fc'),
    treePrimary: ['#2f6e49', '#3f855b', '#27593b', '#4d9669'],
    treeSecondary: ['#3b7d53', '#52996a', '#2c6140'],
    pineColor: '#21543d',
    hasLotusFlowers: true,
    hasFireflies: true,
  },
  autumn: {
    groundTint: new THREE.Color('#8f7a4c'), // 枯草金杏秋地
    groundRoughness: 0.9,
    brickRoughness: 0.74,
    brickTint: new THREE.Color('#cfc6b8'),
    showRoofSnow: false,
    seaColor: new THREE.Color('#2b2628'),
    waterDeep: new THREE.Color('#153d4a'),
    waterShallow: new THREE.Color('#286970'),
    iceAmount: 0.0,
    particleMode: 3,
    particleColor: new THREE.Color('#f0bc48'),
    particleColorAlt: new THREE.Color('#d65632'),
    treePrimary: ['#e8ae38', '#f5cb5c', '#d99626', '#f2be42'], // 金黃銀杏
    treeSecondary: ['#c94228', '#e05d38', '#ad311d'], // 赤紅秋楓
    pineColor: '#2d5c48',
    hasLotusFlowers: false,
    hasFireflies: false,
  },
};

export const MOOD_CONFIGS: Record<TimeOfDay, MoodConfig> = {
  night: {
    label: '靜夜',
    shichen: '子時',
    skyTop: new THREE.Color('#070d1c'),
    skyMid: new THREE.Color('#10203a'),
    skyHorizon: new THREE.Color('#1e3454'),
    fogColor: new THREE.Color('#14243b'),
    fogDensity: 0.009,
    mistColor: new THREE.Color('#233857'),
    snowColor: new THREE.Color('#dce9f8'),
    keyColor: new THREE.Color('#9ec2f5'),
    keyIntensity: 1.08,
    keyPosition: new THREE.Vector3(-24, 36, -20),
    fillColor: new THREE.Color('#3d5f8f'),
    fillIntensity: 0.44,
    hemiSky: new THREE.Color('#5f84b8'),
    hemiGround: new THREE.Color('#241c20'),
    hemiIntensity: 0.56,
    lanternScale: 1.38,
    windowEmissiveScale: 1.5,
    starIntensity: 0.95,
    exposure: 1.04,
    bloomStrength: 0.4,
    bloomThreshold: 0.9, // 提高門檻：只有真燈火、暖窗、天燈與煙火泛光暈，水面與紅牆絕不霧白！
    celestialColor: new THREE.Color('#f4eedb'),
    celestialSize: 3.1,
  },
  dawn: {
    label: '拂曉',
    shichen: '卯時',
    skyTop: new THREE.Color('#263a5e'),
    skyMid: new THREE.Color('#5a6b8c'),
    skyHorizon: new THREE.Color('#d4a6a0'),
    fogColor: new THREE.Color('#707994'),
    fogDensity: 0.0082,
    mistColor: new THREE.Color('#8e97b0'),
    snowColor: new THREE.Color('#f2edf2'),
    keyColor: new THREE.Color('#ffd3bd'),
    keyIntensity: 1.52,
    keyPosition: new THREE.Vector3(28, 22, -16),
    fillColor: new THREE.Color('#8ba8d6'),
    fillIntensity: 0.52,
    hemiSky: new THREE.Color('#b8c4e0'),
    hemiGround: new THREE.Color('#4a434a'),
    hemiIntensity: 0.74,
    lanternScale: 0.78,
    windowEmissiveScale: 0.88,
    starIntensity: 0.2,
    exposure: 1.02,
    bloomStrength: 0.3,
    bloomThreshold: 0.92,
    celestialColor: new THREE.Color('#ffe4cf'),
    celestialSize: 3.8,
  },
  day: {
    label: '晴晝',
    shichen: '午時',
    skyTop: new THREE.Color('#4f79a8'),
    skyMid: new THREE.Color('#87adc9'),
    skyHorizon: new THREE.Color('#d4e0eb'),
    fogColor: new THREE.Color('#b9cadb'),
    fogDensity: 0.0065,
    mistColor: new THREE.Color('#b8c9d9'),
    snowColor: new THREE.Color('#ffffff'),
    keyColor: new THREE.Color('#fff1d6'),
    keyIntensity: 2.25,
    keyPosition: new THREE.Vector3(24, 42, 20),
    fillColor: new THREE.Color('#a4c2e0'),
    fillIntensity: 0.62,
    hemiSky: new THREE.Color('#d8e9fa'),
    hemiGround: new THREE.Color('#66615e'),
    hemiIntensity: 0.88,
    lanternScale: 0.2,
    windowEmissiveScale: 0.26,
    starIntensity: 0.0,
    exposure: 0.96,
    bloomStrength: 0.16,
    bloomThreshold: 0.98,
    celestialColor: new THREE.Color('#fff6dd'),
    celestialSize: 4.4,
  },
  dusk: {
    label: '暮色',
    shichen: '酉時',
    skyTop: new THREE.Color('#1c2042'),
    skyMid: new THREE.Color('#4b3556'),
    skyHorizon: new THREE.Color('#c76e4b'),
    fogColor: new THREE.Color('#44334a'),
    fogDensity: 0.0086,
    mistColor: new THREE.Color('#624d64'),
    snowColor: new THREE.Color('#f2dfd8'),
    keyColor: new THREE.Color('#ff9d61'),
    keyIntensity: 1.62,
    keyPosition: new THREE.Vector3(-32, 16, 18),
    fillColor: new THREE.Color('#6d6fa8'),
    fillIntensity: 0.48,
    hemiSky: new THREE.Color('#9f7c9e'),
    hemiGround: new THREE.Color('#312328'),
    hemiIntensity: 0.66,
    lanternScale: 1.18,
    windowEmissiveScale: 1.28,
    starIntensity: 0.45,
    exposure: 1.02,
    bloomStrength: 0.38,
    bloomThreshold: 0.9,
    celestialColor: new THREE.Color('#ffb578'),
    celestialSize: 4.6,
  },
};
