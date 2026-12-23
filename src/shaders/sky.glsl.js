// 大氣散射天空盒：太陽角度、日落輝光、雲層、星空、銀河、極光、閃電
import * as THREE from 'three';
import { NOISE_GLSL, WS } from './common.glsl.js';

const vert = /* glsl */`
varying vec3 vDir;
void main(){
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const frag = /* glsl */`
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uGlow;
uniform vec3 uSunDisk;
uniform vec3 uCloudColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uCloudCover;
uniform float uStars;
uniform float uMilky;
uniform float uAurora;
uniform float uFlash;
uniform float uNight;
uniform float uHorizonFog;
varying vec3 vDir;
${NOISE_GLSL}

vec3 aurora(vec3 v){
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    float h = 1.0 + fi * 0.09;
    vec2 p = v.xz / max(v.y, 0.04) * h * 0.55;
    float n = fbm3(p * vec2(0.5, 1.6) + vec2(uTime * 0.025, fi * 0.1));
    float curtain = pow(1.0 - abs(sin(p.y * 0.55 + p.x * 0.18 + n * 3.4 + uTime * 0.05)), 7.0);
    vec3 c = mix(vec3(0.15, 1.0, 0.55), vec3(0.55, 0.25, 1.0), fi / 10.0);
    acc += c * curtain * (1.0 - fi / 10.0) * 0.16;
  }
  return acc * smoothstep(0.0, 0.25, v.y);
}

void main(){
  vec3 v = normalize(vDir);
  float y = v.y;
  float hy = max(y, 0.0);
  vec3 col = mix(uHorizon, uZenith, pow(hy, 0.42));
  float sd = max(dot(v, uSunDir), 0.0);
  float sunUp = smoothstep(-0.12, 0.02, uSunDir.y);
  // Mie 前向散射輝光 + Rayleigh 地平線
  col += uGlow * (pow(sd, 6.0) * (1.0 - hy) * 0.5 + pow(sd, 64.0) * 0.32) * sunUp;   // 太陽周圍光暈（調弱，避免刺眼）
  // 星空與銀河
  if (uStars > 0.0 && y > -0.02) {
    vec3 sp = v * 260.0; vec3 id = floor(sp); vec3 f = fract(sp) - 0.5;
    float h = hash13(id);
    float tw = 0.65 + 0.35 * sin(uTime * 2.5 + h * 90.0);
    float star = step(0.986, h) * smoothstep(0.32, 0.0, length(f)) * tw;
    vec3 mwN = normalize(vec3(0.35, 0.55, 0.76));
    float band = exp(-pow(dot(v, mwN) / 0.2, 2.0));
    float neb = fbm(v.xz / (abs(v.y) + 0.6) * 4.0 + v.y * 3.0);
    float star2 = step(0.94, h) * smoothstep(0.25, 0.0, length(f)) * band * uMilky;
    col += vec3(0.9, 0.93, 1.0) * (star + star2 * 0.8) * uStars * 2.4 * smoothstep(-0.02, 0.12, y);
    col += mix(vec3(0.35, 0.3, 0.6), vec3(0.9, 0.7, 0.55), neb) * band * neb * neb * uMilky * 0.55;
  }
  // 月亮
  float md = dot(v, uMoonDir);
  col += vec3(0.9, 0.93, 1.0) * smoothstep(0.99935, 0.99965, md) * 5.0 * uNight;
  col += vec3(0.25, 0.3, 0.45) * pow(max(md, 0.0), 120.0) * 0.5 * uNight;
  // 極光
  if (uAurora > 0.0 && y > 0.0) col += aurora(v) * uAurora;
  // 雲層
  if (y > 0.0 && uCloudCover > 0.0) {
    vec2 cp = v.xz / (y + 0.1) * 0.9 + vec2(uTime * 0.006, uTime * 0.002);
    float c = fbm(cp);
    float cov = smoothstep(1.0 - uCloudCover, 1.0 - uCloudCover + 0.35, c);
    vec3 lit = uCloudColor * (0.75 + 0.5 * c) + uGlow * pow(sd, 3.0) * 0.9 * sunUp;
    col = mix(col, lit, cov * smoothstep(0.0, 0.12, y) * 0.95);
  }
  // 太陽圓盤
  col += uSunDisk * smoothstep(0.99955, 0.99975, dot(v, uSunDir)) * 16.0 * sunUp;
  // 地平線以下
  if (y < 0.0) col = mix(uHorizon, uGround, smoothstep(0.0, -0.2, y));
  // 地平線霧帶
  col = mix(col, uFogColor, smoothstep(0.22, 0.0, abs(y)) * uHorizonFog);
  col += vec3(0.7, 0.75, 1.0) * uFlash;
  gl_FragColor = vec4(col, 1.0);
}`;

export function createSkyMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: WS.uTime,
      uSunDir: WS.uSunDir,
      uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uGround: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color() },
      uSunDisk: { value: new THREE.Color() },
      uCloudColor: { value: new THREE.Color() },
      uFogColor: WS.uFogColor,
      uFogDensity: WS.uFogDensity,
      uCloudCover: { value: 0.3 },
      uStars: { value: 0 },
      uMilky: { value: 0 },
      uAurora: { value: 0 },
      uFlash: { value: 0 },
      uNight: { value: 0 },
      uHorizonFog: { value: 0.5 },
    },
  });
}

// ---- 依時間／地圖／天氣計算天空與光照（CPU 端） ----
const C = (hex) => new THREE.Color(hex);
// 太陽高度 → 調色關鍵影格
const KEYS = [
  { s: -0.35, z: C(0x010309), h: C(0x070c1c), g: C(0x000000), sun: C(0x6f86b8), si: 0.0 },
  { s: -0.08, z: C(0x0b1736), h: C(0x2f3352), g: C(0x4a2038), sun: C(0x7a8ac0), si: 0.0 },
  { s: 0.0,   z: C(0x23407a), h: C(0xe9874e), g: C(0xff5a1e), sun: C(0xff7033), si: 0.6 },
  { s: 0.12,  z: C(0x3466b8), h: C(0xf2b783), g: C(0xffa25e), sun: C(0xffb070), si: 1.6 },
  { s: 0.35,  z: C(0x2d6bd3), h: C(0xb5d4f0), g: C(0xfff0d0), sun: C(0xfff1dc), si: 2.8 },
  { s: 1.0,   z: C(0x2462cf), h: C(0xa8cdf3), g: C(0xffffff), sun: C(0xfffaf0), si: 3.2 },
];

function sampleKeys(s) {
  if (s <= KEYS[0].s) return KEYS[0];
  for (let i = 0; i < KEYS.length - 1; i++) {
    const a = KEYS[i], b = KEYS[i + 1];
    if (s <= b.s) {
      const t = (s - a.s) / (b.s - a.s);
      return { z: a.z.clone().lerp(b.z, t), h: a.h.clone().lerp(b.h, t), g: a.g.clone().lerp(b.g, t), sun: a.sun.clone().lerp(b.sun, t), si: a.si + (b.si - a.si) * t };
    }
  }
  return KEYS[KEYS.length - 1];
}

export function sunDirection(hour, azOffset = 0) {
  const el = Math.sin(((hour - 6) / 12) * Math.PI) * THREE.MathUtils.degToRad(62);
  const az = azOffset + ((hour - 12) / 12) * Math.PI * 0.9;
  return new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).normalize();
}

// 回傳一組完整光照狀態
export function computeSkyState(hour, map, weather) {
  const sky = map.sky || {};
  const sunDir = sunDirection(hour, sky.azimuth ?? 0);
  const moonDir = sunDirection(hour + 12, (sky.azimuth ?? 0) + 0.6);
  moonDir.y = Math.max(moonDir.y, 0.25); moonDir.normalize();
  const k = sampleKeys(sunDir.y);
  const zen = k.z.clone(), hor = k.h.clone(), glow = k.g.clone();
  const tint = sky.tint ? new THREE.Color(...sky.tint) : null;
  if (sky.zenith) zen.lerp(C(sky.zenith), sky.mix ?? 0.5);
  if (sky.horizon) hor.lerp(C(sky.horizon), sky.mix ?? 0.5);
  if (sky.glow) glow.lerp(C(sky.glow), sky.mix ?? 0.5);
  if (tint) { zen.multiply(tint); hor.multiply(tint); }
  const night = THREE.MathUtils.smoothstep(-sunDir.y, -0.02, 0.15);
  let cloud = sky.clouds ?? 0.35;
  let sunI = k.si;
  let fogMul = 1, dark = 1;
  const wx = weather || 'clear';
  if (wx === 'rain' || wx === 'storm') { cloud = Math.max(cloud, 0.92); sunI *= 0.3; fogMul = 1.4; dark = wx === 'storm' ? 0.35 : 0.55; }
  if (wx === 'fog') { cloud = Math.max(cloud, 0.6); sunI *= 0.6; fogMul = 1.5; dark = 0.88; }
  if (wx === 'snow') { cloud = Math.max(cloud, 0.85); sunI *= 0.45; fogMul = 1.6; dark = 0.75; }
  if (dark < 1) {
    const grey = (c) => { const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; c.lerp(new THREE.Color(l, l, l * 1.05), 1 - dark); c.multiplyScalar(0.4 + dark * 0.6); };
    grey(zen); grey(hor); glow.multiplyScalar(dark * 0.6);
  }
  const brightness = sky.brightness ?? 1;
  zen.multiplyScalar(brightness); hor.multiplyScalar(brightness);
  // 夜空底光：城市光害、雲底微光、雪地／雲海反光；沒有它夜景在手機上會整片死黑
  if (sky.lift) { const [r, g, b] = sky.lift; hor.r += r * night; hor.g += g * night; hor.b += b * night; zen.r += r * night * 0.4; zen.g += g * night * 0.4; zen.b += b * night * 0.4; }
  const fog = map.fog || {};
  const fogColor = hor.clone().lerp(zen, 0.15);
  if (fog.color) fogColor.lerp(C(fog.color), fog.colorMix ?? 0.5);
  if (dark < 1) fogColor.multiplyScalar(0.6 + dark * 0.4);
  const ground = fogColor.clone().multiplyScalar(0.5);
  // 夜間以月光代替
  const isNight = sunDir.y < -0.03;
  const lightDir = isNight ? moonDir : sunDir.clone().setY(Math.max(sunDir.y, 0.04)).normalize();
  const lightColor = isNight ? C(0x8fa6d8) : k.sun.clone();
  let lightI = isNight ? 0.42 * (sky.moon ?? 1) * dark : sunI;
  const cloudColor = hor.clone().lerp(new THREE.Color(1, 1, 1), 0.35 * (1 - night)).multiplyScalar(0.9);
  return {
    hour, sunDir, moonDir, lightDir, lightColor, lightI,
    zenith: zen, horizon: hor, glow, ground, fogColor,
    fogDensity: (fog.density ?? 0.004) * fogMul * 0.6, fogHeight: fog.height ?? 0, fogFalloff: fog.falloff ?? 0.12,
    cloud, night, stars: Math.max(night, sky.alwaysStars ? 1 : 0) * (cloud > 0.85 ? 0.1 : 1),
    milky: sky.milky ? 1 : 0.55, aurora: sky.aurora ? THREE.MathUtils.smoothstep(night, 0.3, 0.9) * 1.2 : 0,
    sunDisk: k.sun.clone().multiplyScalar(sunI > 0.1 ? 1 : 0),
    cloudColor, ambient: Math.max(0.12, (1 - night) * 0.55 * dark + night * (sky.nightAmb ?? 0.2)),
    horizonFog: Math.min(1, (fog.density ?? 0.004) * fogMul * 55),
  };
}
