// 掃描植物與岩石（Poly Haven CC0）：蕨類、灌木、青苔岩石。每個模型內含數個變體，
// 以 InstancedMesh 擺放；材質沿用原始 PBR 貼圖並注入世界霧／焦散／風。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { patchMaterial } from '../shaders/common.glsl.js';
import { Quality } from '../core/Quality.js';
import { chunk } from './RealTrees.js';

const BASE = `${import.meta.env.BASE_URL}models/nature/`;
const FILES = { fern: 'fern_02.glb', shrub: 'shrub_03.glb', mossRock: 'rocks_moss.glb', grass: 'grass_ez.glb' };
const A = {};
let ready = false;

export async function loadNature() {
  if (ready) return true;
  const loader = new GLTFLoader();
  try {
    const entries = await Promise.all(Object.entries(FILES).map(async ([k, f]) => [k, await loader.loadAsync(BASE + f)]));
    for (const [k, g] of entries) A[k] = prepare(k, g.scene);
    ready = true;
  } catch (e) { console.warn('植物模型載入失敗', e); }
  return ready;
}
export const natureReady = () => ready;

function prepare(kind, scene) {
  scene.updateMatrixWorld(true);
  const variants = [];
  let mat = null;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().copy(o.matrixWorld));
    g.computeBoundingBox();
    const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3());
    g.translate(-c.x, -bb.min.y, -c.z);
    g.computeBoundingSphere();
    variants.push(g);
    mat ||= o.material;
  });
  const m = mat.clone();
  if (kind === 'mossRock') {
    m.side = THREE.FrontSide;
    patchMaterial(m, {});
  } else {
    m.alphaTest = 0.45; m.transparent = false; m.side = THREE.DoubleSide;
    if (m.map) m.map.anisotropy = 4;
    patchMaterial(m, { foliage: true, bend: kind === 'grass' ? 0.5 : kind === 'fern' ? 0.06 : 0.03, sss: 0.65 });
    if (kind === 'grass') { m.alphaTest = 0.3; m.roughness = 0.9; m.metalness = 0; }
  }
  return { variants, mat: m };
}

// 大小（公尺）：原始模型尺寸 × s
export function natureSize(kind) {
  const v = A[kind]?.variants[0]; if (!v) return 1;
  return v.boundingBox.max.y - v.boundingBox.min.y;
}

// pts：[{x,y,z,s,r}]
const tinted = {};
export function placeNature(ctx, kind, pts, scatter, { shadow = false, receive = true, tint = null } = {}) {
  const a = A[kind];
  if (!a || !pts.length) return false;
  let mat = a.mat;
  if (tint != null) {
    const key = kind + tint;
    if (!tinted[key]) { tinted[key] = mat.clone(); tinted[key].color = new THREE.Color(tint); tinted[key].onBeforeCompile = mat.onBeforeCompile; tinted[key].customProgramCacheKey = mat.customProgramCacheKey; }
    mat = tinted[key];
  }
  const n = Quality.level === 'low' ? Math.min(2, a.variants.length) : a.variants.length;
  for (const cell of chunk(pts, 28)) {
    const buckets = Array.from({ length: n }, () => []);
    cell.forEach((p, i) => buckets[i % n].push(p));
    buckets.forEach((b, i) => { if (b.length) scatter(ctx, a.variants[i], mat, b, { shadow, receive }); });
  }
  return true;
}
