// 共用 GLSL：雜訊、指數高度霧、水底焦散；以及注入 Three 內建材質的世界光影補丁
import * as THREE from 'three';
import { surfaceUniforms, SURF_PARS, SURF_COLOR, SURF_NORMAL, SURF_ROUGH } from './surface.glsl.js';
import { AUTO_VPARS, AUTO_VERT, AUTO_PARS, AUTO_COLOR, AUTO_NORMAL, AUTO_ROUGH, autoKey } from './autosurface.glsl.js';
import { FOLIAGE_VERT_PARS, FOLIAGE_VERT, FOLIAGE_FRAG } from './foliage.glsl.js';

// 全場景共用 uniforms（同一物件引用，更新一次全部材質生效）
export const WS = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uFogColor: { value: new THREE.Color(0.6, 0.7, 0.8) },
  uFogDensity: { value: 0.004 },
  uFogHeight: { value: 0 },
  uFogFalloff: { value: 0.15 },
  uWaterLevel: { value: 0 },
  uCaustics: { value: 1 },
  uWind: { value: 1 },
};

export const NOISE_GLSL = /* glsl */`
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), u.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0; float a = 0.5; mat2 m = mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ v += a*vnoise(p); p = m*p; a *= 0.5; } return v; }
float fbm3(vec2 p){ float v = 0.0; float a = 0.5; mat2 m = mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<3;i++){ v += a*vnoise(p); p = m*p; a *= 0.5; } return v; }
`;

export const WS_PARS = /* glsl */`
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uFogHeight;
uniform float uFogFalloff;
uniform float uWaterLevel;
uniform float uCaustics;
uniform float uWind;
`;

export const WS_FUNCS = /* glsl */`
// 指數高度霧（沿視線解析積分）
float fogAmount(vec3 wp){
  vec3 d = wp - cameraPosition;
  float dist = length(d);
  float k = uFogFalloff;
  float h0 = max(cameraPosition.y - uFogHeight, -15.0);
  float h1 = max(wp.y - uFogHeight, -15.0);
  float dy = h1 - h0;
  float hf = abs(dy) > 0.01 ? (exp(-k*h0) - exp(-k*h1)) / (k*dy) : exp(-k*h1);
  hf = clamp(hf, 0.0, 40.0);
  float dd = max(dist - 12.0, 0.0) + dist * 0.15;
  return clamp(1.0 - exp(-uFogDensity * dd * (0.22 + hf)), 0.0, 0.97);
}
vec3 fogTint(vec3 wp){
  vec3 dir = normalize(wp - cameraPosition);
  float s = pow(max(dot(dir, uSunDir), 0.0), 28.0);
  return uFogColor + uSunColor * s * 0.07 * smoothstep(-0.1, 0.1, uSunDir.y);
}
vec3 applyFog(vec3 col, vec3 wp){ return mix(col, fogTint(wp), fogAmount(wp)); }

// 程序化水底焦散
float causticPat(vec2 uv, float t){
  vec2 p = mod(uv*6.28318, 6.28318) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n+1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x+tt)/inten), p.y / (cos(i.y+tt)/inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}
vec3 applyCaustics(vec3 col, vec3 wp){
  float depth = uWaterLevel - wp.y;
  if (depth <= 0.02 || uCaustics <= 0.0) return col;
  vec2 uv = wp.xz * 0.28 + uSunDir.xz * depth * 0.15;
  float c = causticPat(uv, uTime * 0.55) * 0.7 + causticPat(uv * 1.7 + 3.1, uTime * 0.45) * 0.3;
  float fade = smoothstep(0.0, 0.5, depth) * exp(-depth * 0.09) * max(uSunDir.y, 0.05);
  return col + col * c * uCaustics * fade * 2.2 * uSunColor;
}
`;


// ---------- 程序化表面細節貼圖（可無縫平鋪）：RG=法線擾動、B=縫隙遮蔽、A=反照率變化 ----------
let _detailTex = null;
export function getDetailTex() {
  if (_detailTex) return _detailTex;
  const N = 256;
  const rnd = (i, j, s) => { const x = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return x - Math.floor(x); };
  const vnoise = (x, y, P, s) => { // 週期 P 的值噪聲
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const m = (a) => ((a % P) + P) % P;
    const a = rnd(m(xi), m(yi), s), b = rnd(m(xi + 1), m(yi), s), c = rnd(m(xi), m(yi + 1), s), d = rnd(m(xi + 1), m(yi + 1), s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const cell = (x, y, P, s) => { // 週期 Voronoi：回傳 F1、F2
    const xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j, mx = ((cx % P) + P) % P, my = ((cy % P) + P) % P;
      const px = cx + rnd(mx, my, s), py = cy + rnd(mx, my, s + 9);
      const d = Math.hypot(px - x, py - y);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    return [f1, f2];
  };
  const H = new Float32Array(N * N), A = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    let f = 0, amp = 0.5, fr = 4;
    for (let o = 0; o < 6; o++) { f += vnoise(u * fr, v * fr, fr, o) * amp; amp *= 0.5; fr *= 2; }
    // 不規則碎石：兩層不同尺度的 Voronoi，只取圓潤的凸起，不畫格線
    const [p1] = cell(u * 7 + f * 0.8, v * 7 + f * 0.8, 7, 3);
    const [q1] = cell(u * 19 + f, v * 19 - f, 19, 11);
    const stone = Math.pow(Math.max(0, 1 - p1 * 1.5), 1.6) * (vnoise(u * 7, v * 7, 7, 21) > 0.45 ? 1 : 0.25);
    const gravel = Math.pow(Math.max(0, 1 - q1 * 1.7), 1.4) * 0.5;
    const [g1] = cell(u * 64, v * 64, 64, 5);
    const grit = Math.max(0, 1 - g1 * 2.4) * 0.25;
    H[y * N + x] = f * 0.9 + stone * 0.45 + gravel * 0.3 + grit;
    A[y * N + x] = 0.5 + (f - 0.5) * 1.1 + (rnd(x, y, 7) - 0.5) * 0.1 + stone * 0.1 + (vnoise(u * 16, v * 16, 16, 31) - 0.5) * 0.3;
  }
  const data = new Uint8Array(N * N * 4);
  const at = (x, y) => H[(((y % N) + N) % N) * N + (((x % N) + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 1.6, dy = (at(x, y + 1) - at(x, y - 1)) * 1.6;
    const avg = (at(x - 2, y) + at(x + 2, y) + at(x, y - 2) + at(x, y + 2)) * 0.25;
    const cav = Math.min(1, Math.max(0, 0.75 + (H[y * N + x] - avg) * 3));
    const i = (y * N + x) * 4;
    data[i] = Math.max(0, Math.min(255, 128 - dx * 127));
    data[i + 1] = Math.max(0, Math.min(255, 128 - dy * 127));
    data[i + 2] = cav * 255;
    data[i + 3] = Math.max(0, Math.min(255, A[y * N + x] * 255));
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return (_detailTex = t);
}

const DETAIL_PARS = 'uniform sampler2D tDetail; uniform float uDetailScale, uDetailStr;\n';
const DETAIL_COLOR = `
  vec4 dtl = vec4(0.5); float dtlFade = 0.0;
  {
    vec3 gn = normalize(cross(dFdx(vWsPos), dFdy(vWsPos)));
    vec3 bw = pow(abs(gn), vec3(4.0)); bw /= (bw.x + bw.y + bw.z + 1e-4);
    vec3 dp = vWsPos * uDetailScale;
    dtl = texture2D(tDetail, dp.zy) * bw.x + texture2D(tDetail, dp.xz) * bw.y + texture2D(tDetail, dp.xy) * bw.z;
    vec4 dfar = texture2D(tDetail, vWsPos.xz * uDetailScale * 0.11 + 0.37);
    float ddist = length(vWsPos - cameraPosition);
    dtlFade = uDetailStr * (1.0 - smoothstep(30.0, 110.0, ddist));
    dtlFade *= 1.0 - smoothstep(0.01, 0.06, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 0.55; // 草地減弱碎石感
    diffuseColor.rgb *= mix(1.0, (0.45 + dtl.a * 1.1) * (0.6 + dtl.b * 0.4), dtlFade);
    diffuseColor.rgb *= mix(1.0, 0.78 + dfar.a * 0.44, min(1.0, uDetailStr));
  }`;
const DETAIL_NORMAL = `
  if (dtlFade > 0.0) {
    vec3 dwn = inverseTransformDirection(normal, viewMatrix);
    vec2 ddn = (dtl.rg * 2.0 - 1.0) * dtlFade * 1.1;
    vec3 dt1 = normalize(cross(dwn, abs(dwn.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 dt2 = cross(dwn, dt1);
    dwn = normalize(dwn + dt1 * ddn.x + dt2 * ddn.y);
    normal = normalize((viewMatrix * vec4(dwn, 0.0)).xyz);
  }`;
const DETAIL_ROUGH = `
  roughnessFactor = clamp(roughnessFactor + (0.5 - dtl.b) * 0.35 * dtlFade, 0.04, 1.0);`;

// 給 Three 內建材質（MeshStandard / Physical / Lambert / Basic）注入：高度霧、焦散、風場、魚尾擺動
export function patchMaterial(mat, opts = {}) {
  const sway = !!opts.sway, foliage = !!opts.foliage;
  const surface = opts.surface ? (mat.userData.surface ||= surfaceUniforms(opts.surface)) : null;
  const shore = !!opts.surface?.shore;
  const wet = opts.surface?.wet;   // 積水高度上限（公尺）
  const detail = opts.detail ? (mat.userData.detail ||= { tDetail: { value: getDetailTex() }, uDetailScale: { value: opts.detail.scale ?? 0.45 }, uDetailStr: { value: opts.detail.str ?? 1 } }) : null;
  mat.userData.uWorldOn = mat.userData.uWorldOn || { value: opts.world === false ? 0 : 1 };
  if (sway) mat.userData.sway = mat.userData.sway || { uSwayAmp: { value: 0.06 }, uSwaySpeed: { value: 6 }, uSwayPhase: { value: Math.random() * 6 } };
  if (foliage) mat.userData.foliage = mat.userData.foliage || { uBend: { value: opts.bend ?? 0.05 }, uSSS: { value: opts.sss ?? 0.6 } };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, WS);
    const auto = mat.userData.auto;   // 自動照片材質（autoSurface 掛上）
    if (auto) { Object.assign(shader.uniforms, auto); if (autoKey() === 'a') shader.defines = { ...(shader.defines || {}), AUTO_LO: '' }; }
    shader.uniforms.uWorldOn = mat.userData.uWorldOn;
    if (sway) Object.assign(shader.uniforms, mat.userData.sway);
    if (foliage) Object.assign(shader.uniforms, mat.userData.foliage);
    if (detail) Object.assign(shader.uniforms, detail);
    if (surface) { Object.assign(shader.uniforms, surface); if (shore) shader.defines = { ...(shader.defines || {}), SURF_SHORE: '' }; if (wet) shader.defines = { ...(shader.defines || {}), SURF_WET: wet.toFixed(2) }; }
    let vpars = '#include <common>\nvarying vec3 vWsPos;\n' + WS_PARS;
    if (sway) vpars += 'uniform float uSwayAmp; uniform float uSwaySpeed; uniform float uSwayPhase;\n';
    if (foliage) vpars += FOLIAGE_VERT_PARS;
    if (auto) vpars += AUTO_VPARS;
    let vbegin = '#include <begin_vertex>\n';
    if (sway) vbegin += `{ float tailT = clamp((0.25 - position.x) / 0.75, 0.0, 1.0);
      transformed.z += sin(uTime * uSwaySpeed + uSwayPhase - position.x * 5.0) * uSwayAmp * (0.15 + tailT * tailT);
      transformed.z += sin(uTime * uSwaySpeed * 0.5 + uSwayPhase) * uSwayAmp * 0.25 * (1.0 - tailT); }\n`;
    if (foliage) vbegin += FOLIAGE_VERT;
    if (auto) vbegin += AUTO_VERT;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', vpars)
      .replace('#include <begin_vertex>', vbegin)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wsp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wsp = instanceMatrix * wsp;
        #endif
        vWsPos = (modelMatrix * wsp).xyz; }`);
    let fpars = '#include <common>\nvarying vec3 vWsPos;\nuniform float uWorldOn;\n' + WS_PARS + NOISE_GLSL + WS_FUNCS;
    if (foliage) fpars += 'uniform float uSSS;\n';
    if (detail) fpars += DETAIL_PARS;
    if (surface) fpars += SURF_PARS;
    if (auto) {
      fpars += AUTO_PARS;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>' + AUTO_COLOR)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + AUTO_NORMAL)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + AUTO_ROUGH);
    }
    if (surface) shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>' + SURF_COLOR)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + SURF_NORMAL)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + SURF_ROUGH);
    if (detail) shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>' + DETAIL_COLOR)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + DETAIL_NORMAL)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + DETAIL_ROUGH);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', fpars)
      .replace('#include <fog_fragment>', (foliage ? FOLIAGE_FRAG : '') + `
      if (uWorldOn > 0.5) { gl_FragColor.rgb = applyCaustics(gl_FragColor.rgb, vWsPos); gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWsPos); }`);
  };
  mat.customProgramCacheKey = () => 'ws' + (mat.userData.auto ? autoKey() : '') + (sway ? 's' : '') + (foliage ? 'f' : '') + (detail ? 'd' : '') + (surface ? 'S' + (shore ? 'c' : '') + (wet ? 'w' + wet : '') : '');
  return mat;
}

// 便捷材質工廠
export function stdMat(params = {}, opts = {}) {
  const m = new THREE.MeshStandardMaterial(params);
  return patchMaterial(m, opts);
}
export function physMat(params = {}, opts = {}) {
  const m = new THREE.MeshPhysicalMaterial(params);
  return patchMaterial(m, opts);
}
