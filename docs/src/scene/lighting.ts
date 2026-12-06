import * as THREE from 'three';
import type { TimeOfDay } from '../types/palace';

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

export const MOOD_CONFIGS: Record<TimeOfDay, MoodConfig> = {
  night: {
    label: '雪夜',
    shichen: '子時',
    skyTop: new THREE.Color('#070d1c'),
    skyMid: new THREE.Color('#10203a'),
    skyHorizon: new THREE.Color('#1e3454'),
    fogColor: new THREE.Color('#172943'),
    fogDensity: 0.0115,
    mistColor: new THREE.Color('#273f61'),
    snowColor: new THREE.Color('#dce9f8'),
    keyColor: new THREE.Color('#9ec2f5'),
    keyIntensity: 1.05,
    keyPosition: new THREE.Vector3(-22, 34, -18),
    fillColor: new THREE.Color('#3d5f8f'),
    fillIntensity: 0.42,
    hemiSky: new THREE.Color('#5f84b8'),
    hemiGround: new THREE.Color('#221c22'),
    hemiIntensity: 0.56,
    lanternScale: 1.35,
    windowEmissiveScale: 1.45,
    starIntensity: 0.95,
    exposure: 1.08,
    bloomStrength: 0.52,
    bloomThreshold: 0.78,
    celestialColor: new THREE.Color('#f4eedb'),
    celestialSize: 3.1,
  },
  dawn: {
    label: '拂曉',
    shichen: '卯時',
    skyTop: new THREE.Color('#263a5e'),
    skyMid: new THREE.Color('#5a6b8c'),
    skyHorizon: new THREE.Color('#d4a6a0'),
    fogColor: new THREE.Color('#7f859e'),
    fogDensity: 0.0105,
    mistColor: new THREE.Color('#9ea6bc'),
    snowColor: new THREE.Color('#f2edf2'),
    keyColor: new THREE.Color('#ffd3bd'),
    keyIntensity: 1.55,
    keyPosition: new THREE.Vector3(28, 22, -16),
    fillColor: new THREE.Color('#8ba8d6'),
    fillIntensity: 0.55,
    hemiSky: new THREE.Color('#b8c4e0'),
    hemiGround: new THREE.Color('#4a434a'),
    hemiIntensity: 0.78,
    lanternScale: 0.75,
    windowEmissiveScale: 0.85,
    starIntensity: 0.2,
    exposure: 1.06,
    bloomStrength: 0.34,
    bloomThreshold: 0.86,
    celestialColor: new THREE.Color('#ffe4cf'),
    celestialSize: 3.8,
  },
  day: {
    label: '晴晝',
    shichen: '午時',
    skyTop: new THREE.Color('#4f79a8'),
    skyMid: new THREE.Color('#87adc9'),
    skyHorizon: new THREE.Color('#d8e4ee'),
    fogColor: new THREE.Color('#c7d6e4'),
    fogDensity: 0.0085,
    mistColor: new THREE.Color('#cddae6'),
    snowColor: new THREE.Color('#ffffff'),
    keyColor: new THREE.Color('#fff1d6'),
    keyIntensity: 2.35,
    keyPosition: new THREE.Vector3(24, 42, 20),
    fillColor: new THREE.Color('#a4c2e0'),
    fillIntensity: 0.65,
    hemiSky: new THREE.Color('#d8e9fa'),
    hemiGround: new THREE.Color('#6b6664'),
    hemiIntensity: 0.92,
    lanternScale: 0.18,
    windowEmissiveScale: 0.25,
    starIntensity: 0.0,
    exposure: 1.0,
    bloomStrength: 0.2,
    bloomThreshold: 0.95,
    celestialColor: new THREE.Color('#fff6dd'),
    celestialSize: 4.4,
  },
  dusk: {
    label: '暮雪',
    shichen: '酉時',
    skyTop: new THREE.Color('#1c2042'),
    skyMid: new THREE.Color('#4b3556'),
    skyHorizon: new THREE.Color('#c76e4b'),
    fogColor: new THREE.Color('#4c3951'),
    fogDensity: 0.0112,
    mistColor: new THREE.Color('#6d566d'),
    snowColor: new THREE.Color('#f2dfd8'),
    keyColor: new THREE.Color('#ff9d61'),
    keyIntensity: 1.65,
    keyPosition: new THREE.Vector3(-32, 16, 18),
    fillColor: new THREE.Color('#6d6fa8'),
    fillIntensity: 0.48,
    hemiSky: new THREE.Color('#9f7c9e'),
    hemiGround: new THREE.Color('#312328'),
    hemiIntensity: 0.68,
    lanternScale: 1.15,
    windowEmissiveScale: 1.25,
    starIntensity: 0.45,
    exposure: 1.06,
    bloomStrength: 0.48,
    bloomThreshold: 0.8,
    celestialColor: new THREE.Color('#ffb578'),
    celestialSize: 4.6,
  },
};
