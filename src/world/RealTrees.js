// 寫實樹木：用 ez-tree（MIT，Daniel Greenheck）產生真實分枝＋樹皮貼圖＋透明葉片卡，
// 每種樹先產生幾個變體，再用 InstancedMesh 大量擺放（手機也跑得動）。
import * as THREE from 'three';
import { Tree } from '../vendor/ez-tree/tree.js';
import { loadPreset } from '../vendor/ez-tree/presets/index.js';
import { getBarkTexture, getLeafTexture } from '../vendor/ez-tree/textures.js';
import { stdMat } from '../shaders/common.glsl.js';
import { Quality } from '../core/Quality.js';

// h：目標高度（公尺）；leaf：葉色；bark：樹皮色
const KINDS = {
  pine:     { preset: 'Pine Large',  h: 13, leaf: 0x8ea67c, dense: 1.2, bark: 0xb8a898, sss: 0.45, variants: 4 },
  pineDark: { preset: 'Pine Large',  h: 14, leaf: 0x768d70, dense: 1.2, bark: 0xa89888, sss: 0.4, variants: 4 },
  pineSnow: { preset: 'Pine Large',  h: 12, leaf: 0xc7d2d0, dense: 1.15, bark: 0xa0968e, sss: 0.3, variants: 3, snow: true },
  pineSmall:{ preset: 'Pine Medium', h: 6,  leaf: 0x9fb08a, bark: 0xb8a898, sss: 0.45, variants: 2 },
  oak:      { preset: 'Oak Medium',  h: 9,  leaf: 0xa9c08a, bark: 0xc8b8a8, sss: 0.7, variants: 3 },
  ash:      { preset: 'Ash Medium',  h: 10, leaf: 0xb0c890, bark: 0xd0c8c0, sss: 0.7, variants: 3 },
  aspen:    { preset: 'Aspen Medium',h: 10, leaf: 0xc8d890, bark: 0xffffff, sss: 0.8, variants: 3 },
  bush:     { preset: 'Bush 1',      h: 1.8, leaf: 0x98b080, bark: 0xa89888, sss: 0.7, variants: 3 },
  dryBush:  { preset: 'Bush 1',      h: 1.3, leaf: 0xb4a874, bark: 0x9a8a78, sss: 0.5, variants: 2 },
  mangrove: { preset: 'Oak Medium',  h: 8,  leaf: 0x7c9468, bark: 0x8a7a6a, sss: 0.55, variants: 3 },
  karstTree:{ preset: 'Ash Medium',  h: 9,  leaf: 0x92ae78, bark: 0xb0a090, sss: 0.65, variants: 3 },
  blossom:  { preset: 'Aspen Medium',h: 8,  leaf: 0xd8b8e0, bark: 0xd8d0d0, sss: 0.9, variants: 2 },
};

const cache = {};
const up = new THREE.Vector3(0, 1, 0);

function lighten(opt, q) {
  // 依畫質減少段數與葉片數
  const k = q === 'high' ? 1 : q === 'medium' ? 0.7 : 0.5;
  for (const lv of Object.keys(opt.branch.sections)) opt.branch.sections[lv] = Math.max(3, Math.round(opt.branch.sections[lv] * k));
  for (const lv of Object.keys(opt.branch.segments)) opt.branch.segments[lv] = Math.max(3, Math.round(opt.branch.segments[lv] * (q === 'high' ? 1 : 0.75)));
  // 細枝藏在葉子裡，段數壓低即可
  for (const lv of Object.keys(opt.branch.sections)) if (+lv >= 1) { opt.branch.sections[lv] = Math.min(opt.branch.sections[lv], +lv >= 2 ? 3 : 5); opt.branch.segments[lv] = Math.min(opt.branch.segments[lv], +lv >= 2 ? 3 : 4); }
  if (q !== 'high') opt.leaves.count = Math.max(4, Math.round(opt.leaves.count * k));
  if (q !== 'high') opt.leaves.size *= 1.25;
}

function makeVariant(kind, seed, far = false) {
  const K = KINDS[kind];
  const opt = loadPreset(K.preset);
  opt.seed = seed;
  if (K.dense) { opt.leaves.count = Math.round(opt.leaves.count * K.dense); opt.leaves.size *= 1.1; }
  lighten(opt, far ? 'low' : Quality.level);
  if (far) {
    // 遠景版：枝幹極簡、葉片少但大，從遠處看輪廓相同
    for (const lv of Object.keys(opt.branch.sections)) { opt.branch.sections[lv] = Math.min(opt.branch.sections[lv], +lv === 0 ? 5 : 2); opt.branch.segments[lv] = +lv === 0 ? 5 : 3; }
    opt.leaves.count = Math.max(3, Math.round(opt.leaves.count * 0.55)); opt.leaves.size *= 1.45;
  }
  const t = new Tree();
  t.options.copy(opt);
  t.generate();
  const bg = t.branchesMesh.geometry, lg = t.leavesMesh.geometry;
  bg.computeBoundingBox(); lg.computeBoundingBox();
  const top = Math.max(bg.boundingBox.max.y, lg.boundingBox.max.y);
  const s = K.h / top;
  const m = new THREE.Matrix4().makeScale(s, s, s);
  bg.applyMatrix4(m); lg.applyMatrix4(m);
  // 葉片法線：由樹冠中心往外，加一點向上，讓整個樹冠像一團柔和受光的體積
  lg.computeBoundingBox();
  const c = lg.boundingBox.getCenter(new THREE.Vector3());
  const pos = lg.attributes.position, nor = lg.attributes.normal, v = new THREE.Vector3();
  const halfH = (lg.boundingBox.max.y - lg.boundingBox.min.y) * 0.5 || 1;
  const ao = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).sub(c);
    const out = Math.min(1, v.length() / (halfH * 1.2));
    v.y *= 0.6; v.normalize().lerp(up, 0.35).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
    // 內部葉片較暗（假 AO），上方較亮
    const yk = (pos.getY(i) - lg.boundingBox.min.y) / (halfH * 2);
    const a = 0.45 + 0.4 * out + 0.2 * yk;
    ao[i * 3] = ao[i * 3 + 1] = ao[i * 3 + 2] = Math.min(1.1, a);
  }
  lg.setAttribute('color', new THREE.BufferAttribute(ao, 3));
  // 樹幹底部較暗
  const bpos = bg.attributes.position, bc = new Float32Array(bpos.count * 3);
  for (let i = 0; i < bpos.count; i++) { const y = bpos.getY(i); const a = 0.55 + 0.45 * Math.min(1, y / (K.h * 0.25)); bc[i * 3] = bc[i * 3 + 1] = bc[i * 3 + 2] = a; }
  bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  bg.computeBoundingSphere(); lg.computeBoundingSphere();
  t.branchesMesh.material.dispose(); t.leavesMesh.material.dispose();
  return { branches: bg, leaves: lg, barkType: opt.bark.type, leafType: opt.leaves.type, texScale: opt.bark.textureScale, alphaTest: opt.leaves.alphaTest };
}

function materials(kind, v) {
  const K = KINDS[kind];
  const key = 'm' + kind;
  if (cache[key]) return cache[key];
  const bark = stdMat({
    map: getBarkTexture(v.barkType, 'color', v.texScale),
    normalMap: getBarkTexture(v.barkType, 'normal', v.texScale),
    color: K.bark, vertexColors: true, roughness: 0.95, metalness: 0,
  });
  const leafTex = getLeafTexture(v.leafType);
  leafTex.anisotropy = 4;
  const leaf = stdMat({
    map: leafTex, color: K.leaf, vertexColors: true, alphaTest: Math.max(0.42, v.alphaTest || 0.4),
    side: THREE.DoubleSide, roughness: 0.78, metalness: 0,
  }, { foliage: true, bend: 0.06 / (K.h * K.h), sss: K.sss });
  if (K.snow) {
    const prev = leaf.onBeforeCompile;
    leaf.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0), smoothstep(0.35, 0.8, wn.y) * 0.75); }`);
    };
    const k = leaf.customProgramCacheKey; leaf.customProgramCacheKey = () => k() + 'snow';
  }
  return (cache[key] = { bark, leaf });
}

export function treeVariants(kind, far = false) {
  if (!KINDS[kind]) kind = 'pine';
  const key = 'v' + kind + Quality.level + (far ? 'f' : '');
  if (!cache[key]) {
    const n = Quality.level === 'low' ? 2 : KINDS[kind].variants;
    cache[key] = Array.from({ length: n }, (_, i) => makeVariant(kind, 1000 + i * 7919 + kind.length * 31, far));
  }
  return { variants: cache[key], mats: materials(kind, cache[key][0]) };
}

export function isTreeKind(k) { return typeof k === 'string' && !!KINDS[k]; }

// pts：[{x,y,z,s,r}]；scatter 由呼叫端提供（避免循環引用）
// 依空間分區；每區有近景版與遠景版，依鏡頭距離切換（遠景版不投陰影）
const LOD_DIST = { high: 62, medium: 48, low: 36 };
export function placeTrees(ctx, kind, pts, scatter, { shadow = true } = {}) {
  if (!pts.length) return;
  const near = treeVariants(kind), far = treeVariants(kind, true);
  const lods = [];
  for (const cell of chunk(pts, 32)) {
    const n = near.variants.length;
    const buckets = near.variants.map(() => []);
    cell.forEach((p, i) => buckets[i % n].push(p));
    const N = [], Fm = [];
    near.variants.forEach((v, i) => {
      if (!buckets[i].length) return;
      N.push(scatter(ctx, v.branches, near.mats.bark, buckets[i], { shadow }), scatter(ctx, v.leaves, near.mats.leaf, buckets[i], { shadow }));
      const fv = far.variants[i % far.variants.length];
      Fm.push(scatter(ctx, fv.branches, far.mats.bark, buckets[i], { shadow: false }), scatter(ctx, fv.leaves, far.mats.leaf, buckets[i], { shadow: false }));
    });
    let cx = 0, cz = 0; cell.forEach((p) => { cx += p.x; cz += p.z; }); cx /= cell.length; cz /= cell.length;
    let r = 0; cell.forEach((p) => { r = Math.max(r, Math.hypot(p.x - cx, p.z - cz)); });
    Fm.forEach((m) => (m.visible = false));
    lods.push({ cx, cz, r, N, F: Fm, far: false });
  }
  const cam = ctx.world.camera, wp = new THREE.Vector3();
  const D = LOD_DIST[Quality.level] ?? 60;
  ctx.animate(() => {
    cam.getWorldPosition(wp);
    for (const L of lods) {
      const d = Math.hypot(L.cx - wp.x, L.cz - wp.z) - L.r;
      const f = L.far ? d > D - 6 : d > D + 6;
      if (f === L.far) continue;
      L.far = f;
      L.N.forEach((m) => (m.visible = !f)); L.F.forEach((m) => (m.visible = f));
    }
  });
}

export function treeStats(kind) {
  const { variants } = treeVariants(kind);
  return variants.map((v) => ({ b: v.branches.index.count / 3, l: v.leaves.index.count / 3 }));
}

export function chunk(pts, size) {
  const m = new Map();
  for (const p of pts) { const k = Math.floor(p.x / size) + ',' + Math.floor(p.z / size); (m.get(k) || m.set(k, []).get(k)).push(p); }
  return [...m.values()];
}
