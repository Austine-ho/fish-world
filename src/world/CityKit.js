// 城市套件：多種造型的大樓（退縮、圓柱、斜頂、尖塔）、各自不同的立面與夜間窗光、頂樓 LED 燈飾、電視塔、
// 照片材質（UV 版，給會移動的船用）、寫實貨櫃貼圖。立面用「世界座標盒狀投影」算 UV，所有大樓共用少數幾個材質。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stdMat } from '../shaders/common.glsl.js';

const cache = {};
const once = (k, f) => (cache[k] ||= f());

function cnv(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
const R = (s) => { let x = s; return () => ((x = (x * 16807) % 2147483647) / 2147483647); };

// ---------- 立面貼圖：一格 = 3 m 寬 × 3.5 m 高；256×512 = 8 欄 × 16 層 ----------
// style: grid 方窗、curtain 玻璃帷幕、ribbon 水平帶窗、fins 垂直鰭片、brick 舊公寓
// 回傳 { map, emi }；map 已含底色（再乘頂點色做每棟的色差），emi 為夜間窗光
const STYLE = {
  grid: { wall: '#b8b4aa', glass: [40, 52, 62] },
  curtain: { wall: '#3a4a58', glass: [30, 50, 70] },
  ribbon: { wall: '#d8d4cc', glass: [36, 46, 56] },
  fins: { wall: '#9aa0a4', glass: [26, 34, 44] },
  brick: { wall: '#8a5a44', glass: [34, 30, 28] },
};
function facade(style, { lit = 0.4, tone = '#ffd8a0', ruin = false, seed = 7 } = {}) {
  return once(`fac_${style}_${lit}_${tone}_${ruin}`, () => {
    const S = STYLE[style], rnd = R(seed * 97 + 13);
    const cells = [];
    const map = cnv(256, 512, (g, w, h) => {
      g.fillStyle = S.wall; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { const v = rnd() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.06})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 20, 2 + rnd() * 20); }
      const [gr, gg, gb] = S.glass;
      for (let f = 0; f < 16; f++) {
        const y = f * 32;
        if (style === 'curtain') {
          // 整面玻璃，每層一條窗台＋直框
          const k = 0.8 + rnd() * 0.4;
          const grd = g.createLinearGradient(0, y, 0, y + 32); grd.addColorStop(0, `rgb(${gr * k * 1.6},${gg * k * 1.6},${gb * k * 1.7})`); grd.addColorStop(1, `rgb(${gr * k},${gg * k},${gb * k})`);
          g.fillStyle = grd; g.fillRect(0, y + 3, w, 27);
          g.fillStyle = 'rgba(200,210,220,.5)'; g.fillRect(0, y + 30, w, 2);
          for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(160,170,180,.45)'; g.fillRect(x, y, 1.5, 32); }
          for (let x = 0; x < w; x += 16) cells.push([x + 2, y + 4, 12, 25, f]);
        } else if (style === 'ribbon') {
          g.fillStyle = `rgb(${gr},${gg},${gb})`; g.fillRect(0, y + 10, w, 14);
          g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 10, w, 3);
          for (let x = 0; x < w; x += 21) { g.fillStyle = 'rgba(60,60,60,.6)'; g.fillRect(x, y + 10, 2, 14); cells.push([x + 2, y + 11, 18, 12, f]); }
        } else if (style === 'fins') {
          for (let x = 0; x < w; x += 32) {
            g.fillStyle = `rgb(${gr},${gg},${gb})`; g.fillRect(x + 6, y + 2, 20, 28);
            g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 26, y, 4, 32);
            g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 2, y, 3, 32);
            cells.push([x + 7, y + 3, 18, 26, f]);
          }
        } else {
          // grid / brick：一格一窗，brick 加磚縫與冷氣機
          if (style === 'brick') for (let by = y; by < y + 32; by += 4) { g.fillStyle = 'rgba(40,20,10,.25)'; g.fillRect(0, by, w, 1); }
          g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y + 29, w, 3);
          for (let x = 0; x < w; x += 32) {
            const broken = ruin && rnd() < 0.3;
            g.fillStyle = 'rgba(40,40,40,.8)'; g.fillRect(x + 6, y + 6, 20, 22);
            const v = broken ? 0.25 : 0.8 + rnd() * 0.5;
            g.fillStyle = `rgb(${gr * v | 0},${gg * v | 0},${gb * v | 0})`; g.fillRect(x + 7, y + 7, 18, 20);
            if (!broken) { g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 8, y + 8, 5, 18); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + 15, y + 7, 2, 20); }
            if (style === 'brick' && rnd() < 0.25) { g.fillStyle = '#c8c8c0'; g.fillRect(x + 9, y + 24, 12, 6); }
            cells.push([x + 7, y + 7, 18, 20, f]);
          }
        }
      }
      // 雨水污痕、廢墟加青苔與藤蔓
      for (let i = 0; i < (ruin ? 60 : 24); i++) {
        const x = rnd() * w, y = rnd() * h;
        const gr2 = g.createLinearGradient(0, y, 0, y + 60 + rnd() * 160); gr2.addColorStop(0, `rgba(30,26,20,${ruin ? 0.45 : 0.2})`); gr2.addColorStop(1, 'rgba(30,26,20,0)');
        g.fillStyle = gr2; g.fillRect(x, y, 2 + rnd() * 8, 220);
      }
      if (ruin) for (let i = 0; i < 7; i++) {
        let x = rnd() * w, y = h; g.strokeStyle = `rgba(${50 + rnd() * 30 | 0},${80 + rnd() * 40 | 0},${30 + rnd() * 20 | 0},.85)`; g.lineWidth = 3 + rnd() * 5;
        g.beginPath(); g.moveTo(x, y); const len = 80 + rnd() * 300;
        for (let k = 0; k < len; k += 12) { x += (rnd() - 0.5) * 10; y -= 12; g.lineTo(x, y); }
        g.stroke();
        for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(${60 + rnd() * 40 | 0},${90 + rnd() * 50 | 0},${30 + rnd() * 20 | 0},.55)`; g.beginPath(); g.arc(x + (rnd() - 0.5) * 30, y + rnd() * len, 2 + rnd() * 5, 0, 7); g.fill(); }
      }
    });
    map.colorSpace = THREE.SRGBColorSpace;
    // 窗光：整層一起亮（辦公室）或零星（住家），色溫不一
    const emi = cnv(256, 512, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, 256, 512);
      const floorOn = Array.from({ length: 16 }, () => rnd() < lit * 0.5);
      const tones = [tone, '#fff4e0', '#cfe4ff', tone];
      for (const [x, y, cw, ch, f] of cells) {
        if (!(floorOn[f] || rnd() < lit)) continue;
        g.globalAlpha = 0.35 + rnd() * 0.65; g.fillStyle = tones[(rnd() * tones.length) | 0]; g.fillRect(x, y, cw, ch);
      }
      g.globalAlpha = 1;
    });
    emi.colorSpace = THREE.SRGBColorSpace;
    return { map, emi };
  });
}

function facadeMat(style, o = {}) {
  return once(`fm_${style}_${o.lit}_${o.tone}_${o.ruin}`, () => {
    const { map, emi } = facade(style, o);
    const lit = (o.lit ?? 0) > 0;
    const m = stdMat({ map, vertexColors: true, roughness: style === 'curtain' ? 0.25 : 0.85, metalness: style === 'curtain' ? 0.5 : 0.05, emissiveMap: lit ? emi : null, emissive: lit ? 0xffffff : 0x000000, emissiveIntensity: lit ? 0.95 : 0 });
    m.userData.keep = true;
    return m;
  });
}

// 盒狀投影 UV（1 格 = 3 m × 3.5 m → 貼圖 8×16 格 = 24 m × 56 m）＋每棟頂點色
function boxUV(geo, ox, oy, oz, tint) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + ox, y = p.getY(i) + oy, z = p.getZ(i) + oz, nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    if (Math.abs(ny) > 0.8) { uv[i * 2] = 0.01; uv[i * 2 + 1] = 0.01; col.set([tint.r * 0.35, tint.g * 0.35, tint.b * 0.35], i * 3); continue; }
    uv[i * 2] = (Math.abs(nx) > Math.abs(nz) ? z : x) / 24; uv[i * 2 + 1] = y / 56;
    col.set([tint.r, tint.g, tint.b], i * 3);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const ledMats = {};
function ledMat(color) { return (ledMats[color] ||= Object.assign(new THREE.MeshBasicMaterial({ color, toneMapped: false }), { userData: { keep: true } })); }

// 一棟大樓。kind: setback / cyl / taper / slant / twin；led：頂樓燈飾顏色（null 不加）；show：燈飾會變色
export function tower(ctx, { x, z, y = 0, w = 12, d = 12, h = 60, kind = 'setback', style = 'grid', lit = 0, tone, ruin = false, broken = 0, tint = 0xffffff, led = null, show = false, spire = false, seed = 1 }) {
  const rnd = R(seed * 131 + 7);
  const parts = [];
  const tc = new THREE.Color(tint);
  const add = (g, px, py, pz) => { g.translate(px, py, pz); parts.push(g); };
  let topY = h, topW = w, topD = d;
  if (kind === 'cyl') {
    add(new THREE.CylinderGeometry(w / 2, w / 2, h, 20, Math.max(1, h / 6 | 0)), 0, h / 2, 0);
  } else if (kind === 'setback') {
    const tiers = 2 + (rnd() * 2 | 0); let cy = 0, cw = w, cd = d;
    for (let i = 0; i < tiers; i++) { const th = h * (i === 0 ? 0.55 : 0.45 / (tiers - 1)); add(new THREE.BoxGeometry(cw, th, cd, 1, Math.max(1, th / 4 | 0), 1), 0, cy + th / 2, 0); cy += th; topW = cw; topD = cd; cw *= 0.72; cd *= 0.72; }
    topY = cy;
  } else if (kind === 'taper') {
    const body = new THREE.BoxGeometry(w, h * 0.85, d, 1, 8, 1); add(body, 0, h * 0.425, 0);
    const cap = new THREE.CylinderGeometry(0.2, Math.hypot(w, d) / 2, h * 0.15, 4, 1); cap.rotateY(Math.PI / 4); add(cap, 0, h * 0.925, 0);
    topY = h * 0.85;
  } else if (kind === 'slant') {
    const b = new THREE.BoxGeometry(w, h, d, 1, Math.max(1, h / 4 | 0), 1);
    const p = b.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > h / 2 - 0.1) p.setY(i, p.getY(i) - (p.getX(i) / w + 0.5) * h * 0.12);
    add(b, 0, h / 2, 0);
  } else if (kind === 'twin') {
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(w * 0.42, h * (s > 0 ? 1 : 0.88), d, 1, 8, 1), s * w * 0.29, h * (s > 0 ? 0.5 : 0.44), 0);
    add(new THREE.BoxGeometry(w * 0.3, 3, d * 0.6), 0, h * 0.62, 0);
  } else {
    add(new THREE.BoxGeometry(w, h, d, 1, Math.max(1, h / 4 | 0), 1), 0, h / 2, 0);
  }
  if (broken) for (const g of parts) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > topY - 0.2) p.setY(i, p.getY(i) - rnd() * broken); }
  const geo = mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g));
  geo.computeVertexNormals();
  boxUV(geo, x, y, z, tc);
  const m = new THREE.Mesh(geo, facadeMat(style, { lit, tone, ruin, seed: style.length }));
  m.position.set(x, y, z); m.castShadow = !lit; m.receiveShadow = true;
  ctx.root.add(m);
  // 頂樓 LED 輪廓
  if (led != null) {
    const lm = show ? new THREE.MeshBasicMaterial({ color: led, toneMapped: false }) : ledMat(led);
    const strips = [];
    const ring = (yy, ww, dd) => { for (const [sx, sz, lw, ld] of [[0, dd / 2, ww, 0.25], [0, -dd / 2, ww, 0.25], [ww / 2, 0, 0.25, dd], [-ww / 2, 0, 0.25, dd]]) { const b = new THREE.BoxGeometry(lw + 0.1, 0.35, ld + 0.1); b.translate(sx, yy, sz); strips.push(b); } };
    if (kind === 'cyl') { for (const yy of [topY - 0.3, topY - 3]) { const t = new THREE.TorusGeometry(w / 2 + 0.08, 0.18, 4, 28); t.rotateX(Math.PI / 2); t.translate(0, yy, 0); strips.push(t); } }
    else { ring(topY - 0.3, topW, topD); ring(topY - 3.2, topW, topD); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const v = new THREE.BoxGeometry(0.25, topY * 0.6, 0.25); v.translate(sx * topW / 2, topY * 0.7, sz * topD / 2); strips.push(v); } }
    const lg = new THREE.Mesh(mergeGeometries(strips.map((g) => g.index ? g.toNonIndexed() : g)), lm);
    lg.position.copy(m.position); ctx.root.add(lg);
    if (show) { const c = new THREE.Color(), ph = rnd() * 6; ctx.animate((t) => { c.setHSL((t * 0.05 + ph) % 1, 0.9, 0.55); lm.color.copy(c); }); }
  }
  if (spire) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.5, h * 0.25, 6), stdMat({ color: 0x8a8a90, metalness: 0.8, roughness: 0.3 }));
    sp.position.set(x, y + topY + h * 0.125, z); ctx.root.add(sp);
    blinker(ctx, x, y + topY + h * 0.25 + 0.4, z);
  }
  return { mesh: m, top: y + topY };
}

// 紅色航空警示燈（閃爍）
const blinkTex = () => once('blinkTex', () => { const t = cnv(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,60,40,.9)'); gr.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }); t.colorSpace = THREE.SRGBColorSpace; return t; });
export function blinker(ctx, x, y, z, size = 4) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blinkTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  s.scale.set(size, size, 1); s.position.set(x, y, z); ctx.root.add(s);
  const ph = Math.random() * 3;
  ctx.animate((t) => { s.material.opacity = ((t + ph) % 2.2) < 0.4 ? 1 : 0.08; });
  return s;
}

// 電視塔：三根斜柱撐起兩顆發光球＋細長天線（港口夜景地標）
export function tvTower(ctx, { x, z, y = 0, h = 140 }) {
  const g = new THREE.Group();
  const conc = stdMat({ color: 0xd8d4d0, roughness: 0.6 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.8, h * 0.45, 10), conc); leg.position.set(Math.cos(a) * 6, h * 0.22, Math.sin(a) * 6); leg.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); g.add(leg); }
  const core = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, h * 0.8, 12), conc); core.position.y = h * 0.4; g.add(core);
  const ballM = new THREE.MeshStandardMaterial({ color: 0x6a3a5a, emissive: 0xff3a9a, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.4 });
  const big = new THREE.Mesh(new THREE.SphereGeometry(13, 28, 18), ballM); big.position.y = h * 0.28; g.add(big);
  const small = new THREE.Mesh(new THREE.SphereGeometry(8, 24, 16), ballM); small.position.y = h * 0.66; g.add(small);
  const tiny = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12), ballM); tiny.position.y = h * 0.86; g.add(tiny);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1, h * 0.25, 6), stdMat({ color: 0xc0c0c8, metalness: 0.8, roughness: 0.3 })); ant.position.y = h * 1.0; g.add(ant);
  // 球體上的燈帶
  const bandM = ledMat(0xffd0f0);
  for (const [yy, r] of [[h * 0.28, 13.05], [h * 0.66, 8.05]]) for (const k of [-0.35, 0, 0.35]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r * Math.cos(k), 0.25, 4, 40), bandM); t.rotation.x = Math.PI / 2; t.position.y = yy + r * Math.sin(k); g.add(t); }
  g.position.set(x, y, z); ctx.root.add(g);
  blinker(ctx, x, y + h * 1.13, z, 7);
  ctx.animate((t) => { ballM.emissive.setHSL(0.88 + Math.sin(t * 0.3) * 0.06, 0.9, 0.5); });
  return g;
}

// 遠山剪影＋山腰零星燈火（港灣背後的山）
export function hillsWithLights(ctx, { z = -260, span = 700, n = 9, color = 0x14161c, lights = true, y = 0 }) {
  const rnd = R(77);
  const mat = stdMat({ color, roughness: 1 });
  for (let i = 0; i < n; i++) {
    const x = -span / 2 + (i + rnd() * 0.6) * span / n, r = 60 + rnd() * 70, h = 50 + rnd() * 70;
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10, 3), mat); c.position.set(x, y + h / 2 - 4, z - rnd() * 40); c.scale.z = 0.6; ctx.root.add(c);
  }
  if (lights) {
    const pos = [];
    for (let i = 0; i < 600; i++) { const x = (rnd() - 0.5) * span, h = rnd() * 50; pos.push(x, y + h, z + 30 - rnd() * 10); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    ctx.root.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffd8a0, size: 1.2, sizeAttenuation: true, fog: false })));
  }
}

// ---------- 照片材質（UV 對應，可用在會動的船上） ----------
const loader = new THREE.TextureLoader();
export function photoMat(key, rx = 1, ry = 1, params = {}) {
  return once(`ph_${key}_${rx}_${ry}_${JSON.stringify(params)}`, () => {
    const base = `${import.meta.env.BASE_URL}textures/${key}/`;
    const ld = (f, srgb) => { const t = loader.load(base + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; };
    const m = stdMat({ map: ld('diff.jpg', true), normalMap: ld('nor.jpg'), roughnessMap: ld('rough.jpg'), roughness: 1, ...params });
    m.userData.keep = true;
    return m;
  });
}

// 船殼塗裝：油漆鋼板＋焊縫＋鏽痕＋吃水線（UV：BoxGeometry 側面）
export function hullTex(paint = '#7a2a22', bottom = '#2a2a2a', { rust = 0.6, stripe = null } = {}) {
  return once(`hull_${paint}_${bottom}_${rust}_${stripe}`, () => {
    const rnd = R(11);
    const t = cnv(1024, 256, (g, w, h) => {
      g.fillStyle = paint; g.fillRect(0, 0, w, h);
      g.fillStyle = bottom; g.fillRect(0, h * 0.62, w, h * 0.38);
      if (stripe) { g.fillStyle = stripe; g.fillRect(0, h * 0.58, w, h * 0.05); }
      for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 2, h); }
      for (let y = 0; y < h; y += 42) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, y, w, 2); }
      for (let i = 0; i < 2000; i++) { const v = rnd() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.05})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 10, 2 + rnd() * 6); }
      for (let i = 0; i < 90 * rust; i++) {
        const x = rnd() * w, y = rnd() * h * 0.5; const len = 20 + rnd() * 110;
        const gr = g.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, 'rgba(120,60,20,.75)'); gr.addColorStop(1, 'rgba(120,60,20,0)');
        g.fillStyle = gr; g.fillRect(x, y, 2 + rnd() * 5, len);
        g.fillStyle = 'rgba(90,40,15,.6)'; g.beginPath(); g.arc(x + 2, y, 2 + rnd() * 4, 0, 7); g.fill();
      }
    });
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// 竹子：節、縱向纖維、黃綠漸層（圓柱 UV：u 繞一圈、v 沿長度）
export function bambooTex() {
  return once('bambooTex', () => {
    const rnd = R(5);
    const t = cnv(128, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#8a9a48'); gr.addColorStop(0.5, '#c8c070'); gr.addColorStop(1, '#8a9a48');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,250,200' : '60,70,20'},${rnd() * 0.12})`; g.fillRect(rnd() * w, 0, 1 + rnd() * 2, h); }
      for (let y = 40; y < h; y += 128) {
        g.fillStyle = 'rgba(70,70,30,.7)'; g.fillRect(0, y, w, 5);
        g.fillStyle = 'rgba(240,230,170,.5)'; g.fillRect(0, y + 5, w, 3);
        for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(90,80,40,${rnd() * 0.3})`; g.fillRect(rnd() * w, y - 20 + rnd() * 40, 6 + rnd() * 12, 3); }
      }
      for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(90,70,40,${rnd() * 0.25})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 6, 6 + rnd() * 20, 0, 0, 7); g.fill(); }
    });
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// 編織竹蓆（竹篷）
export function weaveTex() {
  return once('weaveTex', () => {
    const t = cnv(256, 256, (g, w, h) => {
      g.fillStyle = '#7a6238'; g.fillRect(0, 0, w, h);
      const s = 16;
      for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
        const hor = ((x + y) / s) % 2 === 0;
        const gr = hor ? g.createLinearGradient(x, y, x, y + s) : g.createLinearGradient(x, y, x + s, y);
        gr.addColorStop(0, '#5a4628'); gr.addColorStop(0.5, '#b8975a'); gr.addColorStop(1, '#5a4628');
        g.fillStyle = gr; g.fillRect(x + 1, y + 1, s - 2, s - 2);
      }
    });
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// 寫實貨櫃側面：波浪鋼板明暗、上下框、鏽、編號板
export function containerTex(color) {
  return once('cont2' + color, () => {
    const rnd = R(color % 9973);
    const base = new THREE.Color(color);
    const t = cnv(512, 256, (g, w, h) => {
      g.fillStyle = '#' + base.getHexString(); g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        const gr = g.createLinearGradient(x, 0, x + 16, 0);
        gr.addColorStop(0, 'rgba(255,255,255,.14)'); gr.addColorStop(0.3, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,.05)');
        g.fillStyle = gr; g.fillRect(x, 0, 16, h);
      }
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 12, w, 12); g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
      for (let i = 0; i < 60; i++) { const x = rnd() * w, y = rnd() * h * 0.4; const gr = g.createLinearGradient(0, y, 0, y + 40 + rnd() * 120); gr.addColorStop(0, 'rgba(110,55,20,.6)'); gr.addColorStop(1, 'rgba(110,55,20,0)'); g.fillStyle = gr; g.fillRect(x, y, 1.5 + rnd() * 4, 200); }
      for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '40,20,10'},${rnd() * 0.08})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 8, 2 + rnd() * 8); }
      g.fillStyle = 'rgba(240,240,235,.85)'; g.font = 'bold 30px sans-serif';
      const codes = ['OCNU', 'TRLU', 'MKSU', 'HRBU', 'NEOU'];
      g.fillText(`${codes[(rnd() * codes.length) | 0]} ${100000 + (rnd() * 899999 | 0)}`, 30, 52);
      g.font = 'bold 18px sans-serif'; g.fillText('22G1', 30, 80);
    });
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}
