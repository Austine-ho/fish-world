// 程序化 3D 魚體生成器：參數化身形＋鰭＋手繪花紋貼圖＋魚尾擺動 Shader＋濕潤反光鱗片
import * as THREE from 'three';
import { physMat, stdMat, patchMaterial } from '../shaders/common.glsl.js';
import { getSkin, photoBodyGeometry } from './FishSkins.js';
import { VARIANTS } from '../gameplay/Seasons.js';
const VARIANT_FILTER = Object.fromEntries(Object.entries(VARIANTS).map(([k, v]) => [k, v.filter]));

const TAU = Math.PI * 2;

// 身形輪廓：t = 0 尾端 → 1 吻端；回傳 [半高, 半寬]
const SHAPES = {
  fusiform: { h: 0.13, w: 0.08, p: 1.35, f: 0.62, ped: 0.12 },
  deep:     { h: 0.26, w: 0.07, p: 1.1,  f: 0.55, ped: 0.12 },
  eel:      { h: 0.045, w: 0.04, custom: (t) => Math.min(1, t * 5) * (t > 0.93 ? Math.sqrt(Math.max(0, (1 - t) / 0.07)) * 0.6 + 0.4 : 1) },
  ribbon:   { h: 0.05, w: 0.015, custom: (t) => Math.min(1, t * 4) * (t > 0.95 ? 0.5 + (1 - t) * 10 : 1) },
  shark:    { h: 0.11, w: 0.09, p: 1.55, f: 0.7, ped: 0.08 },
  catfish:  { h: 0.09, w: 0.11, p: 1.6, f: 0.5, ped: 0.1 },
  gar:      { h: 0.06, w: 0.055, custom: (t) => (t < 0.85 ? Math.min(1, t * 5) : 1 - (t - 0.85) / 0.15 * 0.75) },
  sunfish:  { h: 0.4, w: 0.07, custom: (t) => Math.pow(Math.max(0, Math.sin(Math.PI * (0.12 + t * 0.88))), 0.55) },
  ray:      { h: 0.035, w: 0.5, custom: (t) => (t < 0.35 ? 0.06 : Math.pow(Math.sin(Math.PI * (t - 0.35) / 0.65), 0.8)), customH: (t) => (t < 0.35 ? 0.5 : Math.pow(Math.sin(Math.PI * (t - 0.35) / 0.65), 0.5)) },
  tuna:     { h: 0.15, w: 0.11, p: 1.5, f: 0.75, ped: 0.06 },
  puffy:    { h: 0.2, w: 0.17, p: 1.15, f: 0.4, ped: 0.15 },
};

function profile(shape, t) {
  const s = SHAPES[shape] || SHAPES.fusiform;
  if (s.custom) {
    const k = s.custom(t);
    return [s.h * (s.customH ? s.customH(t) : k), s.w * k];
  }
  // 尾柄保持一定粗細（真實魚約為最大體高的 1/4～1/3）
  const raw = (tt) => Math.max(Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(tt, s.p))), s.f), s.ped * 2.3 * (1 - THREE.MathUtils.smoothstep(tt, 0.12, 0.4)), 0.02);
  // 頭部改成圓鈍的橢圓收尾（不再是尖錐）
  const H0 = 0.84;
  let k = raw(Math.min(t, H0));
  if (t > H0) { const q = (t - H0) / (1 - H0); k *= Math.pow(Math.max(0, 1 - q * q), 0.5) * (1 - q * 0.25); }
  return [s.h * Math.max(k, 0.012), s.w * Math.max(k, 0.012)];
}

function bodyGeometry(look) {
  const NU = 64, NV = 36;
  const shape = look.shape;
  const hs = look.hScale ?? 1, ws = look.wScale ?? 1;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= NU; i++) {
    const t = i / NU;
    const [h, w] = profile(shape, t);
    const x = t - 0.5;
    for (let j = 0; j <= NV; j++) {
      const v = j / NV;
      const a = v * TAU;
      let y = Math.sin(a) * h * hs;
      const z = Math.cos(a) * w * ws;
      if (y < 0) y *= look.belly ?? 0.9;
      if (shape === 'catfish' && y > 0) y *= 0.8 + 0.2 * (1 - t);
      pos.push(x, y + (look.arch ?? 0) * Math.sin(Math.PI * t) * h, z);
      uv.push(t, v);
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = i * (NV + 1) + j, b = a + NV + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// 平滑魚鰭：通過各點的曲線（根部直線閉合），並讓鰭面微微彎曲
function finShape(points, bend = 0.12) {
  const s = new THREE.Shape();
  s.moveTo(points[0][0], points[0][1]);
  s.splineThru(points.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
  s.closePath();
  const g = new THREE.ShapeGeometry(s, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 9) * 0.004 + (x * x + y * y) * bend); }
  g.computeVertexNormals();
  return g;
}

function tailGeometry(type, size, h) {
  const k = size;
  let pts;
  switch (type) {
    case 'round': pts = [[0, h * 0.8], [-0.08 * k, 0.11 * k], [-0.15 * k, 0.08 * k], [-0.17 * k, 0], [-0.15 * k, -0.08 * k], [-0.08 * k, -0.11 * k], [0, -h * 0.8]]; break;
    case 'lunate': pts = [[0, 0.02], [-0.1 * k, 0.26 * k], [-0.13 * k, 0.26 * k], [-0.06 * k, 0], [-0.13 * k, -0.26 * k], [-0.1 * k, -0.26 * k], [0, -0.02]]; break;
    case 'shark': pts = [[0, 0.02], [-0.2 * k, 0.24 * k], [-0.17 * k, 0.12 * k], [-0.08 * k, 0], [-0.14 * k, -0.12 * k], [0, -0.03]]; break;
    case 'clavus': pts = [[0.02, h], [-0.05 * k, h * 0.7], [-0.06 * k, 0], [-0.05 * k, -h * 0.7], [0.02, -h]]; break;
    case 'whip': pts = [[0, 0.01], [-0.45 * k, 0.003], [-0.45 * k, -0.003], [0, -0.01]]; break;
    case 'none': return null;
    default: pts = [[0, h * 0.8], [-0.07 * k, 0.11 * k], [-0.15 * k, 0.2 * k], [-0.17 * k, 0.17 * k], [-0.11 * k, 0.05 * k], [-0.095 * k, 0], [-0.11 * k, -0.05 * k], [-0.17 * k, -0.17 * k], [-0.15 * k, -0.2 * k], [-0.07 * k, -0.11 * k], [0, -h * 0.8]];
  }
  return finShape(pts);
}

// 花紋貼圖
const texCache = new Map();
function fishTexture(id, look) {
  if (texCache.has(id)) return texCache.get(id);
  const S = 4, W = 256, H = 128; // 邏輯座標 256×128，實際 1024×512
  const c = document.createElement('canvas'); c.width = W * S; c.height = H * S;
  const g = c.getContext('2d');
  g.scale(S, S);
  const back = new THREE.Color(look.back), belly = new THREE.Color(look.belly2 || look.bellyColor || '#f0f0e8');
  for (let y = 0; y < H; y++) {
    const a = (y / H) * TAU;
    const up = (Math.sin(a) + 1) / 2;
    const col = belly.clone().lerp(back, THREE.MathUtils.smoothstep(up, 0.18, 0.78) * 0.9 + (up > 0.85 ? 0.1 : 0));
    g.fillStyle = '#' + col.getHexString(); g.fillRect(0, y, W, 1);
  }
  const rnd = mulberry(hashStr(id));
  const accent = look.accent || '#222';
  const sides = [0, H / 2, H];
  switch (look.pattern) {
    case 'spots':
      for (let i = 0; i < 220; i++) {
        const x = rnd() * W, y = rnd() * H; const up = Math.sin((y / H) * TAU);
        if (up < -0.2) continue;
        g.fillStyle = accent; g.globalAlpha = 0.75; g.beginPath(); g.arc(x, y, 1 + rnd() * 2.2, 0, TAU); g.fill();
      }
      break;
    case 'bigspots':
      for (let i = 0; i < 40; i++) { const x = rnd() * W, y = rnd() * H; g.fillStyle = accent; g.globalAlpha = 0.8; g.beginPath(); g.ellipse(x, y, 4 + rnd() * 7, 3 + rnd() * 5, 0, 0, TAU); g.fill(); }
      break;
    case 'bars':
      for (let i = 0; i < (look.bars || 6); i++) {
        const x = W * (0.15 + (i / (look.bars || 6)) * 0.75);
        g.fillStyle = accent; g.globalAlpha = 0.7;
        g.fillRect(x, 0, W * 0.05, H);
      }
      break;
    case 'stripes':
      g.globalAlpha = 0.8; g.fillStyle = accent;
      for (const s of sides) for (let k = -2; k <= 2; k++) g.fillRect(0, s + k * 9 - 2, W, 4);
      break;
    case 'rainbow':
      g.globalAlpha = 0.7;
      for (const s of sides) { const gr = g.createLinearGradient(0, s - 10, 0, s + 10); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, accent); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, s - 10, W, 20); }
      for (let i = 0; i < 160; i++) { const x = rnd() * W, y = rnd() * H; if (Math.sin((y / H) * TAU) < 0) continue; g.fillStyle = '#1a1a1a'; g.globalAlpha = 0.6; g.fillRect(x, y, 2, 2); }
      break;
    case 'clown':
      g.globalAlpha = 1;
      for (const x of [0.25, 0.55, 0.82]) { g.fillStyle = '#ffffff'; g.fillRect(W * x - 7, 0, 14, H); g.fillStyle = '#111'; g.fillRect(W * x - 9, 0, 2, H); g.fillRect(W * x + 7, 0, 2, H); }
      break;
    case 'neon':
      g.globalAlpha = 1;
      for (const s of sides) { g.fillStyle = accent; g.fillRect(0, s - 3, W, 6); }
      break;
    case 'tiger':
      g.fillStyle = accent; g.globalAlpha = 0.85;
      for (let i = 0; i < 14; i++) { const x = rnd() * W; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 15, H * 0.25, x - 4, H * 0.5); g.lineTo(x + 6, H * 0.5); g.quadraticCurveTo(x + 22, H * 0.25, x + 8, 0); g.fill(); }
      break;
    case 'koi':
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 3 ? accent : '#111'; g.globalAlpha = 0.95; g.beginPath(); g.ellipse(rnd() * W, rnd() * H * 0.5 + H * 0.05, 10 + rnd() * 22, 8 + rnd() * 14, rnd(), 0, TAU); g.fill(); }
      break;
    case 'galaxy':
      for (let i = 0; i < 300; i++) { g.fillStyle = rnd() < 0.5 ? '#ffffff' : accent; g.globalAlpha = rnd(); g.fillRect(rnd() * W, rnd() * H, 1.5, 1.5); }
      break;
    case 'marble':
      g.globalAlpha = 0.5; g.strokeStyle = accent; g.lineWidth = 2;
      for (let i = 0; i < 25; i++) { g.beginPath(); let x = rnd() * W, y = rnd() * H; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
      break;
  }
  g.globalAlpha = 1;
  detailLayer(g, W, H, look, rnd, id);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  const out = { map: tex, normalMap: scaleNormal(look, id) };
  texCache.set(id, out);
  return out;
}

const smoothSkin = (look) => ['eel', 'catfish', 'ray', 'shark', 'ribbon'].includes(look.shape) || look.smooth;
// 細節：體色斑駁、鱗片光澤、鰓蓋、側線、頭部、吻部
function detailLayer(g, W, H, look, rnd) {
  // 斑駁色塊讓體色不死板
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W, y = rnd() * H, r = 6 + rnd() * 22;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = rnd() < 0.55;
    gr.addColorStop(0, dark ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,240,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const headU = look.shape === 'eel' ? 0.9 : 0.78;
  if (!smoothSkin(look)) {
    // 鱗片：交錯排列，每片中央亮、邊緣暗，尾部變小
    const sc = look.scaleSize ?? 1;
    for (let row = 0, y = 0; y < H + 3; row++, y += 2.6 * sc) {
      for (let x = row % 2 ? 0 : 2 * sc; x < W * headU; x += 4 * sc) {
        const up = Math.sin((y / H) * TAU);
        const r = 2.6 * sc;
        g.globalAlpha = (look.scales ?? 0.14) * (0.7 + 0.6 * rnd());
        g.strokeStyle = '#000'; g.lineWidth = 0.35;
        g.beginPath(); g.arc(x, y, r, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
        g.globalAlpha = 0.05 + (up > -0.3 ? 0.06 : 0.12) * rnd();
        g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(x - r * 0.35, y, r * 0.55, 0, TAU); g.fill();
      }
    }
  }
  // 頭部：較暗、無鱗、鰓蓋弧線
  const hx = W * headU;
  for (const s of [0, H / 2, H]) {
    const gr = g.createLinearGradient(hx - 4, 0, W, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,15,10,0.22)');
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(hx - 4, s - H * 0.26, W - hx + 4, H * 0.52);
    // 鰓蓋
    g.strokeStyle = 'rgba(15,10,5,0.55)'; g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(hx, s - H * 0.2); g.quadraticCurveTo(hx + 7, s, hx, s + H * 0.2); g.stroke();
    g.strokeStyle = 'rgba(255,240,220,0.25)'; g.lineWidth = 0.6;
    g.beginPath(); g.moveTo(hx + 1.2, s - H * 0.19); g.quadraticCurveTo(hx + 8.2, s, hx + 1.2, s + H * 0.19); g.stroke();
    // 鰓下紅暈
    const rg = g.createRadialGradient(hx - 1, s + H * 0.05, 0, hx - 1, s + H * 0.05, 7);
    rg.addColorStop(0, 'rgba(200,60,50,0.18)'); rg.addColorStop(1, 'rgba(200,60,50,0)'); g.fillStyle = rg; g.fillRect(hx - 9, s - 4, 16, 18);
  }
  // 側線：一列小點，從鰓蓋延伸到尾柄，略往背側彎
  g.fillStyle = 'rgba(20,20,20,0.45)';
  for (const [s, dir] of [[0, 1], [H / 2, -1], [H, 1]]) {
    for (let x = W * 0.06; x < hx - 2; x += 1.6) {
      const k = (x / hx);
      const y = s + dir * (H * 0.035 + Math.sin(k * Math.PI) * H * 0.025);
      g.fillRect(x, y - 0.35, 0.9, 0.7);
    }
  }
  // 吻部與嘴
  g.fillStyle = 'rgba(10,6,4,0.6)';
  for (const s of [0, H / 2, H]) g.fillRect(W * 0.965, s + H * 0.015, W * 0.035, 0.8);
  // 背部深色＋腹部銀白反光帶
  const back = g.createLinearGradient(0, H * 0.15, 0, H * 0.35);
  g.globalAlpha = 0.25;
  g.fillStyle = 'rgba(0,0,0,1)'; g.fillRect(0, H * 0.2, W, H * 0.1);
  g.globalAlpha = 0.12; g.fillStyle = '#ffffff'; g.fillRect(0, H * 0.68, W * 0.85, H * 0.14);
  g.globalAlpha = 1;
}

// 鱗片凹凸法線貼圖（以高度圖做 Sobel）
function scaleNormal(look, id) {
  const W = 512, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
  const sx = W / 256, sy = H / 128;
  g.scale(sx, sy);
  const headU = look.shape === 'eel' ? 0.9 : 0.78;
  if (!smoothSkin(look)) {
    const sc = look.scaleSize ?? 1, r = 2.6 * sc;
    for (let row = 0, y = 0; y < 131; row++, y += 2.6 * sc) {
      for (let x = row % 2 ? 0 : 2 * sc; x < 256 * headU; x += 4 * sc) {
        const gr = g.createRadialGradient(x - r * 0.5, y, 0, x - r * 0.2, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.85, 'rgba(128,128,128,0.2)'); gr.addColorStop(1, 'rgba(40,40,40,0.6)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, -Math.PI * 0.5, Math.PI * 0.5); g.fill();
      }
    }
  } else {
    const rnd = mulberry(hashStr(id + 'n'));
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},0.06)`; g.beginPath(); g.arc(rnd() * 256, rnd() * 128, 1 + rnd() * 3, 0, TAU); g.fill(); }
  }
  const hx = 256 * headU;
  g.strokeStyle = 'rgba(0,0,0,0.9)'; g.lineWidth = 1.2;
  for (const s of [0, 64, 128]) { g.beginPath(); g.moveTo(hx, s - 26); g.quadraticCurveTo(hx + 7, s, hx, s + 26); g.stroke(); }
  const src = g.getImageData(0, 0, W, H).data;
  const out = g.createImageData(W, H);
  const hgt = (x, y) => src[(((y + H) % H) * W + ((x + W) % W)) * 4] / 255;
  const str = 2.2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (hgt(x + 1, y) - hgt(x - 1, y)) * str, dy = (hgt(x, y + 1) - hgt(x, y - 1)) * str;
    const l = Math.hypot(dx, dy, 1);
    const i = (y * W + x) * 4;
    out.data[i] = (-dx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
  c2.getContext('2d').putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c2); t.flipY = false; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// 魚鰭貼圖：鰭條＋半透明膜＋破損邊緣
let _finTex = null;
function finTexture() {
  if (_finTex) return _finTex;
  const W = 256, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0.35)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const rnd = mulberry(99);
  g.globalCompositeOperation = 'source-over';
  for (let x = 4; x < W; x += 9) {
    g.strokeStyle = 'rgba(70,60,50,0.55)'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(x, 0);
    let yy = 0, xx = x;
    while (yy < H) { yy += 16; xx += (rnd() - 0.5) * 1.5; g.lineTo(xx, yy); }
    g.stroke();
    // 分節
    g.strokeStyle = 'rgba(40,30,20,0.25)'; g.lineWidth = 1;
    for (let k = 40; k < H; k += 22 + rnd() * 10) { g.beginPath(); g.moveTo(x - 1.5, k); g.lineTo(x + 1.5, k + 1); g.stroke(); }
  }
  // 破損邊緣
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 30; i++) { g.beginPath(); g.arc(rnd() * W, H - rnd() * 14, 2 + rnd() * 6, 0, TAU); g.fill(); }
  _finTex = new THREE.CanvasTexture(c);
  _finTex.colorSpace = THREE.SRGBColorSpace;
  return _finTex;
}
// 讓鰭的 UV 沿鰭條方向：v=0 在根部、v=1 在鰭緣
function finUV(geo, mode) {
  geo.computeBoundingBox();
  const b = geo.boundingBox, p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    if (mode === 'tail') uv.setXY(i, (y - b.min.y) / Math.max(1e-4, b.max.y - b.min.y) * 3, (b.max.x - x) / Math.max(1e-4, b.max.x - b.min.x));
    else if (mode === 'down') uv.setXY(i, (x - b.min.x) / Math.max(1e-4, b.max.x - b.min.x) * 2, (b.max.y - y) / Math.max(1e-4, b.max.y - b.min.y));
    else uv.setXY(i, (x - b.min.x) / Math.max(1e-4, b.max.x - b.min.x) * 2, (y - b.min.y) / Math.max(1e-4, b.max.y - b.min.y));
  }
  uv.needsUpdate = true;
  return geo;
}

// 眼睛虹膜貼圖
const irisCache = new Map();
function irisTexture(col) {
  const key = String(col);
  if (irisCache.has(key)) return irisCache.get(key);
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const base = new THREE.Color(col);
  const gr = g.createRadialGradient(S / 2, S / 2, S * 0.18, S / 2, S / 2, S / 2);
  gr.addColorStop(0, '#' + base.clone().multiplyScalar(1.2).getHexString());
  gr.addColorStop(0.75, '#' + base.getHexString());
  gr.addColorStop(0.95, '#' + base.clone().multiplyScalar(0.35).getHexString());
  gr.addColorStop(1, '#111');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) { const a = Math.random() * TAU; g.strokeStyle = `rgba(0,0,0,${0.1 + Math.random() * 0.15})`; g.beginPath(); g.moveTo(S / 2 + Math.cos(a) * S * 0.2, S / 2 + Math.sin(a) * S * 0.2); g.lineTo(S / 2 + Math.cos(a) * S * 0.46, S / 2 + Math.sin(a) * S * 0.46); g.stroke(); }
  g.fillStyle = '#050505'; g.beginPath(); g.ellipse(S / 2, S / 2, S * 0.2, S * 0.19, 0, 0, TAU); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  irisCache.set(key, t);
  return t;
}

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function buildCrab(look, mats) {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), mats.body);
  shell.scale.set(1, 0.45, 0.85); g.add(shell);
  for (let i = 0; i < 12; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 5), mats.body); const a = (i / 12) * TAU; sp.position.set(Math.cos(a) * 0.14, 0.09, Math.sin(a) * 0.12); g.add(sp); }
  for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) {
    const leg = new THREE.Group();
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.3, 6), mats.body); a.rotation.z = Math.PI / 2; a.position.x = 0.15; leg.add(a);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.018, 0.32, 6), mats.body); b.position.set(0.3, -0.13, 0); b.rotation.z = -0.4; leg.add(b);
    leg.position.set(-0.05 + i * 0.08, 0, sz * 0.12); leg.rotation.y = sz * (Math.PI / 2 + (i - 1) * 0.45); g.add(leg);
  }
  for (const sz of [-1, 1]) {
    // 招潮蟹：一隻特大的彩色螯
    const big = look.fiddler && sz > 0;
    const claw = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), big ? mats.fin : mats.body); claw.scale.set(big ? 3.6 : 1.6, big ? 1.5 : 0.8, big ? 1.1 : 0.8); claw.position.set(big ? 0.36 : 0.3, big ? 0.05 : 0, sz * (big ? 0.16 : 0.12)); g.add(claw);
  }
  g.rotation.y = 0;
  return g;
}

// 變種魚：把貼圖用 CSS 濾鏡重畫一份（金色、白化、墨黑、碧藍），同一張貼圖＋濾鏡只做一次
const _varCache = new Map();
function variantTex(tex, filter) {
  if (!tex || !filter || !tex.image) return tex;
  const key = tex.uuid + filter;
  if (_varCache.has(key)) return _varCache.get(key);
  const img = tex.image, w = img.width || img.naturalWidth, hh = img.height || img.naturalHeight;
  if (!w || !hh) return tex;
  const c = document.createElement('canvas'); c.width = w; c.height = hh;
  const g = c.getContext('2d');
  g.filter = filter; g.drawImage(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = tex.colorSpace; t.flipY = tex.flipY; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.anisotropy = tex.anisotropy; t.repeat.copy(tex.repeat); t.offset.copy(tex.offset);
  _varCache.set(key, t);
  return t;
}

export function createFish(species, { preview = false, dark = false, variant = null } = {}) {
  const look = species.look;
  const vf = variant && !dark ? VARIANT_FILTER[variant] : null;
  const tx = fishTexture(species.id, look);
  const tex = vf ? variantTex(tx.map, vf) : tx.map;
  const glow = look.glow ? new THREE.Color(look.glow) : null;
  const body = physMat({
    map: tex, normalMap: tx.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: look.rough ?? 0.4, metalness: (look.metal ?? 0.15) * 0.4, clearcoat: 0.5, clearcoatRoughness: 0.12, envMapIntensity: 0.7,
    iridescence: (look.irid ?? 0.35) * 0.6, iridescenceIOR: 1.6, sheen: 0.2,
    emissive: glow || 0x000000, emissiveMap: glow ? tex : null, emissiveIntensity: glow ? (look.glowI ?? 1.2) : 0,
  }, { sway: true, world: !preview });
  const finCol = new THREE.Color(look.fin || look.back);
  const fin = new THREE.MeshPhysicalMaterial({ color: finCol, map: finTexture(), roughness: 0.35, clearcoat: 0.6, transparent: true, depthWrite: false, opacity: look.finOpacity ?? 0.92, side: THREE.DoubleSide, emissive: glow || 0x000000, emissiveIntensity: glow ? 0.8 : 0 });
  fin.userData.sway = body.userData.sway;
  patchMaterial(fin, { sway: true, world: !preview });
  if (vf) { const fc = { gold: 0xffc94a, albino: 0xf4ecea, melan: 0x2a2a30, jade: 0x5ad8ff }[variant]; if (fc) fin.color.set(fc); if (variant === 'gold') { body.metalness = 0.6; body.roughness = 0.3; } }
  if (dark) { body.color.setRGB(0.02, 0.03, 0.04); body.map = null; body.emissiveIntensity = 0; fin.color.setRGB(0.02, 0.03, 0.04); fin.map = null; }
  const mats = { body, fin };
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);

  const skin = look.shape !== 'crab' && species.id !== 'manta' ? getSkin(species.id) : null;
  if (skin) {
    // 照片魚：輪廓生成魚身＋照片投影（鰭、眼睛、花紋都來自照片）
    const skinTex = vf ? variantTex(skin.tex, vf) : skin.tex;
    const pm = physMat({ map: dark ? null : skinTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.45, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.15, envMapIntensity: 0.5,
      emissive: glow || 0x000000, emissiveMap: glow ? skinTex : null, emissiveIntensity: glow ? (look.glowI ?? 1.2) * 0.4 : 0 }, { sway: true, world: !preview });
    if (variant === 'gold') { pm.metalness = 0.55; pm.roughness = 0.3; }
    pm.alphaMap = null;
    if (dark) pm.color.setRGB(0.02, 0.03, 0.04);
    pm.userData.sway = pm.userData.sway || body.userData.sway;
    mats.body = pm; body.dispose();
    const m = new THREE.Mesh(photoBodyGeometry(skin, look), pm);
    m.castShadow = true; inner.add(m);
    if (dark) { pm.map = skin.tex; pm.color.setRGB(0, 0, 0); pm.roughness = 1; pm.clearcoat = 0; }
  } else if (look.shape === 'crab' && preview && getSkin(species.id)) {
    // 漁獲展示：螃蟹直接用照片（程序生成的螃蟹近看太粗糙）
    const sk = getSkin(species.id);
    const pm = new THREE.MeshStandardMaterial({ map: vf ? variantTex(sk.tex, vf) : sk.tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: variant === 'gold' ? 0.5 : 0 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, sk.aspect || 0.5), pm);
    inner.add(m);
  } else if (look.shape === 'crab') {
    inner.add(buildCrab(look, mats));
  } else {
    const bodyMesh = new THREE.Mesh(bodyGeometry(look), body);
    bodyMesh.castShadow = true;
    inner.add(bodyMesh);
    const [hT] = profile(look.shape, 0.02);
    const tailSize = look.tail === 'whip' ? 1 : (look.tailSize ?? 1) * 0.78;
    const tg = tailGeometry(look.tail || 'fork', tailSize, Math.max(hT, 0.02));
    if (tg) { finUV(tg, 'tail'); const t = new THREE.Mesh(tg, fin); t.position.x = -0.49; inner.add(t); }
    // 背鰭
    const dS = look.dorsal ?? 1;
    if (dS > 0) {
      const [hm] = profile(look.shape, 0.55);
      const top = hm * (look.hScale ?? 1);
      let pts;
      if (look.shape === 'shark') pts = [[0.12, 0], [-0.02, 0.16 * dS], [-0.08, 0.15 * dS], [-0.06, 0]];
      else if (look.shape === 'eel' || look.shape === 'ribbon') pts = [[0.12, 0], [0.06, 0.025 * dS], [-0.3, 0.03 * dS], [-0.5, 0.02 * dS], [-0.52, 0]];
      else if (look.shape === 'sunfish') pts = [[-0.1, 0], [-0.25, 0.42 * dS], [-0.33, 0.4 * dS], [-0.3, 0]];
      else pts = [[0.16, 0], [0.12, 0.07 * dS], [0.06, 0.105 * dS], [0.0, 0.095 * dS], [-0.08, 0.05 * dS], [-0.16, 0.025 * dS], [-0.22, 0.0]];
      const d = new THREE.Mesh(finUV(finShape(pts), 'up'), fin);
      d.position.y = top * 0.92; inner.add(d);
      if (look.shape === 'sunfish') { const a = d.clone(); a.scale.y = -1; a.position.y = -top * 0.92; inner.add(a); }
      if (look.sail) { const sail = new THREE.Mesh(finShape([[0.3, 0], [0.2, 0.28], [-0.2, 0.18], [-0.3, 0]]), fin); sail.position.y = top * 0.9; inner.add(sail); }
    }
    // 臀鰭與胸鰭
    if (look.shape !== 'ray' && look.shape !== 'ribbon') {
      const [hb] = profile(look.shape, 0.3);
      const an = new THREE.Mesh(finUV(finShape([[0.04, 0], [0.0, -0.05], [-0.05, -0.065], [-0.1, -0.04], [-0.14, 0]]), 'down'), fin);
      // 腹鰭
      const pv = new THREE.Mesh(finUV(finShape([[0.04, 0], [-0.03, -0.055], [-0.07, -0.045], [-0.05, 0]]), 'down'), fin);
      const [hpv] = profile(look.shape, 0.5);
      pv.position.set(0.04, -hpv * 0.88 * (look.hScale ?? 1), 0); inner.add(pv);
      an.position.set(-0.08, -hb * 0.85 * (look.hScale ?? 1), 0); inner.add(an);
      const [, wp] = profile(look.shape, 0.75);
      for (const sz of [-1, 1]) {
        const pc = new THREE.Mesh(finUV(finShape(look.shape === 'shark' ? [[0, 0], [-0.12, -0.12], [-0.06, -0.01]] : [[0, 0], [-0.03, -0.035], [-0.09, -0.05], [-0.1, -0.02], [-0.06, 0.01]]), 'down'), fin);
        pc.position.set(0.22, -0.02, sz * wp * (look.wScale ?? 1) * 0.9);
        pc.rotation.x = sz * 0.9; inner.add(pc);
      }
    }
    if (look.shape === 'ribbon') {
      const crest = new THREE.Mesh(finShape([[0.48, 0], [0.42, 0.2], [0.35, 0.05], [0.3, 0.16], [0.25, 0]]), new THREE.MeshStandardMaterial({ color: 0xff3a3a, side: THREE.DoubleSide }));
      crest.position.y = 0.04; inner.add(crest);
    }
    // 眼睛
    const [he, we] = profile(look.shape, 0.86);
    const eyeR = (look.eye ?? 1) * 0.022;
    // 虹膜貼圖的眼球＋透明角膜高光
    const irisMat = physMat({ map: irisTexture(look.blind ? 0xccc4c0 : (look.eyeRing || 0xd8b050)), roughness: 0.3 }, { world: !preview });
    const corneaMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.18, depthWrite: false });
    const rimMat = stdMat({ color: new THREE.Color(look.back).multiplyScalar(0.6), roughness: 0.6 }, { world: !preview });
    for (const sz of [-1, 1]) {
      const eg = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(eyeR * 1.05, eyeR * 0.22, 6, 18), rimMat);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 18, 12), irisMat);
      ball.scale.x = 0.45; ball.rotation.y = -Math.PI / 2; // 貼圖中心朝外
      const cornea = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 1.02, 16, 10, 0, TAU, 0, Math.PI / 2), corneaMat);
      cornea.rotation.x = Math.PI / 2; cornea.scale.y = 0.55;
      eg.add(rim, ball, cornea);
      const z = sz * we * (look.wScale ?? 1) * 0.86, y = he * (look.hScale ?? 1) * 0.3;
      eg.position.set(0.35, y, z);
      if (look.shape === 'ray') eg.position.set(0.25, 0.035, sz * 0.085);
      if (sz < 0) eg.rotation.y = Math.PI;
      inner.add(eg);
    }
    // 鬍鬚
    if (look.barbels) {
      for (const sz of [-1, 1]) for (let i = 0; i < 2; i++) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.005, 0.18, 4), stdMat({ color: 0x2a2a2a }, { world: !preview }));
        b.rotation.z = Math.PI / 2 + 0.3 + i * 0.3; b.rotation.y = sz * 0.6; b.position.set(0.52, -0.02 - i * 0.02, sz * 0.03);
        inner.add(b);
      }
    }
    if (look.horn) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.35, 6), body); h.rotation.z = -Math.PI / 2; h.position.set(0.66, 0.01, 0); inner.add(h); }
  }
  inner.traverse((o) => { if (o.isMesh) { o.castShadow = !preview; } });
  const sway = mats.body.userData.sway;
  if (look.shape === 'crab' || (look.shape === 'ray' && !skin)) sway.uSwayAmp.value = 0.02;
  return {
    group, inner, mats,
    setSwim(speed = 6, amp = 0.06) { sway.uSwaySpeed.value = speed; sway.uSwayAmp.value = look.shape === 'crab' ? amp * 0.2 : amp; },
    dispose() {
      group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); } });
      mats.body.dispose(); fin.dispose();
    },
  };
}
