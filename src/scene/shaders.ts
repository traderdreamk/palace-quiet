import * as THREE from 'three';

/** 漸層天穹 + 遠空微星 + 淡墨浮雲 */
export function createSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#091124') },
      uMidColor: { value: new THREE.Color('#13233f') },
      uHorizonColor: { value: new THREE.Color('#253957') },
      uStarIntensity: { value: 0.9 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform float uStarIntensity;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.85, h));

        if (d.y > 0.02) {
          vec2 cloudUv = d.xz / (d.y + 0.35) * 1.3 + vec2(uTime * 0.008, uTime * 0.003);
          float c1 = noise(cloudUv * 2.0);
          float cloud = smoothstep(0.48, 0.85, c1) * smoothstep(0.02, 0.22, d.y) * (1.0 - smoothstep(0.55, 0.92, d.y));
          col = mix(col, uHorizonColor * 1.28 + vec3(0.04), cloud * 0.24);
        }

        if (uStarIntensity > 0.01 && d.y > 0.08) {
          vec2 starGrid = floor(d.xz / (d.y + 0.15) * 85.0);
          float rnd = hash(starGrid);
          if (rnd > 0.992) {
            float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + fract(rnd * 91.0) * 2.5) + rnd * 100.0);
            float mask = smoothstep(0.08, 0.38, d.y);
            col += vec3(0.95, 0.96, 1.0) * twinkle * mask * uStarIntensity * 0.95;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/** 冰鑑金水池：線性色彩校準的翡翠水色＋手繪感波紋白絲＋薄冰霜邊＋碎金燈影倒影 */
export function createWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#0c4f63') },
      uShallowColor: { value: new THREE.Color('#2794a3') },
      uSkyTint: { value: new THREE.Color('#4a86a8') },
      uIceColor: { value: new THREE.Color('#cfe6f7') },
      uLanternGlow: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w1 = sin(pos.x * 1.7 + uTime * 1.35) * cos(pos.y * 1.9 - uTime * 1.05);
        float w2 = sin((pos.x + pos.y) * 2.8 - uTime * 1.7) * 0.45;
        pos.z += (w1 + w2) * 0.02;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vNormalDir = normalize(vec3(
          -cos(pos.x * 1.7 + uTime * 1.35) * 0.08,
          1.0,
          sin(pos.y * 1.9 - uTime * 1.05) * 0.08
        ));
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyTint;
      uniform vec3 uIceColor;
      uniform float uLanternGlow;
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float edgeDist = max(abs(centered.x), abs(centered.y));

        // 雙層流暢水波與手繪感碧紋
        float n1 = noise(vUv * 8.5 + vec2(uTime * 0.22, -uTime * 0.16));
        float n2 = noise(vUv * 17.5 - vec2(uTime * 0.3, uTime * 0.21));
        float ripple = n1 * 0.58 + n2 * 0.42;

        // 清透翡翠水色（即使關閉 Bloom 亦呈現溫潤碧藍光澤與清晰錦鯉）
        vec3 deepLin = uDeepColor * 3.1 + vec3(0.035, 0.16, 0.22);
        vec3 shallowLin = uShallowColor * 2.6 + vec3(0.08, 0.31, 0.37);
        vec3 col = mix(deepLin, shallowLin, smoothstep(0.18, 0.78, ripple));

        // 菲涅爾天光反照
        float fresnel = pow(1.0 - clamp(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0), 2.4);
        col = mix(col, uSkyTint * 1.45, fresnel * 0.38);

        // 風格化亮水紋細絲（呼應手繪微縮插畫水光）
        float streakWave = sin(vUv.x * 26.0 + n1 * 4.5 + uTime * 1.4) * cos(vUv.y * 14.0 - uTime * 0.9);
        float streak = smoothstep(0.68, 0.92, ripple * 0.72 + streakWave * 0.35);
        col += vec3(0.42, 0.82, 0.88) * streak * 0.56;

        // 岸邊與四角晶瑩薄冰霜緣
        float iceNoise = noise(vUv * 6.0 + 2.7);
        float iceMask = smoothstep(0.76, 0.98, edgeDist + iceNoise * 0.2);
        float iceRim = smoothstep(0.71, 0.77, edgeDist + iceNoise * 0.2) * (1.0 - iceMask);
        col = mix(col, uIceColor * 1.25, iceMask * 0.58);
        col += vec3(0.65, 0.86, 0.98) * iceRim * 0.38;

        // 璀璨暖橘燈影倒影（隨水波橫向碎裂晃動）
        float waveWarp = (n1 - 0.5) * 0.12 + sin(vUv.y * 46.0 + uTime * 3.4) * 0.022;
        vec2 uvL1 = vec2((vUv.x - 0.20 + waveWarp) * 1.4, (vUv.y - 0.22) * 0.82);
        vec2 uvL2 = vec2((vUv.x - 0.80 + waveWarp) * 1.4, (vUv.y - 0.78) * 0.82);
        vec2 uvL3 = vec2((vUv.x - 0.22 + waveWarp) * 1.2, (vUv.y - 0.78) * 1.1);
        vec2 uvCenter = vec2((vUv.x - 0.5 + waveWarp) * 1.1, (vUv.y - 0.5) * 1.1);

        float rib = 0.52 + 0.48 * sin(vUv.y * 54.0 + uTime * 3.6 + n2 * 5.0);
        float spark = smoothstep(0.55, 0.95, rib);
        float refSum =
          exp(-length(uvL1) * 4.2) * (0.45 + 0.85 * spark) +
          exp(-length(uvL2) * 4.4) * (0.45 + 0.85 * spark) +
          exp(-length(uvL3) * 5.2) * (0.3 + 0.5 * spark) +
          exp(-length(uvCenter) * 3.8) * 0.32 * rib;

        vec3 warmRef = mix(vec3(1.15, 0.48, 0.12), vec3(1.55, 0.92, 0.34), spark);
        col += warmRef * refSum * clamp(uLanternGlow, 0.12, 1.5) * (1.0 - iceMask * 0.55) * 0.85;

        // 適度透明讓池底橘白錦鯉清晰可見
        float alpha = mix(0.76, 0.92, iceMask);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/** GPU 雙層動態飄雪粒子著色器 */
export function createSnowMaterial(snowTex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uBoxSize: { value: new THREE.Vector3(98, 38, 98) },
      uFallSpeed: { value: 1.85 },
      uWind: { value: new THREE.Vector2(0.9, 0.35) },
      uOpacity: { value: 0.85 },
      uColor: { value: new THREE.Color('#e8f2fc') },
      uPixelRatio: { value: 1 },
      uMap: { value: snowTex },
    },
    vertexShader: /* glsl */ `
      attribute float aScale;
      attribute float aPhase;
      attribute float aSpeed;
      uniform float uTime;
      uniform vec3 uBoxSize;
      uniform float uFallSpeed;
      uniform vec2 uWind;
      uniform float uPixelRatio;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float t = uTime * uFallSpeed * aSpeed;
        p.y = mod(p.y - t, uBoxSize.y);
        p.x = mod(p.x + uTime * uWind.x * aSpeed + sin(uTime * 0.9 + aPhase) * 0.9 + uBoxSize.x * 0.5, uBoxSize.x) - uBoxSize.x * 0.5;
        p.z = mod(p.z + uTime * uWind.y * aSpeed + cos(uTime * 0.75 + aPhase * 1.3) * 0.9 + uBoxSize.z * 0.5, uBoxSize.z) - uBoxSize.z * 0.5;

        float fadeTop = smoothstep(uBoxSize.y, uBoxSize.y - 4.0, p.y);
        float fadeBot = smoothstep(0.0, 1.4, p.y);
        vAlpha = fadeTop * fadeBot * (0.55 + 0.45 * sin(uTime * 1.2 + aPhase));

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float nearFade = smoothstep(3.5, 11.0, -mvPosition.z);
        vAlpha *= nearFade;
        gl_PointSize = clamp((aScale * uPixelRatio * 135.0) / max(1.0, -mvPosition.z), 1.3, 10.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * vAlpha * uOpacity;
        if (a < 0.02) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
}

/** 未解鎖地塊的水墨雲霧面紗（纖細古金絲邊） */
export function createMistTileMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: 0 },
      uMistColor: { value: new THREE.Color('#273a56') },
      uHighlightColor: { value: new THREE.Color('#f0c26b') },
      uReachable: { value: 0 },
      uHover: { value: 0 },
      uSelected: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.z += sin(pos.x * 0.55 + uTime * 0.55 + uSeed) * 0.12 + cos(pos.y * 0.55 - uTime * 0.42 + uSeed) * 0.12;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uMistColor;
      uniform vec3 uHighlightColor;
      uniform float uReachable;
      uniform float uHover;
      uniform float uSelected;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float boxDist = max(abs(c.x), abs(c.y));
        float softEdge = 1.0 - smoothstep(0.68, 1.0, boxDist);

        vec2 p = vUv * 2.8 + vec2(uTime * 0.038 + uSeed, -uTime * 0.025 + uSeed * 0.5);
        float n = noise(p);

        float border = smoothstep(0.935, 0.955, boxDist) * (1.0 - smoothstep(0.962, 0.982, boxDist));
        float cornerMask = smoothstep(0.55, 0.88, min(abs(c.x), abs(c.y))) * 0.6 + 0.4;
        float pulse = 0.72 + 0.28 * sin(uTime * 1.6 + uSeed);
        float borderGlow = border * cornerMask * uReachable * (0.18 * pulse + uHover * 0.62 + uSelected * 0.8);

        float centerDot = (1.0 - smoothstep(0.0, 0.16, length(c))) * uReachable * (0.06 * pulse + uHover * 0.3 + uSelected * 0.4);

        vec3 col = mix(uMistColor * 0.82, uMistColor * 1.28 + vec3(0.05), n);
        col = mix(col, uHighlightColor, clamp(borderGlow * 1.1 + centerDot * 0.9, 0.0, 1.0));

        float baseAlpha = softEdge * (0.28 + n * 0.26) * mix(0.55, 0.68, uReachable);
        float alpha = clamp(baseAlpha + borderGlow * 0.78 + centerDot * 0.42, 0.0, 0.86);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
