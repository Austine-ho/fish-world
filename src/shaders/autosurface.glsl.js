// 自動照片材質：沒有貼圖的純色物件，依顏色／金屬度／粗糙度判斷是木頭、金屬、烤漆、塑膠、布、水泥，
// 在物件座標上做三向投影，套上照片（Poly Haven）或程序生成的表面紋理。貼圖跟著物件移動，縮放後密度一致。
import * as THREE from 'three';
import { texSet } from './surface.glsl.js';
import { Quality } from '../core/Quality.js';

// ---------- 程序生成的表面（可無縫平鋪）：顏色變化、法線、粗糙度 ----------
const N = 512, made = {};
const wrap = (v) => ((v % N) + N) % N;
function noiseField(seed, freqX, freqY, oct) {
  const out = new Float32Array(N * N); let amp = 1, sum = 0;
  const rnd = (i, j, s) => { const x = Math.sin(i * 127.1 + j * 311.7 + (s + seed) * 74.7) * 43758.5453; return x - Math.floor(x); };
  for (let o = 0; o < oct; o++) {
    const fx = freqX << o, fy = freqY << o; if (fx > N / 2 || fy > N / 2) break;
    const grid = new Float32Array(fx * fy); for (let j = 0; j < fy; j++) for (let i = 0; i < fx; i++) grid[j * fx + i] = rnd(i, j, o);
    for (let y = 0; y < N; y++) {
      const v = y / N * fy, yi = Math.floor(v), t = v - yi, tt = t * t * (3 - 2 * t), y0 = (yi % fy) * fx, y1 = ((yi + 1) % fy) * fx;
      for (let x = 0; x < N; x++) {
        const u = x / N * fx, xi = Math.floor(u), s = u - xi, ss = s * s * (3 - 2 * s), x0 = xi % fx, x1 = (xi + 1) % fx;
        const a = grid[y0 + x0], b = grid[y0 + x1], c = grid[y1 + x0], d = grid[y1 + x1];
        out[y * N + x] += amp * (a + (b - a) * ss + (c - a) * tt + (a - b - c + d) * ss * tt);
      }
    }
    sum += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}
function makeSet(kind) {
  let seed = 11; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const big = noiseField(1, 3, 3, 5), fine = noiseField(5, 128, 128, 2);
  const streak = kind === 'fur' ? noiseField(9, 16, 128, 2) : kind === 'metal' ? noiseField(9, 2, 256, 1) : null;
  const H = new Float32Array(N * N), D = new Float32Array(N * N * 3), Ro = new Float32Array(N * N);
  // 刮痕、掉漆：畫在遮罩上
  const scr = new Float32Array(N * N), chip = new Float32Array(N * N);
  const nS = { metal: 260, paint: 90, plastic: 130, fur: 0 }[kind];
  for (let i = 0; i < nS; i++) { let x = r() * N, y = r() * N; const a = kind === 'metal' ? (r() - 0.5) * 0.5 : r() * 6.28, l = 12 + r() * 90, k = 0.25 + r() * 0.75; for (let s = 0; s < l; s++) { scr[wrap(y | 0) * N + wrap(x | 0)] = k * Math.sin(Math.PI * s / l); x += Math.cos(a); y += Math.sin(a); } }
  if (kind === 'paint') for (let i = 0; i < 9; i++) { const cx = r() * N, cy = r() * N, R = 1 + r() * r() * 5; for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) { const p = wrap((cy | 0) + y) * N + wrap((cx | 0) + x); if (Math.hypot(x, y) < R * (0.5 + fine[p])) chip[p] = 1; } }
  for (let i = 0; i < N * N; i++) {
    const b = big[i] - 0.5, f = fine[i] - 0.5; let v = 1, h = 0, ro = 0.5, R = 1, G = 1, B = 1;
    if (kind === 'metal') { const s = streak[i] - 0.5; v = 0.9 + b * 0.36 + s * 0.09 + scr[i] * 0.12; h = s * 0.12 - scr[i] * 0.07; ro = 0.5 + b * 0.9 + s * 0.3; const ru = Math.max(0, big[i] - 0.66) * 5; R = 1 + ru * 0.1; G = 1 - ru * 0.25; B = 1 - ru * 0.5; ro += ru * 0.4; }
    else if (kind === 'paint') { const dirt = Math.max(0, big[i] - 0.52) * 1.9; v = 0.95 + b * 0.22 + f * 0.05 - dirt * 0.38 + scr[i] * 0.22; h = f * 0.12 + b * 0.8 - scr[i] * 0.1 - chip[i] * 0.3; ro = 0.42 + dirt * 0.9 + f * 0.15 + scr[i] * 0.3; if (chip[i]) { v = 0.42; R = 1.15; G = 0.9; B = 0.75; ro = 0.95; } else { R = 1 + dirt * 0.06; B = 1 - dirt * 0.14; } }
    else if (kind === 'plastic') { v = 0.95 + b * 0.2 + f * 0.08 + scr[i] * 0.2; h = f * 0.5 - scr[i] * 0.1; ro = 0.5 + b * 0.5 + f * 0.25 + scr[i] * 0.25; }
    else { const s = streak[i] - 0.5; v = 0.92 + s * 0.7 + b * 0.35; h = s * 1.3; ro = 0.75 + s * 0.3; }
    H[i] = h; Ro[i] = ro; D[i * 3] = v * R; D[i * 3 + 1] = v * G; D[i * 3 + 2] = v * B;
  }
  const mk = (fn, srgb) => { const a = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const c = fn(i); for (let k = 0; k < 3; k++) a[i * 4 + k] = Math.max(0, Math.min(255, c[k] * 255)); a[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(a, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; t.needsUpdate = true; return t; };
  // 顏色存成線性 0.5 為中心，shader 再除以平均值
  const d = mk((i) => [D[i * 3] * 0.5, D[i * 3 + 1] * 0.5, D[i * 3 + 2] * 0.5]);
  const n = mk((i) => { const x = i % N, y = (i / N) | 0; const dx = H[y * N + wrap(x + 1)] - H[y * N + wrap(x - 1)], dy = H[wrap(y + 1) * N + x] - H[wrap(y - 1) * N + x]; return [0.5 - dx * 1.4, 0.5 - dy * 1.4, 1]; });
  const ro = mk((i) => [Ro[i], Ro[i], Ro[i]]);
  return { d: { value: d }, n: { value: n }, r: { value: ro }, avg: { value: new THREE.Color(0.46, 0.46, 0.46) } };
}
const setOf = (kind) => (['metal', 'paint', 'plastic', 'fur'].includes(kind) ? (made[kind] ||= makeSet(kind)) : texSet(kind));

// 種類 → 貼圖、每公尺幾格、強度、法線強度
const KINDS = {
  wood: { set: 'planks', scale: 0.9, str: 0.9, nor: 0.9 },
  bark: { set: 'mangrove_bark', scale: 0.8, str: 0.9, nor: 1.1 },
  metal: { set: 'metal', scale: 1.1, str: 0.9, nor: 0.7 },
  paint: { set: 'paint', scale: 0.8, str: 1, nor: 0.7 },
  plastic: { set: 'plastic', scale: 1.6, str: 1, nor: 0.6 },
  gloss: { set: 'plastic', scale: 0.8, str: 0.45, nor: 0.05 },   // 亮光烤漆／鏡面塑膠
  cloth: { set: 'linen', scale: 1.4, str: 1, nor: 1.2 },
  stone: { set: 'concrete', scale: 0.6, str: 1, nor: 1.1 },
  rock: { set: 'rock', scale: 0.4, str: 0.8, nor: 1.2 },
  straw: { set: 'bamboo_wall', scale: 0.9, str: 0.8, nor: 0.9 },
  fur: { set: 'fur', scale: 2.2, str: 0.9, nor: 0.8 },
};

const hsl = {};
export function classify(m, size) {
  if (m.userData.autoTex !== undefined) return m.userData.autoTex;
  m.color.getHSL(hsl, THREE.SRGBColorSpace);
  const { h, s, l } = hsl, deg = h * 360, ro = m.roughness;
  if (m.metalness >= 0.45) return 'metal';
  const brown = deg >= 14 && deg <= 46 && s > 0.14 && l < 0.78;
  if (brown && ro >= 0.55 && !(l > 0.45 && s > 0.62)) return m.side === THREE.DoubleSide && ro > 0.85 && l > 0.5 ? 'cloth' : 'wood';
  if (deg > 58 && deg < 165 && s > 0.16 && ro > 0.75) return null;         // 葉子、海草：交給植物自己的樣子
  if (m.side === THREE.DoubleSide && ro >= 0.75) return 'cloth';
  if (l < 0.16) return size > 4 ? 'rock' : 'plastic';
  if (s < 0.14 && ro >= 0.8 && m.userData.roughSet !== false) return size > 0.45 ? 'stone' : 'plastic';
  return ro < 0.5 ? 'plastic' : 'paint';
}

// 地圖蓋好後呼叫一次：把沒有貼圖的 Standard／Physical 材質全部掛上紋理
export function autoSurface(root, patchMaterial) {
  const seen = new Map(), v = new THREE.Vector3(), b = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry?.attributes.position) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m?.isMeshStandardMaterial || m.map || m.normalMap || m.vertexColors || m.wireframe || m.alphaMap || m.transmission > 0) continue;
      const u = m.userData; if (u.auto || u.surface || u.detail || u.sway || u.foliage || u.autoTex === null) continue;
      if (m.transparent && m.opacity < 0.85) continue;
      if (Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * m.emissiveIntensity > 0.25) continue;
      if (!u.uWorldOn && Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')) continue;   // 有自己 shader 的不碰
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      o.geometry.boundingBox.getSize(b); v.setFromMatrixScale(o.matrixWorld); b.multiply(v);
      const size = Math.max(b.x, b.y, b.z), e = seen.get(m);
      if (!e || size > e.size) seen.set(m, { size, axis: b.x >= b.y && b.x >= b.z ? 0 : b.y >= b.z ? 1 : 2 });
    }
  });
  for (const [m, { size, axis }] of seen) {
    const kind = classify(m, size), K = KINDS[kind];
    if (!K) continue;
    const t = setOf(K.set);
    // 小東西紋理放密一點、超大物件放疏一點，避免看不到細節或明顯重複
    const k = K.scale * (size < 0.5 ? 2.2 : size < 1.5 ? 1.4 : size > 40 ? 0.12 : size > 12 ? 0.4 : 1);
    if (!m.userData.uWorldOn) patchMaterial(m);
    if (m.roughness === 1 && kind === 'paint') m.roughness = 0.62;           // 沒特別設定粗糙度的漆面：半光澤
    if (m.roughness === 1 && kind === 'plastic') m.roughness = 0.7;
    m.userData.auto = { aD: t.d, aN: t.n, aR: t.r, aAvg: t.avg, uAuS: { value: k }, uAuK: { value: new THREE.Vector2(K.str, K.nor) }, uAuL: { value: axis } };
    m.needsUpdate = true;
  }
  return seen.size;
}
export const autoKey = () => (Quality.level === 'low' ? 'a' : 'A');

export const AUTO_VPARS = 'varying vec3 vAuP; varying vec3 vAuN; uniform int uAuL;\n';
export const AUTO_VERT = /* glsl */`
  { mat4 auM = modelMatrix;
    #ifdef USE_INSTANCING
      auM = modelMatrix * instanceMatrix;
    #endif
    vec3 auS = vec3(length(auM[0].xyz), length(auM[1].xyz), length(auM[2].xyz));
    vAuP = position * auS; vAuN = normal / max(auS, vec3(1e-4));
    #ifdef USE_INSTANCING
      vAuP += fract(instanceMatrix[3].xyz * 0.37) * 3.0;   // 每個實體錯開，不會長得一模一樣
    #endif
    if (uAuL == 1) { vAuP = vAuP.yzx; vAuN = vAuN.yzx; } else if (uAuL == 2) { vAuP = vAuP.zxy; vAuN = vAuN.zxy; } }
`;
export const AUTO_PARS = 'varying vec3 vAuP; varying vec3 vAuN; uniform sampler2D aD, aN, aR; uniform vec3 aAvg; uniform float uAuS; uniform vec2 uAuK;\n';
export const AUTO_COLOR = /* glsl */`
  vec2 auUv; float auFade; float auR = 0.5;
  {
    vec3 an = abs(normalize(vAuN)); vec3 ap = vAuP * uAuS;
    auUv = an.x > an.y && an.x > an.z ? ap.yz : an.y > an.z ? ap.xz : ap.xy;
    auFade = 1.0 - smoothstep(60.0, 220.0, length(vWsPos - cameraPosition));
    #ifdef AUTO_LO
      vec3 ad = texture2D(aD, auUv).rgb;
    #else
      vec3 aw = pow(an, vec3(6.0)); aw /= aw.x + aw.y + aw.z + 1e-4;
      vec3 ad = texture2D(aD, ap.yz).rgb * aw.x + texture2D(aD, ap.xz).rgb * aw.y + texture2D(aD, ap.xy).rgb * aw.z;
    #endif
    float auG = vnoise(ap.xy * 1.7 + ap.z) * 0.6 + vnoise(ap.yz * 4.1 + ap.x) * 0.4;   // 大塊的髒污深淺
    diffuseColor.rgb *= mix(vec3(1.0), clamp(ad / max(aAvg, vec3(0.03)), 0.0, 2.4) * (0.82 + auG * 0.34), uAuK.x * max(auFade, 0.35));
  }`;
export const AUTO_NORMAL = /* glsl */`
  #ifndef AUTO_LO
  {
    vec3 at = texture2D(aN, auUv).xyz * 2.0 - 1.0; at.xy *= uAuK.y * auFade;
    vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(auUv), s1 = dFdy(auUv);
    vec3 qp1 = cross(q1, normal), qp0 = cross(normal, q0);
    vec3 aT = qp1 * s0.x + qp0 * s1.x, aB = qp1 * s0.y + qp0 * s1.y;
    float ad2 = max(dot(aT, aT), dot(aB, aB));
    if (ad2 > 0.0) { float asc = faceDirection * inversesqrt(ad2); normal = normalize(aT * (at.x * asc) + aB * (at.y * asc) + normal * max(at.z, 0.2)); }
  }
  #endif`;
export const AUTO_ROUGH = /* glsl */`
  #ifndef AUTO_LO
  auR = texture2D(aR, auUv).r;
  #endif
  roughnessFactor = clamp(roughnessFactor * (0.62 + auR * 0.76), 0.05, 1.0);`;
