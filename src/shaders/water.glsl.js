// 水體著色器：Gerstner 波浪、菲涅爾反射（平面反射 RT）、Beer-Lambert 吸光、岸邊泡沫、雨滴漣漪、雲海模式
// 以「乘法 + 加法」兩次繪製達成逐通道吸光：dst = dst·T·(1-F) + 散射·(1-T)·(1-F) + 反射·F
import * as THREE from 'three';
import { WS, WS_PARS, WS_FUNCS, NOISE_GLSL } from './common.glsl.js';

export const MAX_WAVES = 6;

const vert = /* glsl */`
${WS_PARS}
uniform vec4 uWaves[${MAX_WAVES}];   // dir.x, dir.z, steepness, wavelength
uniform float uWaveSpeed;
uniform vec2 uWaveCenter;
uniform float uWaveFade;
varying vec3 vWorld;
varying vec2 vXZ;
varying float vHeight;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec2 xz = wp.xz;
  float dist = length(xz - uWaveCenter);
  float fade = 1.0 - smoothstep(uWaveFade * 0.55, uWaveFade, dist);
  vec3 disp = vec3(0.0);
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    vec4 w = uWaves[i];
    if (w.w <= 0.0) continue;
    float k = 6.28318 / w.w;
    float c = sqrt(9.8 / k) * uWaveSpeed;
    vec2 d = normalize(w.xy);
    float f = k * (dot(d, xz) - c * uTime);
    float a = w.z / k * fade;
    disp.x += d.x * a * cos(f);
    disp.y += a * sin(f);
    disp.z += d.y * a * cos(f);
  }
  wp.xyz += disp;
  vWorld = wp.xyz;
  vXZ = xz;
  vHeight = disp.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const frag = /* glsl */`
${WS_PARS}
uniform vec4 uWaves[${MAX_WAVES}];
uniform float uWaveSpeed;
uniform vec2 uWaveCenter;
uniform float uWaveFade;
uniform float uPass;            // 0 = 乘法吸光、1 = 加法散射與反射
uniform sampler2D tReflect;
uniform mat4 uTexMat;
uniform float uUseRefl;
uniform sampler2D tNormal;
uniform sampler2D tHeight;
uniform vec4 uHRect;           // minX, minZ, sizeX, sizeZ
uniform float uDeep;
uniform vec3 uAbsorb;
uniform vec3 uScatter;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform float uLight;
uniform float uDetail;
uniform vec2 uFlow;
uniform float uFoam;
uniform float uRain;
uniform float uMirror;
uniform float uCloudMode;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform float uSpec;
uniform float uFlash;
varying vec3 vWorld;
varying vec2 vXZ;
varying float vHeight;
${NOISE_GLSL}
${WS_FUNCS}

vec3 gerstnerNormal(vec2 xz){
  float dist = length(xz - uWaveCenter);
  float fade = 1.0 - smoothstep(uWaveFade * 0.55, uWaveFade, dist);
  vec3 T = vec3(1.0, 0.0, 0.0), B = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    vec4 w = uWaves[i];
    if (w.w <= 0.0) continue;
    float k = 6.28318 / w.w;
    float c = sqrt(9.8 / k) * uWaveSpeed;
    vec2 d = normalize(w.xy);
    float f = k * (dot(d, xz) - c * uTime);
    float s = w.z * fade;
    T += vec3(-d.x * d.x * s * sin(f), d.x * s * cos(f), -d.x * d.y * s * sin(f));
    B += vec3(-d.x * d.y * s * sin(f), d.y * s * cos(f), -d.y * d.y * s * sin(f));
  }
  return normalize(cross(B, T));
}

vec2 rippleGrad(vec2 p, float t){
  vec2 cell = floor(p); vec2 g = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = cell + vec2(float(i), float(j));
    float h = hash12(c);
    vec2 center = c + vec2(hash12(c + 7.1), hash12(c + 3.7));
    float ph = fract(t * 0.9 + h);
    vec2 dv = p - center; float d = length(dv);
    float r = ph * 1.2;
    float ring = sin((d - r) * 28.0) * exp(-abs(d - r) * 10.0) * (1.0 - ph);
    g += (d > 0.001 ? dv / d : vec2(0.0)) * ring;
  }
  return g;
}

void main(){
  vec3 V = normalize(cameraPosition - vWorld);
  float viewDist = length(cameraPosition - vWorld);
  // ---- 雲海模式（天空之島） ----
  if (uCloudMode > 0.5) {
    vec2 p = vXZ * 0.018 + vec2(uTime * 0.01, uTime * 0.004);
    float c = fbm(p) * 0.7 + fbm(p * 2.7 - uTime * 0.02) * 0.3;
    float puff = smoothstep(0.25, 0.85, c);
    vec3 col = mix(uCloudShade, uCloudLit, puff);
    col += uCloudLit * pow(max(dot(-V, uSunDir), 0.0), 6.0) * 0.4 * puff;
    col = applyFog(col, vWorld);
    if (uPass < 0.5) gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    else gl_FragColor = vec4(col, 1.0);
    return;
  }
  // ---- 法線 ----
  vec3 N = gerstnerNormal(vXZ);
  float detailFade = 1.0 - smoothstep(30.0, 160.0, viewDist);
  vec2 uv1 = vXZ * 0.08 + uFlow * uTime * 0.05 + vec2(uTime * 0.012, uTime * 0.008);
  vec2 uv2 = vXZ * 0.21 - vec2(uTime * 0.018, -uTime * 0.011) + uFlow * uTime * 0.08;
  vec3 n1 = texture2D(tNormal, uv1).xyz * 2.0 - 1.0;
  vec3 n2 = texture2D(tNormal, uv2).xyz * 2.0 - 1.0;
  vec2 dn = (n1.xy + n2.xy * 0.7) * uDetail * (0.35 + 0.65 * detailFade);
  if (uRain > 0.0) dn += (rippleGrad(vXZ * 1.6, uTime) + rippleGrad(vXZ * 1.6 + 17.3, uTime * 1.13)) * 0.18 * uRain * detailFade;
  N = normalize(N + vec3(dn.x, 0.0, dn.y));
  if (dot(N, V) < 0.02) N = normalize(N + V * (0.02 - dot(N, V)));
  // ---- 菲涅爾 ----
  float NdV = clamp(dot(N, V), 0.0, 1.0);
  float F = 0.02 + 0.98 * pow(1.0 - NdV, 5.0);
  F = mix(F, 0.85, uMirror * (1.0 - NdV * 0.4));
  // ---- 水深（Beer-Lambert） ----
  vec2 huv = (vXZ - uHRect.xy) / uHRect.zw;
  float th = (huv.x < 0.0 || huv.y < 0.0 || huv.x > 1.0 || huv.y > 1.0) ? uDeep : texture2D(tHeight, huv).r;
  float depth = max(uWaterLevel - th, 0.0);
  float path = depth / max(V.y, 0.25) + depth;
  vec3 T = exp(-uAbsorb * path);
  // ---- 泡沫 ----
  float shore = 1.0 - smoothstep(0.0, 0.22, depth);
  float lap = 0.5 + 0.5 * sin(depth * 40.0 - uTime * 1.6);
  float fn = vnoise(vXZ * 3.0 + uTime * 0.6) * 0.6 + vnoise(vXZ * 9.0 - uTime) * 0.4;
  // 用較大尺度的雜訊把岸邊泡沫打散成一段一段的花邊，不會變成一整條白帶
  float lace = smoothstep(0.38, 0.72, vnoise(vXZ * 0.55 + uTime * 0.05) * 0.55 + vnoise(vXZ * 5.0 - uTime * 0.25) * 0.45);
  float foam = shore * smoothstep(0.5, 0.95, fn * 0.8 + lap * 0.35 + shore * 0.1) * uFoam * 0.6 * (0.12 + 0.88 * lace);
  foam += smoothstep(0.6, 1.6, vHeight) * smoothstep(0.35, 0.85, fn) * uFoam * 0.6;
  foam = clamp(foam, 0.0, 1.0);
  float fogA = fogAmount(vWorld);
  if (uPass < 0.5) {
    gl_FragColor = vec4(T * (1.0 - F) * (1.0 - foam) * (1.0 - fogA), 1.0);
    return;
  }
  // ---- 反射 ----
  vec3 R = reflect(-V, N);
  vec3 refl;
  vec3 skyRef = mix(uHorizon, uZenith, pow(clamp(R.y, 0.0, 1.0), 0.5));
  if (uUseRefl > 0.5) {
    vec4 ru = uTexMat * vec4(vWorld.x, uWaterLevel, vWorld.z, 1.0);
    vec2 ruv = ru.xy / ru.w + N.xz * 0.045 * (1.0 - uMirror * 0.7);
    refl = texture2D(tReflect, clamp(ruv, 0.001, 0.999)).rgb;
  } else refl = skyRef;
  float spec = pow(max(dot(R, uSunDir), 0.0), 600.0) * 36.0 + pow(max(dot(R, uSunDir), 0.0), 90.0) * 0.45;
  spec *= uSpec * smoothstep(-0.05, 0.05, uSunDir.y);
  // ---- 散射 ----
  vec3 scatter = uScatter * uLight;
  float sss = pow(max(dot(-V, uSunDir), 0.0), 4.0) * smoothstep(-0.2, 0.8, vHeight) * 0.6;
  scatter += uScatter * uSunColor * sss;
  vec3 col = scatter * (1.0 - T) * (1.0 - F) + refl * F + uSunColor * spec;
  col = col * (1.0 - foam) + vec3(0.92, 0.95, 1.0) * uLight * 1.2 * foam;
  col += vec3(0.6, 0.65, 0.9) * uFlash * 0.3;
  col = col * (1.0 - fogA) + fogTint(vWorld) * fogA;
  gl_FragColor = vec4(col, 1.0);
}`;

// 產生可無縫平鋪的細節法線貼圖（多組週期正弦波疊加）
export function makeWaterNormalTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const waves = [];
  for (let i = 0; i < 26; i++) {
    const kx = Math.round((Math.random() * 2 - 1) * (2 + i * 0.6));
    const ky = Math.round((Math.random() * 2 - 1) * (2 + i * 0.6));
    if (!kx && !ky) continue;
    const amp = 1 / (1 + Math.hypot(kx, ky) * 0.6);
    waves.push([kx, ky, amp, Math.random() * Math.PI * 2]);
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let dx = 0, dy = 0;
    const u = x / size, v = y / size;
    for (const [kx, ky, a, ph] of waves) {
      const f = Math.PI * 2 * (kx * u + ky * v) + ph;
      const c = Math.cos(f) * a;
      dx += c * kx; dy += c * ky;
    }
    const s = 0.045;
    const nx = -dx * s, ny = -dy * s;
    const l = Math.hypot(nx, ny, 1);
    const i4 = (y * size + x) * 4;
    data[i4] = (nx / l * 0.5 + 0.5) * 255;
    data[i4 + 1] = (ny / l * 0.5 + 0.5) * 255;
    data[i4 + 2] = (1 / l * 0.5 + 0.5) * 255;
    data[i4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

let _normalTex = null;
const _blankH = new THREE.DataTexture(new Uint16Array([THREE.DataUtils.toHalfFloat(-50)]), 1, 1, THREE.RedFormat, THREE.HalfFloatType);
_blankH.needsUpdate = true;

export function createWaterMaterials() {
  _normalTex ||= makeWaterNormalTexture(256);
  const shared = {
    uWaves: { value: Array.from({ length: MAX_WAVES }, () => new THREE.Vector4(1, 0, 0, 0)) },
    uWaveSpeed: { value: 1 },
    uWaveCenter: { value: new THREE.Vector2() },
    uWaveFade: { value: 400 },
    tReflect: { value: null },
    uTexMat: { value: new THREE.Matrix4() },
    uUseRefl: { value: 0 },
    tNormal: { value: _normalTex },
    tHeight: { value: _blankH },
    uHRect: { value: new THREE.Vector4(-1, -1, 2, 2) },
    uDeep: { value: -60 },
    uAbsorb: { value: new THREE.Vector3(0.35, 0.09, 0.06) },
    uScatter: { value: new THREE.Color(0.02, 0.09, 0.12) },
    uZenith: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uLight: { value: 1 },
    uDetail: { value: 0.5 },
    uFlow: { value: new THREE.Vector2() },
    uFoam: { value: 1 },
    uRain: { value: 0 },
    uMirror: { value: 0 },
    uCloudMode: { value: 0 },
    uCloudLit: { value: new THREE.Color(1, 1, 1) },
    uCloudShade: { value: new THREE.Color(0.5, 0.55, 0.7) },
    uSpec: { value: 1 },
    uFlash: { value: 0 },
  };
  const mk = (pass) => {
    const m = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: { ...WS, ...shared, uPass: { value: pass } },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: pass === 0 ? THREE.ZeroFactor : THREE.OneFactor,
      blendDst: pass === 0 ? THREE.SrcColorFactor : THREE.OneFactor,
    });
    return m;
  };
  return { mul: mk(0), add: mk(1), uniforms: shared };
}

// CPU 端波浪高度（供浮標、船隻、角色使用；忽略水平位移的近似）
export function makeWaveSampler(uniforms) {
  return (x, z, t) => {
    const waves = uniforms.uWaves.value;
    const c0 = uniforms.uWaveCenter.value, fadeR = uniforms.uWaveFade.value;
    const dist = Math.hypot(x - c0.x, z - c0.y);
    const fade = 1 - THREE.MathUtils.smoothstep(dist, fadeR * 0.55, fadeR);
    let h = 0;
    for (const w of waves) {
      if (w.w <= 0) continue;
      const k = (Math.PI * 2) / w.w;
      const c = Math.sqrt(9.8 / k) * uniforms.uWaveSpeed.value;
      const l = Math.hypot(w.x, w.y) || 1;
      const f = k * ((w.x / l) * x + (w.y / l) * z - c * t);
      h += (w.z / k) * fade * Math.sin(f);
    }
    return h;
  };
}

// 中心密集、外圍稀疏的方形網格（水面／地形共用）
export function makeDenseGrid(halfSize, seg, power = 2.2) {
  const g = new THREE.BufferGeometry();
  const n = seg + 1;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  const map = (s) => Math.sign(s) * Math.pow(Math.abs(s), power) * halfSize;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const s = (i / seg) * 2 - 1, t = (j / seg) * 2 - 1;
    const k = j * n + i;
    pos[k * 3] = map(s); pos[k * 3 + 1] = 0; pos[k * 3 + 2] = map(t);
    uv[k * 2] = i / seg; uv[k * 2 + 1] = j / seg;
  }
  const idx = [];
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  g.setIndex(idx);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
