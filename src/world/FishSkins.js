// 照片魚：讀取 public/fish/skin/<id>.webp（去背、朝右的側面照），
// 依透明度算出每一欄的上下緣輪廓，之後用來生成 3D 魚身並把照片投影貼上。
import * as THREE from 'three';

const BASE = `${import.meta.env.BASE_URL}fish/`;
const cache = new Map();   // id → { tex, prof, aspect } | null（沒有圖）
const pending = new Map();
let manifest = null;

async function loadManifest() {
  if (manifest) return manifest;
  try { manifest = new Set(await (await fetch(BASE + 'manifest.json')).json()); } catch (e) { manifest = new Set(); }
  return manifest;
}

export const skinIcon = (id) => (manifest?.has(id) ? `${BASE}icon/${id}.webp` : null);
export const getSkin = (id) => cache.get(id) || null;

function analyse(img) {
  const N = 128;
  const W = 256, H = Math.max(8, Math.round(256 * img.height / img.width));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data;
  const top = new Float32Array(N + 1), bot = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const x = Math.min(W - 1, Math.round(i / N * (W - 1)));
    let t = -1, b = -1;
    for (let y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] > 110) { t = y; break; }
    for (let y = H - 1; y >= 0; y--) if (d[(y * W + x) * 4 + 3] > 110) { b = y; break; }
    // v：0 在下、1 在上（與 UV 一致）
    if (t < 0) { top[i] = bot[i] = NaN; } else { top[i] = 1 - t / H; bot[i] = 1 - (b + 1) / H; }
  }
  // 補空欄（相鄰欄位內插）
  for (let i = 0; i <= N; i++) if (isNaN(top[i])) {
    let j = i; while (j <= N && isNaN(top[j])) j++;
    const k = i - 1;
    const tv = k >= 0 && j <= N ? (top[k] + top[j]) / 2 : 0.5, bv = k >= 0 && j <= N ? (bot[k] + bot[j]) / 2 : 0.5;
    for (let m = i; m < j; m++) { top[m] = tv; bot[m] = bv; }
  }
  return { N, top, bot };
}

export function loadSkins(ids) {
  return loadManifest().then(() => Promise.all(ids.map((id) => {
    if (cache.has(id)) return cache.get(id);
    if (!manifest.has(id)) { cache.set(id, null); return null; }
    if (pending.has(id)) return pending.get(id);
    const p = new Promise((res) => {
      const img = new Image();
      img.onload = () => {
        const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
        const v = { tex, prof: analyse(img), aspect: img.height / img.width };
        cache.set(id, v); res(v);
      };
      img.onerror = () => { cache.set(id, null); res(null); };
      img.src = `${BASE}skin/${id}.webp`;
    });
    pending.set(id, p);
    return p;
  })));
}

// 由輪廓生成魚身：每欄一個橢圓截面，高度＝照片上下緣，厚度依身體曲線（尾鰭與鰭的邊緣很薄）
export function photoBodyGeometry(skin, look) {
  const { N, top, bot } = skin.prof;
  const NV = 28;
  const A = skin.aspect;
  const ws = look.wScale ?? 1;
  const thickMax = (look.shape === 'eel' || look.shape === 'ribbon' ? 0.05 : look.shape === 'deep' || look.shape === 'sunfish' ? 0.06 : 0.075) * ws;
  // 核心體高：用寬視窗平滑，讓鰭（高度突增處）不會變厚
  const half = new Float32Array(N + 1), mid = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) { half[i] = (top[i] - bot[i]) / 2 * A; mid[i] = ((top[i] + bot[i]) / 2 - 0.5) * A; }
  const core = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) { let m = Infinity; for (let k = -6; k <= 6; k++) { const j = Math.min(N, Math.max(0, i + k)); m = Math.min(m, half[j]); } core[i] = m; }
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = u - 0.5;
    // 尾鰭（u < 0.16）很薄；吻端收圓
    const body = THREE.MathUtils.smoothstep(u, 0.1, 0.3) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02)), 0.35);
    // round：截面可以比體高寬多少（海龜、鱷魚這類扁寬的身體 > 1）
    const W = Math.min(thickMax * body + 0.004, core[i] * (look.round ?? 0.95) + 0.004);
    for (let j = 0; j <= NV; j++) {
      const a = (j / NV) * Math.PI * 2;
      const sy = Math.sin(a), cz = Math.cos(a);
      const y = mid[i] + sy * half[i];
      // 截面：中心厚、往上下（鰭的範圍）變薄
      const cy = Math.min(1, Math.abs(sy * half[i]) / Math.max(1e-4, core[i]));
      const z = cz * W * Math.sqrt(Math.max(0, 1 - Math.pow(cy, 2.2) * 0.985));
      pos.push(x, y, z);
      uv.push(u, 0.5 + y / A);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
