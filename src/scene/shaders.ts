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
          col = mix(col, uHorizonColor * 1.24 + vec3(0.02), cloud * 0.22);
        }

        if (uStarIntensity > 0.01 && d.y > 0.08) {
          vec2 starGrid = floor(d.xz / (d.y + 0.15) * 85.0);
          float rnd = hash(starGrid);
          if (rnd > 0.992) {
            float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + fract(rnd * 91.0) * 2.5) + rnd * 100.0);
            float mask = smoothstep(0.08, 0.38, d.y);
            col += vec3(0.85, 0.88, 0.95) * twinkle * mask * uStarIntensity * 0.78;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 世界座標無縫翡翠水面著色器（嚴格控制線性亮度低於 Bloom 門檻，絕不過曝發白！）
 * 適用於：冰鑑金水池、環城護城河、曲水流觴、飛瀑碧潭
 */
export function createWaterMaterial(isMoat = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#0a3b4c') },
      uShallowColor: { value: new THREE.Color('#186e7d') },
      uSkyTint: { value: new THREE.Color('#274766') },
      uIceColor: { value: new THREE.Color('#7ca3bd') },
      uIceAmount: { value: 1.0 },
      uLanternGlow: { value: 1.0 },
      uIsMoat: { value: isMoat ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w = sin(wp.x * 0.95 + uTime * 1.2) * cos(wp.z * 0.95 - uTime * 0.95) * 0.018;
        wp.y += w;
        vWorldPos = wp.xyz;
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
      uniform float uIceAmount;
      uniform float uLanternGlow;
      uniform float uIsMoat;
      varying vec2 vUv;
      varying vec3 vWorldPos;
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
        // 使用世界座標 (vWorldPos.xz) 採樣水波，長條護城河絕不拉伸！
        vec2 wp = vWorldPos.xz * 0.48;
        float n1 = noise(wp + vec2(uTime * 0.24, -uTime * 0.16));
        float n2 = noise(wp * 2.15 - vec2(uTime * 0.31, uTime * 0.22));
        float ripple = n1 * 0.58 + n2 * 0.42;

        // 沉靜清透的故宮翡翠藍綠（線性值嚴格落在 0.02..0.38，避免觸發 Bloom 發白）
        vec3 baseDeep = uDeepColor * 0.95 + vec3(0.01, 0.055, 0.08);
        vec3 baseShallow = uShallowColor * 0.9 + vec3(0.02, 0.125, 0.16);
        vec3 col = mix(baseDeep, baseShallow, smoothstep(0.24, 0.82, ripple));

        // 手繪感柔細碧波亮紋（呼應微縮插畫水光）
        float waveLine = sin(wp.x * 5.2 + n1 * 4.0 + uTime * 1.35) * cos(wp.y * 4.4 - uTime * 0.95);
        float foam = smoothstep(0.76, 0.94, ripple * 0.62 + waveLine * 0.42);
        col += vec3(0.11, 0.26, 0.30) * foam * 0.72;

        // 克制的菲涅爾天光反照
        float fresnel = pow(1.0 - clamp(vViewDir.y, 0.0, 1.0), 3.0);
        col = mix(col, min(uSkyTint * 0.55, vec3(0.32)), fresnel * 0.28);

        // 岸邊冬季薄冰霜緣（護城河與內池分開處理邊距，春夏秋自動融冰）
        float iceMask = 0.0;
        if (uIceAmount > 0.01) {
          float edgeN = noise(wp * 1.4 + 4.2) * 0.14;
          if (uIsMoat > 0.5) {
            float across = abs(vUv.y - 0.5) * 2.0;
            float across2 = abs(vUv.x - 0.5) * 2.0;
            // 僅取較窄方向靠岸的細薄霜邊
            float bandEdge = max(
              smoothstep(0.84, 0.99, across + edgeN * 0.6),
              smoothstep(0.95, 1.0, across2 + edgeN * 0.2)
            );
            iceMask = bandEdge * uIceAmount * 0.42;
          } else {
            vec2 c = (vUv - 0.5) * 2.0;
            float eDist = max(abs(c.x), abs(c.y));
            iceMask = smoothstep(0.80, 0.98, eDist + edgeN) * uIceAmount * 0.48;
          }
          col = mix(col, min(uIceColor * 0.62, vec3(0.42, 0.48, 0.55)), iceMask);
        }

        // 溫柔暖橘燈影碎金倒影
        float shimmer = 0.5 + 0.5 * sin(vWorldPos.z * 8.5 + vWorldPos.x * 2.0 + uTime * 3.2 + n2 * 4.0);
        float spark = smoothstep(0.58, 0.94, shimmer);
        if (uIsMoat < 0.5) {
          float warp = (n1 - 0.5) * 0.1;
          float d1 = length(vec2((vUv.x - 0.22 + warp) * 1.35, (vUv.y - 0.22) * 0.85));
          float d2 = length(vec2((vUv.x - 0.78 + warp) * 1.35, (vUv.y - 0.78) * 0.85));
          float d3 = length(vec2((vUv.x - 0.22 + warp) * 1.25, (vUv.y - 0.78) * 1.05));
          float refSum =
            exp(-d1 * 4.4) * (0.4 + 0.7 * spark) +
            exp(-d2 * 4.4) * (0.4 + 0.7 * spark) +
            exp(-d3 * 5.0) * (0.28 + 0.48 * spark);
          col += vec3(0.62, 0.29, 0.08) * refSum * clamp(uLanternGlow, 0.08, 1.3) * (1.0 - iceMask);
        } else {
          // 護城河每隔一段距離映出城樓與角樓的柔和暖金波光
          float lanternWave = pow(0.5 + 0.5 * sin((vWorldPos.x + vWorldPos.z) * 0.26), 6.0);
          col += vec3(0.42, 0.19, 0.05) * lanternWave * (0.35 + 0.65 * spark) * clamp(uLanternGlow, 0.05, 1.2) * (1.0 - iceMask);
        }

        // 絕對上限夾制：確保任何時辰與視角下水面都絕不爆白過曝！
        col = min(col, vec3(0.66, 0.64, 0.66));
        float alpha = mix(uIsMoat > 0.5 ? 0.86 : 0.72, 0.92, iceMask);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/** 疊石飛瀑：動態垂直下墜的銀白碧水瀑布著色器 */
export function createWaterfallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color('#8ad0de') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTint;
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
        vec2 uv = vec2(vUv.x * 5.0, vUv.y * 2.2 + uTime * 1.85);
        float n1 = noise(uv);
        float n2 = noise(vec2(vUv.x * 11.0, vUv.y * 4.0 + uTime * 2.9));
        float streak = smoothstep(0.32, 0.88, n1 * 0.55 + n2 * 0.45);
        float edgeFade = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        float splashBot = 1.0 - smoothstep(0.0, 0.22, vUv.y);
        vec3 col = mix(uTint * 0.45, vec3(0.58, 0.68, 0.72), streak * 0.75 + splashBot * 0.5);
        float a = edgeFade * (0.42 + streak * 0.4 + splashBot * 0.2);
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.88));
      }
    `,
  });
}

/** GPU 四季天氣粒子著色器（0=冬雪 / 1=春海棠瓣 / 2=夏斜雨絲 / 3=秋金杏紅葉） */
export function createSnowMaterial(snowTex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uBoxSize: { value: new THREE.Vector3(98, 38, 98) },
      uFallSpeed: { value: 1.65 },
      uWind: { value: new THREE.Vector2(0.65, 0.28) },
      uOpacity: { value: 0.75 },
      uColor: { value: new THREE.Color('#dce9f8') },
      uColorAlt: { value: new THREE.Color('#ffffff') },
      uMode: { value: 0 }, // 0 snow, 1 petal, 2 rain, 3 leaf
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
      uniform float uMode;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vMix;
      varying float vAngle;

      void main() {
        vec3 p = position;
        float t = uTime * uFallSpeed * aSpeed;
        float swayAmp = uMode > 1.5 && uMode < 2.5 ? 0.05 : (uMode > 2.5 ? 1.55 : 0.95);
        p.y = mod(p.y - t, uBoxSize.y);
        p.x = mod(p.x + uTime * uWind.x * aSpeed + sin(uTime * 0.95 + aPhase) * swayAmp + uBoxSize.x * 0.5, uBoxSize.x) - uBoxSize.x * 0.5;
        p.z = mod(p.z + uTime * uWind.y * aSpeed + cos(uTime * 0.8 + aPhase * 1.3) * swayAmp + uBoxSize.z * 0.5, uBoxSize.z) - uBoxSize.z * 0.5;

        float fadeTop = smoothstep(uBoxSize.y, uBoxSize.y - 4.0, p.y);
        float fadeBot = smoothstep(0.0, 1.4, p.y);

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float nearFade = smoothstep(4.0, 12.0, -mvPosition.z);
        vAlpha = fadeTop * fadeBot * nearFade * (0.62 + 0.38 * sin(uTime * 1.4 + aPhase));
        vMix = fract(aPhase * 3.17);
        vAngle = uTime * 1.8 + aPhase;

        float sizeMult = uMode > 1.5 && uMode < 2.5 ? 210.0 : (uMode > 0.5 ? 160.0 : 128.0);
        float maxPx = uMode > 1.5 && uMode < 2.5 ? 16.0 : 10.2;
        gl_PointSize = clamp((aScale * uPixelRatio * sizeMult) / max(1.0, -mvPosition.z), 1.4, maxPx);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform vec3 uColorAlt;
      uniform float uOpacity;
      uniform float uMode;
      varying float vAlpha;
      varying float vMix;
      varying float vAngle;

      void main() {
        vec2 uv = gl_PointCoord;
        float shape = 0.0;
        if (uMode > 1.5 && uMode < 2.5) {
          // 夏雨：細斜銀白雨絲
          vec2 c = uv - 0.5;
          float tiltedX = c.x * 0.92 + c.y * 0.38;
          float streak = (1.0 - smoothstep(0.03, 0.11, abs(tiltedX))) * (1.0 - smoothstep(0.2, 0.5, abs(c.y)));
          shape = streak;
        } else if (uMode > 0.5) {
          // 春瓣／秋葉：旋轉橢圓葉片
          vec2 c = uv - 0.5;
          float cs = cos(vAngle);
          float sn = sin(vAngle);
          vec2 r = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
          float d = length(vec2(r.x * 1.15, r.y * 2.1));
          shape = 1.0 - smoothstep(0.28, 0.46, d);
        } else {
          shape = texture2D(uMap, uv).a;
        }

        float a = shape * vAlpha * uOpacity;
        if (a < 0.02) discard;
        vec3 col = mix(uColor, uColorAlt, vMix);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}

/** 夏夜螢火蟲微光著色器 */
export function createFireflyMaterial(glowTex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: 1 },
      uMap: { value: glowTex },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vPulse;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.48 + aPhase) * 1.4;
        p.y += sin(uTime * 0.72 + aPhase * 1.7) * 0.55;
        p.z += cos(uTime * 0.42 + aPhase * 1.2) * 1.4;
        vPulse = pow(0.5 + 0.5 * sin(uTime * 2.1 + aPhase * 5.0), 2.2);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((195.0 * uPixelRatio) / max(1.0, -mv.z), 2.0, 14.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying float vPulse;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a * vPulse * uOpacity;
        if (a < 0.02) discard;
        gl_FragColor = vec4(0.76, 1.0, 0.44, a);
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

        vec3 col = mix(uMistColor * 0.78, uMistColor * 1.18 + vec3(0.03), n);
        col = mix(col, uHighlightColor, clamp(borderGlow * 1.05 + centerDot * 0.85, 0.0, 1.0));
        col = min(col, vec3(0.68));

        float baseAlpha = softEdge * (0.28 + n * 0.24) * mix(0.52, 0.64, uReachable);
        float alpha = clamp(baseAlpha + borderGlow * 0.75 + centerDot * 0.4, 0.0, 0.82);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
