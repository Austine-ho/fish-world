// 寫實棕櫚樹：平滑彎曲、帶環紋的樹幹（程序樹皮貼圖）＋羽狀複葉（透明葉片卡，葉片一根根畫出來）。
// 每種先做幾個變體（高度、彎度、葉數不同），再用 InstancedMesh 大量擺放。樹幹和葉用同一個風彎曲量，整棵一起輕擺。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stdMat } from '../shaders/common.glsl.js';
import { Quality } from '../core/Quality.js';
import { chunk } from './RealTrees.js';

const TAU = Math.PI * 2;
let cache = null;

function barkTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8a7558'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 1400; i++) { const v = 90 + Math.random() * 70; g.fillStyle = `rgba(${v},${v * 0.85},${v * 0.65},.25)`; g.fillRect(Math.random() * 128, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 6); }
  // 葉痕環紋（每 32px 一圈，略為傾斜、深淺不一）
  for (let y = 8; y < 256; y += 32) {
    g.strokeStyle = 'rgba(40,28,18,.75)'; g.lineWidth = 3;
    g.beginPath(); for (let x = 0; x <= 128; x += 8) g.lineTo(x, y + Math.sin(x * 0.05) * 3); g.stroke();
    g.strokeStyle = 'rgba(200,180,140,.35)'; g.lineWidth = 2;
    g.beginPath(); for (let x = 0; x <= 128; x += 8) g.lineTo(x, y + 4 + Math.sin(x * 0.05) * 3); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  t.userData.keep = true;
  return t;
}

// 羽狀複葉：中央葉軸＋左右兩排細長小葉（往葉尖方向斜），尾端變短
function frondTex() {
  const W = 512, H = 128;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round';
  for (let x = 10; x < W - 6; x += 5) {
    const t = x / W;
    const len = (H * 0.5 - 4) * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08)) * (0.85 + Math.random() * 0.15);
    for (const s of [-1, 1]) {
      const droop = Math.random() < 0.06 ? 0.4 : 1;
      const gr = 70 + Math.random() * 40;
      g.strokeStyle = `rgb(${gr * 0.55 | 0},${gr + 30 | 0},${gr * 0.35 | 0})`;
      g.lineWidth = 2.6 * (1 - t * 0.5);
      g.beginPath(); g.moveTo(x, H / 2);
      g.quadraticCurveTo(x + len * 0.25, H / 2 + s * len * 0.5, x + len * 0.55, H / 2 + s * len * droop);
      g.stroke();
    }
  }
  g.strokeStyle = '#6a6a30'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.keep = true;
  return t;
}

function trunkGeo(rnd, h, lean) {
  const segs = 18, rad = 16;
  const pos = [], uv = [], idx = [];
  const dir = rnd() * TAU;
  const pt = (t) => { const b = lean * h * Math.pow(t, 1.6); return new THREE.Vector3(Math.cos(dir) * b, t * h, Math.sin(dir) * b); };
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = pt(t);
    const r = (0.26 - 0.1 * t) * (1 + (t < 0.08 ? (0.08 - t) * 4 : 0));
    for (let k = 0; k <= rad; k++) {
      const a = (k / rad) * TAU;
      pos.push(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r);
      uv.push(k / rad, t * h / 1.2);
      if (i && k < rad) { const A = (i - 1) * (rad + 1) + k, B = A + rad + 1; idx.push(A, B, A + 1, B, B + 1, A + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return { geo: g, top: pt(1) };
}

// 一片葉：沿著往外、先上後下垂的弧線，寬度中段最寬，中央略折成 V 形
function frondGeo(top, yaw, pitch, len, rnd) {
  const n = 10, pos = [], uv = [], idx = [];
  const w = 0.55 + rnd() * 0.15;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const out = t * len;
    const y = Math.sin(pitch) * out - 0.55 * len * t * t;  // 拋物線下垂
    const hw = w * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05));
    for (const [s, v] of [[-1, 0], [0, 0.5], [1, 1]]) {
      const lx = out * Math.cos(pitch * 0.4), lz = s * hw, ly = y - Math.abs(s) * hw * 0.35;
      const cx = lx * Math.cos(yaw) - lz * Math.sin(yaw), cz = lx * Math.sin(yaw) + lz * Math.cos(yaw);
      pos.push(top.x + cx, top.y + ly, top.z + cz);
      uv.push(t, v);
    }
    if (i) { const a = (i - 1) * 3; idx.push(a, a + 3, a + 1, a + 3, a + 4, a + 1, a + 1, a + 4, a + 2, a + 4, a + 5, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // 法線偏上，整個樹冠受光柔和
  const nor = g.attributes.normal;
  for (let i = 0; i < nor.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(nor, i); if (v.y < 0) v.negate(); v.lerp(new THREE.Vector3(0, 1, 0), 0.5).normalize(); nor.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

function variant(seed) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const h = 6.5 + rnd() * 3, lean = 0.08 + rnd() * 0.16;
  const { geo: trunk, top } = trunkGeo(rnd, h, lean);
  const fronds = [];
  const nF = Quality.level === 'low' ? 9 : 14;
  for (let i = 0; i < nF; i++) {
    const yaw = (i / nF) * TAU + rnd() * 0.3;
    const inner = i % 3 === 0;
    fronds.push(frondGeo(top, yaw, inner ? 0.9 + rnd() * 0.3 : 0.25 + rnd() * 0.35, inner ? 2.6 : 3.4 + rnd() * 0.8, rnd));
  }
  // 椰子
  const nuts = [];
  for (let i = 0; i < 4; i++) { const a = rnd() * TAU; const b = new THREE.SphereGeometry(0.13, 8, 6); b.translate(top.x + Math.cos(a) * 0.22, top.y - 0.25, top.z + Math.sin(a) * 0.22); nuts.push(b); }
  const crown = mergeGeometries(fronds);
  const trunkAll = mergeGeometries([trunk, ...nuts.map((b) => { b.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(b.attributes.position.count * 2), 2)); return b; })]);
  return { trunk: trunkAll, crown };
}

function build() {
  const n = Quality.level === 'low' ? 2 : 4;
  const variants = Array.from({ length: n }, (_, i) => variant(4242 + i * 977));
  const bark = stdMat({ map: barkTex(), roughness: 0.95, metalness: 0 }, { foliage: true, bend: 0.0016, sss: 0 });
  const leaf = stdMat({ map: frondTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75, metalness: 0, color: 0xc8d8a0 }, { foliage: true, bend: 0.0016, sss: 0.7 });
  bark.userData.keep = leaf.userData.keep = true;
  return { variants, bark, leaf };
}

// pts：[{x,y,z,s,r}]
export function placePalms(ctx, pts, scatter, { tint = null } = {}) {
  if (!pts.length) return;
  cache ||= build();
  const { variants, bark } = cache;
  let leaf = cache.leaf;
  if (tint != null) { leaf = cache['t' + tint] ||= Object.assign(cache.leaf.clone(), { onBeforeCompile: cache.leaf.onBeforeCompile, customProgramCacheKey: cache.leaf.customProgramCacheKey }); leaf.color = new THREE.Color(tint); leaf.userData.keep = true; }
  for (const cell of chunk(pts, 30)) {
    const buckets = variants.map(() => []);
    cell.forEach((p, i) => buckets[i % variants.length].push(p));
    buckets.forEach((b, i) => { if (!b.length) return; scatter(ctx, variants[i].trunk, bark, b, { shadow: true }); scatter(ctx, variants[i].crown, leaf, b, { shadow: true }); });
  }
  pts.forEach((p) => ctx.addCollider(p.x, p.z, 0.35 * (p.s || 1)));
}
