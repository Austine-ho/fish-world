// 各主題的情境物件（依實景常見元素設計）：
// 夜空流星、海島水上屋＋吊床＋躺椅、綠洲貝都因帳篷＋金屬燈籠＋駱駝、溶洞螢光蟲＋螢光菇、
// 紅樹林高腳屋、桂林岸邊白牆黛瓦民居＋鸕鶿。房屋窗戶有明有暗、燈光會微微閃。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { stdMat, physMat } from '../shaders/common.glsl.js';
import { Quality } from '../core/Quality.js';
import { photoMat, weaveTex, hullTex } from './CityKit.js';
import { displace } from './Props.js';
import { Save } from '../core/SaveManager.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { paintTex, vendWindowTex, vendSideTex, roofTileTex, busSideTex, busFrontTex } from './Paint.js';
import { Reward } from '../gameplay/Rewards.js';

const TAU = Math.PI * 2;
const cache = {};
const once = (k, f) => (cache[k] ||= f());
function cnv(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.userData.keep = true;
  return t;
}
const keep = (m) => { m.userData.keep = true; return m; };
const nm = (g) => (g.index ? g.toNonIndexed() : g);

// ---------- 夜空流星（所有地圖：星星看得到時才出現） ----------
export function addMeteors(ctx) {
  const tex = once('meteorTex', () => cnv(256, 16, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.85, 'rgba(200,225,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.fillRect(0, h * 0.3, w, h * 0.4);
  }));
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, opacity: 0 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 1.1), mat);
  m.frustumCulled = false; m.renderOrder = -1; m.visible = false;
  ctx.scene.add(m);
  const cam = ctx.world.camera, cp = new THREE.Vector3();
  let next = 3 + Math.random() * 5, t0 = -1, dur = 0.8, from = new THREE.Vector3(), dir = new THREE.Vector3();
  ctx.animate((t) => {
    const stars = ctx.world.skyState?.stars ?? 0;
    if (t0 < 0) {
      if (t < next || stars < 0.35) { if (t >= next) next = t + 4; return; }
      cam.getWorldPosition(cp);
      const a = Math.random() * TAU, el = 0.35 + Math.random() * 0.45, R = 420;
      from.set(cp.x + Math.cos(a) * Math.cos(el) * R, cp.y + Math.sin(el) * R, cp.z + Math.sin(a) * Math.cos(el) * R);
      const b = a + (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.6);
      dir.set(Math.cos(b) * 0.8, -0.45 - Math.random() * 0.3, Math.sin(b) * 0.8).normalize();
      dur = 0.5 + Math.random() * 0.7; t0 = t; m.visible = true;
      m.scale.set(0.7 + Math.random() * 1.2, 1, 1);
    }
    const k = (t - t0) / dur;
    if (k > 1) { t0 = -1; m.visible = false; next = t + 3 + Math.random() * 7; if (Math.random() < 0.25) next = t + 0.4; return; }
    m.position.copy(from).addScaledVector(dir, k * 160);
    // 讓長條沿飛行方向、面向鏡頭
    cam.getWorldPosition(cp);
    const toCam = cp.clone().sub(m.position).normalize();
    const x = dir.clone(), z = toCam.sub(x.clone().multiplyScalar(toCam.dot(x))).normalize(), y = z.clone().cross(x);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    mat.opacity = Math.sin(k * Math.PI) * stars;
  });
}

// ---------- 茅草屋頂、窗光 ----------
const thatchTex = () => once('thatch', () => cnv(256, 256, (g, w, h) => {
  g.fillStyle = '#8a7044'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = 90 + Math.random() * 90; g.strokeStyle = `rgba(${v + 40 | 0},${v + 20 | 0},${v * 0.55 | 0},.55)`; g.lineWidth = 1 + Math.random(); const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 6, y + 14 + Math.random() * 18); g.stroke(); }
  for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(40,28,12,.35)'; g.fillRect(0, y + 28, w, 4); }
}));
const winMat = (color = 0xffc070, k = 1) => keep(new THREE.MeshStandardMaterial({ color: 0x221a10, emissive: color, emissiveIntensity: 1.6 * k, roughness: 0.4 }));
// 窗光：多扇窗有明有暗，亮的那幾扇偶爾閃一下
function windows(ctx, parent, list, color) {
  const mats = [winMat(color, 1), winMat(color, 0.35), winMat(0x000000, 0)];
  list.forEach(([x, y, z, w, h, ry], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats[i % 3 === 2 ? 1 : (i % 4 === 3 ? 2 : 0)]);
    m.position.set(x, y, z); m.rotation.y = ry; parent.add(m);
  });
  const ph = Math.random() * 9;
  ctx.animate((t) => { mats[0].emissiveIntensity = 1.6 * (0.92 + Math.sin(t * 1.7 + ph) * 0.05 + (Math.sin(t * 13 + ph) > 0.97 ? -0.3 : 0)); });
}

// 找水邊：從 (x0,z0) 沿角度 a 往外，回傳第一個水深 > depth 的點，以及岸邊點
export function rayToWater(ctx, x0, z0, a, depth = 1, max = 80) {
  let shore = null;
  for (let r = 0; r < max; r += 0.5) {
    const x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r, h = ctx.heightAt(x, z);
    if (!shore && h < ctx.waterLevel + 0.2) shore = { x, z, r };
    if (h < ctx.waterLevel - depth) return { x, z, r, shore: shore || { x, z, r } };
  }
  return null;
}

// ---------- 海島：水上屋（高腳、木棧道、茅草屋頂、窗光、露台吊床） ----------
export function bungalow(ctx, { x, z, rot = 0, walkTo = null, fun = 'bungalow' }) {
  // 走得上去、進得去的水上屋：木棧道（靠岸有台階）→ 前露台 → 小屋（門、燈、吊扇、木箱）→ 後露台躺椅 → 海上吊網
  const g = new THREE.Group();
  const wood = photoMat('planks', 1, 1, { color: 0xc8a078 });
  const deckM = photoMat('planks', 2.2, 1.8, { color: 0xd8b088 });
  const postM = photoMat('mangrove_bark', 0.3, 1.5, { color: 0x8a6a50 });
  const DW = 6.4, DD = 9, DZ = 1.0, DY = 1.5, TOP = DY + 0.09;
  const posts = [];
  for (const px of [-2.9, 0, 2.9]) for (const pz of [-3.3, -1, 1.2, 3.4, 5.3]) { const p = new THREE.CylinderGeometry(0.12, 0.15, 4.2, 8); p.translate(px, -0.6, pz); posts.push(p); }
  const pm = new THREE.Mesh(mergeGeometries(posts), postM); pm.castShadow = true; g.add(pm);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(DW, 0.18, DD), deckM); deck.position.set(0, DY, DZ); deck.receiveShadow = true; deck.castShadow = true; g.add(deck);
  // 欄杆（後露台兩側與尾端）
  for (const sx of [-DW / 2 + 0.05, DW / 2 - 0.05]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 3), wood); r.position.set(sx, TOP + 0.9, 4.0); g.add(r); for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.08), wood); p.position.set(sx, TOP + 0.45, 2.6 + k * 0.95); g.add(p); } }
  lounger(g, -1.5, TOP - 0.1, 4.3, 0.1); lounger(g, 1.5, TOP - 0.1, 4.3, -0.1);
  const net = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.2, 6, 6), stdMat({ map: weaveTex(), color: 0xf0e8d8, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })); net.rotation.x = -Math.PI / 2; net.position.set(0, 1.0, DZ + DD / 2 + 1.1); g.add(net);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), keep(new THREE.MeshBasicMaterial({ color: 0xffd8a0, toneMapped: false }))); lamp.position.set(2.9, TOP + 1.1, 5.3); g.add(lamp);
  g.position.set(x, ctx.waterLevel, z); g.rotation.y = rot; ctx.root.add(g); g.updateMatrixWorld(true);
  const W2 = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(g.matrixWorld);
  const Y = ctx.waterLevel + TOP;
  const dc = W2(0, 0, DZ);
  ctx.addPlatform({ x: dc.x, z: dc.z, y: Y, w: DW, d: DD, rot });
  // 小屋：門朝木棧道（-z），後窗看海
  const hc = W2(0, 0, 0.6);
  villaHut(ctx, { x: hc.x, y: Y, z: hc.z, rot: rot + Math.PI, funs: { door: fun } });
  // 木棧道接到岸邊，靠岸那段做成台階
  if (walkTo) {
    const o = W2(0, 0, DZ - DD / 2);
    const dx = walkTo.x - o.x, dz = walkTo.z - o.z, len = Math.hypot(dx, dz), ang = Math.atan2(dx, dz);
    const wg = new THREE.Group();
    const PY = Y - 0.08;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, len), photoMat('planks', 0.5, len / 4, { color: 0xc8a078 })); plank.position.y = PY - ctx.waterLevel - 0.06; plank.castShadow = true; plank.receiveShadow = true; wg.add(plank);
    const ps = []; for (let s = 0; s < len; s += 2.5) for (const sx of [-0.7, 0.7]) { const p = new THREE.CylinderGeometry(0.08, 0.09, 3.2, 6); p.translate(sx, PY - ctx.waterLevel - 1.6, -len / 2 + s); ps.push(p); }
    wg.add(new THREE.Mesh(mergeGeometries(ps), postM));
    // 扶手繩
    for (const sx of [-0.72, 0.72]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 5), stdMat({ color: 0xc8b088, roughness: 1 })); r.rotation.x = Math.PI / 2; r.position.set(sx, PY - ctx.waterLevel + 0.85, 0); wg.add(r); }
    wg.position.set((o.x + walkTo.x) / 2, ctx.waterLevel, (o.z + walkTo.z) / 2); wg.rotation.y = ang; ctx.root.add(wg);
    ctx.addPlatform({ x: wg.position.x, z: wg.position.z, y: PY, w: 1.5, d: len, rot: ang });
    // 岸邊台階：從沙灘高度一階一階爬到棧道
    const hs = Math.max(ctx.heightAt(walkTo.x, walkTo.z), ctx.waterLevel + 0.1);
    const n = Math.max(1, Math.ceil((PY - hs) / 0.32));
    const fx = Math.sin(ang), fz = Math.cos(ang);
    for (let i = 0; i < n; i++) {
      const sy = hs + (PY - hs) * (i + 1) / (n + 1);
      const d0 = len / 2 + 0.35 + (n - 1 - i) * 0.6;
      const cx = wg.position.x + fx * d0, cz = wg.position.z + fz * d0;
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.62), photoMat('planks', 0.5, 0.2, { color: 0xb89068 })); st.position.set(cx, sy - 0.07, cz); st.rotation.y = ang; st.castShadow = true; ctx.root.add(st);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, Math.max(0.05, sy - hs + 0.3), 0.08), postM); leg.position.set(cx, (sy + hs - 0.3) / 2, cz); leg.rotation.y = ang; ctx.root.add(leg);
      ctx.addPlatform({ x: cx, z: cz, y: sy, w: 1.5, d: 0.62, rot: ang });
    }
  }
  return g;
}
function lounger(parent, x, y, z, ry) {
  const m = stdMat({ color: 0xf4f0e8, roughness: 0.9 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 1.4), m); seat.position.set(0, 0.35, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.7), m); back.position.set(0, 0.62, -0.85); back.rotation.x = -0.7;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.28, 1.9), photoMat('planks', 0.3, 0.6, { color: 0x8a6a48 })); frame.position.set(0, 0.16, -0.2);
  const gL = new THREE.Group(); gL.add(seat, back, frame); gL.position.set(x, y, z); gL.rotation.y = ry; parent.add(gL);
  return gL;
}
// 沙灘吊床：兩棵樹之間
export function hammock(ctx, a, b, h = 1.2) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  const geo = new THREE.PlaneGeometry(1.2, len * 0.8, 4, 12);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / (len * 0.4); p.setZ(i, (1 - v * v) * 0.55 + Math.abs(p.getX(i)) * 0.3); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, stdMat({ map: weaveTex(), color: 0xf0d8b0, side: THREE.DoubleSide, roughness: 1 }));
  m.rotation.x = Math.PI / 2; const gH = new THREE.Group(); gH.add(m);
  const ropeM = stdMat({ color: 0xd8c8a0 });
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, len * 0.12, 4), ropeM); r.rotation.x = Math.PI / 2; r.position.set(0, 0.15, s * len * 0.44); gH.add(r); }
  const ya = ctx.heightAt(a.x, a.z), yb = ctx.heightAt(b.x, b.z);
  gH.position.set((a.x + b.x) / 2, (ya + yb) / 2 + h, (a.z + b.z) / 2); gH.rotation.y = Math.atan2(dx, dz);
  ctx.root.add(gH);
  // 互動：躺上吊床看天空（鏡頭躺平往上看、跟著吊床搖），再按一次起來
  let lying = null, back = null, rockAmp = 0.05;
  const mid = gH.position;
  ctx.addInteract({ fun: 'hammock', x: mid.x, z: mid.z, r: 1.8, label: () => (lying ? '從吊床上起來' : '躺上吊床晃一下'), use: (game) => {
    const p = game.player;
    if (!lying) { lying = p; back = p.pos.clone(); p.frozen = true; p.pos.set(mid.x, mid.y - 1.87, mid.z); p.pitch = 1.0; rockAmp = 0.12; game.toast?.(['椰子葉在頭頂沙沙作響，雲慢慢飄過去。', '海風好舒服，差點睡著。'][(Math.random() * 2) | 0]); }
    else { p.frozen = false; p.noCast = null; p.pos.copy(back); p.pitch = 0; lying = null; rockAmp = 0.05; }
    if (lying) p.noCast = '先從吊床上起來，才能拋竿';
  } });
  ctx.animate(() => { if (lying) lying.frozen = true; });
  ctx.animate((t) => { gH.rotation.z = Math.sin(t * 0.9) * rockAmp; if (lying) { lying.pos.x = mid.x + Math.sin(t * 0.9) * 0.1; lying.pos.y = mid.y - 1.87; } });
}

// ---------- 沙漠綠洲：貝都因帳篷、地毯、坐墊、金屬鏤空燈籠、駱駝 ----------
const rugTex = () => once('rug', () => cnv(256, 256, (g, w, h) => {
  g.fillStyle = '#8a1e1a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d8a040'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
  g.strokeStyle = '#1a2a4a'; g.lineWidth = 6; g.strokeRect(30, 30, w - 60, h - 60);
  for (let i = 0; i < 5; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); const s = 90 - i * 16; g.fillStyle = ['#d8a040', '#1a2a4a', '#e8d8b0', '#8a1e1a', '#d8a040'][i]; g.fillRect(-s / 2, -s / 2, s, s); g.restore(); }
  for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}));
// 黑山羊毛帳布：一條條手織長布（約 60 cm 寬）縫起來，粗毛紗橫紋、縫線、日曬褪色、邊緣織帶
const tentClothTex = () => once('tentCloth2', () => { const t = cnv(512, 512, (g, w, h) => {
  g.fillStyle = '#2a201b'; g.fillRect(0, 0, w, h);
  const strip = 64;
  for (let x = 0; x < w; x += strip) {
    const tone = 28 + Math.random() * 14; g.fillStyle = `rgb(${tone + 8},${tone},${tone - 4})`; g.fillRect(x, 0, strip, h);
    // 粗毛紗：橫向一條條、深淺不一
    for (let y = 0; y < h; y += 2) { const v = Math.random(); g.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.12 + v * 0.2})` : `rgba(150,120,95,${(v - 0.5) * 0.18})`; g.fillRect(x, y, strip, 1 + (v > 0.9)); }
    // 縱向經紗細紋
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '170,140,110'},.07)`; g.fillRect(x + Math.random() * strip, 0, 1, h); }
    // 布條之間的縫線（淺色粗線一針一針）
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 2, h);
    for (let y = 0; y < h; y += 9) { g.fillStyle = 'rgba(205,185,150,.18)'; g.fillRect(x - 1, y, 4, 2); }
  }
  // 少數幾條淺色條紋（白羊毛織進去）
  for (const x of [24, 280]) { g.fillStyle = 'rgba(200,180,150,.35)'; g.fillRect(x, 0, 10, h); g.fillStyle = 'rgba(200,180,150,.2)'; g.fillRect(x + 14, 0, 4, h); }
  // 日曬褪色、沙塵
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(160,120,80,.18)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(190,150,100,.22)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { const x = Math.random() * w, y = Math.random() * h, r = 10 + Math.random() * 40; const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(${Math.random() < 0.6 ? '180,140,100' : '0,0,0'},.1)`); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
// 帳篷內牆掛毯（sadu 織紋）：紅黑白三色的幾何三角、菱形、細齒邊
const saduTex = () => once('sadu', () => { const t = cnv(512, 256, (g, w, h) => {
  const bands = [['#1a1210', 18], ['#e8dcc0', 6], ['#8a1a14', 28], ['#e8dcc0', 6], ['#1a1210', 10], ['#c8902a', 8], ['#1a1210', 10], ['#e8dcc0', 6], ['#8a1a14', 44], ['#e8dcc0', 6], ['#1a1210', 18], ['#2a4a6a', 8], ['#1a1210', 18], ['#e8dcc0', 6], ['#8a1a14', 28], ['#e8dcc0', 6], ['#1a1210', 26]];
  let y = 0; const tot = bands.reduce((a, b) => a + b[1], 0);
  for (const [c, hh] of bands) { const bh = hh / tot * h; g.fillStyle = c; g.fillRect(0, y, w, bh + 1);
    if (hh >= 28) { // 寬紅帶裡織白色菱形與三角
      g.fillStyle = '#e8dcc0'; const s = bh * 0.8;
      for (let x = s / 2; x < w; x += s * 1.25) { g.beginPath(); g.moveTo(x, y + bh * 0.1); g.lineTo(x + s / 2, y + bh / 2); g.lineTo(x, y + bh * 0.9); g.lineTo(x - s / 2, y + bh / 2); g.fill(); g.fillStyle = '#1a1210'; g.beginPath(); g.moveTo(x, y + bh * 0.3); g.lineTo(x + s / 4, y + bh / 2); g.lineTo(x, y + bh * 0.7); g.lineTo(x - s / 4, y + bh / 2); g.fill(); g.fillStyle = '#e8dcc0'; }
    } else if (hh >= 10 && c === '#1a1210') { // 黑帶上的白色細齒
      g.fillStyle = '#e8dcc0'; for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, y + bh); g.lineTo(x + 4, y + bh * 0.3); g.lineTo(x + 8, y + bh); g.fill(); }
    }
    y += bh; }
  for (let yy = 0; yy < h; yy += 2) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, yy, w, 1); }
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,240,210'},.06)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
// 坐墊、靠枕布面（基里姆平織：幾何格紋，每種主色一張）
const kilimTex = (base, a, b) => once('kilim' + base + a + b, () => cnv(256, 128, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.fillStyle = a; g.fillRect(0, 8, w, 6); g.fillRect(0, h - 14, w, 6);
  for (let x = 16; x < w; x += 40) { g.fillStyle = a; g.beginPath(); g.moveTo(x, h / 2 - 26); g.lineTo(x + 18, h / 2); g.lineTo(x, h / 2 + 26); g.lineTo(x - 18, h / 2); g.fill(); g.fillStyle = b; g.beginPath(); g.moveTo(x, h / 2 - 12); g.lineTo(x + 8, h / 2); g.lineTo(x, h / 2 + 12); g.lineTo(x - 8, h / 2); g.fill(); }
  for (let x = 36; x < w; x += 40) { g.fillStyle = b; g.fillRect(x - 2, 24, 4, h - 48); }
  for (let y = 0; y < h; y += 2) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, y, w, 1); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},.05)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
}));
// 黃銅防風燈：底座、四根框條、玻璃罩裡一小截燭火、頂蓋與提把。白天熄著，天黑才點亮；interact 時可以自己點／熄
export function brassLantern(ctx, parent, x, y, z, light = true, interact = null) {
  const g = new THREE.Group();
  const brass = stdMat({ color: 0xb08030, metalness: 0.85, roughness: 0.38 });
  const dark = stdMat({ color: 0x3a2a1a, metalness: 0.6, roughness: 0.5 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.06, 16), brass); base.position.y = -0.17; g.add(base);
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.PI / 4; const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 5), dark); bar.position.set(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12); g.add(bar); }
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.28, 16, 1, true), keep(new THREE.MeshPhysicalMaterial({ color: 0xfff4e0, roughness: 0.08, transmission: 0.6, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }))); g.add(glass);
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8), stdMat({ color: 0xf4ecd8, roughness: 0.9 })); candle.position.y = -0.09; g.add(candle);
  const flameM = keep(new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false, transparent: true }));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), flameM); flame.scale.set(0.8, 1.8, 0.8); flame.position.y = -0.0; g.add(flame);
  const capG = new THREE.ConeGeometry(0.17, 0.12, 16); const cap = new THREE.Mesh(capG, brass); cap.position.y = 0.2; g.add(cap);
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.07, 10), brass); chim.position.y = 0.28; g.add(chim);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 5, 16, Math.PI), dark); handle.position.y = 0.3; g.add(handle);
  g.position.set(x, y, z); parent.add(g); g.traverse((o) => (o.castShadow = o.material !== glass.material && o !== flame));
  const st = { dark: 1, manual: null };
  const wp = new THREE.Vector3(); g.updateWorldMatrix(true, false); g.getWorldPosition(wp);
  const l = light ? ctx.addLight(wp.clone().add(new THREE.Vector3(0, 0.05, 0)), 0xffa850, 3, 7) : null;
  const ph = Math.random() * 5;
  const on = () => (st.manual ?? st.dark > 0.35);
  ctx.onLighting((s2) => { st.dark = Math.max(s2.night ?? 0, ctx.world.weather === 'storm' ? 0.5 : 0); });
  ctx.animate((t) => {
    const lit = on(), f = 0.85 + Math.sin(t * 9 + ph) * 0.08 + Math.sin(t * 23 + ph) * 0.05;
    flame.visible = lit; flame.scale.set(0.8, 1.8 * f, 0.8);
    if (l) l.intensity = lit ? 9 * f : 0;
  });
  if (interact) {
    const ip = new THREE.Vector3(); g.getWorldPosition(ip);
    ctx.addInteract({ fun: interact, x: ip.x, z: ip.z, r: 1.3, label: () => (on() ? '吹熄防風燈' : '點亮防風燈'), use: (game) => { st.manual = !on(); if (st.manual) game.toast?.('燭火在玻璃罩裡輕輕跳動。'); } });
  }
  return g;
}
export function bedouinTent(ctx, { x, z, rot = 0 }) {
  const g = new THREE.Group();
  const y = ctx.heightAt(x, z);
  const canvasN = photoMat('canvas_tent', 4, 2).normalMap;
  const cloth = stdMat({ map: tentClothTex(), normalMap: canvasN, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 1, side: THREE.DoubleSide });
  const W = 7, D = 4.5;
  const geo = new THREE.PlaneGeometry(W, D, 28, 12);
  const p = geo.attributes.position;
  // 帳頂：中柱撐起三個尖、布在柱間垂下、前後邊往下收
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (W / 2), v = p.getY(i) / (D / 2); const peaks = 0.35 * Math.abs(Math.sin(u * Math.PI * 1.5)); p.setZ(i, 2.1 - v * v * 0.9 + peaks - 0.25 * u * u + Math.sin(u * 9) * 0.015); }
  geo.computeVertexNormals();
  const roof = new THREE.Mesh(geo, cloth); roof.rotation.x = -Math.PI / 2; roof.castShadow = true; roof.receiveShadow = true; g.add(roof);
  // 背牆：外面黑羊毛、裡面掛 sadu 織毯；兩側黑羊毛布牆（下緣微微被風吹起）
  const wallGeo = (w, h) => { const gg = new THREE.PlaneGeometry(w, h, 16, 3); const q = gg.attributes.position; for (let k = 0; k < q.count; k++) q.setZ(k, Math.sin(q.getX(k) * 2.3) * 0.04 * (0.5 - q.getY(k) / h)); gg.computeVertexNormals(); return gg; };
  const back = new THREE.Mesh(wallGeo(W, 1.3), cloth); back.position.set(0, 0.6, -D / 2 - 0.02); g.add(back);
  const sadu = saduTex().clone(); sadu.repeat.set(2, 1); sadu.needsUpdate = true;
  const rug3 = new THREE.Mesh(wallGeo(W - 0.4, 1.25), stdMat({ map: sadu, normalMap: canvasN, roughness: 1 })); rug3.position.set(0, 0.68, -D / 2 + 0.06); g.add(rug3);
  for (const sx of [-1, 1]) { const side = new THREE.Mesh(wallGeo(D, 1.2), cloth); side.rotation.y = Math.PI / 2; side.position.set(sx * W / 2, 0.6, 0); g.add(side); }
  // 木柱（帶樹皮的粗枝）、前簷織帶與流蘇、拉繩與木樁
  const poleM = photoMat('mangrove_bark', 0.25, 1, { color: 0x8a6a4a });
  const poles = [];
  for (const px of [-W / 2 + 0.2, -1.2, 1.2, W / 2 - 0.2]) for (const pz of [-D / 2 + 0.1, D / 2 - 0.1]) { const c = new THREE.CylinderGeometry(0.045, 0.06, 1.6, 7); c.translate(px, 0.78, pz); poles.push(c); }
  for (const px of [-1.17, 1.17]) { const c = new THREE.CylinderGeometry(0.06, 0.075, 2.4, 8); c.translate(px, 1.2, -0.4); poles.push(c); } // 中柱撐在帳頂兩個尖下
  const pm = new THREE.Mesh(mergeGeometries(poles), poleM); pm.castShadow = true; g.add(pm);
  // 前簷高度跟著帳頂邊緣起伏（尖下高、柱間低）
  const eave = (lx) => { const u = lx / (W / 2); return 1.2 + 0.35 * Math.abs(Math.sin(u * Math.PI * 1.5)) - 0.25 * u * u; };
  const bandG = new THREE.PlaneGeometry(W, 0.22, 56, 1); { const q = bandG.attributes.position; for (let k = 0; k < q.count; k++) q.setY(k, eave(q.getX(k)) - 0.1 + q.getY(k)); }
  const band = new THREE.Mesh(bandG, stdMat({ map: saduTex(), roughness: 1, side: THREE.DoubleSide })); band.position.set(0, 0, D / 2 + 0.01); g.add(band);
  const tas = []; for (let t = -W / 2 + 0.15; t < W / 2; t += 0.32) { const e = eave(t) - 0.21; const c = new THREE.CylinderGeometry(0.012, 0.025, 0.18, 5); c.translate(t, e - 0.09, D / 2 + 0.02); tas.push(c); const b = new THREE.SphereGeometry(0.03, 6, 4); b.translate(t, e, D / 2 + 0.02); tas.push(b); }
  g.add(new THREE.Mesh(mergeGeometries(tas), stdMat({ color: 0xb8282a, roughness: 0.9 })));
  const ropeM = stdMat({ color: 0xb8a078, roughness: 1 }), stakeM = photoMat('planks', 0.2, 0.3, { color: 0x7a5a3a });
  const ropes = [], stakes = [];
  for (const [ax, az, ay] of [[-W / 2, -D / 2, 1.35], [W / 2, -D / 2, 1.35], [-W / 2, D / 2, 1.15], [W / 2, D / 2, 1.15], [-1.17, -D / 2, 1.45], [1.17, -D / 2, 1.45]]) {
    const ox = Math.sign(ax) * (Math.abs(ax) > 3 ? 1.1 : 0.2), oz = Math.sign(az) * 1.4;
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(ax + ox, 0.05, az + oz);
    const len = a.distanceTo(b); const c = new THREE.CylinderGeometry(0.012, 0.012, len, 4); c.translate(0, len / 2, 0);
    c.applyMatrix4(new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, 0)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); c.translate(b.x, b.y, b.z); ropes.push(c);
    const st = new THREE.BoxGeometry(0.05, 0.3, 0.05); st.rotateX(Math.sign(az) * 0.3); st.translate(b.x, 0.08, b.z); stakes.push(st);
  }
  g.add(new THREE.Mesh(mergeGeometries(ropes), ropeM)); g.add(new THREE.Mesh(mergeGeometries(stakes), stakeM));
  const rugG = new THREE.PlaneGeometry(4.2, 3, 16, 12); rugG.rotateX(-Math.PI / 2); const rug = new THREE.Mesh(rugG, stdMat({ map: rugTex(), normalMap: canvasN, roughness: 1 })); rug.position.set(0, 0.03, 0.2); g.add(rug);
  const rug2G = new THREE.PlaneGeometry(2, 3, 8, 12); rug2G.rotateX(-Math.PI / 2); const rug2 = new THREE.Mesh(rug2G, stdMat({ map: rugTex(), normalMap: canvasN, roughness: 1 })); rug2.rotation.y = -0.2; rug2.position.set(1.8, 0.025, 2.6); g.add(rug2);
  // 地墊（沿背牆一排）＋靠枕：基里姆平織布面、圓角
  const kil = [kilimTex('#8a1e1a', '#d8a040', '#1a2a4a'), kilimTex('#1a2a4a', '#c83a2a', '#e8d8b0'), kilimTex('#c08a2a', '#6a1a1a', '#1a1a1a'), kilimTex('#5a2a4a', '#d8a040', '#e8d8b0')];
  const matG = new RoundedBoxGeometry(1.25, 0.14, 0.8, 2, 0.05), bolG = new RoundedBoxGeometry(1.1, 0.42, 0.24, 3, 0.1);
  for (let i = 0; i < 5; i++) { const m = kil[i % 4];
    const mat = new THREE.Mesh(matG, stdMat({ map: m, normalMap: canvasN, roughness: 0.95 })); mat.position.set(-2.6 + i * 1.3, 0.09, -1.55); mat.castShadow = true; g.add(mat);
    const bol = new THREE.Mesh(bolG, stdMat({ map: kil[(i + 1) % 4], normalMap: canvasN, roughness: 0.95 })); bol.position.set(-2.6 + i * 1.3, 0.36, -1.98); bol.rotation.x = -0.18; bol.castShadow = true; g.add(bol);
  }
  for (const [cx, cz, ry, k] of [[-1.6, 0.6, 0.4, 2], [1.5, 0.5, -0.3, 0], [0.1, 1.4, 0.1, 3]]) { const c = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.16, 0.55, 2, 0.06), stdMat({ map: kil[k], roughness: 0.95 })); c.position.set(cx, 0.1, cz); c.rotation.y = ry; c.castShadow = true; g.add(c); }
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 20), stdMat({ color: 0xc09040, metalness: 0.9, roughness: 0.3 })); tray.position.set(0, 0.32, 0.3); g.add(tray);
  const tleg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.3, 8), poleM); tleg.position.set(0, 0.15, 0.3); g.add(tleg);
  const pot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.09, 0.01], [0.11, 0.08], [0.05, 0.16], [0.03, 0.26]].map(([a, b]) => new THREE.Vector2(a, b)), 12), stdMat({ color: 0xc8a050, metalness: 0.9, roughness: 0.25 })); pot.position.set(0.1, 0.34, 0.3); g.add(pot);
  g.position.set(x, y, z); g.rotation.y = rot; ctx.root.add(g);
  // 地毯貼著起伏的沙地（不讓地面穿出來）
  g.updateMatrixWorld(true);
  for (const r of [rug, rug2]) { const p = r.geometry.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).setY(0).applyMatrix4(r.matrixWorld); p.setY(i, Math.max(0, ctx.heightAt(v.x, v.z) - y) + 0.03 - r.position.y + 0.02); } p.needsUpdate = true; r.geometry.computeVertexNormals(); }
  brassLantern(ctx, g, -2.2, 1.3, D / 2 - 0.1, true);
  brassLantern(ctx, g, 2.2, 1.3, D / 2 - 0.1, false);
  for (const [lx, lz] of [[-1, 2.9], [2.6, 3.4], [-3.2, 2.4]]) brassLantern(ctx, g, lx, 0.17, lz, false);
  // 前面敞開，可以走進去：只在背牆、兩側放碰撞
  g.updateMatrixWorld(true);
  const Wp = (lx, lz) => new THREE.Vector3(lx, 0, lz).applyMatrix4(g.matrixWorld);
  for (let t = -W / 2; t <= W / 2 + 0.01; t += 0.4) { const q = Wp(t, -D / 2); ctx.addCollider(q.x, q.z, 0.2); }
  for (let t = -D / 2; t <= D / 2 + 0.01; t += 0.4) for (const sx of [-1, 1]) { const q = Wp(sx * W / 2, t); ctx.addCollider(q.x, q.z, 0.2); }
  { const q = Wp(0, 0.3); ctx.addCollider(q.x, q.z, 0.45); }
  for (const px of [-1.17, 1.17]) { const q = Wp(px, -0.4); ctx.addCollider(q.x, q.z, 0.1); }
  // 互動：坐下喝杯薄荷茶（茶壺冒煙、倒出一杯）
  const glassM = keep(new THREE.MeshStandardMaterial({ color: 0xd8a040, transparent: true, opacity: 0.75, roughness: 0.1, emissive: 0x6a3a08, emissiveIntensity: 0.6 }));
  const glasses = [];
  for (let k = 0; k < 3; k++) { const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.09, 10), glassM); gl.position.set(-0.25 + k * 0.17, 0.39, 0.5); gl.visible = k === 0; g.add(gl); glasses.push(gl); }
  const steamT = once('steamPuff', () => cnv(64, 64, (gg) => { const gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64); }));
  const puffs = []; for (let k = 0; k < 6; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamT, transparent: true, depthWrite: false, opacity: 0 })); sp.scale.setScalar(0.18); g.add(sp); puffs.push(sp); }
  let pour = -1, cups = 1;
  const ti = Wp(0, 1.0);
  ctx.addInteract({ fun: 'tea', x: ti.x, z: ti.z, r: 1.4, label: '坐下來喝杯薄荷茶', use: (game) => {
    Reward.buff(game, 'treat_tea');
    pour = 0; cups = cups % 3 + 1; glasses.forEach((gl, k) => (gl.visible = k < cups));
    game.toast?.(['主人幫你倒了一杯熱薄荷茶，高高拉起壺嘴，起了一層泡泡。', '甜甜的薄荷茶，沙漠的待客之道：要喝滿三杯才禮貌。', '第三杯了，「像死亡一樣溫柔」，主人笑著說。'][cups - 1]);
  } });
  ctx.animate((t) => {
    const hot = pour >= 0; if (hot) { pour += 1 / 60; if (pour > 8) pour = -1; }
    puffs.forEach((sp, k) => { const c = ((t * 0.5 + k / 6) % 1); sp.position.set(0.1 + Math.sin(t + k) * 0.04, 0.62 + c * 0.6, 0.3); sp.material.opacity = hot ? (1 - c) * 0.5 : (1 - c) * 0.12; sp.scale.setScalar(0.12 + c * 0.25); });
  });
  return g;
}
// 駱駝（坐臥或站立的剪影級造型）
// 駝毛貼圖：沙褐底色、順著身體方向的細毛紋與深淺斑
const camelFurTex = () => once('camelFur', () => cnv(256, 256, (g, w, h) => {
  g.fillStyle = '#b8905e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${Math.random() < 0.5 ? '90,60,30' : '220,190,140'},.18)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  for (let i = 0; i < 3500; i++) { const x = Math.random() * w, y = Math.random() * h, v = Math.random() < 0.5; g.strokeStyle = v ? 'rgba(80,52,26,.22)' : 'rgba(235,205,160,.2)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 2, y + 3 + Math.random() * 5); g.stroke(); }
}));
// 依中心曲線放樣、半徑可變的管子（駱駝脖子、尾巴）
function taperTube(curve, rFn, seg = 16, rad = 10) {
  const geo = new THREE.TubeGeometry(curve, seg, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { curve.getPointAt(i / seg, c); const r = rFn(i / seg); for (let k = 0; k <= rad; k++) { const j = i * (rad + 1) + k; v.fromBufferAttribute(p, j).sub(c).multiplyScalar(r).add(c); p.setXYZ(j, v.x, v.y, v.z); } }
  geo.computeVertexNormals(); return geo;
}
// 單峰駱駝：桶狀身體、單駝峰、S 形長脖子、有口鼻耳朵眼睛的頭、細長腿與寬腳掌、尾巴；駝峰上綁著彩色鞍毯
export function camel(ctx, { x, z, rot = 0, sit = false }) {
  const g = new THREE.Group();
  const ft = camelFurTex().clone(); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(2, 2); ft.needsUpdate = true;
  const fur = stdMat({ map: ft, color: 0xffffff, roughness: 1 });
  const dark = stdMat({ color: 0x5a3e26, roughness: 1 });
  const bodyG = new THREE.CapsuleGeometry(0.44, 0.95, 6, 16); bodyG.rotateX(Math.PI / 2); bodyG.scale(0.92, 1.0, 1);
  { const p = bodyG.attributes.position; for (let i = 0; i < p.count; i++) { const zz = p.getZ(i), yy = p.getY(i); if (yy < 0) p.setY(i, yy * (0.85 + 0.15 * Math.abs(zz))); if (zz > 0.3) p.setY(i, p.getY(i) + (zz - 0.3) * 0.18); } bodyG.computeVertexNormals(); }
  const body = new THREE.Mesh(bodyG, fur); g.add(body);
  const humpG = new THREE.SphereGeometry(0.42, 18, 12, 0, TAU, 0, Math.PI / 2); humpG.scale(0.82, 1.15, 1.25);
  const hump = new THREE.Mesh(humpG, fur); hump.position.set(0, 0.3, -0.08); g.add(hump);
  // 脖子：從胸前往前下彎、再往上抬到頭
  const neck = new THREE.Group(); neck.position.set(0, 0.12, 0.72); g.add(neck);
  const nc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.05, 0.38), new THREE.Vector3(0, 0.28, 0.72), new THREE.Vector3(0, 0.78, 0.86)]);
  neck.add(new THREE.Mesh(taperTube(nc, (t) => 0.27 - t * 0.14), fur));
  const head = new THREE.Group(); head.position.set(0, 0.82, 0.88); neck.add(head);
  const skull = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.2, 4, 10), fur); skull.rotation.x = Math.PI / 2 - 0.25; skull.position.set(0, 0.02, 0.1); head.add(skull);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), fur); muzzle.scale.set(0.95, 0.85, 1.25); muzzle.position.set(0, -0.04, 0.32); head.add(muzzle);
  const lip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), dark); lip.scale.set(1.2, 0.5, 1); lip.position.set(0, -0.1, 0.37); head.add(lip);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 6), fur); ear.position.set(sx * 0.08, 0.13, -0.02); ear.rotation.z = -sx * 0.5; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), stdMat({ color: 0x120c08, roughness: 0.2 })); eye.position.set(sx * 0.1, 0.06, 0.14); head.add(eye);
    const nos = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), dark); nos.position.set(sx * 0.04, -0.01, 0.45); head.add(nos);
  }
  // 尾巴
  const tc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.15, -0.9), new THREE.Vector3(0, -0.05, -1.0), new THREE.Vector3(0, -0.4, -0.98)]);
  const tail = new THREE.Mesh(taperTube(tc, (t) => 0.05 - t * 0.03, 8, 6), fur); g.add(tail);
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), dark); tuft.position.set(0, -0.48, -0.98); tuft.rotation.x = Math.PI; g.add(tuft);
  // 駝峰上的鞍毯、流蘇與鞍座
  const saddle = new THREE.Group(); saddle.position.set(0, 0.72, -0.08); g.add(saddle);
  { const blanket = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.75, 18, 1, true, -Math.PI / 2 - 1.1, 2.2), stdMat({ map: rugTex(), roughness: 1, side: THREE.DoubleSide })); blanket.rotation.x = Math.PI / 2; blanket.rotation.y = Math.PI / 2; blanket.position.y = -0.22; blanket.scale.set(1, 1, 0.95); saddle.add(blanket);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.5), stdMat({ color: 0x7a2a1a, roughness: 0.8 })); seat.position.y = 0.02; saddle.add(seat);
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.25, 6), photoMat('planks', 0.1, 0.3, { color: 0x6a4a2a })); horn.position.set(0, 0.15, 0.26); saddle.add(horn);
    const tasM = stdMat({ color: 0xd8a030 }); for (let k = 0; k < 6; k++) { const ts = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.14, 4), tasM); const sx = k < 3 ? -1 : 1; ts.position.set(sx * 0.47, -0.42, -0.25 + (k % 3) * 0.25); saddle.add(ts); } }
  // 四條腿（膝蓋可彎：坐下時摺起來）
  const legs = [];
  for (const [lx, lz] of [[-0.25, 0.6], [0.25, 0.6], [-0.25, -0.6], [0.25, -0.6]]) {
    const hip = new THREE.Group(); hip.position.set(lx, -0.2, lz); g.add(hip);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.13, 0.62, 8), fur); up.position.y = -0.31; hip.add(up);
    const knee = new THREE.Group(); knee.position.y = -0.62; hip.add(knee);
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), fur); knee.add(kn);
    const lo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.6, 8), fur); lo.position.y = -0.31; knee.add(lo);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 6, 0, TAU, 0, Math.PI / 2), dark); foot.scale.set(1, 0.45, 1.2); foot.position.y = -0.64; knee.add(foot);
    legs.push({ hip, knee, front: lz > 0, side: lx > 0 ? 1 : -1 });
  }
  const STAND = 1.15 + 0.42, SIT = 0.42;
  const st = { up: sit ? 0 : 1, x, z, yaw: rot, ride: false, t: 0, cx: x, cz: z };
  g.rotation.y = rot;
  g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
  const ph = Math.random() * 6;
  let rider = null, riderGame = null;
  const it = ctx.addInteract({ fun: sit ? 'camelride' : 'camelpat', x, z, r: 2.4, label: () => (st.ride ? '跳下駱駝' : sit ? '騎上駱駝繞一圈' : '摸摸駱駝'), when: () => sit || !st.ride, use: (game) => {
    if (!sit) { game.toast?.('駱駝慢慢眨了眨長長的睫毛，繼續嚼東西。'); return; }
    if (!st.ride) { st.ride = true; st.t = 0; rider = game.player; riderGame = game; rider.frozen = true; game.toast?.('駱駝先抬後腳、再抬前腳站起來了，抓緊鞍座！'); }
    else { st.ride = false; if (rider) { rider.frozen = false; const side = new THREE.Vector3(1.4, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), st.yaw); rider.pos.x = st.x + side.x; rider.pos.z = st.z + side.z; rider.pos.y = ctx.heightAt(rider.pos.x, rider.pos.z); } rider = null; }
  } });
  const R = 5.5; // 繞圈半徑（以原地為起點、圓心在右手邊）
  const c0 = new THREE.Vector3(R, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot); st.cx = x + c0.x; st.cz = z + c0.z;
  const a0 = Math.atan2(x - st.cx, z - st.cz);
  let ang = 0, walk = 0;
  ctx.animate((t) => {
    const dt = 1 / 60;
    const target = st.ride ? 1 : sit ? 0 : 1;
    st.up += Math.sign(target - st.up) * Math.min(Math.abs(target - st.up), dt * 0.7);
    // 起身：後腳先、前腳後
    const upB = THREE.MathUtils.clamp(st.up * 2, 0, 1), upF = THREE.MathUtils.clamp(st.up * 2 - 1, 0, 1);
    const moving = st.ride && st.up >= 1;
    if (moving) { ang += dt * 0.18; walk += dt * 5; st.t += dt; }
    const a = a0 + ang;
    st.x = st.cx + Math.sin(a) * R; st.z = st.cz + Math.cos(a) * R;
    st.yaw = a + Math.PI / 2;
    for (const L of legs) {
      const u = L.front ? upF : upB;
      const sw = moving ? Math.sin(walk + (L.front ? 0 : Math.PI) + (L.side > 0 ? Math.PI : 0)) * 0.35 : 0;
      L.hip.rotation.x = (1 - u) * (L.front ? -1.45 : 1.45) + sw; L.knee.rotation.x = (1 - u) * (L.front ? 2.9 : -2.9) - Math.max(0, sw) * 0.6;
    }
    const h = SIT + (STAND - SIT) * (upB * 0.5 + upF * 0.5);
    g.position.set(st.x, ctx.heightAt(st.x, st.z) + h + (moving ? Math.abs(Math.sin(walk)) * 0.06 : 0), st.z);
    g.rotation.y = st.ride || ang ? st.yaw : rot; g.rotation.x = (upB - upF) * -0.25;
    neck.rotation.x = Math.sin(t * 0.6 + ph) * 0.06; head.rotation.x = Math.sin(t * 0.9 + ph) * 0.12; head.rotation.y = Math.sin(t * 0.3 + ph) * 0.25; tail.rotation.z = Math.sin(t * 1.7 + ph) * 0.15;
    it.x = st.x; it.z = st.z;
    if (st.ride && rider) { const sp = saddle.getWorldPosition(new THREE.Vector3()); rider.pos.set(sp.x, sp.y - 0.75, sp.z); }
    // 騎完一圈自動回到原位坐下
    if (st.ride && ang >= TAU) { if (Reward.daily('camel_loop')) Reward.coins(riderGame, 80, '繞完綠洲一圈！駱駝主人塞給你 80 金幣當導遊費。'); ang = 0; st.ride = false; if (rider) { rider.frozen = false; rider.pos.y = ctx.heightAt(rider.pos.x, rider.pos.z); const side = new THREE.Vector3(1.4, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), st.yaw); rider.pos.x += side.x; rider.pos.z += side.z; rider.pos.y = ctx.heightAt(rider.pos.x, rider.pos.z); } rider = null; }
  });
  ctx.addCollider(x, z, 1);
}

// ---------- 溶洞：洞頂螢光蟲（垂絲＋藍綠光點）、螢光菇 ----------
export function glowworms(ctx, pts) {
  const n = pts.length;
  const pos = new Float32Array(n * 3), line = [];
  pts.forEach((p, i) => { const len = 0.3 + Math.random() * 1.1; pos.set([p.x, p.y - len, p.z], i * 3); line.push(p.x, p.y, p.z, p.x, p.y - len, p.z); });
  const dot = once('gwDot', () => cnv(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(220,255,250,1)'); gr.addColorStop(0.3, 'rgba(90,240,220,.7)'); gr.addColorStop(1, 'rgba(0,120,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }));
  const g1 = new THREE.BufferGeometry(); g1.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ map: dot, size: 0.35, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x9affe8, fog: false });
  ctx.root.add(new THREE.Points(g1, pm));
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
  ctx.root.add(new THREE.LineSegments(g2, new THREE.LineBasicMaterial({ color: 0x5adcd0, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false })));
  ctx.animate((t) => { pm.size = 0.35 * (0.85 + Math.sin(t * 0.7) * 0.15); });
}
export function glowShrooms(ctx, pts, scatter) {
  // 一叢 3～5 朵大小不一的菇：半透明菇傘（帶斑點貼圖）、傘下菌褶最亮、細柄只微微透光，看起來有層次不再是一坨白光
  const cluster = (seed) => {
    const st = [], cp = [], gl = []; let s = seed;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const n = 3 + ((r() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const sc = 0.5 + r() * 0.9, a = r() * TAU, d = i ? 0.08 + r() * 0.14 : 0, h = 0.16 * sc + r() * 0.08, lean = (r() - 0.5) * 0.3;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const g1 = new THREE.CylinderGeometry(0.012 * sc, 0.022 * sc, h, 6, 3); g1.translate(0, h / 2, 0); g1.rotateZ(lean); g1.translate(x, 0, z); st.push(nm(g1));
      const tx = x - Math.sin(lean) * h, ty = Math.cos(lean) * h;
      const g2 = new THREE.SphereGeometry(0.075 * sc, 14, 7, 0, TAU, 0, Math.PI * 0.45); g2.scale(1, 0.7 + r() * 0.2, 1); g2.translate(tx, ty - 0.006, z); cp.push(nm(g2));
      const g3 = new THREE.RingGeometry(0.012 * sc, 0.068 * sc, 14); g3.rotateX(Math.PI / 2); g3.translate(tx, ty - 0.004, z); gl.push(nm(g3));
    }
    return [mergeGeometries(st), mergeGeometries(cp), mergeGeometries(gl)];
  };
  const capT = photoMat('glow_cap', 2, 2).map;
  const A = pts.filter((_, i) => i % 3 !== 2), B = pts.filter((_, i) => i % 3 === 2);
  for (const [list, col, seed] of [[A, 0x3affd0, 7], [B, 0xa070ff, 31]]) {
    if (!list.length) continue;
    const [st, cp, gl] = cluster(seed);
    scatter(ctx, st, keep(new THREE.MeshStandardMaterial({ color: 0xc8d8d0, emissive: col, emissiveIntensity: 0.12, roughness: 0.6 })), list, { shadow: false });
    scatter(ctx, cp, keep(new THREE.MeshStandardMaterial({ map: capT, emissiveMap: capT, color: 0xffffff, emissive: col, emissiveIntensity: 0.55, roughness: 0.35, transparent: true, opacity: 0.92 })), list, { shadow: false });
    scatter(ctx, gl, keep(new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })), list, { shadow: false });
  }
}

// 蝙蝠：一群在洞頂附近繞飛
export function bats(ctx, { x, y, z, n = 10, r = 8 }) {
  const m = stdMat({ color: 0x15121a, roughness: 0.9, side: THREE.DoubleSide });
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.08, 0, 0, -0.06, 0.3, 0.02, -0.1, 0, 0, 0.08, 0.3, 0.02, -0.1, 0.24, 0, 0.1], 3)); wg.computeVertexNormals();
  const list = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(); const L = new THREE.Mesh(wg, m), R = new THREE.Mesh(wg, m); R.scale.x = -1;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), m); body.scale.z = 1.8; g.add(body, L, R); ctx.root.add(g);
    list.push({ g, L, R, a: Math.random() * TAU, sp: 0.6 + Math.random() * 0.6, rr: r * (0.5 + Math.random() * 0.7), hy: y + (Math.random() - 0.5) * 4, ph: Math.random() * 9 });
  }
  ctx.animate((t) => { for (const b of list) { const a = b.a + t * b.sp; b.g.position.set(x + Math.cos(a) * b.rr + Math.sin(t * 3 + b.ph) * 0.6, b.hy + Math.sin(t * 2.3 + b.ph) * 0.8, z + Math.sin(a) * b.rr); b.g.rotation.y = -a; const f = Math.sin(t * 22 + b.ph) * 0.9; b.L.rotation.z = f; b.R.rotation.z = -f; } });
}

// 鐘乳石滴水：從洞頂掉下的水滴，落到水面濺起漣漪
export function drips(ctx, spots) {
  const dm = new THREE.MeshBasicMaterial({ color: 0xd8fff8, transparent: true, opacity: 0.85 });
  const geo = new THREE.SphereGeometry(0.03, 6, 4); geo.scale(1, 2, 1);
  const list = spots.map((p) => { const m = new THREE.Mesh(geo, dm); ctx.root.add(m); return { ...p, m, t: Math.random() * 3 }; });
  let last = 0;
  ctx.animate((t) => {
    const dt = Math.min(0.05, t - last); last = t;
    for (const d of list) {
      d.t += dt; const fall = d.t - 1.2;
      if (fall < 0) { d.m.position.set(d.x, d.top - 0.05, d.z); d.m.scale.setScalar(0.4 + d.t * 0.5); continue; }
      const y = d.top - 4.9 * fall * fall; d.m.scale.setScalar(1);
      if (y <= d.bottom) { d.t = -Math.random() * 2; if (d.water) ctx.world.ripples?.spawn(d.x, 0.04, d.z, 1.6, 1.2, 0.25); d.m.position.y = -999; continue; }
      d.m.position.set(d.x, y, d.z);
    }
  });
}

// 探險營地：帆布、背包、繩索、礦燈
// 探險營地：圓頂帳篷（帆布貼圖、帳篷桿、門簾捲起、裡面透出暖光）、睡袋、木箱當桌子＋登山爐藍火與水壺、
// 背包、繩圈、折疊椅、三腳架吊著煤油燈、頭盔與頭燈、攤開的手繪地圖
export function explorerCamp(ctx, { x, z, rot = 0 }) {
  const g = new THREE.Group();
  const y = ctx.heightAt(x, z);
  const canvas = photoMat('canvas_tent', 2, 2, { color: 0xe8dcc0, side: THREE.DoubleSide, emissive: 0x8a4a18, emissiveIntensity: 1.0 });
  canvas.emissiveMap = canvas.map; // 帳篷裡點著燈：帆布透出暖光
  const metal = stdMat({ color: 0x8a8c90, metalness: 0.85, roughness: 0.35 });
  const dark = stdMat({ color: 0x2a2a2c, metalness: 0.6, roughness: 0.5 });
  // 地布
  const gs = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3, 6, 6), photoMat("canvas_tent", 2, 2, { color: 0x5a6048 })); displace(gs.geometry, 0.02, 2, 3); gs.rotation.x = -Math.PI / 2; gs.position.y = 0.02; gs.receiveShadow = true; g.add(gs);
  // 圓頂帳篷：開口朝 +z
  const tent = new THREE.Group(); tent.position.set(-0.4, 0, -0.5);
  const dome = new THREE.SphereGeometry(1.5, 28, 12, Math.PI * 0.6, Math.PI * 1.8, 0, Math.PI / 2); dome.scale(1, 0.8, 1.15); displace(dome, 0.025, 3, 5);
  const tm = new THREE.Mesh(dome, canvas); tm.castShadow = true; tm.receiveShadow = true; tent.add(tm);
  for (const r of [0.6, -0.6]) { const pole = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.012, 4, 24, Math.PI), dark); pole.rotation.y = r + Math.PI / 2; pole.scale.set(1, 0.8, 1.15); tent.add(pole); }
  const flap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 10), canvas); flap.rotation.z = 0.2; flap.position.set(0.35, 0.75, 1.3); tent.add(flap);
  for (const sx of [-1, 1]) { const line = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.1, 3), stdMat({ color: 0xd8a040 })); line.position.set(sx * 1.35, 0.42, 0.4); line.rotation.z = sx * 0.95; tent.add(line); }
  g.add(tent);
  // 睡袋（一半露在帳篷外）＋捲起的枕頭
  const bagG = new THREE.BoxGeometry(0.7, 0.16, 1.9, 4, 2, 10); displace(bagG, 0.03, 2.5, 8);
  const bag = new THREE.Mesh(bagG.scale(0.85, 1, 0.85), photoMat('sleeping_bag', 1, 2, { color: 0x9a8a80 })); bag.position.set(-0.3, 0.1, 0.4); bag.rotation.y = 0.12; bag.castShadow = true; g.add(bag);
  const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.6, 12), photoMat('canvas_tent', 1, 1, { color: 0x7a8aa0 })); pil.rotation.z = Math.PI / 2; pil.position.set(-0.35, 0.15, -0.55); g.add(pil);
  // 木箱桌：兩箱疊放，上面有登山爐、藍火、水壺、杯子、地圖
  const crateM = photoMat('wood_crate', 1, 1, { color: 0xe0d0b0 });
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5), crateM); c1.position.set(1.25, 0.25, 0.3); c1.rotation.y = -0.2; c1.castShadow = true; g.add(c1);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.45), crateM); c2.position.set(1.4, 0.2, -0.35); c2.rotation.y = 0.35; c2.castShadow = true; g.add(c2);
  const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.4), crateM); c3.position.set(1.38, 0.575, -0.32); c3.rotation.y = 0.1; g.add(c3);
  const stove = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.12, 14), stdMat({ color: 0x3a6ab0, metalness: 0.5, roughness: 0.4 })); stove.position.set(1.15, 0.56, 0.25); g.add(stove);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.09, 10, 1, true), keep(new THREE.MeshBasicMaterial({ color: 0x4a8aff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))); flame.position.set(1.15, 0.665, 0.25); g.add(flame);
  const kettleG = new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.1, 0.06], [0.09, 0.12], [0.05, 0.15], [0.02, 0.17], [0, 0.17]].map(([a, b]) => new THREE.Vector2(a, b)), 18);
  const kettle = new THREE.Mesh(kettleG, metal); kettle.position.set(1.15, 0.68, 0.25); g.add(kettle);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.1, 6), metal); spout.position.set(1.25, 0.76, 0.25); spout.rotation.z = -0.9; g.add(spout);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.09, 12), stdMat({ color: 0xc83a2a, roughness: 0.4 })); mug.position.set(1.42, 0.55, 0.42); g.add(mug);
  const mapT = once('campMap', () => cnv(256, 192, (c, w, h) => {
    c.fillStyle = '#d8c89a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(120,90,50,${Math.random() * 0.08})`; c.fillRect(Math.random() * w, Math.random() * h, 6, 6); }
    c.strokeStyle = 'rgba(90,60,30,.7)'; c.lineWidth = 1.5;
    for (let k = 0; k < 7; k++) { c.beginPath(); for (let t = 0; t <= 40; t++) { const xx = t / 40 * w, yy = h * (0.15 + k * 0.11) + Math.sin(t * 0.4 + k) * 10; t ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); }
    c.strokeStyle = '#a02a1a'; c.setLineDash([6, 5]); c.lineWidth = 2.5; c.beginPath(); c.moveTo(30, 160); c.bezierCurveTo(90, 120, 150, 150, 210, 50); c.stroke();
    c.setLineDash([]); c.lineWidth = 3; c.beginPath(); c.moveTo(202, 42); c.lineTo(218, 58); c.moveTo(218, 42); c.lineTo(202, 58); c.stroke();
  }));
  const map = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), stdMat({ map: mapT, roughness: 0.9, side: THREE.DoubleSide })); map.rotation.set(-Math.PI / 2, 0, 0.3); map.position.set(1.42, 0.756, -0.32); g.add(map);
  // 背包：圓鼓的主袋＋上蓋＋側邊水壺＋肩帶
  const bpG = new THREE.BoxGeometry(0.42, 0.62, 0.28, 4, 6, 3); displace(bpG, 0.03, 3, 6);
  const nylon = photoMat('sleeping_bag', 0.5, 0.5, { color: 0x6a8a5a });
  const bp = new THREE.Group(); bp.add(new THREE.Mesh(bpG, nylon));
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 6, 0, TAU, 0, Math.PI / 2), nylon); lid.scale.set(1, 0.4, 0.7); lid.position.y = 0.3; bp.add(lid);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 10), stdMat({ color: 0xb0b8c0, metalness: 0.8, roughness: 0.3 })); bottle.position.set(0.24, -0.1, 0); bp.add(bottle);
  for (const sx of [-0.12, 0.12]) { const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.02), dark); strap.position.set(sx, 0, -0.15); bp.add(strap); }
  bp.position.set(0.55, 0.33, -1.05); bp.rotation.set(-0.15, -0.6, 0); bp.traverse((o) => (o.castShadow = true)); g.add(bp);
  // 繩圈
  const pts = []; for (let i = 0; i <= 160; i++) { const t = i / 160 * TAU * 5; pts.push(new THREE.Vector3(Math.cos(t) * (0.2 + (i % 32) * 0.0008), 0.025 + i * 0.0006, Math.sin(t) * (0.2 + (i % 32) * 0.0008))); }
  const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 320, 0.018, 5), stdMat({ color: 0xc8502a, roughness: 0.8 })); rope.position.set(0.3, 0, 1.25); g.add(rope);
  // 折疊椅
  const chair = new THREE.Group();
  for (const [a, b] of [[[-0.22, 0, -0.2], [0.22, 0.42, 0.2]], [[0.22, 0, -0.2], [-0.22, 0.42, 0.2]], [[-0.22, 0, 0.2], [0.22, 0.42, -0.2]], [[0.22, 0, 0.2], [-0.22, 0.42, -0.2]]]) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const L = A.distanceTo(B);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, L, 5), dark); leg.position.copy(A).add(B).multiplyScalar(0.5); leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); chair.add(leg);
  }
  const seat = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.42, 4, 4), photoMat('canvas_tent', 0.5, 0.5, { color: 0x3a5a7a, side: THREE.DoubleSide })); seat.rotation.x = -Math.PI / 2; seat.position.y = 0.42; chair.add(seat);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.35), seat.material); back.position.set(0, 0.62, -0.22); back.rotation.x = -0.2; chair.add(back);
  chair.position.set(1.7, 0, 1.0); chair.rotation.y = -2.2; g.add(chair);
  // 頭盔＋頭燈
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 8, 0, TAU, 0, Math.PI / 2), stdMat({ color: 0xd8401a, roughness: 0.35 })); helm.position.set(-1.25, 0.03, 0.9); helm.rotation.y = 0.8; g.add(helm);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.015, 4, 20), helm.material); brim.rotation.x = Math.PI / 2; brim.position.copy(helm.position); g.add(brim);
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.04, 10), keep(new THREE.MeshBasicMaterial({ color: 0xfff6e0, toneMapped: false }))); hl.rotation.x = Math.PI / 2; hl.position.set(-1.25 + Math.sin(0.8) * 0.15, 0.12, 0.9 + Math.cos(0.8) * 0.15); hl.lookAt(hl.position.clone().add(new THREE.Vector3(Math.sin(0.8), 0, Math.cos(0.8)))); hl.rotateX(Math.PI / 2); g.add(hl);
  // 三腳架吊煤油燈
  const tri = new THREE.Group(); tri.position.set(1.0, 0, -1.3);
  for (let k = 0; k < 3; k++) { const a2 = k * TAU / 3; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.75, 5), photoMat('wood_crate', 0.2, 1, { color: 0x8a6a4a })); leg.position.set(Math.cos(a2) * 0.32, 0.82, Math.sin(a2) * 0.32); leg.rotation.set(Math.sin(a2) * 0.2, 0, -Math.cos(a2) * 0.2); tri.add(leg); }
  const lamp = new THREE.Group(); lamp.position.y = 1.05;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.08, 14), stdMat({ color: 0xa02a1a, metalness: 0.6, roughness: 0.4 })); base.position.y = -0.18; lamp.add(base);
  const glass = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.1, 6, 12), keep(new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffb060, emissiveIntensity: 2.2, transparent: true, opacity: 0.9 }))); glass.position.y = -0.06; lamp.add(glass);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.08, 14), base.material); cap.position.y = 0.07; lamp.add(cap);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.006, 4, 16, Math.PI), metal); handle.position.y = 0.1; lamp.add(handle);
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.5, 3), metal); wire.position.y = 0.42; lamp.add(wire);
  tri.add(lamp); g.add(tri);
  g.position.set(x, y, z); g.rotation.y = rot; g.updateMatrixWorld(true); ctx.root.add(g);
  const lp = new THREE.Vector3(); lamp.getWorldPosition(lp);
  const L1 = ctx.addLight(lp, 0xffaa58, 7, 9);
  const tp = new THREE.Vector3(-0.4, 0.9, -0.7).applyMatrix4(g.matrixWorld);
  const L2 = ctx.addLight(tp, 0xff9040, 1.6, 3);
  const ph = Math.random() * 6;
  ctx.animate((t) => {
    const f = 0.88 + Math.sin(t * 11 + ph) * 0.05 + Math.sin(t * 23.7) * 0.04;
    if (L1) L1.intensity = 7 * f; if (L2) L2.intensity = 1.6 * (0.9 + Math.sin(t * 7) * 0.08);
    glass.material.emissiveIntensity = 2.2 * f;
    lamp.rotation.z = Math.sin(t * 0.7) * 0.04;
    flame.scale.set(1, 0.85 + Math.sin(t * 30) * 0.15, 1);
  });
  ctx.addCollider(x, z, 1.6);
  // 互動：戴上探險者留下的頭燈（照亮眼前的洞穴）
  const hp = helm.getWorldPosition(new THREE.Vector3());
  const beam = new THREE.SpotLight(0xfff2dc, 0, 26, 0.42, 0.55, 1.3); beam.visible = false; ctx.root.add(beam); ctx.root.add(beam.target);
  let worn = false;
  ctx.addInteract({ fun: 'headlamp', x: hp.x, z: hp.z, r: 1.6, label: () => (worn ? '摘下頭燈放回去' : '戴上探險者的頭燈'), use: (game) => {
    worn = !worn; helm.visible = brim.visible = hl.visible = !worn; beam.visible = worn; beam.intensity = worn ? 60 : 0;
    if (worn) game.toast?.('戴上頭燈了，往洞穴深處照照看。');
  } });
  const fwd = new THREE.Vector3();
  ctx.animate(() => { if (!worn) return; const cam = ctx.world.camera; beam.position.copy(cam.position); cam.getWorldDirection(fwd); beam.target.position.copy(cam.position).addScaledVector(fwd, 8); });
}

// ---------- 紅樹林：高腳屋（木牆、鐵皮屋頂、窗光、晾網、小碼頭與舢舨） ----------
export function stiltHouse(ctx, { x, z, rot = 0 }) {
  const g = new THREE.Group();
  const postM = stdMat({ color: 0x4a3a2a, roughness: 1 });
  const ps = []; for (const px of [-2, 0, 2]) for (const pz of [-1.8, 0, 1.8, 3.4]) { const p = new THREE.CylinderGeometry(0.1, 0.12, 4, 6); p.translate(px, 0, pz); ps.push(p); }
  g.add(new THREE.Mesh(mergeGeometries(ps), postM));
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.15, 6.2), photoMat('planks', 1.6, 2, { color: 0x8a7058 })); deck.position.set(0, 1.9, 0.8); g.add(deck);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4, 2.2, 3.6), photoMat('planks', 1.2, 0.8, { color: 0x9a7a58 })); walls.position.set(0, 3.1, -0.1); walls.castShadow = true; g.add(walls);
  const tin = once('tin', () => cnv(128, 128, (gg, w, h) => { gg.fillStyle = '#6a6a64'; gg.fillRect(0, 0, w, h); for (let xx = 0; xx < w; xx += 8) { gg.fillStyle = 'rgba(255,255,255,.12)'; gg.fillRect(xx, 0, 3, h); } for (let i = 0; i < 40; i++) { gg.fillStyle = `rgba(130,60,20,${Math.random() * 0.5})`; gg.fillRect(Math.random() * w, Math.random() * h, 4 + Math.random() * 10, 10 + Math.random() * 30); } }));
  const roofM = stdMat({ map: tin, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
  const rg = new THREE.CylinderGeometry(0.01, 2.6, 4.6, 3, 1, true); rg.rotateX(Math.PI / 2); rg.rotateZ(Math.PI); rg.scale(1, 0.55, 1);
  const r = new THREE.Mesh(rg, roofM); r.position.set(0, 4.55, -0.1); r.castShadow = true; g.add(r);
  windows(ctx, g, [[-1, 3.2, 1.71, 0.8, 0.8, 0], [1, 3.2, 1.71, 0.8, 0.8, 0], [2.01, 3.2, -0.1, 0.9, 0.8, Math.PI / 2]], 0xffb060);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.7), stdMat({ color: 0x3a2a1a })); door.position.set(0, 2.85, 1.71); g.add(door);
  // 晾魚網
  const net = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2, 8, 4), stdMat({ map: weaveTex(), color: 0x6a8a7a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); net.position.set(-2.45, 2.7, 2.6); net.rotation.y = Math.PI / 2; g.add(net);
  g.position.set(x, ctx.waterLevel - 0.1, z); g.rotation.y = rot; ctx.root.add(g);
  brassLantern(ctx, g, 1.8, 3.1, 3.6, true);
  // 繫著的舢舨
  const boat = new THREE.Mesh(new THREE.BoxGeometry(1, 0.35, 3.4), photoMat('planks', 0.5, 1, { color: 0x6a5038 })); boat.position.set(x + 3.4, ctx.waterLevel, z + 2); boat.rotation.y = rot + 0.2; ctx.root.add(boat);
  ctx.animate((t) => { boat.position.y = ctx.world.waveAt(boat.position.x, boat.position.z, t) + 0.05; });
  ctx.addCollider(x, z, 3.5);
}

// ---------- 桂林：白牆黛瓦民居（翹角屋簷、窗光）、鸕鶿 ----------
export function chineseHouse(ctx, { x, z, rot = 0, w = 5, d = 4, h = 3.2, lit = true }) {
  const g = new THREE.Group();
  const y = ctx.heightAt(x, z);
  const wall = stdMat({ color: 0xe8e4da, roughness: 0.95 }, Quality.level === 'low' ? {} : { surface: { flat: 'concrete', steep: 'concrete', scale: 0.5, photo: 0.25 } });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall); body.position.y = h / 2; body.castShadow = true; g.add(body);
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.6, d + 0.1), stdMat({ color: 0x8a8a80, roughness: 1 }, Quality.level === 'low' ? {} : { surface: { flat: 'ancient_stone', steep: 'ancient_stone', scale: 1.2, photo: 0.8 } })); base.position.y = 0.3; g.add(base);
  const tile = stdMat({ map: (() => { const t = roofTileTex().clone(); t.repeat.set(2, 3); t.needsUpdate = true; return t; })(), roughness: 0.7 });
  const roofG = new THREE.CylinderGeometry(0.01, (d + 1.2) / 2, w + 1.2, 3, 1); roofG.rotateZ(Math.PI / 2); roofG.rotateX(Math.PI / 6);
  const p = roofG.attributes.position; for (let i = 0; i < p.count; i++) { const xx = p.getX(i); p.setY(i, p.getY(i) + Math.pow(Math.abs(xx) / ((w + 1.2) / 2), 4) * 0.5); }
  roofG.computeVertexNormals(); roofG.scale(1, 0.7, 1);
  const roof = new THREE.Mesh(roofG, tile); roof.position.y = h + 0.55; roof.castShadow = true; g.add(roof);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.18, 0.25), tile); ridge.position.y = h + 1.18; g.add(ridge);
  windows(ctx, g, [[-w * 0.25, h * 0.6, d / 2 + 0.01, 0.8, 0.9, 0], [w * 0.25, h * 0.6, d / 2 + 0.01, 0.8, 0.9, 0]], lit ? 0xffb868 : 0x000000);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.9), stdMat({ color: 0x4a2a1a })); door.position.set(0, 1.25, d / 2 + 0.01); g.add(door);
  const lan = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), keep(new THREE.MeshStandardMaterial({ color: 0xc8301a, emissive: 0xff4a20, emissiveIntensity: 1.4 }))); lan.scale.y = 0.85; lan.position.set(0.75, 2.4, d / 2 + 0.25); g.add(lan);
  g.position.set(x, y, z); g.rotation.y = rot; ctx.root.add(g);
  return g;
}
export function cormorant(parent, x, y, z, ry = 0) {
  const g = new THREE.Group();
  const m = stdMat({ color: 0x15161a, roughness: 0.6, metalness: 0.1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), m); body.scale.set(0.8, 1, 1.6); body.rotation.x = -0.7; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.3, 6), m); neck.position.set(0, 0.24, 0.1); neck.rotation.x = 0.3; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), m); head.position.set(0, 0.4, 0.16); g.add(head);
  const bill = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.12, 5), stdMat({ color: 0xc8a040 })); bill.rotation.x = Math.PI / 2; bill.position.set(0, 0.4, 0.26); g.add(bill);
  g.position.set(x, y + 0.15, z); g.rotation.y = ry; parent.add(g);
  return g;
}

// ================= 高山湖：野花、山屋、土撥鼠、羱羊、老鷹、石堆、經幡 =================
// 野花叢：三根細莖＋花頭（頂點色），隨風擺
function flowerGeo(head, stemCol = 0x4a6a2a, kind = 'cup') {
  const parts = [];
  const col = (g, c) => { const cc = new THREE.Color(c); const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [cc.r, cc.g, cc.b][i % 3]), 3)); return g; };
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1, r = 0.05 + i * 0.03, h = 0.22 + i * 0.07;
    const st = new THREE.CylinderGeometry(0.006, 0.008, h, 3); st.translate(Math.cos(a) * r, h / 2, Math.sin(a) * r); parts.push(col(nm(st), stemCol));
    const hd = kind === 'star' ? new THREE.CylinderGeometry(0.045, 0.02, 0.015, 6) : kind === 'spike' ? new THREE.ConeGeometry(0.025, 0.12, 5) : new THREE.ConeGeometry(0.03, 0.05, 6, 1, true);
    if (kind === 'cup') hd.rotateX(Math.PI);
    hd.translate(Math.cos(a) * r, h + 0.02, Math.sin(a) * r); parts.push(col(nm(hd), head));
    const lf = new THREE.PlaneGeometry(0.03, 0.09); lf.rotateZ(0.6); lf.rotateY(a); lf.translate(Math.cos(a) * r, 0.05, Math.sin(a) * r); parts.push(col(nm(lf), stemCol));
  }
  return mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }));
}
export function wildflowers(ctx, pts, scatter, head, kind = 'cup') {
  const m = once('flowerMat', () => keep(stdMat({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x111111 }, { foliage: true, bend: 0.6, sss: 0.6 })));
  scatter(ctx, flowerGeo(head, 0x4a6a2a, kind), m, pts, { shadow: false });
}

const shingleTex = () => once('shingle', () => cnv(256, 256, (g, w, h) => {
  g.fillStyle = '#3a3430'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -12 : 0; x < w; x += 24) { const v = 50 + Math.random() * 30; g.fillStyle = `rgb(${v},${v * 0.92 | 0},${v * 0.85 | 0})`; g.fillRect(x + 1, y + 1, 22, 14); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x, y + 14, 24, 2); }
}));
// 阿爾卑斯山屋：石砌底座、木造上層、深色木瓦屋頂、陽台花箱、綠色百葉窗、煙囪冒煙、柴堆
export function chalet(ctx, { x, z, rot = 0 }) {
  const g = new THREE.Group();
  const y = ctx.heightAt(x, z);
  const stone = stdMat({ color: 0x8a8680, roughness: 0.95 }, { surface: { flat: 'rock', steep: 'rock', scale: 1.2, photo: 0.7 } });
  // 一樓做成可以走進去的石砌屋（牆高 2.6 m），二樓以上整組往上抬 0.4 m
  const up = new THREE.Group(); up.position.y = 0.4; g.add(up);
  const wood = photoMat('planks', 2, 1.2, { color: 0x9a6a40 });
  const upper = new THREE.Mesh(new THREE.BoxGeometry(7, 2.6, 6), wood); upper.position.y = 3.3; upper.castShadow = true; up.add(upper);
  const gable = new THREE.CylinderGeometry(0.01, 4.6, 7.6, 3, 1); gable.rotateZ(Math.PI / 2); gable.rotateX(Math.PI / 6); gable.scale(1, 0.55, 1);
  const st = shingleTex().clone(); st.repeat.set(3, 3); st.needsUpdate = true;
  const roof = new THREE.Mesh(gable, stdMat({ map: st, roughness: 0.85 })); roof.position.y = 5.75; roof.castShadow = true; up.add(roof);
  const gwall = new THREE.CylinderGeometry(0.01, 3.4, 6.9, 3, 1); gwall.rotateZ(Math.PI / 2); gwall.rotateX(Math.PI / 6); gwall.scale(1, 0.55, 1);
  const gw = new THREE.Mesh(gwall, wood); gw.position.y = 5.5; up.add(gw);
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2, 0.7), stone); chim.position.set(2, 6.6, -1); up.add(chim);
  // 窗＋百葉
  const shut = stdMat({ color: 0x2a5a3a, roughness: 0.8 });
  const wl = [[-2, 3.3, 3.01, 0.9, 1.1, 0], [0.2, 3.3, 3.01, 0.9, 1.1, 0], [2.3, 3.3, 3.01, 0.9, 1.1, 0], [-2, 1.1, 3.01, 0.8, 0.8, 0], [3.51, 3.3, 0, 0.9, 1.1, Math.PI / 2], [-3.51, 3.3, 1, 0.9, 1.1, -Math.PI / 2]];
  windows(ctx, up, wl.filter((w) => w[1] > 2), 0xffc078); windows(ctx, g, wl.filter((w) => w[1] <= 2), 0xffc078);
  for (const [wx, wy, wz, ww, wh, ry] of wl) for (const s of [-1, 1]) { const sh = new THREE.Mesh(new THREE.BoxGeometry(ww * 0.5, wh, 0.05), shut); const off = new THREE.Vector3(s * ww * 0.78, 0, 0.03).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); sh.position.set(wx + off.x, wy, wz + off.z); sh.rotation.y = ry; (wy > 2 ? up : g).add(sh); }
  // 陽台＋花箱（紅天竺葵）
  const bal = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.15, 1.4), wood); bal.position.set(0, 2.25, 3.7); up.add(bal);
  for (let k = 0; k < 15; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.05), wood); p.position.set(-3.6 + k * 0.51, 2.75, 4.38); up.add(p); }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.1, 0.1), wood); rail.position.set(0, 3.2, 4.38); up.add(rail);
  const boxM = stdMat({ color: 0x6a4a2a }), flM = stdMat({ color: 0xd0202a, roughness: 0.7, emissive: 0x200000 }), lfM = stdMat({ color: 0x3a6a2a, roughness: 0.8 });
  for (const bx of [-2, 0.2, 2.3]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 0.3), boxM); b.position.set(bx, 3.35, 4.5); up.add(b);
    const fl = []; const lv = [];
    for (let k = 0; k < 14; k++) { const s = new THREE.IcosahedronGeometry(0.07, 0); s.translate(bx - 0.5 + Math.random(), 3.55 + Math.random() * 0.12, 4.45 + Math.random() * 0.15); fl.push(s); const l = new THREE.IcosahedronGeometry(0.09, 0); l.translate(bx - 0.5 + Math.random(), 3.45 + Math.random() * 0.1, 4.5 + Math.random() * 0.15); lv.push(l); }
    up.add(new THREE.Mesh(mergeGeometries(fl), flM)); up.add(new THREE.Mesh(mergeGeometries(lv), lfM));
  }
  // 柴堆
  const logs = []; for (let r = 0; r < 4; r++) for (let k = 0; k < 7 - r; k++) { const c = new THREE.CylinderGeometry(0.12, 0.12, 0.9, 7); c.rotateX(Math.PI / 2); c.translate(-3.2 + k * 0.25 + r * 0.12, 0.13 + r * 0.22, -2.2); logs.push(c); }
  const lm = new THREE.Mesh(mergeGeometries(logs), stdMat({ color: 0xa07850, roughness: 1 })); lm.position.x = -0.5; lm.rotation.y = Math.PI / 2; lm.position.set(-4, 0, 0.5); g.add(lm);
  g.position.set(x, y - 0.2, z); g.rotation.y = rot; ctx.root.add(g);
  // 煙囪的煙
  const smokeM = new THREE.SpriteMaterial({ map: once('puff', () => cnv(64, 64, (gg) => { const gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64); })), color: 0xc8ccd0, depthWrite: false, transparent: true });
  const puffs = []; const cw = new THREE.Vector3(2, 8.1, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).add(new THREE.Vector3(x, y - 0.2, z));
  for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(smokeM.clone()); ctx.root.add(s); puffs.push({ s, t: i / 9 * 6 }); }
  ctx.animate((t) => { for (const p of puffs) { const k = ((t * 0.25 + p.t) % 6) / 6; p.s.position.set(cw.x + k * 3 + Math.sin(t + p.t) * 0.3, cw.y + k * 6, cw.z + k * 1.5); p.s.scale.setScalar(0.6 + k * 3); p.s.material.opacity = Math.sin(k * Math.PI) * 0.35; } });
  chaletInterior(ctx, g, stone);
  return g;
}

// 山屋一樓室內：石牆（門洞）、木地板、壁爐（可以生火）、木桌與地圖、雙層床、魚拓、地毯、門可以開關
function chaletInterior(ctx, g, stone) {
  g.updateMatrixWorld(true);
  const W2 = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(g.matrixWorld);
  const gy = g.position.y;
  // 地板高度：取屋內地形最高點（避免地形穿出地板）
  let top = -1e9; for (let ix = -3; ix <= 3; ix++) for (let iz = -2.6; iz <= 2.6; iz += 1.3) { const p = W2(ix, 0, iz); top = Math.max(top, ctx.heightAt(p.x, p.z)); }
  const fl = Math.max(0.2, top - gy + 0.04);
  const H = 2.6 - fl + -0.2 + 0.0; // 地板到二樓底的淨高
  const WALL_B = -0.4, WALL_T = 2.4, wh = WALL_T - WALL_B, wy = (WALL_T + WALL_B) / 2, T = 0.3;
  const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  // 外牆（前牆門洞 x 1.3~2.3，高 2.0）
  add(new THREE.BoxGeometry(4.8, wh, T), stone, -1.1, wy, 3 - T / 2);
  add(new THREE.BoxGeometry(1.2, wh, T), stone, 2.9, wy, 3 - T / 2);
  add(new THREE.BoxGeometry(1.0, WALL_T - (fl + 2.0), T), stone, 1.8, (WALL_T + fl + 2.0) / 2, 3 - T / 2);
  add(new THREE.BoxGeometry(7, wh, T), stone, 0, wy, -3 + T / 2);
  add(new THREE.BoxGeometry(T, wh, 6), stone, -3.5 + T / 2, wy, 0);
  add(new THREE.BoxGeometry(T, wh, 6), stone, 3.5 - T / 2, wy, 0);
  // 室內：木牆板、地板、天花板
  const plank = photoMat('log_wall', 2.2, 1, { color: 0xc89a70 });
  const inner = (w, h, px, pz, ry) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), plank); o.position.set(px, fl + h / 2, pz); o.rotation.y = ry; o.receiveShadow = true; g.add(o); };
  const ih = WALL_T - fl;
  inner(6.4, ih, 0, -3 + T + 0.01, 0); inner(5.4, ih, -3.5 + T + 0.01, 0, Math.PI / 2); inner(5.4, ih, 3.5 - T - 0.01, 0, -Math.PI / 2);
  inner(4.5, ih, -1.25, 3 - T - 0.01, Math.PI); inner(0.9, ih, 2.95, 3 - T - 0.01, Math.PI);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.4), photoMat('teak_floor', 3, 2.5, { color: 0xa07850, roughness: 0.6 })); floor.rotation.x = -Math.PI / 2; floor.position.y = fl; floor.receiveShadow = true; g.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.4), photoMat('planks', 2, 2, { color: 0x8a6040 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = WALL_T - 0.01; g.add(ceil);
  for (let k = -2; k <= 2; k++) { const beam = add(new THREE.BoxGeometry(6.4, 0.16, 0.18), photoMat('planks', 2, 0.1, { color: 0x5a3a22 }), 0, WALL_T - 0.1, k * 1.2); beam.castShadow = false; }
  // 門（鉸鏈在左，開關）
  const doorPivot = new THREE.Group(); doorPivot.position.set(1.3, fl, 3 - T / 2); g.add(doorPivot);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 0.07), photoMat('planks', 0.4, 0.7, { color: 0x5a3a20 })); door.position.set(0.5, 1.0, 0); door.castShadow = true; doorPivot.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), stdMat({ color: 0x2a2a2a, metalness: 0.8, roughness: 0.4 })); knob.position.set(0.85, 1.0, 0.07); doorPivot.add(knob);
  // 門口石階
  const outH = (() => { const p = W2(1.8, 0, 3.7); return ctx.heightAt(p.x, p.z) - gy; })();
  if (fl - outH > 0.2) { const stp = add(new THREE.BoxGeometry(1.4, Math.max(0.1, (fl + outH) / 2 - outH + 0.1), 0.7), stone, 1.8, (outH + (fl + outH) / 2) / 2, 3.45); stp.receiveShadow = true; const sp = W2(1.8, 0, 3.45); ctx.addPlatform({ x: sp.x, z: sp.z, y: gy + (fl + outH) / 2, w: 1.4, d: 0.7, rot: g.rotation.y }); }
  // 地板平台（只有屋內）
  const c = W2(0, 0, 0); ctx.addPlatform({ x: c.x, z: c.z, y: gy + fl, w: 6.4, d: 5.4, rot: g.rotation.y });
  // 壁爐（右牆，正好在煙囪下方）
  const fpM = stdMat({ color: 0x9a948a, roughness: 1 }, { surface: { flat: 'ancient_stone', steep: 'ancient_stone', scale: 2.2, photo: 0.9 } });
  add(new THREE.BoxGeometry(0.7, 1.3, 1.8), fpM, 3.0, fl + 0.65, -1);
  add(new THREE.BoxGeometry(0.5, ih - 1.3, 1.1), fpM, 3.1, fl + 1.3 + (ih - 1.3) / 2, -1);
  add(new THREE.BoxGeometry(0.9, 0.12, 2.0), photoMat('planks', 0.5, 0.2, { color: 0x6a4428 }), 2.95, fl + 1.36, -1);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.75), stdMat({ color: 0x0a0806, roughness: 1 })); hole.position.set(2.64, fl + 0.45, -1); hole.rotation.y = -Math.PI / 2; g.add(hole);
  const logs = []; for (let k = 0; k < 3; k++) { const l = new THREE.CylinderGeometry(0.06, 0.07, 0.7, 7); l.rotateX(Math.PI / 2); l.rotateY(k * 0.5 - 0.5); l.translate(2.85, fl + 0.12 + (k === 2 ? 0.1 : 0), -1 + (k - 1) * 0.12); logs.push(l); }
  g.add(new THREE.Mesh(mergeGeometries(logs), stdMat({ color: 0x4a3020, roughness: 1 })));
  const flames = [];
  for (let k = 0; k < 3; k++) { const fsp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTexF(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); fsp.center.set(0.5, 0.05); fsp.position.set(2.8, fl + 0.18, -1.2 + k * 0.2); g.add(fsp); flames.push(fsp); }
  // 壁爐上的魚拓（北極紅點鮭）
  const trophy = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.42), keep(new THREE.MeshStandardMaterial({ map: new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}fish/icon/char.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; }), transparent: true, alphaTest: 0.3, roughness: 0.5 })));
  trophy.position.set(3.32 - T, fl + 1.85, -1); trophy.rotation.y = -Math.PI / 2; g.add(trophy);
  add(new THREE.BoxGeometry(0.04, 0.55, 1.15), photoMat('planks', 0.3, 0.3, { color: 0x4a2a18 }), 3.33 - T, fl + 1.85, -1);
  // 木桌、地圖、兩張凳子、桌上的防風燈
  const wood = photoMat('planks', 0.6, 0.4, { color: 0x8a5a34 });
  add(new THREE.BoxGeometry(1.4, 0.07, 0.85), wood, -0.4, fl + 0.76, -1.8);
  for (const [lx, lz] of [[-1.0, -2.1], [0.2, -2.1], [-1.0, -1.5], [0.2, -1.5]]) add(new THREE.BoxGeometry(0.07, 0.74, 0.07), wood, lx, fl + 0.37, lz);
  const map = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.42), keep(new THREE.MeshStandardMaterial({ map: decorTex('art_seascape'), roughness: 0.9 }))); map.rotation.x = -Math.PI / 2; map.rotation.z = 0.2; map.position.set(-0.6, fl + 0.8, -1.8); g.add(map);
  for (const sx of [-0.9, 0.2]) { add(new THREE.CylinderGeometry(0.2, 0.18, 0.05, 12), wood, sx, fl + 0.46, -1.05); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; add(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 5), wood, sx + Math.cos(a) * 0.13, fl + 0.22, -1.05 + Math.sin(a) * 0.13); } }
  brassLantern(ctx, g, 0.05, fl + 0.97, -1.95, true);
  // 雙層床（左牆）
  const linen = photoMat('linen', 1, 1, { color: 0xf0e8d8 }), blanket = stdMat({ map: fabricTex2('#8a2a2a', '#3a2a22'), roughness: 1 });
  for (const by of [0.35, 1.45]) { add(new THREE.BoxGeometry(0.95, 0.12, 2.0), wood, -2.75, fl + by, 0.9); add(new THREE.BoxGeometry(0.85, 0.14, 1.9), linen, -2.75, fl + by + 0.12, 0.9); add(new THREE.BoxGeometry(0.87, 0.05, 1.1), blanket, -2.75, fl + by + 0.21, 1.25); }
  for (const [lx, lz] of [[-3.2, -0.1], [-2.3, -0.1], [-3.2, 1.9], [-2.3, 1.9]]) add(new THREE.BoxGeometry(0.08, 1.8, 0.08), wood, lx, fl + 0.9, lz);
  // 地毯
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), stdMat({ map: weaveTex(), color: 0xa84a3a, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(1.2, fl + 0.01, 0.6); g.add(rug);
  // 室內燈（壁爐火光）
  const fireL = ctx.addLight(W2(2.4, fl + 0.6, -1), 0xff8a3a, 3.5, 7);
  // 碰撞：沿牆一排小圓（門洞空著），床、桌、壁爐
  const pts = [];
  for (let t = -3.5; t <= 3.51; t += 0.35) { pts.push([t, -3]); if (t < 1.25 || t > 2.35) pts.push([t, 3]); }
  for (let t = -3; t <= 3.01; t += 0.35) { pts.push([-3.5, t]); pts.push([3.5, t]); }
  for (const [lx, lz] of pts) { const p = W2(lx, 0, lz); ctx.addCollider(p.x, p.z, 0.18); }
  for (const [lx, lz, r] of [[-2.75, 0.4, 0.5], [-2.75, 1.4, 0.5], [-0.4, -1.8, 0.55], [3.0, -1, 0.5], [3.0, -1.6, 0.4], [3.0, -0.4, 0.4]]) { const p = W2(lx, 0, lz); ctx.addCollider(p.x, p.z, r); }
  const wpile = W2(-4, 0, 0.5); ctx.addCollider(wpile.x, wpile.z, 0.8);
  const dp = W2(1.8, 0, 3 - T / 2); const doorCol = { x: dp.x, z: dp.z, r: 0.5, parent: null }; ctx.world.colliders.push(doorCol);
  // 互動
  const st = { door: false, doorT: 0, fire: false, fireT: 0 };
  const di = W2(1.8, 0, 3.4);
  ctx.addInteract({ fun: 'chalet', x: di.x, z: di.z, r: 1.6, label: () => (st.door ? '關門' : '推開山屋的門'), use: (game) => { st.door = !st.door; doorCol.r = st.door ? 0 : 0.5; if (st.door) game.toast?.('木門吱呀一聲打開，屋裡有柴火和松木的味道。'); } });
  const fi = W2(2.1, 0, -1);
  ctx.addInteract({ fun: 'fireplace', x: fi.x, z: fi.z, r: 1.4, label: () => (st.fire ? '把壁爐的火撥小' : '在壁爐生火'), use: (game) => {
    st.fire = !st.fire; AudioEngine.crackle?.();
    if (st.fire) { game.toast?.('柴火劈啪作響，整間屋子暖了起來。'); Reward.buff(game, 'treat_fire', 'chalet_fire'); }
  } });
  ctx.animate((t) => {
    st.doorT += ((st.door ? 1 : 0) - st.doorT) * 0.12; doorPivot.rotation.y = st.doorT * 1.6;
    st.fireT += ((st.fire ? 1 : 0.18) - st.fireT) * 0.05;
    flames.forEach((f, i) => { const k = (0.85 + Math.sin(t * 11 + i * 2) * 0.12 + Math.sin(t * 23 + i) * 0.06) * st.fireT; f.scale.set(0.35 * k + 0.01, 0.6 * k + 0.01, 1); });
    if (fireL) fireL.intensity = 9 * st.fireT * (0.85 + Math.sin(t * 9) * 0.1);
  });
}

// 土撥鼠：趴著吃草，偶爾站起來張望
export function marmot(ctx, { x, z, rot = 0 }) {
  const g = new THREE.Group();
  const fur = stdMat({ color: 0x8a6a48, roughness: 1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), fur); body.scale.set(0.9, 1.4, 0.9); body.position.y = 0.2; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), fur); head.scale.set(1, 0.9, 1.15); head.position.set(0, 0.42, 0.04); g.add(head);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), stdMat({ color: 0x2a1a12 })); nose.position.set(0, 0.41, 0.14); g.add(nose);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.18, 6), stdMat({ color: 0x4a3626 })); tail.position.set(0, 0.06, -0.15); tail.rotation.x = 1.2; g.add(tail);
  g.position.set(x, ctx.heightAt(x, z), z); g.rotation.y = rot; ctx.root.add(g);
  const ph = Math.random() * 10;
  ctx.animate((t) => {
    const c = (t + ph) % 9; const up = c < 3 ? Math.min(1, c * 2, (3 - c) * 2) : 0;
    g.rotation.x = (1 - up) * 1.1; g.position.y = ctx.heightAt(x, z) - (1 - up) * 0.08;
    head.rotation.y = up ? Math.sin(t * 2) * 0.6 : 0;
  });
}

// 羱羊：站在遠處岩石上（大彎角）
export function ibex(ctx, { x, z, rot = 0, y = null }) {
  const g = new THREE.Group();
  const fur = stdMat({ color: 0x7a6a58, roughness: 1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), fur); body.scale.set(0.75, 0.8, 1.5); body.position.y = 0.95; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.5, 8), fur); neck.position.set(0, 1.25, 0.5); neck.rotation.x = 0.6; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), fur); head.scale.set(0.8, 0.9, 1.5); head.position.set(0, 1.5, 0.68); g.add(head);
  const hornM = stdMat({ color: 0x4a4038, roughness: 0.8 });
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 14, Math.PI * 1.1), hornM); h.position.set(s * 0.07, 1.6, 0.42); h.rotation.set(0, Math.PI / 2, -0.4); g.add(h); }
  for (const [lx, lz] of [[-0.15, 0.4], [0.15, 0.4], [-0.15, -0.4], [0.15, -0.4]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.75, 6), fur); l.position.set(lx, 0.38, lz); g.add(l); }
  g.position.set(x, y ?? ctx.heightAt(x, z), z); g.rotation.y = rot; g.scale.setScalar(1.3); ctx.root.add(g);
  const ph = Math.random() * 5;
  ctx.animate((t) => { head.rotation.x = Math.sin(t * 0.4 + ph) > 0.6 ? 0.6 : 0; neck.rotation.x = head.rotation.x ? 0.9 : 0.6; });
}

// 老鷹：大圈盤旋滑翔，偶爾拍翅
export function eagle(ctx, { x, z, y = 60, r = 70 }) {
  const m = stdMat({ color: 0x3a2a1e, roughness: 0.9, side: THREE.DoubleSide });
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.7, 4, 8), m); body.rotation.x = Math.PI / 2; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), stdMat({ color: 0xe8e4d8 })); head.position.z = 0.55; g.add(head);
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, 0, 0, -0.25, 1.9, 0.1, -0.15, 0, 0, 0.25, 1.9, 0.1, -0.15, 1.7, 0.1, 0.25], 3)); wing.computeVertexNormals();
  const L = new THREE.Mesh(wing, m), R = new THREE.Mesh(wing, m); R.scale.x = -1; g.add(L, R);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.5, 4), m); tail.rotation.x = -Math.PI / 2; tail.position.z = -0.6; tail.scale.y = 0.3; g.add(tail);
  g.scale.setScalar(1.6); ctx.root.add(g);
  ctx.animate((t) => {
    const a = t * 0.06;
    g.position.set(x + Math.cos(a) * r, y + Math.sin(t * 0.2) * 4, z + Math.sin(a) * r);
    g.rotation.set(0, -a, 0); g.rotateZ(0.25);
    const f = (t % 14) < 1.5 ? Math.sin(t * 9) * 0.5 : 0.06;
    L.rotation.z = f; R.rotation.z = -f;
  });
}

// 疊石堆
export function cairn(ctx, { x, z, n = 6, interact = false }) {
  const m = stdMat({ color: 0x9a9690, roughness: 0.9 }, { surface: { flat: 'rock', steep: 'rock', scale: 3, photo: 0.6 } });
  let y = ctx.heightAt(x, z);
  for (let i = 0; i < n; i++) { const s = 0.32 - i * 0.04; const st = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), m); st.scale.set(1, 0.45, 0.85); y += s * 0.45; st.position.set(x + (Math.random() - 0.5) * 0.05, y, z); st.rotation.y = Math.random() * 3; y += s * 0.4; st.castShadow = true; ctx.root.add(st); }
  // 互動：撿一顆扁石頭疊上去（最多疊 4 顆，會留在上面）
  if (interact) {
    let top = y, added = 0;
    const lines = ['你小心地把石頭疊上去，祈求一路平安。', '又高了一點，風吹過也沒倒。', '石堆越疊越高，路過的登山客會知道這裡有人來過。', '已經很高了，再疊就要倒囉！'];
    ctx.addInteract({ fun: 'cairn', x, z, r: 1.8, label: () => (added < 4 ? '撿一顆石頭疊上去' : '石堆已經夠高了'), use: (game) => {
      if (added >= 4) return;
      const s = 0.13 - added * 0.015; const st = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), m); st.scale.set(1, 0.45, 0.85); top += s * 0.9; st.position.set(x + (Math.random() - 0.5) * 0.04, top + 0.6, z); st.rotation.y = Math.random() * 6; st.castShadow = true; ctx.root.add(st);
      const target = top; let k = 0; ctx.animate(() => { if (k > 1) return; k += 1 / 25; st.position.y = target + (1 - Math.min(1, k)) * 0.6; });
      game.toast?.(lines[added]); added++; AudioEngine.plop?.();
    } });
  }
}

// 經幡：兩根竿子之間一串五色旗，隨風飄
export function prayerFlags(ctx, a, b, { h1 = 2.6, h2 = 3.4, n = 16 } = {}) {
  const pole = stdMat({ color: 0x5a4a3a });
  const ya = ctx.heightAt(a.x, a.z) + h1, yb = ctx.heightAt(b.x, b.z) + h2;
  for (const [p, yy] of [[a, ya], [b, yb]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, yy - ctx.heightAt(p.x, p.z) + 0.2, 6), pole); c.position.set(p.x, (yy + ctx.heightAt(p.x, p.z)) / 2, p.z); ctx.root.add(c); }
  const cols = [0x2a5ad8, 0xf4f4f0, 0xd82a2a, 0x2aa04a, 0xe8c82a];
  const flags = [];
  const pts = []; for (let i = 0; i <= 20; i++) { const k = i / 20; pts.push(new THREE.Vector3(a.x + (b.x - a.x) * k, ya + (yb - ya) * k - Math.sin(k * Math.PI) * 0.8, a.z + (b.z - a.z) * k)); }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3a3028 })); ctx.root.add(line);
  const ang = Math.atan2(b.x - a.x, b.z - a.z);
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const geo = new THREE.PlaneGeometry(0.3, 0.38); geo.translate(0, -0.19, 0);
    const f = new THREE.Mesh(geo, stdMat({ color: cols[i % 5], roughness: 0.9, side: THREE.DoubleSide }, { foliage: true, bend: 0.4 }));
    f.position.set(a.x + (b.x - a.x) * k, ya + (yb - ya) * k - Math.sin(k * Math.PI) * 0.8, a.z + (b.z - a.z) * k); f.rotation.y = ang + Math.PI / 2;
    ctx.root.add(f); flags.push(f);
  }
  ctx.animate((t) => { flags.forEach((f, i) => { f.rotation.x = 0.25 + Math.sin(t * 3.2 + i * 0.7) * 0.25; }); });
}

// 找陡坡放瀑布：從中心沿角度 a 往外找「12 m 內爬升超過 minRise」的地方
export function findCliff(ctx, cx, cz, a, r0 = 60, r1 = 160, minRise = 10) {
  for (let r = r0; r < r1; r += 2) {
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, h0 = ctx.heightAt(x, z);
    const x2 = cx + Math.cos(a) * (r + 12), z2 = cz + Math.sin(a) * (r + 12), h1 = ctx.heightAt(x2, z2);
    if (h1 - h0 > minRise && h0 > ctx.waterLevel - 1) return { x, z, y: h0, top: h1, x2, z2 };
  }
  return null;
}

// 溪流：沿地形的水帶，泡沫條紋往下游流
let _streamMat = null;
function streamMat() {
  return (_streamMat ||= keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ float v = vUv.y * 6.0 - uTime * 1.4; float f = n(vec2(vUv.x * 9.0, v * 2.0)) * 0.6 + n(vec2(vUv.x * 20.0, v * 5.0)) * 0.4;
        float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        vec3 c = mix(vec3(0.35, 0.55, 0.6), vec3(0.95, 0.98, 1.0), smoothstep(0.55, 0.8, f));
        gl_FragColor = vec4(c, (0.55 + f * 0.35) * edge); }`,
  })));
}
export function stream(ctx, pts, w = 3) {
  const pos = [], uv = [], idx = [];
  let acc = 0;
  pts.forEach(([px, pz], i) => {
    const [nx, nz] = pts[Math.min(i + 1, pts.length - 1)], [qx, qz] = pts[Math.max(i - 1, 0)];
    let dx = nx - qx, dz = nz - qz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (i) acc += Math.hypot(px - pts[i - 1][0], pz - pts[i - 1][1]);
    for (const s of [0, 1]) { const ex = px - dz * w * (s - 0.5), ez = pz + dx * w * (s - 0.5); pos.push(ex, Math.max(ctx.heightAt(ex, ez), ctx.heightAt(px, pz)) + 0.12, ez); uv.push(s, acc / 20); }
    if (i) { const a = i * 2; idx.push(a - 2, a, a - 1, a - 1, a, a + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, streamMat()); m.renderOrder = 5; ctx.root.add(m);
  ctx.animate((t) => { _streamMat.uniforms.uTime.value = t; });
  return m;
}

// ================= 海島：海龜、魟魚、海星貝殼、邊架艇、遠方帆船、礁緣浪花 =================
const shellTex = () => once('turtleShell', () => cnv(128, 128, (g, w, h) => {
  g.fillStyle = '#4a3a1e'; g.fillRect(0, 0, w, h);
  const s = 22;
  for (let y = 0; y < h + s; y += s * 0.86) for (let x = ((y / (s * 0.86)) | 0) % 2 ? s / 2 : 0; x < w + s; x += s) {
    g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + Math.PI / 6; g.lineTo(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5); } g.closePath();
    const gr = g.createRadialGradient(x, y, 0, x, y, s * 0.5); gr.addColorStop(0, '#a8823a'); gr.addColorStop(1, '#5a4220'); g.fillStyle = gr; g.fill();
    g.strokeStyle = '#2a1e10'; g.lineWidth = 2; g.stroke();
  }
}));
export function seaTurtle(ctx, { x, z, y = -1.1, r = 6, speed = 0.08 }) {
  const g = new THREE.Group();
  const skin = stdMat({ color: 0x6a7a5a, roughness: 0.8 });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10, 0, TAU, 0, Math.PI / 2), stdMat({ map: shellTex(), roughness: 0.6 })); shell.scale.set(0.8, 0.45, 1); g.add(shell);
  const belly = new THREE.Mesh(new THREE.CircleGeometry(0.44, 16), stdMat({ color: 0xc8b890 })); belly.rotation.x = Math.PI / 2; belly.scale.set(0.8, 1, 1); g.add(belly);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), skin); head.scale.set(0.9, 0.8, 1.3); head.position.set(0, 0.02, 0.52); g.add(head);
  const fl = [];
  for (const [sx, sz, len] of [[1, 0.22, 0.55], [-1, 0.22, 0.55], [1, -0.3, 0.25], [-1, -0.3, 0.25]]) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), skin); f.scale.set(len, 0.05, 0.16); f.position.set(sx * (0.3 + len * 0.4), 0, sz); const p = new THREE.Group(); p.add(f); g.add(p); fl.push({ p, sx, front: sz > 0 });
  }
  ctx.root.add(g);
  const ph = Math.random() * TAU;
  ctx.animate((t) => {
    const a = t * speed + ph;
    g.position.set(x + Math.cos(a) * r, y + Math.sin(t * 0.5 + ph) * 0.2, z + Math.sin(a) * r * 0.7);
    g.rotation.y = -a; g.rotation.z = Math.sin(t * 0.9) * 0.08;
    for (const f of fl) f.p.rotation.z = f.sx * Math.sin(t * (f.front ? 1.8 : 1.8) + (f.front ? 0 : 1)) * (f.front ? 0.5 : 0.25);
  });
}
export function stingray(ctx, { x, z, y = -1.3, r = 8 }) {
  const geo = new THREE.CircleGeometry(0.7, 24); geo.rotateX(-Math.PI / 2); geo.scale(1.3, 1, 1);
  const p = geo.attributes.position;
  const m = new THREE.Mesh(geo, stdMat({ color: 0x5a6a6a, roughness: 0.7, side: THREE.DoubleSide }));
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.03, 1.2, 4), m.material); tail.rotation.x = Math.PI / 2; tail.position.z = -1.2;
  const g = new THREE.Group(); g.add(m, tail); ctx.root.add(g);
  const base = Float32Array.from(p.array), ph = Math.random() * 6;
  ctx.animate((t) => {
    for (let i = 0; i < p.count; i++) { const xx = base[i * 3], zz = base[i * 3 + 2]; p.setY(i, Math.sin(t * 2.4 - zz * 2.5 + ph) * Math.abs(xx) * 0.22); }
    p.needsUpdate = true;
    const a = -t * 0.06 + ph; g.position.set(x + Math.cos(a) * r, y, z + Math.sin(a) * r); g.rotation.y = -a + Math.PI;
  });
}
export function beachBits(ctx, pts) {
  const star = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, rr = k % 2 ? 0.05 : 0.13; star[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
  const sg = new THREE.ExtrudeGeometry(star, { depth: 0.025, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }); sg.rotateX(-Math.PI / 2);
  const shell = new THREE.SphereGeometry(0.07, 10, 6, 0, TAU, 0, Math.PI / 2); shell.scale(1, 0.6, 1.3);
  const cols = [0xe86a3a, 0xf0a040, 0xc84a6a];
  const key = 'beach_' + (ctx.map?.id ?? ''), total = pts.length;
  const coll = (Save.data.collect ||= {});
  const taken = new Set(coll[key] || []);
  const got = { n: taken.size };
  pts.forEach((p, i) => {
    const m = new THREE.Mesh(i % 3 === 2 ? shell : sg, stdMat({ color: i % 3 === 2 ? 0xf4e8d8 : cols[i % 3], roughness: 0.7 }));
    m.position.set(p.x, ctx.heightAt(p.x, p.z) + 0.01, p.z); m.rotation.y = Math.random() * TAU; m.scale.setScalar(0.8 + Math.random() * 0.6); ctx.root.add(m);
    if (taken.has(i)) m.visible = false;
    // 互動：撿起海星／貝殼（存檔，下次來還記得）
    const it = ctx.addInteract({ x: p.x, z: p.z, r: 1.0, label: i % 3 === 2 ? '撿起貝殼' : '撿起海星', when: () => m.visible, use: (game) => {
      m.visible = false; got.n++; taken.add(i); coll[key] = [...taken]; Save.save(); Reward.coins(game, 5);
      if (got.n >= total && Reward.title(game, '海灘拾貝人')) { Reward.coins(game, 500); setTimeout(() => game.toast?.('撿齊了！+500 金幣，獲得稱號「海灘拾貝人」', 'gold'), 1500); }
      game.toast?.(got.n >= total ? `海灘上的 ${total} 個寶貝全部撿齊了！` : `撿到了！+5 金幣（${got.n} / ${total}）`);
    } });
  });
}
// 邊架艇（獨木舟＋浮桿）
export function outrigger(ctx, { x, z, rot = 0 }) {
  const g = new THREE.Group();
  const hullG = new THREE.SphereGeometry(1, 18, 8, 0, TAU, Math.PI / 2, Math.PI / 2); hullG.scale(0.34, 0.42, 2.5);
  const hull = new THREE.Mesh(hullG, photoMat('planks', 0.5, 2, { color: 0x8a5a3a, side: THREE.DoubleSide })); hull.position.y = 0.42; g.add(hull);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(1, 18), stdMat({ color: 0x3a2618 })); inner.rotation.x = -Math.PI / 2; inner.scale.set(0.3, 2.4, 1); inner.position.y = 0.4; g.add(inner);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 4, 32), stdMat({ color: 0xd83a2a })); stripe.rotation.x = Math.PI / 2; stripe.scale.set(0.34, 2.5, 1); stripe.position.y = 0.4; g.add(stripe);
  const ama = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 8), stdMat({ color: 0xc8b088 })); ama.rotation.x = Math.PI / 2; ama.position.set(1.6, 0.12, 0); g.add(ama);
  for (const zz of [-0.8, 0.8]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 6), stdMat({ color: 0xa08868 })); b.rotation.z = Math.PI / 2 - 0.12; b.position.set(0.8, 0.42, zz); g.add(b); }
  const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 1.6), photoMat('planks', 0.2, 0.5, { color: 0xb08860 })); paddle.position.set(-0.1, 0.5, 0.4); paddle.rotation.y = 0.3; g.add(paddle);
  g.position.set(x, ctx.heightAt(x, z), z); g.rotation.set(0, rot, 0.05); g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
  ctx.addCollider(x, z, 1.2);
}
// 遠方帆船：沿水平線慢慢移動
export function sailboat(ctx, { x, z, dir = 1, speed = 0.6 }) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 7), stdMat({ color: 0xf4f4f0, roughness: 0.4 })); hull.position.y = 0.3; g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 10, 6), stdMat({ color: 0xc8c8c8 })); mast.position.y = 5.5; g.add(mast);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0.1, 0, 10, 0.1, 0, 1, -3.6, 0, 1, 0.3, 0, 8.5, 0.3, 0, 1, 2.8], 3)); sg.computeVertexNormals();
  const sail = new THREE.Mesh(sg, stdMat({ color: 0xfaf8f0, roughness: 0.8, side: THREE.DoubleSide })); g.add(sail);
  ctx.root.add(g);
  ctx.animate((t) => { const xx = ((x + t * speed * dir + 400) % 800) - 400; g.position.set(xx, ctx.world.waveAt(xx, z, t) * 0.5, z); g.rotation.set(Math.sin(t * 0.7) * 0.05, dir > 0 ? Math.PI / 2 : -Math.PI / 2, Math.sin(t * 0.9) * 0.08); });
}
// 礁緣碎浪：一圈白色浪花帶，持續翻湧
export function reefSurf(ctx, { r = 58, w = 3, cx = 0, cz = 0 }) {
  const geo = new THREE.RingGeometry(r - w / 2, r + w / 2, 160, 1); geo.rotateX(-Math.PI / 2);
  const mat = keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec3 vP; varying vec2 vUv; void main(){ vP = position; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec3 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ float a = atan(vP.z, vP.x); float rr = length(vP.xz);
        float k = (rr - ${(r - w / 2).toFixed(1)}) / ${w.toFixed(1)};
        float wave = sin(a * 60.0 - uTime * 1.3) * 0.5 + 0.5;
        float f = n(vec2(a * 90.0, k * 4.0 - uTime * 0.8)) * 0.7 + n(vec2(a * 240.0, k * 9.0 + uTime)) * 0.3;
        float band = smoothstep(0.0, 0.35, k) * smoothstep(1.0, 0.55, k);
        float alpha = band * smoothstep(0.35, 0.7, f * (0.6 + wave * 0.6)) * 0.85;
        gl_FragColor = vec4(vec3(0.97, 0.99, 1.0), alpha); }`,
  }));
  const m = new THREE.Mesh(geo, mat); m.position.set(cx, ctx.waterLevel + 0.08, cz); m.renderOrder = 6; ctx.root.add(m);
  ctx.animate((t) => { mat.uniforms.uTime.value = t; });
}

// ================= 霓虹港：雷射燈光秀、大排檔、販賣機、無人機、漁船、電線、積水 =================
export function laserShow(ctx, origins) {
  const beams = [];
  const geo = new THREE.CylinderGeometry(0.5, 0.5, 260, 6, 1, true); geo.translate(0, 130, 0);
  origins.forEach((o, i) => {
    const m = new THREE.MeshBasicMaterial({ color: 0x3affff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    const b = new THREE.Mesh(geo, m); b.position.set(o.x, o.y, o.z); b.frustumCulled = false; ctx.root.add(b);
    beams.push({ b, m, ph: i * 0.9 });
  });
  const c = new THREE.Color();
  ctx.animate((t) => {
    const show = 0.45 + 0.35 * Math.max(0, Math.sin(t * 0.25)); // 燈光秀強弱起伏
    for (const L of beams) {
      L.b.rotation.set(-0.35 + Math.sin(t * 0.7 + L.ph) * 0.5, 0, Math.sin(t * 0.5 + L.ph * 1.3) * 0.7);
      c.setHSL(((t * 0.08 + L.ph * 0.13) % 1), 1, 0.55); L.m.color.copy(c);
      L.m.opacity = show;
      L.b.visible = L.m.opacity > 0.01;
    }
  });
}
export function foodStall(ctx, { x, z, y, rot = 0 }) {
  const g = new THREE.Group();
  const cart = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1, 1.1), stdMat({ color: 0x8a8a88, metalness: 0.8, roughness: 0.35 })); cart.position.y = 0.5; g.add(cart);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.8), stdMat({ map: fabricTex2('#c8302a', '#e8e0d0'), roughness: 0.8 })); front.position.set(0, 0.5, 0.56); g.add(front);
  const awn = new THREE.Mesh(new THREE.BoxGeometry(3, 0.06, 1.8), stdMat({ map: fabricTex2('#d8402a', '#f4ece0'), roughness: 0.8 })); awn.position.set(0, 2.3, 0.2); awn.rotation.x = 0.12; g.add(awn);
  for (const sx of [-1.4, 1.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 6), stdMat({ color: 0x555 })); p.position.set(sx, 1.15, 1.0); g.add(p); }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.35, 16), stdMat({ color: 0xb0b0b0, metalness: 0.9, roughness: 0.25 })); pot.position.set(-0.6, 1.18, 0); g.add(pot);
  const wok = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 6, 0, TAU, Math.PI * 0.6, Math.PI * 0.4), stdMat({ color: 0x1a1a1a, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide })); wok.position.set(0.5, 1.3, 0); g.add(wok);
  const lanM = keep(new THREE.MeshStandardMaterial({ color: 0xc8301a, emissive: 0xff3a1a, emissiveIntensity: 0.8 }));
  for (const lx of [-1.1, 0, 1.1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), lanM); l.scale.y = 0.85; l.position.set(lx, 1.95, 1.05); g.add(l); }
  for (const [sx, sz] of [[-0.9, 1.6], [0.2, 1.8], [1.1, 1.5]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.45, 10), stdMat({ color: 0xd83a2a, roughness: 0.6 })); s.position.set(sx, 0.22, sz); g.add(s); }
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 16), stdMat({ color: 0xe8e0d0 })); table.position.set(0.1, 0.72, 2.4); g.add(table);
  const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), stdMat({ color: 0x777 })); tl.position.set(0.1, 0.36, 2.4); g.add(tl);
  g.position.set(x, y, z); g.rotation.y = rot; ctx.root.add(g);
  const wp = new THREE.Vector3(0, 1.9, 1.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).add(g.position);
  const l = ctx.addLight(wp, 0xff6a3a, 8, 8);
  // 蒸氣
  const sm = new THREE.SpriteMaterial({ map: once('puff', () => cnv(64, 64, (gg) => { const gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64); })), color: 0xe8e0e0, depthWrite: false, transparent: true });
  const puffs = []; for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(sm.clone()); g.add(s); puffs.push({ s, t: i / 8 * 3 }); }
  ctx.animate((t) => { for (const p of puffs) { const k = ((t * 0.5 + p.t) % 3) / 3; p.s.position.set(-0.6 + Math.sin(t + p.t) * 0.1, 1.4 + k * 1.3, Math.cos(t * 0.7 + p.t) * 0.1); p.s.scale.setScalar(0.25 + k * 0.7); p.s.material.opacity = Math.sin(k * Math.PI) * 0.4; } if (l) l.intensity = 8 * (0.92 + Math.sin(t * 7) * 0.05); });
  ctx.addCollider(x, z, 1.6);
}
function fabricTex2(a, b) { return once('fab2' + a + b, () => cnv(128, 64, (g, w, h) => { for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16) % 2 ? a : b; g.fillRect(x, 0, 16, h); } g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, h - 6, w, 6); })); }
export function vendingMachine(ctx, { x, z, y, rot = 0, color = 0x2a6ad8 }) {
  const g = new THREE.Group();
  // 機身：側面是品牌色塊圖樣，正面外框烤漆，頂部燈箱，展示窗、投幣面板、取物口
  const side = stdMat({ map: vendSideTex(color), roughness: 0.35, metalness: 0.25 });
  const frame = stdMat({ map: paintTex(color, { seams: null, rust: 0.15, grime: 0.6, scratches: 0.8, size: 256, seed: 3 }), roughness: 0.4, metalness: 0.3 });
  const darkM = stdMat({ map: paintTex(0x1a1c20, { seams: null, rust: 0.05, grime: 0.3, size: 256, seed: 4 }), roughness: 0.5, metalness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1.9, 0.8), [side, side, frame, darkM, frame, darkM]); body.position.y = 0.95; body.castShadow = true; g.add(body);
  const roofM = keep(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 0.3, roughness: 0.3 }));
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.06), roofM); sign.position.set(0, 1.78, 0.41); g.add(sign);
  const winM = keep(new THREE.MeshStandardMaterial({ map: vendWindowTex(), emissiveMap: vendWindowTex(), emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.12, metalness: 0.1, color: 0xd8d8d8 }));
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 1.15), winM); win.position.set(-0.1, 1.08, 0.405); g.add(win);
  const bez = darkM;
  for (const [bw, bh, bx, by] of [[0.7, 0.04, -0.1, 1.67], [0.7, 0.04, -0.1, 0.49], [0.04, 1.2, -0.45, 1.08], [0.04, 1.2, 0.25, 1.08]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.04), bez); b.position.set(bx, by, 0.41); g.add(b); }
  // 投幣面板：投幣口、退幣鈕、紙鈔口、小螢幕
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.62, 0.03), darkM); panel.position.set(0.36, 1.2, 0.41); g.add(panel);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.06), keep(new THREE.MeshBasicMaterial({ color: 0x3aff8a, toneMapped: false }))); scr.position.set(0.36, 1.42, 0.428); g.add(scr);
  const chromeM = stdMat({ color: 0xd8d8d8, metalness: 0.95, roughness: 0.2 });
  const slotP = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.02), chromeM); slotP.position.set(0.36, 1.27, 0.43); g.add(slotP);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12), chromeM); btn.rotation.x = Math.PI / 2; btn.position.set(0.36, 1.12, 0.43); g.add(btn);
  const bill = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.02), stdMat({ color: 0x2a2a2a })); bill.position.set(0.36, 1.0, 0.43); g.add(bill);
  // 取物口：凹槽＋半透明壓克力門
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 0.05), stdMat({ color: 0x0a0a0a, roughness: 0.9 })); slot.position.set(-0.08, 0.3, 0.39); g.add(slot);
  const flap = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.2), keep(new THREE.MeshStandardMaterial({ color: 0x8a9aa8, transparent: true, opacity: 0.45, roughness: 0.1 }))); flap.position.set(-0.08, 0.3, 0.42); g.add(flap);
  const kick = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.05), darkM); kick.position.set(0, 0.05, 0.41); g.add(kick);
  ctx.onLighting((st) => { const n = st.night ?? 0; winM.emissiveIntensity = 0.06 + n * 0.14; roofM.emissiveIntensity = 0.08 + n * 0.16; });
  g.position.set(x, y, z); g.rotation.y = rot; ctx.root.add(g);
  ctx.addCollider(x, z, 0.7);
  // 互動：投幣買一罐飲料（罐子從出貨口掉出來）
  const DRINKS = ['冰檸檬茶', '波子汽水', '鴛鴦奶茶', '凍咖啡', '菊花茶'];
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 12), stdMat({ color: 0xd83a2a, metalness: 0.7, roughness: 0.3 })); can.rotation.z = Math.PI / 2; can.visible = false; g.add(can);
  let drop = -1;
  const front = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
  ctx.addInteract({ fun: 'vending', x: x + front.x * 1.1, z: z + front.z * 1.1, r: 1.1, label: '投幣買飲料（10 金幣）', use: (game) => {
    if (!Reward.pay(game, 10)) return;
    if ((Save.data.buffs?.treat_drink || 0) < 3) { Save.data.buffs ||= {}; Save.data.buffs.treat_drink = 3; Save.save(); setTimeout(() => game.toast?.('獲得「冰飲提神（收線更有力）」，持續 3 次拋竿', 'ok'), 1800); }
    const d = DRINKS[(Math.random() * DRINKS.length) | 0]; can.material.color.setHSL(Math.random(), 0.7, 0.5); drop = 0; can.visible = true;
    game.toast?.(`叮！掉出一罐${d}。`);
  } });
  ctx.animate(() => { if (drop < 0) return; drop += 1 / 60; can.position.set(-0.08, Math.max(0.27, 1.0 - drop * drop * 6), 0.3); if (drop > 3) { drop = -1; can.visible = false; } });
}
export function drones(ctx, { x, z, y = 25, n = 5, r = 40 }) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.5), stdMat({ color: 0x222 })); g.add(b);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff3a3a : 0x3affff, toneMapped: false })); led.position.y = -0.1; g.add(led);
    ctx.root.add(g); list.push({ g, led, a: Math.random() * TAU, sp: 0.05 + Math.random() * 0.05, rr: r * (0.5 + Math.random() * 0.6), h: y + Math.random() * 15 });
  }
  ctx.animate((t) => { for (const d of list) { const a = d.a + t * d.sp; d.g.position.set(x + Math.cos(a) * d.rr, d.h + Math.sin(t * 0.6 + d.a) * 2, z + Math.sin(a) * d.rr * 0.5); d.led.visible = (t * 2 + d.a) % 1 < 0.5; } });
}
// 船殼：沿船長放樣的 U 形斷面，船頭尖、上翹，船尾平（方尾板），可直接套 hullTex
export function boatHullGeo(L = 7, B = 2.2, D = 1.2, { bowRise = 0.45, n = 22, m = 12 } = {}) {
  const pos = [], uv = [], idx = [];
  const W = (t) => (B / 2) * (t < 0.55 ? 0.86 + 0.14 * Math.sin(t / 0.55 * Math.PI / 2) : Math.cos((t - 0.55) / 0.45 * Math.PI / 2) ** 0.8);
  const top = (t) => D * (0.5 + bowRise * t ** 2.4);
  const bot = (t) => -D * 0.5 * (t > 0.7 ? 1 - (t - 0.7) / 0.3 * 0.75 : 1);
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = -L / 2 + t * L, w = Math.max(0.015, W(t)), tp = top(t), bt = bot(t);
    for (let k = 0; k <= m; k++) {
      const a = -Math.PI / 2 + (k / m) * Math.PI;
      pos.push(w * Math.sin(a), tp - (tp - bt) * Math.cos(a) ** 0.55, z);
      uv.push(t * L / 4, 1 - Math.cos(a) ** 0.55);
      if (i && k < m) { const A = (i - 1) * (m + 1) + k, Bi = A + m + 1; idx.push(A, A + 1, Bi, Bi, A + 1, Bi + 1); }
    }
  }
  // 方尾板
  const c = pos.length / 3; pos.push(0, (top(0) + bot(0)) / 2, -L / 2); uv.push(0, 0.5);
  for (let k = 0; k < m; k++) idx.push(c, k + 1, k);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return { geo: g, W, top };
}
// 港內停泊的木造漁船（香港常見）：放樣船殼、柚木甲板、白色駕駛艙（窗內有暖光）、舷邊掛舊輪胎、
// 桅杆串燈、船尾集魚燈架、漁網堆、浮球、小旗；會隨浪搖
export function mooredBoat(ctx, { x, z, rot = 0, color = '#2a5a8a' }) {
  const g = new THREE.Group();
  const L = 8, B = 2.6, D = 1.4;
  const { geo, W, top } = boatHullGeo(L, B, D);
  const hullM = stdMat({ map: hullTex(color, '#3a2a22', { rust: 0.5, stripe: '#e8e0d0' }), roughness: 0.6, side: THREE.DoubleSide });
  const hull = new THREE.Mesh(geo, hullM); hull.castShadow = true; g.add(hull);
  // 甲板（平的，比舷緣低一點）＋舷緣木條
  const dy = D * 0.5 - 0.12;
  const ds = new THREE.Shape(); const N = 16;
  for (let i = 0; i <= N; i++) { const t = i / N; ds[i ? 'lineTo' : 'moveTo'](W(t) * 0.96, -L / 2 + t * L * 0.97); }
  for (let i = N; i >= 0; i--) { const t = i / N; ds.lineTo(-W(t) * 0.96, -L / 2 + t * L * 0.97); }
  const deckG = new THREE.ShapeGeometry(ds); deckG.rotateX(Math.PI / 2);
  const deck = new THREE.Mesh(deckG, photoMat('teak_floor', 0.35, 0.35, { color: 0xb89070, side: THREE.DoubleSide })); deck.position.y = dy; deck.receiveShadow = true; g.add(deck);
  const railPts = []; for (let i = 0; i <= N; i++) { const t = i / N; railPts.push(new THREE.Vector3(W(t), top(t) + 0.03, -L / 2 + t * L)); } for (let i = N; i >= 0; i--) { const t = i / N; railPts.push(new THREE.Vector3(-W(t), top(t) + 0.03, -L / 2 + t * L)); }
  const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 80, 0.05, 5, false), stdMat({ color: 0x5a3a22, roughness: 0.7 })); g.add(rail);
  // 駕駛艙
  const cabM = stdMat({ map: paintTex('#e8e4da', { seams: 'h', rust: 0.7, grime: 0.6, size: 512, cell: 128, seed: 21 }), roughness: 0.55 });
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 2.0), cabM); cab.position.set(0, dy + 0.75, 0.6); cab.castShadow = true; g.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 2.4), stdMat({ map: paintTex(color, { seams: null, rust: 0.5, grime: 0.2, size: 256, seed: 22 }), roughness: 0.5 })); roof.position.set(0, dy + 1.55, 0.55); g.add(roof);
  const winM = keep(new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0xffc070, emissiveIntensity: 1.4, roughness: 0.2 }));
  for (const [wx, wz, ry, ww] of [[0, 1.61, 0, 1.5], [0.96, 0.6, Math.PI / 2, 1.4], [-0.96, 0.6, -Math.PI / 2, 1.4]]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(ww, 0.5), winM); w.position.set(wx, dy + 1.1, wz); w.rotation.y = ry; g.add(w); }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.2), photoMat('planks', 0.3, 0.6, { color: 0x6a4a30 })); door.position.set(0, dy + 0.6, -0.41); door.rotation.y = Math.PI; g.add(door);
  // 舷邊舊輪胎（防撞）
  const tire = new THREE.TorusGeometry(0.22, 0.09, 8, 14), tireM = stdMat({ color: 0x1a1a1a, roughness: 0.9 });
  for (const s of [-1, 1]) for (const t of [0.25, 0.45, 0.65]) { const tr = new THREE.Mesh(tire, tireM); tr.position.set(s * (W(t) + 0.08), top(t) - 0.35, -L / 2 + t * L); tr.rotation.y = Math.PI / 2; g.add(tr); }
  // 桅杆＋串燈（拉到船頭與船尾）
  const mastM = stdMat({ color: 0x8a8a84, metalness: 0.5, roughness: 0.4 });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.2, 6), mastM); mast.position.set(0, dy + 1.55 + 2.1, 0.3); g.add(mast);
  const tipY = dy + 1.55 + 4.1;
  const bulbG = new THREE.SphereGeometry(0.07, 6, 4), bulbCols = [0xffe0a0, 0xff6a5a, 0x7ad8ff, 0xa8ff7a];
  for (const [ez, ey] of [[L / 2 - 0.1, top(1)], [-L / 2 + 0.2, top(0)]]) for (let k = 1; k < 9; k++) { const f = k / 9; const b = new THREE.Mesh(bulbG, new THREE.MeshBasicMaterial({ color: bulbCols[k % 4], toneMapped: false })); b.position.set(0, tipY + (ey - tipY) * f - Math.sin(f * Math.PI) * 0.25, 0.3 + (ez - 0.3) * f); g.add(b); }
  const lineG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, top(1), L / 2 - 0.1), new THREE.Vector3(0, tipY, 0.3), new THREE.Vector3(0, top(0), -L / 2 + 0.2)]);
  g.add(new THREE.Line(lineG, new THREE.LineBasicMaterial({ color: 0x222222 })));
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), stdMat({ color: 0xd82a2a, side: THREE.DoubleSide })); flag.position.set(0, tipY - 0.1, 0.05); flag.rotation.y = Math.PI / 2; g.add(flag);
  // 船尾集魚燈架
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 0.06), mastM); frame.position.set(0, dy + 2.2, -2.6); g.add(frame);
  for (const sx of [-1.1, 1.1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 5), mastM); pole.position.set(sx, dy + 1.1, -2.6); g.add(pole); }
  const lampM = keep(new THREE.MeshBasicMaterial({ color: 0xf4fff0, toneMapped: false }));
  for (let k = 0; k < 4; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.22, 8), lampM); l.position.set(-0.9 + k * 0.6, dy + 2.05, -2.6); g.add(l); }
  // 漁網堆＋浮球＋保麗龍箱
  const netG = displace(new THREE.SphereGeometry(0.6, 14, 8, 0, TAU, 0, Math.PI / 2), 0.14, 3, 4); netG.scale(1.3, 0.6, 1);
  const net = new THREE.Mesh(netG, stdMat({ color: 0x3a7a5a, roughness: 1 })); net.position.set(0.3, dy, -1.6); g.add(net);
  const fl = new THREE.SphereGeometry(0.12, 8, 6), flM = stdMat({ color: 0xff8a2a, roughness: 0.5 });
  for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(fl, flM); f.position.set(-0.6 + Math.random() * 0.4, dy + 0.12 + (k > 2 ? 0.2 : 0), -1.2 - k * 0.22); g.add(f); }
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.5), stdMat({ color: 0xf0f0ec, roughness: 0.9 })); box.position.set(-0.5, dy + 0.2, -3.0); g.add(box);
  g.rotation.y = rot; ctx.root.add(g);
  const ph = Math.random() * 6;
  ctx.animate((t) => { g.position.set(x, ctx.world.waveAt(x, z, t) * 0.6 - 0.05, z); g.rotation.z = Math.sin(t * 0.8 + ph) * 0.04; g.rotation.x = Math.sin(t * 0.6 + ph) * 0.02; });
  ctx.addCollider(x, z, 1.4);
}
export function cables(ctx, pairs) {
  const m = new THREE.LineBasicMaterial({ color: 0x0a0a0a });
  for (const [a, b] of pairs) {
    const pts = []; for (let i = 0; i <= 16; i++) { const k = i / 16; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * 1.2, a[2] + (b[2] - a[2]) * k)); }
    ctx.root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m));
  }
}
export function puddles(ctx, list) {
  const m = keep(new THREE.MeshStandardMaterial({ color: 0x14161e, roughness: 0.22, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false }));
  for (const [x, y, z, s] of list) { const g = new THREE.CircleGeometry(1, 20); const p = g.attributes.position; for (let i = 1; i < p.count; i++) { const k = 0.7 + Math.random() * 0.4; p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k * 0.7); } const mesh = new THREE.Mesh(g, m); mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = Math.random() * 3; mesh.scale.setScalar(s); mesh.position.set(x, y + 0.012, z); ctx.root.add(mesh); }
}

// ================= 沙漠綠洲：駱駝商隊、土磚古堡、水井、陶罐、椰棗、沙丘風沙 =================
function walkerCamel(fur, rider) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10), fur); body.scale.set(0.8, 0.75, 1.6); g.add(body);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), fur); hump.scale.set(0.8, 0.9, 1); hump.position.set(0, 0.45, -0.05); g.add(hump);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.2, 6), fur); neck.position.set(0, 0.45, 0.95); neck.rotation.x = 0.75; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), fur); head.scale.set(0.8, 0.8, 1.6); head.position.set(0, 0.92, 1.38); g.add(head);
  const legs = [];
  for (const [lx, lz, ph] of [[-0.25, 0.6, 0], [0.25, 0.6, Math.PI], [-0.25, -0.6, Math.PI], [0.25, -0.6, 0]]) {
    const pv = new THREE.Group(); pv.position.set(lx, -0.2, lz);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.35, 5), fur); l.position.y = -0.67; pv.add(l); g.add(pv); legs.push({ pv, ph });
  }
  if (rider) {
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 8), rider); robe.position.set(0, 1.25, -0.1); g.add(robe);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), rider); hd.position.set(0, 1.8, -0.1); g.add(hd);
  }
  return { g, legs };
}
export function caravan(ctx, { z = -150, x0 = -140, x1 = 140, n = 5, speed = 0.9 }) {
  const fur = stdMat({ color: 0x5a3a24, roughness: 1 }), rider = stdMat({ color: 0x2a2030, roughness: 1 });
  const list = [];
  for (let i = 0; i < n; i++) { const c = walkerCamel(fur, i % 2 === 0 ? rider : null); c.g.scale.setScalar(1.15); c.g.name = 'caravanCamel'; ctx.root.add(c.g); list.push({ ...c, off: i * 3.4 }); }
  const span = x1 - x0;
  ctx.animate((t) => {
    for (const c of list) {
      const x = x0 + ((t * speed - c.off) % span + span) % span;
      const zz = z + Math.sin(x * 0.03) * 6;
      c.g.position.set(x, ctx.heightAt(x, zz) + 1.75 + Math.abs(Math.sin(t * 2.4 + c.off)) * 0.05, zz);
      c.g.rotation.y = Math.PI / 2 - Math.cos(x * 0.03) * 0.18;
      for (const l of c.legs) l.pv.rotation.x = Math.sin(t * 2.4 + l.ph + c.off) * 0.35;
    }
  });
}
const adobeTex = () => once('adobe', () => cnv(256, 256, (g, w, h) => {
  g.fillStyle = '#b07a48'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) { const v = Math.random(); g.fillStyle = `rgba(${v > 0.5 ? '220,170,110' : '90,55,30'},${0.08 + Math.random() * 0.1})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 1 + Math.random() * 3); }
  g.strokeStyle = 'rgba(70,40,20,.25)'; g.lineWidth = 1;
  for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y + Math.random() * 2); g.lineTo(w, y + Math.random() * 2); g.stroke(); for (let x = (y / 16) % 2 ? 0 : 16; x < w; x += 32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); } }
  for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(60,35,18,.4)'; g.lineWidth = 1.5; g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 20; y += Math.random() * 14; g.lineTo(x, y); } g.stroke(); }
}));
// 土磚古堡（ksar）：方塔、垛口、拱窗，有幾扇窗透出燈光
export function ksar(ctx, { x, z, rot = 0, s = 1 }) {
  const g = new THREE.Group();
  const wall = stdMat({ map: adobeTex(), roughness: 1 });
  const winLit = keep(new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false })), winDark = stdMat({ color: 0x1a0e08 });
  const blk = (w, h, d, px, py, pz) => { const geo = new THREE.BoxGeometry(w, h, d); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(w, d) / 6, uv.getY(i) * h / 6); const m = new THREE.Mesh(geo, wall); m.position.set(px, py + h / 2, pz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const crenel = (w, d, px, py, pz) => { for (let k = -w / 2 + 0.4; k <= w / 2 - 0.3; k += 1.1) { blk(0.55, 0.7, 0.55, px + k, py, pz + d / 2 - 0.27); blk(0.55, 0.7, 0.55, px + k, py, pz - d / 2 + 0.27); } };
  // 主體牆＋四角塔（塔身微收）
  blk(16, 6, 12, 0, 0, 0); crenel(16, 12, 0, 6, 0);
  for (const [tx, tz, th] of [[-8, -6, 11], [8, -6, 9.5], [-8, 6, 10], [8, 6, 12]]) {
    const geo = new THREE.CylinderGeometry(1.7, 2.3, th, 4, 1); geo.rotateY(Math.PI / 4);
    const m = new THREE.Mesh(geo, wall); m.position.set(tx, th / 2, tz); m.castShadow = true; g.add(m);
    crenel(2.6, 2.6, tx, th, tz);
  }
  // 拱窗：前牆一排
  const arch = new THREE.Shape(); arch.moveTo(-0.35, 0); arch.lineTo(-0.35, 0.8); arch.absarc(0, 0.8, 0.35, Math.PI, 0, true); arch.lineTo(0.35, 0); arch.closePath();
  const ag = new THREE.ShapeGeometry(arch, 6);
  [[-5, 3.2], [-2.5, 3.2], [0, 3.2], [2.5, 3.2], [5, 3.2], [-3.7, 1], [3.7, 1]].forEach(([wx, wy], i) => { const m = new THREE.Mesh(ag, i % 3 === 1 ? winDark : winLit); m.position.set(wx, wy, 6.02); g.add(m); });
  const gate = new THREE.Mesh(new THREE.ShapeGeometry(arch, 8), winDark); gate.scale.set(3, 2.4, 1); gate.position.set(0, 0, 6.03); g.add(gate);
  g.position.set(x, ctx.heightAt(x, z) - 0.6, z); g.rotation.y = rot; g.scale.setScalar(s); ctx.root.add(g);
}
// 石砌水井＋木架滑輪＋水桶
export function stoneWell(ctx, { x, z }) {
  const g = new THREE.Group(); const y = ctx.heightAt(x, z);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1, 0.9, 16, 1, true), stdMat({ map: adobeTex(), roughness: 1, side: THREE.DoubleSide })); ring.position.y = 0.45; g.add(ring);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 6, 20), stdMat({ color: 0xb89a78, roughness: 1 }, { surface: { flat: 'ancient_stone', steep: 'ancient_stone', scale: 2, photo: 0.85 } })); lip.rotation.x = Math.PI / 2; lip.position.y = 0.9; g.add(lip);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), stdMat({ color: 0x102018, roughness: 0.05 })); water.rotation.x = -Math.PI / 2; water.position.y = 0.3; g.add(water);
  const wood = photoMat('planks', 0.2, 1, { color: 0x8a6a4a });
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.14), wood); p.position.set(sx * 1.05, 1.2, 0); g.add(p); }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 8), wood); bar.rotation.z = Math.PI / 2; bar.position.y = 2.3; g.add(bar);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 4), stdMat({ color: 0xc8a870 })); rope.position.set(0, 1.75, 0); g.add(rope);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.26, 10), stdMat({ color: 0x6a4a2a, roughness: 0.9 })); bucket.position.set(0, 1.15, 0); g.add(bucket);
  g.position.set(x, y, z); g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
  // 互動：轉動轆轤打一桶水（桶子降到井裡再拉上來，水面起漣漪）
  let draw = -1;
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.12, 20), keep(new THREE.MeshBasicMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0, depthWrite: false }))); ripple.rotation.x = -Math.PI / 2; ripple.position.y = 0.31; g.add(ripple);
  const fill = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), stdMat({ color: 0x3a6a7a, roughness: 0.05 })); fill.rotation.x = -Math.PI / 2; fill.position.y = 0.1; fill.visible = false; bucket.add(fill);
  ctx.addInteract({ fun: 'well', x: x + 1.3, z, r: 1.6, label: () => (draw >= 0 ? '打水中…' : '轉動轆轤打一桶水'), use: (game) => { if (draw >= 0) return; draw = 0; fill.visible = false; wellGame = game; } });
  let wellGame = null;
  ctx.animate((t, dt) => {
    if (draw >= 0) {
      draw += 1 / 60;
      const down = draw < 2 ? draw / 2 : draw < 2.6 ? 1 : Math.max(0, 1 - (draw - 2.6) / 2.4);
      bucket.position.y = 1.15 - down * 0.85; rope.scale.y = 1 + down * 0.78; rope.position.y = 1.75 - down * 0.42; bar.rotation.x = -draw * 3 * (draw < 2.6 ? 1 : -1);
      if (draw > 1.9 && draw < 2.0) fill.visible = true;
      const rp = draw > 1.9 && draw < 3.2 ? (draw - 1.9) / 1.3 : -1; ripple.material.opacity = rp >= 0 ? (1 - rp) * 0.8 : 0; if (rp >= 0) ripple.scale.setScalar(1 + rp * 6);
      if (draw > 5) { draw = -1; wellGame?.toast?.('打上來一桶清涼的井水，倒在手上洗把臉，好冰！'); }
    } else { const k = Math.sin(t * 0.8) * 0.05; bucket.rotation.z = k; rope.rotation.z = k * 0.5; }
  });
  ctx.addCollider(x, z, 1.2);
}
export function potteryJars(ctx, list) {
  const prof = [[0, 0], [0.18, 0.02], [0.3, 0.2], [0.32, 0.4], [0.22, 0.62], [0.12, 0.7], [0.14, 0.78], [0.12, 0.8]].map(([a, b]) => new THREE.Vector2(a, b));
  const geo = new THREE.LatheGeometry(prof, 16);
  const mats = [0xa8542a, 0xc87a40, 0x8a4a2a].map((c) => stdMat({ color: c, roughness: 0.85 }));
  list.forEach(([x, z, s, tilt], i) => { const m = new THREE.Mesh(geo, mats[i % 3]); m.scale.setScalar(s); m.position.set(x, ctx.heightAt(x, z) - 0.02, z); m.rotation.set(tilt || 0, Math.random() * 6, 0); m.castShadow = true; ctx.root.add(m); });
}
// 椰棗串：掛在棕櫚樹冠下方的橘紅果串
export function dateClusters(ctx, palms) {
  const parts = []; for (let k = 0; k < 18; k++) { const b = new THREE.SphereGeometry(0.06, 6, 4); b.scale(1, 1.4, 1); b.translate((Math.random() - 0.5) * 0.3, -k * 0.035 - Math.random() * 0.15, (Math.random() - 0.5) * 0.3); parts.push(b); }
  const geo = mergeGeometries(parts); const mat = stdMat({ color: 0xd86a1a, roughness: 0.6 });
  const n = palms.length * 2, im = new THREE.InstancedMesh(geo, mat, n), m4 = new THREE.Matrix4();
  palms.forEach((p, i) => { for (let k = 0; k < 2; k++) { const a = Math.random() * 6; m4.makeTranslation(p.x + Math.cos(a) * 0.35 * p.s, p.y + 7.2 * p.s, p.z + Math.sin(a) * 0.35 * p.s); im.setMatrixAt(i * 2 + k, m4); } });
  ctx.root.add(im);
}
// 沙丘稜線上被風吹起的細沙
export function sandPlumes(ctx, crests) {
  const tex = once('sandPuff', () => cnv(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,170,.55)'); gr.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }));
  const list = [];
  for (const c of crests) for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffc890, transparent: true, depthWrite: false, opacity: 0 })); ctx.root.add(s); list.push({ s, c, ph: i / 6 }); }
  ctx.animate((t) => { for (const p of list) { const k = (t * 0.12 + p.ph) % 1; p.s.position.set(p.c.x + k * 22, p.c.y + 0.5 + k * 3, p.c.z + Math.sin(k * 6 + p.ph * 9) * 2); p.s.scale.set(4 + k * 12, 1.5 + k * 4, 1); p.s.material.opacity = Math.sin(k * Math.PI) * 0.4; } });
}

// ================= 暴風雨漁船：魚箱貼圖、駕駛艙船長、雷達、桅頂航行燈、船艏浪花、遠方貨輪 =================
export const crateTex = () => once('fishCrate', () => cnv(128, 64, (g, w, h) => {
  g.fillStyle = '#2a6ab0'; g.fillRect(0, 0, w, h);
  for (let y = 4; y < h; y += 12) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y + 8, w, 3); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, y, w, 2); }
  g.fillStyle = 'rgba(10,20,40,.7)'; g.fillRect(48, 22, 32, 14);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
}));
export function trawlerExtras(ctx, g) {
  // 駕駛艙內的船長（黃色雨衣），會轉頭看
  const oil = stdMat({ color: 0xf0c020, roughness: 0.4 }), skin = stdMat({ color: 0xc89a78 });
  const cap = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.6, 4, 10), oil); body.position.y = 0.6; cap.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skin); head.position.y = 1.25; cap.add(head);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8, 0, TAU, 0, Math.PI * 0.55), oil); hood.position.y = 1.28; cap.add(hood);
  cap.position.set(0.6, 1.3, 4.9); cap.rotation.y = Math.PI; g.add(cap);
  ctx.animate((t) => { cap.rotation.y = Math.PI + Math.sin(t * 0.3) * 0.5; });
  // 舵輪
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 18), stdMat({ color: 0x6a4a2a })); wheel.position.set(0.6, 2.5, 4.2); g.add(wheel);
  // 雷達（旋轉）與桅頂燈
  const radar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.2), stdMat({ color: 0xe8e8e8 })); radar.position.set(0, 4.15, 4.6); g.add(radar);
  const rPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 6), stdMat({ color: 0x888 })); rPost.position.set(0, 3.95, 4.6); g.add(rPost);
  ctx.animate((t) => { radar.rotation.y = t * 2.2; });
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); top.position.set(0, 9.05, 1.5); g.add(top);
  const anchor = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd040, toneMapped: false })); anchor.position.set(0, 7.6, 1.5); g.add(anchor);
  ctx.animate((t) => { anchor.visible = (t % 1.6) < 0.3; });
  // 拖網 A 字架（船尾）
  const steel = stdMat({ color: 0xd8a020, metalness: 0.5, roughness: 0.5, map: hullTex('#d8a020', '#d8a020', { rust: 1 }) });
  for (const sx of [-1.8, 1.8]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.2, 8), steel); leg.position.set(sx * 0.85, 3.1, 6.6); leg.rotation.z = sx > 0 ? -0.22 : 0.22; leg.rotation.x = 0.25; g.add(leg); }
  const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8), steel); cross.rotation.z = Math.PI / 2; cross.position.set(0, 5, 7.1); g.add(cross);
  const block = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), stdMat({ color: 0x333, metalness: 0.7 })); block.rotation.z = Math.PI / 2; block.position.set(0, 4.6, 7.15); g.add(block);
  // 船艏打上來的浪花：船頭下壓時噴一團白水
  const tex = once('spray', () => cnv(64, 64, (gg) => { const gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64); }));
  const sp = []; for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xdde8f0, transparent: true, depthWrite: false, opacity: 0 })); g.add(s); sp.push({ s, v: new THREE.Vector3(), life: 0 }); }
  let last = 0, lastT = 0;
  ctx.animate((t) => {
    const dt = Math.min(0.05, t - lastT); lastT = t;
    if (t - last > 3.2 + Math.sin(t) * 1.2) { last = t; for (const p of sp) { p.life = 1; p.s.position.set((Math.random() - 0.5) * 3, 0.8, -7.5 - Math.random()); p.v.set((Math.random() - 0.5) * 5, 2 + Math.random() * 2.5, 1 + Math.random() * 2); } }
    for (const p of sp) { if (p.life <= 0) { p.s.material.opacity = 0; continue; } p.life -= dt * 0.8; p.v.y -= 9.8 * dt; p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar(0.6 + (1 - p.life) * 1.6); p.s.material.opacity = p.life * 0.7; }
  });
}
export function distantShip(ctx, { x, z, speed = 1, big = false }) {
  const g = new THREE.Group(); const L = big ? 60 : 32;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(L, 5, L * 0.16), stdMat({ map: hullTex('#1a1c20', '#5a1a14', { rust: 1 }), roughness: 0.7 })); hull.position.y = 1.5; g.add(hull);
  const br = new THREE.Mesh(new THREE.BoxGeometry(L * 0.12, 7, L * 0.14), stdMat({ map: paintTex('#e0ddd5', { seams: 'h', rust: 0.8, grime: 0.5, size: 256, seed: 31 }), roughness: 0.6 })); br.position.set(-L * 0.38, 7, 0); g.add(br);
  const lit = new THREE.MeshBasicMaterial({ color: 0xffd8a0, toneMapped: false, fog: false });
  for (let k = 0; k < 6; k++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, L * 0.145), lit); w.position.set(-L * 0.38 - L * 0.05 + k * L * 0.02, 9, 0); g.add(w); }
  const nav = (c, px, py) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.7, 6, 4), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, fog: false })); m.position.set(px, py, 0); g.add(m); return m; };
  nav(0xffffff, L * 0.4, 12); nav(0xffffff, -L * 0.38, 14); const red = nav(0xff2a2a, 0, 5);
  if (big) for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(L * 0.1, 3 + (k % 3), L * 0.14), stdMat({ color: [0x8a2a22, 0x2a4a7a, 0x3a6a3a][k % 3] })); c.position.set(-L * 0.2 + k * L * 0.1, 5.5, 0); g.add(c); }
  ctx.root.add(g);
  ctx.animate((t) => { const xx = ((x + t * speed + 500) % 1000) - 500; g.position.set(xx, ctx.world.waveAt(xx, z, t) * 0.4 - 0.5, z); g.rotation.z = Math.sin(t * 0.5) * 0.04; g.rotation.y = speed > 0 ? 0 : Math.PI; red.visible = (t % 2) < 1; });
}

// ================= 紅樹林沼澤：睡蓮與荷花、氣根拱、漂流水燈、竹竿掛燈 =================
const padTex = () => once('lilyPad', () => cnv(128, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#3a6a2a'; g.beginPath(); g.moveTo(64, 64); g.arc(64, 64, 60, 0.12, TAU - 0.12); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(160,200,110,.45)'; g.lineWidth = 1.5;
  for (let k = 0; k < 14; k++) { const a = 0.2 + k / 14 * (TAU - 0.4); g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); g.stroke(); }
  g.strokeStyle = 'rgba(30,50,20,.6)'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 59, 0.12, TAU - 0.12); g.stroke();
}));
export function lilyField(ctx, pts) {
  // 葉片中間微凹、邊緣微翹（像淺盤）；霧面蠟質，不再反白光；每片顏色深淺不同
  const pg = new THREE.RingGeometry(0.0, 0.55, 28, 4); pg.rotateX(-Math.PI / 2);
  { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)) / 0.55; p.setY(i, r ** 3 * 0.035); } pg.computeVertexNormals(); }
  const pm = stdMat({ map: padTex(), alphaTest: 0.5, roughness: 0.78, color: 0x9ab080, side: THREE.DoubleSide });
  pm.envMapIntensity = 0.35;
  const im = new THREE.InstancedMesh(pg, pm, pts.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const col = new THREE.Color();
  pts.forEach((p, i) => { e.set(0, Math.random() * TAU, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(p.x, ctx.waterLevel + 0.025, p.z), q, new THREE.Vector3(p.s, 1, p.s)); im.setMatrixAt(i, m4); im.setColorAt(i, col.setHSL(0.24 + Math.random() * 0.08, 0.45 + Math.random() * 0.2, 0.32 + Math.random() * 0.18)); });
  im.receiveShadow = true; ctx.root.add(im);
  // 荷花：粉白花瓣，中心淡淡發光
  const petals = []; for (let k = 0; k < 10; k++) { const pt = new THREE.SphereGeometry(0.12, 8, 6, 0, Math.PI, 0, Math.PI); pt.scale(0.6, 1.4, 0.3); pt.rotateX(k < 5 ? -0.35 : -0.75); pt.translate(0, 0.14, k < 5 ? 0.05 : 0.08); pt.rotateY(k / 5 * TAU + (k < 5 ? 0 : 0.6)); petals.push(nm(pt)); }
  const cen = new THREE.SphereGeometry(0.05, 8, 6); cen.translate(0, 0.12, 0);
  const fl = mergeGeometries(petals);
  const fm = keep(new THREE.MeshStandardMaterial({ color: 0xf8c8d8, emissive: 0xff7aa8, emissiveIntensity: 0.35, roughness: 0.6, side: THREE.DoubleSide }));
  const cm = keep(new THREE.MeshStandardMaterial({ color: 0xffe060, emissive: 0xffd040, emissiveIntensity: 1.2 }));
  const fp = pts.filter((_, i) => i % 4 === 0);
  const fi = new THREE.InstancedMesh(fl, fm, fp.length), ci = new THREE.InstancedMesh(cen, cm, fp.length);
  fp.forEach((p, i) => { m4.makeTranslation(p.x + 0.2, ctx.waterLevel + 0.03, p.z); fi.setMatrixAt(i, m4); ci.setMatrixAt(i, m4); });
  ctx.root.add(fi, ci);
}
// 紅樹林氣根：從水裡拱起的一圈圈弧形根
export function propRoots(ctx, pts) {
  const parts = [];
  for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; const r = new THREE.TorusGeometry(0.9 + (k % 3) * 0.25, 0.05, 5, 10, Math.PI); r.rotateY(a); r.translate(Math.cos(a + Math.PI / 2) * 0.1, -0.2, Math.sin(a + Math.PI / 2) * 0.1); parts.push(nm(r)); }
  const geo = mergeGeometries(parts);
  const im = new THREE.InstancedMesh(geo, photoMat('mangrove_bark', 1, 4, { color: 0xb0a090 }), pts.length), m4 = new THREE.Matrix4();
  pts.forEach((p, i) => { m4.makeRotationY(Math.random() * TAU); m4.setPosition(p.x, ctx.waterLevel, p.z); m4.scale(new THREE.Vector3(p.s, p.s * 1.2, p.s)); im.setMatrixAt(i, m4); });
  im.castShadow = true; ctx.root.add(im);
}
// 漂流水燈：紙燈在水面慢慢漂、上下輕晃，燈芯閃爍
export function floatLanterns(ctx, { n = 24, r = 30 }) {
  // 互動：從船上放一盞水燈（船上用船身本地座標）
  const mine = [];
  const myBox = new THREE.CylinderGeometry(0.16, 0.2, 0.22, 6); myBox.translate(0, 0.13, 0);
  const myM = keep(new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffa848, emissiveIntensity: 2.6, roughness: 0.8 }));
  ctx.addInteract({ fun: 'waterlantern', x: 0, z: 0, r: 4, label: '放一盞水燈許願', when: () => mine.length < 8, use: (game) => {
    Reward.buff(game, 'treat_wish', 'wish_08');
    const cam = ctx.world.camera, f = new THREE.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize();
    const m = new THREE.Mesh(myBox, myM); const px = cam.position.x + f.x * 1.6, pz = cam.position.z + f.z * 1.6;
    m.position.set(px, 0, pz); ctx.root.add(m); mine.push({ m, vx: f.x * 0.25, vz: f.z * 0.25, ph: Math.random() * 6 });
    game.toast?.('水燈慢慢漂走了，燭光在水面上搖啊搖。');
  } });
  ctx.animate((t) => { for (const L of mine) { L.m.position.x += L.vx / 60; L.m.position.z += L.vz / 60; L.vx *= 0.999; L.vz *= 0.999; L.m.position.y = ctx.world.waveAt(L.m.position.x, L.m.position.z, t) - 0.02; L.m.rotation.y += 0.002; } });
  const box = new THREE.CylinderGeometry(0.16, 0.2, 0.22, 6); box.translate(0, 0.13, 0);
  const lm = keep(new THREE.MeshStandardMaterial({ color: 0xffd8a0, emissive: 0xff9a40, emissiveIntensity: 2.2, roughness: 0.8, transparent: true, opacity: 0.92 }));
  const base = new THREE.CylinderGeometry(0.24, 0.24, 0.04, 6);
  const bm = stdMat({ color: 0x4a3020 });
  const im = new THREE.InstancedMesh(box, lm, n), ib = new THREE.InstancedMesh(base, bm, n), m4 = new THREE.Matrix4();
  const L = []; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, rr = 5 + Math.random() * r; L.push({ a, rr, sp: (0.004 + Math.random() * 0.006) * (Math.random() < 0.5 ? -1 : 1), ph: Math.random() * 6 }); }
  ctx.root.add(im, ib);
  ctx.animate((t) => {
    L.forEach((l, i) => { const a = l.a + t * l.sp; const x = Math.cos(a) * l.rr, z = Math.sin(a) * l.rr; const y = ctx.waterLevel + Math.sin(t * 1.1 + l.ph) * 0.03; m4.makeRotationZ(Math.sin(t * 0.9 + l.ph) * 0.06); m4.setPosition(x, y, z); im.setMatrixAt(i, m4); ib.setMatrixAt(i, m4); });
    im.instanceMatrix.needsUpdate = ib.instanceMatrix.needsUpdate = true;
    lm.emissiveIntensity = 2.2 + Math.sin(t * 7) * 0.15;
  });
}

// ================= 末日水沒都市：混凝土碎塊鋼筋、倖存者營地、晾衣繩、太陽能板、路牌門架、垂藤 =================
export function concreteRubble(ctx, pts, scatter) {
  const parts = [];
  const a = new THREE.BoxGeometry(1, 0.35, 0.7, 3, 1, 2); displace(a, 0.06, 4, 1); parts.push(nm(a));
  const b = new THREE.BoxGeometry(0.5, 0.25, 0.45); b.rotateZ(0.4); b.translate(0.55, 0.05, 0.3); parts.push(nm(b));
  const c = new THREE.BoxGeometry(0.35, 0.2, 0.3); c.rotateY(0.7); c.translate(-0.5, -0.05, -0.25); parts.push(nm(c));
  const geo = mergeGeometries(parts);
  scatter(ctx, geo, stdMat({ color: 0xa8a49c, roughness: 0.95 }, { surface: { flat: 'concrete', steep: 'concrete', scale: 0.6, photo: 0.8 } }), pts, { receive: true });
  const rebar = []; for (let k = 0; k < 4; k++) { const r = new THREE.CylinderGeometry(0.015, 0.015, 0.8, 4); r.rotateZ(0.5 + k * 0.3); r.rotateY(k); r.translate(-0.1 + k * 0.08, 0.3, 0); rebar.push(nm(r)); }
  scatter(ctx, mergeGeometries(rebar), stdMat({ color: 0x6a3a20, roughness: 0.8, metalness: 0.5 }), pts.filter((_, i) => i % 2 === 0), {});
}
export function survivorCamp(ctx, { x, y, z }) {
  const g = new THREE.Group();
  // 藍色帆布斜頂棚
  const tarpG = new THREE.PlaneGeometry(4, 3, 8, 6); const tp = tarpG.attributes.position; for (let i = 0; i < tp.count; i++) tp.setZ(i, Math.sin(tp.getX(i) * 1.3) * 0.06 + Math.random() * 0.03); tarpG.computeVertexNormals();
  const tarp = new THREE.Mesh(tarpG, stdMat({ color: 0x2a5aa8, roughness: 0.7, side: THREE.DoubleSide })); tarp.rotation.x = -Math.PI / 2 + 0.45; tarp.position.set(0, 1.6, 0); g.add(tarp);
  const pole = stdMat({ color: 0x7a6a5a, roughness: 0.9 });
  for (const px of [-1.9, 1.9]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5), pole); p.position.set(px, 1.1, -1.3); g.add(p); }
  // 床墊、椅子、水桶
  const mat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.9), stdMat({ color: 0x8a7a6a, roughness: 1 })); mat.position.set(-0.6, 0.09, -0.6); g.add(mat);
  const chair = new THREE.Group(); const cs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.5), stdMat({ color: 0x2a6a3a })); cs.position.y = 0.45; chair.add(cs); const cb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.05), cs.material); cb.position.set(0, 0.7, -0.24); chair.add(cb);
  for (const [lx, lz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 4), stdMat({ color: 0x888 })); l.position.set(lx, 0.22, lz); chair.add(l); }
  chair.position.set(1.4, 0, 0.9); chair.rotation.y = -2.4; g.add(chair);
  const barrelM = stdMat({ map: hullTex('#2a4a6a', '#2a4a6a', { rust: 1.5 }), roughness: 0.6, metalness: 0.4 });
  for (const [bx, bz] of [[1.8, -1.1], [2.3, -0.6]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14), barrelM); b.position.set(bx, 0.45, bz); g.add(b); }
  // 太陽能板
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.9), stdMat({ map: once('solar', () => cnv(64, 64, (gg) => { gg.fillStyle = '#1a2a5a'; gg.fillRect(0, 0, 64, 64); gg.strokeStyle = '#8a9ab8'; gg.lineWidth = 1; for (let k = 0; k <= 64; k += 10.6) { gg.beginPath(); gg.moveTo(k, 0); gg.lineTo(k, 64); gg.stroke(); gg.beginPath(); gg.moveTo(0, k); gg.lineTo(64, k); gg.stroke(); } })), roughness: 0.15, metalness: 0.6 }));
  panel.position.set(-2.4, 0.55, 1); panel.rotation.set(-0.6, 0.3, 0); g.add(panel);
  // 釣竿架
  for (let k = 0; k < 3; k++) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.02, 2.6, 4), stdMat({ color: 0x2a2a2a })); rod.position.set(-1.8 + k * 0.25, 1.3, -1.7); rod.rotation.x = -0.25; g.add(rod); }
  g.position.set(x, y, z); g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
  // 晾衣繩：兩根桿之間，幾件衣服隨風擺動
  const cols = [0xc83a3a, 0xe8e0c8, 0x3a6aa8, 0xd8a83a, 0x5a8a5a];
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 4, 3), stdMat({ color: 0xdddddd })); line.rotation.z = Math.PI / 2; line.position.set(x + 4.5, y + 1.8, z - 1.2); ctx.root.add(line);
  for (const px of [2.5, 6.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 5), pole); p.position.set(x + px, y + 0.95, z - 1.2); ctx.root.add(p); }
  const cloths = cols.map((c, i) => { const geo = new THREE.PlaneGeometry(0.5, 0.65, 3, 3); geo.translate(0, -0.33, 0); const m = new THREE.Mesh(geo, stdMat({ color: c, roughness: 1, side: THREE.DoubleSide })); m.position.set(x + 2.9 + i * 0.75, y + 1.8, z - 1.2); m.castShadow = true; ctx.root.add(m); return m; });
  ctx.animate((t) => { cloths.forEach((m, i) => { m.rotation.x = 0.25 + Math.sin(t * 2.2 + i) * 0.22; m.rotation.y = Math.sin(t * 1.3 + i * 2) * 0.15; }); });
  // 收音機（放在水桶上）：轉動旋鈕會收到不同的倖存者廣播
  const radio = new THREE.Group(); radio.position.set(1.8, 0.9, -1.1); g.add(radio);
  const rb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.14), stdMat({ color: 0x5a4a3a, roughness: 0.6 })); rb.position.y = 0.12; radio.add(rb);
  const grill = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.16), stdMat({ map: weaveTex(), color: 0x2a2a2a })); grill.position.set(-0.08, 0.12, 0.071); radio.add(grill);
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.05), keep(new THREE.MeshBasicMaterial({ color: 0x3a2a10, toneMapped: false }))); dial.position.set(0.12, 0.17, 0.071); radio.add(dial);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), stdMat({ color: 0xc8c8c8, metalness: 0.8 })); knob.rotation.x = Math.PI / 2; knob.position.set(0.12, 0.07, 0.08); radio.add(knob);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.6, 4), stdMat({ color: 0xcccccc, metalness: 0.9 })); ant.position.set(0.16, 0.5, 0); ant.rotation.z = -0.35; radio.add(ant);
  const CH = ['沙沙……這裡是東區屋頂農場，我們的番茄熟了，歡迎用魚來換……沙沙', '沙沙……天氣預報：今晚水位上漲五公分，記得把船繫好……', '沙沙……第七號高架橋下發現大群銀鱗魚，有人要一起去嗎……', '（一首老情歌斷斷續續地唱著，訊號時好時壞）', '沙沙……如果你聽得到，這座城市還有人在。晚安……'];
  let ch = -1;
  const rp = new THREE.Vector3(1.8, 0, -1.1).add(g.position);
  ctx.addInteract({ fun: 'radio', x: rp.x + 0.4, z: rp.z + 0.4, r: 2.2, label: () => (ch < 0 ? '打開收音機' : '轉到下一個頻道'), use: (game) => {
    ch = (ch + 1) % CH.length; dial.material.color.set(0xffb040); knob.rotation.y += 1.2; AudioEngine.radio?.(); game.toast?.(CH[ch]);
  } });
  ctx.addCollider(x, z, 2);
}
export function signGantry(ctx, { x, y, z, tilt = 0.12 }) {
  const g = new THREE.Group(); const steel = stdMat({ map: hullTex('#6a6a64', '#6a6a64', { rust: 2 }), roughness: 0.6, metalness: 0.5 });
  for (const sz of [-4.8, 4.8]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 6.5, 8), steel); p.position.set(0, 3.25, sz); g.add(p); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 10), steel); beam.position.y = 6.3; g.add(beam);
  const signT = once('hwSign', () => cnv(256, 96, (gg, w, h) => { gg.fillStyle = '#1e6a3a'; gg.fillRect(0, 0, w, h); gg.strokeStyle = '#e8e8e0'; gg.lineWidth = 4; gg.strokeRect(6, 6, w - 12, h - 12); gg.fillStyle = '#e8e8e0'; gg.font = 'bold 30px sans-serif'; gg.fillText('港區 HARBOR', 22, 44); gg.font = 'bold 22px sans-serif'; gg.fillText('2 km  ↑', 22, 78); for (let i = 0; i < 60; i++) { gg.fillStyle = `rgba(120,60,20,${Math.random() * 0.5})`; gg.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 8, 1 + Math.random() * 14); } }));
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 4), [steel, stdMat({ map: signT, roughness: 0.6 }), steel, steel, steel, steel]); sign.position.set(0.25, 5.4, -1.6); sign.rotation.x = 0.08; g.add(sign);
  g.position.set(x, y, z); g.rotation.set(0, 0, tilt); g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
}
export function hangingVines(ctx, list) {
  const geo = new THREE.PlaneGeometry(0.5, 1, 1, 6); geo.translate(0, -0.5, 0);
  const tex = once('vineStrip', () => cnv(32, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const y = Math.random() * h, x = w / 2 + Math.sin(y * 0.1) * 5 + (Math.random() - 0.5) * 12; g.fillStyle = `rgb(${50 + Math.random() * 30},${90 + Math.random() * 50},${30 + Math.random() * 20})`; g.beginPath(); g.ellipse(x, y, 3 + Math.random() * 3, 2, Math.random() * 3, 0, TAU); g.fill(); } }));
  const m = stdMat({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }, { foliage: true, bend: 0.02, sss: 0.4 });
  for (const [x, y, z, len, ry] of list) { const v = new THREE.Mesh(geo, m); v.position.set(x, y, z); v.scale.set(1, len, 1); v.rotation.y = ry; ctx.root.add(v); }
}

// ================= 火山地熱：岩縫熔岩紋、藍色硫磺火焰＋硫磺結晶、間歇泉、火山彈、玄武岩柱 =================
const crackTex = () => once('lavaCrack', () => cnv(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const vein = (x, y, a, len, wd) => { g.beginPath(); g.moveTo(x, y); for (let k = 0; k < len; k++) { a += (Math.random() - 0.5) * 0.9; x += Math.cos(a) * 6; y += Math.sin(a) * 6; g.lineTo(x, y); if (Math.random() < 0.12 && wd > 1.5) vein(x, y, a + (Math.random() - 0.5) * 2, len * 0.5 | 0, wd * 0.6); } g.lineWidth = wd; g.stroke(); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [col, blur, mul] of [['rgba(255,70,10,.35)', 8, 2.4], ['rgba(255,140,40,.9)', 0, 0.9], ['rgba(255,235,160,1)', 0, 0.3]]) {
    g.strokeStyle = col; g.shadowColor = '#ff5a10'; g.shadowBlur = blur;
    const st = Math.random; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 6; i++) { const x = r() * w, y = r() * h; g.save(); Math.random = r; vein(x, y, r() * TAU, 22, 1.7 * mul); Math.random = st; g.restore(); }
  }
}));
// 熔岩裂縫：鋸齒狀的裂縫（含分岔），底部是會流動的熔岩、兩側翻起深色岩殼、外圈一層熱光暈，偶爾冒火星
const lavaFlowTex = () => once('lavaFlow', () => cnv(256, 64, (g, w, h) => {
  g.fillStyle = '#ff5a10'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const x = Math.random() * w, y = Math.random() * h, r = 2 + Math.random() * 9; const gr = g.createRadialGradient(x, y, 0, x, y, r); const hot = Math.random() < 0.5; gr.addColorStop(0, hot ? 'rgba(255,240,150,.95)' : 'rgba(120,20,0,.7)'); gr.addColorStop(1, hot ? 'rgba(255,180,40,0)' : 'rgba(90,10,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(60,8,0,.85)'); gr.addColorStop(0.3, 'rgba(0,0,0,0)'); gr.addColorStop(0.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(60,8,0,.85)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
}));
const haloTex = () => once('lavaHalo', () => cnv(16, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,80,10,0)'); gr.addColorStop(0.5, 'rgba(255,110,30,1)'); gr.addColorStop(1, 'rgba(255,80,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
function ribbon(ctx, pts, widthFn, lift) {
  const pos = [], uv = [], idx = []; let L = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz) || 1, nx = -dz / d, nz = dx / d;
    if (i) L += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    const w = widthFn(i / (pts.length - 1));
    for (const s of [-1, 1]) { const x = p.x + nx * w * s, z = p.z + nz * w * s; pos.push(x, ctx.heightAt(x, z) + lift, z); uv.push(L / 2, s < 0 ? 0 : 1); }
    if (i) { const A = (i - 1) * 2; idx.push(A, A + 2, A + 1, A + 1, A + 2, A + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function lavaCracks(ctx, list) {
  const flowT = lavaFlowTex().clone(); flowT.wrapS = flowT.wrapT = THREE.RepeatWrapping; flowT.needsUpdate = true;
  const flowM = keep(new THREE.MeshBasicMaterial({ map: flowT, toneMapped: false, color: 0xd8d8d8, side: THREE.DoubleSide }));
  const haloM = keep(new THREE.MeshBasicMaterial({ map: haloTex(), side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const crustM = stdMat({ color: 0x1a1614, roughness: 0.95, emissive: 0x3a0a00, emissiveIntensity: 0.5 });
  const crustG = displace(new THREE.IcosahedronGeometry(0.13, 1), 0.08, 4, 2); crustG.scale(1.5, 0.45, 1);
  const crusts = [], sparks = [];
  list.forEach(([x, z, s], ci) => {
    // 主裂縫＋1～2 條分岔
    const paths = [];
    const mk = (x0, z0, a0, len, n) => { const pts = []; let a = a0, px = x0, pz = z0; for (let i = 0; i <= n; i++) { pts.push({ x: px, z: pz }); a += (Math.random() - 0.5) * 0.9; px += Math.cos(a) * len / n; pz += Math.sin(a) * len / n; } return pts; };
    const a0 = Math.random() * TAU, main = mk(x - Math.cos(a0) * s / 2, z - Math.sin(a0) * s / 2, a0, s, 14); paths.push([main, 0.32 * Math.min(1.4, s / 7)]);
    for (let k = 0; k < 1 + (ci % 2); k++) { const at = main[4 + ((Math.random() * 8) | 0)]; paths.push([mk(at.x, at.z, a0 + (Math.random() < 0.5 ? 1 : -1) * (0.6 + Math.random() * 0.6), s * 0.45, 7), 0.16]); }
    for (const [pts, W] of paths) {
      const taper = (t) => W * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)) * (0.75 + 0.25 * Math.sin(t * 17));
      const f = new THREE.Mesh(ribbon(ctx, pts, taper, 0.03), flowM); f.renderOrder = 2; ctx.root.add(f);
      const h = new THREE.Mesh(ribbon(ctx, pts, (t) => (taper(t) * 4 + 0.35) * Math.sin(Math.PI * Math.min(1, 0.02 + t * 0.96)), 0.06), haloM); h.renderOrder = 3; ctx.root.add(h);
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1], d = Math.hypot(q.x - p.x, q.z - p.z) || 1, nx = -(q.z - p.z) / d, nz = (q.x - p.x) / d, w = taper(i / (pts.length - 1)) + 0.12;
        for (const sd of [-1, 1]) if (Math.random() < 0.8) { const cx = p.x + nx * w * sd, cz = p.z + nz * w * sd; crusts.push([cx, ctx.heightAt(cx, cz) + 0.02, cz, 0.6 + Math.random() * 0.8, Math.atan2(nz, nx)]); }
      }
    }
    if (ci % 2 === 0) ctx.addLight(new THREE.Vector3(x, ctx.heightAt(x, z) + 0.6, z), 0xff5a18, 6, 8);
    sparks.push(...main.filter((_, i) => i % 4 === 2));
  });
  const im = new THREE.InstancedMesh(crustG, crustM, crusts.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  crusts.forEach(([cx, cy, cz, sc, r], i) => { e.set((Math.random() - 0.5) * 0.5, r, (Math.random() - 0.5) * 0.6); q.setFromEuler(e); m4.compose(new THREE.Vector3(cx, cy, cz), q, new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, m4); });
  im.castShadow = true; im.receiveShadow = true; ctx.root.add(im);
  // 火星：從裂縫裡偶爾跳出來
  const spM = new THREE.PointsMaterial({ map: glowDot(), color: 0xffa040, size: 0.14, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const N = sparks.length * 4, sp = new Float32Array(N * 3), life = new Float32Array(N);
  const spG = new THREE.BufferGeometry(); spG.setAttribute('position', new THREE.BufferAttribute(sp, 3)); ctx.root.add(new THREE.Points(spG, spM));
  const vel = new Float32Array(N * 3);
  ctx.animate((t) => {
    flowT.offset.x = t * 0.05; flowT.offset.y = Math.sin(t * 0.3) * 0.03;
    haloM.opacity = 0.26 + Math.sin(t * 0.9) * 0.07 + Math.sin(t * 2.3) * 0.03;
    for (let i = 0; i < N; i++) {
      life[i] -= 1 / 60;
      if (life[i] <= 0) { if (Math.random() < 0.01) { const p = sparks[i % sparks.length]; sp[i * 3] = p.x; sp[i * 3 + 1] = ctx.heightAt(p.x, p.z) + 0.05; sp[i * 3 + 2] = p.z; vel[i * 3] = (Math.random() - 0.5) * 0.8; vel[i * 3 + 1] = 1.2 + Math.random() * 1.5; vel[i * 3 + 2] = (Math.random() - 0.5) * 0.8; life[i] = 1.2; } else { sp[i * 3 + 1] = -999; continue; } }
      vel[i * 3 + 1] -= 3 / 60; sp[i * 3] += vel[i * 3] / 60; sp[i * 3 + 1] += vel[i * 3 + 1] / 60; sp[i * 3 + 2] += vel[i * 3 + 2] / 60;
    }
    spG.attributes.position.needsUpdate = true;
  });
}
// 硫磺口：黃色結晶堆＋藍色硫磺火焰（夜裡才看得到的藍火）＋白煙
export function sulfurVent(ctx, { x, z, s = 1 }) {
  const y = ctx.heightAt(x, z);
  const g = new THREE.Group();
  const crystM = photoMat('sulfur_crust', 1, 1, { color: 0xe8e0a0, emissive: 0x302400, emissiveIntensity: 0.4 });
  const needle = keep(new THREE.MeshStandardMaterial({ color: 0xfff060, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.85, emissive: 0x605000, emissiveIntensity: 0.5 }));
  for (let k = 0; k < 14; k++) { const a = Math.random() * TAU, r = 0.3 + Math.random() * 0.9; const nd = new THREE.Mesh(new THREE.ConeGeometry(0.035 + Math.random() * 0.04, 0.25 + Math.random() * 0.35, 5), needle); nd.position.set(Math.cos(a) * r, 0.12, Math.sin(a) * r); nd.rotation.set((Math.random() - 0.5) * 0.9, 0, (Math.random() - 0.5) * 0.9); g.add(nd); }
  for (let k = 0; k < 7; k++) { const c = new THREE.Mesh(displace(new THREE.IcosahedronGeometry(0.4 + Math.random() * 0.4, 2), 0.2, 3, k), crystM); const a = k / 7 * TAU; c.position.set(Math.cos(a) * 0.9, 0.0, Math.sin(a) * 0.9); c.scale.y = 0.3; g.add(c); }
  const flameTex = once('blueFlame', () => cnv(64, 128, (gg) => { const gr = gg.createRadialGradient(32, 100, 2, 32, 80, 60); gr.addColorStop(0, 'rgba(220,240,255,1)'); gr.addColorStop(0.25, 'rgba(60,140,255,.9)'); gr.addColorStop(0.7, 'rgba(20,60,255,.3)'); gr.addColorStop(1, 'rgba(0,0,255,0)'); gg.fillStyle = gr; gg.beginPath(); gg.moveTo(32, 2); gg.bezierCurveTo(60, 50, 60, 110, 32, 126); gg.bezierCurveTo(4, 110, 4, 50, 32, 2); gg.fill(); }));
  const fl = []; for (let k = 0; k < 5; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); sp.center.set(0.5, 0.05); sp.position.set((Math.random() - 0.5) * 0.8, 0.1, (Math.random() - 0.5) * 0.8); g.add(sp); fl.push({ sp, ph: Math.random() * 6 }); }
  g.position.set(x, y, z); g.scale.setScalar(s); ctx.root.add(g);
  const l = ctx.addLight(new THREE.Vector3(x, y + 1, z), 0x3a7aff, 4, 8);
  ctx.animate((t) => { for (const f of fl) { const k = 0.8 + Math.sin(t * 9 + f.ph) * 0.25 + Math.sin(t * 23 + f.ph) * 0.1; f.sp.scale.set(0.6 * k, 1.6 * k, 1); } if (l) l.intensity = 4 * (0.85 + Math.sin(t * 11) * 0.15); });
  ctx.scene.add(createSteam(ctx, x, y, z));
}
export function createSteam(ctx, x, y, z) {
  const tex = once('steamPuff', () => cnv(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }));
  const grp = new THREE.Group(); const ps = [];
  for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xf0eee8, transparent: true, depthWrite: false })); grp.add(s); ps.push({ s, ph: i / 10 }); }
  ctx.animate((t) => { for (const p of ps) { const k = (t * 0.15 + p.ph) % 1; p.s.position.set(x + Math.sin(k * 4 + p.ph * 9) * 0.6 + k * 2, y + 0.8 + k * 7, z); p.s.scale.setScalar(1 + k * 5); p.s.material.opacity = Math.sin(k * Math.PI) * 0.35; } });
  return grp;
}
// 間歇泉：每隔幾秒噴出一道水柱與蒸氣
export function geyser(ctx, { x, z, every = 9, h = 9 }) {
  const y = ctx.heightAt(x, z);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.3, 6, 16), stdMat({ color: 0xd8c8a0, roughness: 0.9 }, { surface: { flat: 'sulfur_crust', steep: 'basalt_rock', scale: 1.5, photo: 0.8 } })); rim.rotation.x = Math.PI / 2; rim.position.set(x, y + 0.05, z); ctx.root.add(rim);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), stdMat({ color: 0x3ab0c8, roughness: 0.05, emissive: 0x0a4050, emissiveIntensity: 0.6 })); pool.rotation.x = -Math.PI / 2; pool.position.set(x, y + 0.08, z); ctx.root.add(pool);
  const tex = once('steamPuff', () => null);
  const ps = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 })); ctx.root.add(s); ps.push({ s, v: new THREE.Vector3(), life: 0 }); }
  let last = -every + 2, lastT = 0, burst = 0, wait = -1, waitGame = null;
  ctx.addInteract({ fun: 'geyser', x: x + 1.8, z, r: 2.2, label: () => (wait >= 0 ? '泉口在咕嘟咕嘟冒泡…' : '蹲下來等間歇泉噴發'), use: (game) => { if (wait >= 0) return; wait = 2.5; waitGame = game; game.toast?.('泉口開始咕嘟咕嘟冒泡，地面微微震動…'); game.player.shake = 0.02; } });
  ctx.animate((t) => {
    const dt = Math.min(0.05, t - lastT); lastT = t;
    if (wait >= 0) { wait -= Math.min(0.05, t - lastT); pool.position.y = y + 0.08 + Math.sin(t * 30) * 0.02; if (wait < 0) { last = t; burst = 3.2; if (waitGame) { waitGame.player.shake = 0.06; waitGame.toast?.('轟！熱水柱直衝天空，水花灑了你一身。'); } } }
    if (t - last > every && wait < 0) { last = t; burst = 2.2; }
    if (burst > 0) { burst -= dt; for (let k = 0; k < 3; k++) { const p = ps.find((q) => q.life <= 0); if (!p) break; p.life = 1; p.s.position.set(x, y + 0.3, z); p.v.set((Math.random() - 0.5) * 1.4, h * (0.9 + Math.random() * 0.4), (Math.random() - 0.5) * 1.4); } }
    for (const p of ps) { if (p.life <= 0) { p.s.material.opacity = 0; continue; } p.life -= dt * 0.45; p.v.y -= 9.8 * dt * 0.8; p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar(0.5 + (1 - p.life) * 4); p.s.material.opacity = p.life * 0.6; }
  });
}
// 火山口噴出的火山彈：拋物線飛出、拖著火光
export function lavaBombs(ctx, { x, y, z, n = 14 }) {
  const m = keep(new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false, fog: false }));
  const geo = new THREE.SphereGeometry(1.2, 6, 4);
  const L = []; for (let i = 0; i < n; i++) { const b = new THREE.Mesh(geo, m); b.visible = false; ctx.root.add(b); L.push({ b, v: new THREE.Vector3(), life: 0 }); }
  let last = 0, lastT = 0;
  ctx.animate((t) => {
    const dt = Math.min(0.05, t - lastT); lastT = t;
    if (t - last > 6 + Math.sin(t * 0.3) * 2) { last = t; for (const p of L) { p.life = 1; p.b.position.set(x, y, z); const a = Math.random() * TAU, sp = 6 + Math.random() * 12; p.v.set(Math.cos(a) * sp, 25 + Math.random() * 20, Math.sin(a) * sp); p.b.visible = true; } }
    for (const p of L) { if (p.life <= 0) { p.b.visible = false; continue; } p.life -= dt * 0.22; p.v.y -= 9.8 * dt; p.b.position.addScaledVector(p.v, dt); p.b.scale.setScalar(0.4 + p.life * 0.8); }
  });
}
export function basaltColumns(ctx, { x, z, n = 18, r = 3 }) {
  const geo = new THREE.CylinderGeometry(0.45, 0.48, 1, 6); geo.translate(0, 0.5, 0);
  const im = new THREE.InstancedMesh(geo, stdMat({ color: 0x2a2826, roughness: 0.85 }, { surface: { flat: 'volcanic', steep: 'rock', scale: 0.5, photo: 0.7 } }), n), m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r; const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; const h = 0.5 + (1 - d / r) * 3.5 + Math.random() * 1.2; m4.makeRotationY(Math.random()); m4.scale(new THREE.Vector3(1, h, 1)); m4.setPosition(px, ctx.heightAt(px, pz) - 0.2, pz); im.setMatrixAt(i, m4); }
  im.castShadow = im.receiveShadow = true; ctx.root.add(im);
  ctx.addCollider(x, z, r * 0.8);
}

// ================= 極光冰原：玻璃屋、冰釣小屋、馴鹿、雪地摩托、串燈、冰洞旗 =================
export function glassIgloo(ctx, { x, z, r = 2.6 }) {
  const y = ctx.heightAt(x, z), g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, TAU, 0, Math.PI / 2), keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.0, transparent: true, opacity: 0.22, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false })));
  g.add(glass);
  const frame = new THREE.Mesh(new THREE.SphereGeometry(r * 1.005, 12, 6, 0, TAU, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2a2a2a, wireframe: true })); g.add(frame);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.05, 0.5, 24), stdMat({ color: 0x6a5a4a, roughness: 0.9 })); base.position.y = 0.05; g.add(base);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 2), stdMat({ color: 0xf0ece4, roughness: 1 })); bed.position.set(0, 0.5, -0.3); g.add(bed);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 1.2), stdMat({ color: 0x8a2a2a, roughness: 1 })); blanket.position.set(0, 0.74, 0.1); g.add(blanket);
  const lampM = keep(new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false }));
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lampM); lamp.position.set(1, 0.9, -0.8); g.add(lamp);
  const floorGlow = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 24), keep(new THREE.MeshBasicMaterial({ color: 0xffa050, transparent: true, opacity: 0.35, toneMapped: false }))); floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.y = 0.31; g.add(floorGlow);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.7, 0.6), stdMat({ color: 0x4a3a2a })); door.position.set(0, 0.85, r - 0.1); g.add(door);
  g.position.set(x, y, z); g.rotation.y = Math.atan2(-x, -z); ctx.root.add(g);
  ctx.addLight(new THREE.Vector3(x, y + 1.2, z), 0xffa860, 5, 9);
  ctx.addCollider(x, z, r);
}
export function iceShanty(ctx, { x, z, color = '#b83a2a', rot = 0, enter = false }) {
  const y = ctx.heightAt(x, z), g = new THREE.Group();
  const wall = photoMat('log_wall', 1.2, 1, { color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.55) });
  const W = enter ? 3.2 : 2.4, D = enter ? 2.8 : 2, H = enter ? 2.3 : 2, T = 0.12;
  const roofG = new THREE.CylinderGeometry(0.01, W * 0.75, W + 0.2, 4, 1); roofG.rotateY(Math.PI / 4); roofG.scale(1, 0.35, D / W * 1.06);
  const roof = new THREE.Mesh(roofG, photoMat('corrugated_metal', 2, 1, { color: 0x5a5a5a, roughness: 0.6 })); roof.position.y = H + 0.4; g.add(roof);
  const snowcap = new THREE.Mesh(roofG, stdMat({ color: 0xf4f8ff, roughness: 0.9 }, { surface: { flat: 'snow', steep: 'snow', scale: 1, photo: 0.6 } })); snowcap.scale.set(1.02, 0.6, 1.02); snowcap.position.y = H + 0.52; g.add(snowcap);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6), stdMat({ color: 0x555, metalness: 0.6 })); pipe.position.set(W * 0.33, H + 0.8, -0.4); g.add(pipe);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5), keep(new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false }))); win.position.set(W * 0.2, 1.3, D / 2 + 0.01); g.add(win);
  if (!enter) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wall); body.position.y = H / 2; g.add(body);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.4), photoMat('planks', 0.3, 0.6, { color: 0x3a2a1a })); door.position.set(-0.6, 0.7, D / 2 + 0.01); g.add(door);
  }
  g.position.set(x, y, z); g.rotation.y = rot; g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
  const wp = new THREE.Vector3(W * 0.33, H + 1.3, -0.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).add(g.position);
  ctx.root.add(createSteam(ctx, wp.x, wp.y - 0.8, wp.z));
  if (!enter) { ctx.addCollider(x, z, 1.6); return; }
  // ---- 走得進去的冰釣小屋 ----
  g.updateMatrixWorld(true);
  const W2 = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(g.matrixWorld);
  const box = (w, h, d, px, py, pz, m = wall) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  const DX = -0.6, DW = 1.2; // 門洞位置（夠寬，搖桿也走得進去）
  box(DX - DW / 2 + W / 2, H, T, (-W / 2 + DX - DW / 2) / 2, H / 2, D / 2); box(W / 2 - (DX + DW / 2), H, T, (W / 2 + DX + DW / 2) / 2, H / 2, D / 2); box(DW, H - 1.9, T, DX, 1.9 + (H - 1.9) / 2, D / 2);
  box(W, H, T, 0, H / 2, -D / 2); box(T, H, D, -W / 2, H / 2, 0); box(T, H, D, W / 2, H / 2, 0);
  // 地板中間鋸開一個真的冰洞（往下看得到水面，可以在小屋裡釣魚）
  const HX = 0.5, HZ = -0.3, HR = 0.3;
  const fs = new THREE.Shape(); fs.moveTo(-(W - 0.2) / 2, -(D - 0.2) / 2); fs.lineTo((W - 0.2) / 2, -(D - 0.2) / 2); fs.lineTo((W - 0.2) / 2, (D - 0.2) / 2); fs.lineTo(-(W - 0.2) / 2, (D - 0.2) / 2);
  const hp = new THREE.Path(); hp.absarc(HX, -HZ, HR, 0, TAU, true); fs.holes.push(hp);
  const fg = new THREE.ShapeGeometry(fs, 24); { const p = fg.attributes.position, uv = fg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + W / 2) / W, (p.getY(i) + D / 2) / D); }
  const floor = new THREE.Mesh(fg, photoMat('planks', 1.5, 1.2, { color: 0x8a6a4a })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.06; floor.receiveShadow = true; g.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, D - 0.2), photoMat('planks', 1.5, 1.2, { color: 0x6a4a30 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H - 0.02; g.add(ceil);
  // 門
  const doorPivot = new THREE.Group(); doorPivot.position.set(DX - DW / 2, 0, D / 2); g.add(doorPivot);
  const door = new THREE.Mesh(new THREE.BoxGeometry(DW, 1.9, 0.05), photoMat('planks', 0.3, 0.6, { color: 0x3a2a1a })); door.position.set(DW / 2, 0.95, 0); doorPivot.add(door);
  // 地板上的冰洞（發藍光）＋小凳＋插在冰上的冰釣竿
  // 冰洞內壁：半透明藍冰往下延伸到水面以下，洞底透出幽藍微光
  const holeWall = new THREE.Mesh(new THREE.CylinderGeometry(HR, HR * 0.9, 2, 20, 1, true).translate(0, -1, 0), keep(new THREE.MeshStandardMaterial({ color: 0x6a94b0, roughness: 0.3, side: THREE.BackSide, emissive: 0x0a2a4a, emissiveIntensity: 0.5 })));
  holeWall.position.set(HX, 0.06, HZ); g.add(holeWall);
  const hole = holeWall; // 動畫沿用：內壁微微呼吸發光
  const pool = new THREE.Mesh(new THREE.CircleGeometry(HR * 0.95, 20), keep(new THREE.MeshStandardMaterial({ color: 0x06243a, roughness: 0.1, transparent: true, opacity: 0.72, depthWrite: false })));
  pool.rotation.x = -Math.PI / 2; pool.position.set(HX, 0.02 - y, HZ); pool.renderOrder = 3; g.add(pool);   // 洞裡的深藍水色（世界高度約 0）
  const rimI = new THREE.Mesh(new THREE.TorusGeometry(HR, 0.05, 6, 20), stdMat({ color: 0xd8e8f4, roughness: 0.4 })); rimI.rotation.x = Math.PI / 2; rimI.position.set(HX, 0.08, HZ); g.add(rimI);
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.4, 10), photoMat('planks', 0.3, 0.3, { color: 0x7a5034 })); stool.position.set(-0.2, 0.26, -0.4); g.add(stool);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.9, 5), stdMat({ color: 0x2a2a2a })); rod.position.set(0.25, 0.4, -0.3); rod.rotation.z = -0.9; g.add(rod);
  const bench = box(W - 0.3, 0.08, 0.5, 0, 0.45, -D / 2 + 0.35, photoMat('planks', 1, 0.3, { color: 0x7a5034 }));
  // 鑄鐵小火爐
  const iron = stdMat({ color: 0x1a1a1a, metalness: 0.7, roughness: 0.55 });
  const stove = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.6, 14), iron); stove.position.set(W / 2 - 0.4, 0.36, -0.4); g.add(stove);
  const stovePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, H - 0.66, 8), iron); stovePipe.position.set(W / 2 - 0.4, 0.66 + (H - 0.66) / 2, -0.4); g.add(stovePipe);
  const grate = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.14), keep(new THREE.MeshBasicMaterial({ color: 0xff7a2a, toneMapped: false }))); grate.position.set(W / 2 - 0.65, 0.3, -0.4); grate.rotation.y = -Math.PI / 2; g.add(grate);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 10), stdMat({ color: 0x2a5a8a, roughness: 0.4 })); mug.position.set(W / 2 - 0.4, 0.71, -0.4); g.add(mug);
  // 牆上的小燈＋釣具
  const lampL = ctx.addLight(W2(0, H - 0.4, 0), 0xffb060, 2.4, 5);
  const net = new THREE.Mesh(new THREE.CircleGeometry(0.25, 12), stdMat({ map: weaveTex(), color: 0xd8c8a0, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })); net.position.set(-W / 2 + 0.08, 1.4, -0.2); net.rotation.y = Math.PI / 2; g.add(net);
  // 平台、碰撞
  const c = W2(0, 0, 0); ctx.addPlatform({ x: c.x, z: c.z, y: y + 0.06, w: W - 0.2, d: D - 0.2, rot });
  const pts = [];
  for (let t = -W / 2; t <= W / 2 + 0.01; t += 0.2) { pts.push([t, -D / 2]); if (Math.abs(t - DX) >= DW / 2 + 0.04) pts.push([t, D / 2]); }
  pts.push([DX - DW / 2 - 0.04, D / 2], [DX + DW / 2 + 0.04, D / 2]);   // 門框兩側
  for (let t = -D / 2; t <= D / 2 + 0.01; t += 0.2) { pts.push([-W / 2, t]); pts.push([W / 2, t]); }
  for (const [lx, lz] of pts) { const p = W2(lx, 0, lz); ctx.addCollider(p.x, p.z, 0.06); }
  for (const [lx, lz, r] of [[W / 2 - 0.4, -0.4, 0.35], [0.5, -0.3, 0.3], [0, -D / 2 + 0.35, 0.25]]) { const p = W2(lx, 0, lz); ctx.addCollider(p.x, p.z, r); }
  const dp = W2(DX, 0, D / 2); const doorCol = { x: dp.x, z: dp.z, r: 0.55, parent: null }; ctx.world.colliders.push(doorCol);
  const st = { door: false, doorT: 0, fire: false, fireT: 0.2 };
  const di = W2(DX, 0, D / 2 + 0.4);
  ctx.addInteract({ fun: 'shanty', x: di.x, z: di.z, r: 1.3, label: () => (st.door ? '關上小屋的門' : '打開冰釣小屋的門'), use: (game) => { st.door = !st.door; doorCol.r = st.door ? 0 : 0.55; if (st.door) game.toast?.('小屋裡比外面暖多了，地板中間鑿了一個冰洞，進去就能釣魚！'); } });
  const si = W2(W / 2 - 0.9, 0, -0.3);
  ctx.addInteract({ fun: 'stove', x: si.x, z: si.z, r: 0.9, label: () => (st.fire ? '關小爐火' : '點燃小火爐，熱一杯可可'), use: (game) => { st.fire = !st.fire; AudioEngine.crackle?.(); if (st.fire) { game.toast?.('鐵爐慢慢變紅，杯子裡的可可冒著熱氣。'); Reward.buff(game, 'treat_fire', 'shanty_fire'); } } });
  const hi = W2(HX, 0, HZ);
  ctx.world.castSnaps?.push({ x: hi.x, z: hi.z });
  const SEEN = ['一條極地鱈魚慢慢游過冰洞下方。', '冰洞下面一片深藍，什麼都沒有…', '一群小魚被光吸引，在洞口打轉。', '好像有一個很大的影子在更深的地方經過。'];
  ctx.addInteract({ x: hi.x, z: hi.z, r: 0.7, label: '往冰洞裡看', use: (game) => game.toast?.(SEEN[(Math.random() * SEEN.length) | 0]) });
  ctx.animate((t) => {
    st.doorT += ((st.door ? 1 : 0) - st.doorT) * 0.12; doorPivot.rotation.y = st.doorT * 1.5;
    st.fireT += ((st.fire ? 1 : 0.2) - st.fireT) * 0.04;
    grate.material.color.setRGB(1, 0.35 + st.fireT * 0.3, 0.1).multiplyScalar(0.3 + st.fireT * (0.8 + Math.sin(t * 9) * 0.1));
    hole.material.emissiveIntensity = 0.4 + Math.sin(t * 1.3) * 0.15;
    if (lampL) lampL.intensity = 4 + st.fireT * 4;
  });
}
export function reindeer(ctx, { x, z, rot = 0 }) {
  const y = ctx.heightAt(x, z), g = new THREE.Group();
  const fur = stdMat({ color: 0x6a5240, roughness: 1 }), pale = stdMat({ color: 0xd8ccb8, roughness: 1 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.9, 4, 10), fur); body.rotation.x = Math.PI / 2; body.position.y = 1.05; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.7, 8), pale); neck.position.set(0, 1.35, 0.6); neck.rotation.x = 0.7; g.add(neck);
  const hp = new THREE.Group(); hp.position.set(0, 1.55, 0.8); g.add(hp);
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.3, 4, 8), fur); head.rotation.x = 1.3; head.position.set(0, 0, 0.15); hp.add(head);
  const antM = stdMat({ color: 0xc8b090, roughness: 0.8 });
  for (const sx of [-1, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.025, 4, 10, Math.PI * 0.8), antM); a.position.set(sx * 0.12, 0.35, -0.05); a.rotation.set(0, sx * 1.3, 0.4 * sx); hp.add(a); const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.25, 4), antM); tine.position.set(sx * 0.2, 0.45, 0.1); tine.rotation.x = -0.5; hp.add(tine); }
  for (const [lx, lz] of [[-0.18, 0.45], [0.18, 0.45], [-0.18, -0.45], [0.18, -0.45]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.85, 5), fur); l.position.set(lx, 0.45, lz); g.add(l); }
  g.position.set(x, y, z); g.rotation.y = rot; g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
  const ph = Math.random() * 9;
  let pet = -1;
  ctx.addInteract({ fun: 'reindeer', x, z, r: 2.0, label: '摸摸馴鹿', use: (game) => { pet = 0; game.toast?.(['馴鹿舒服地閉上眼睛。', '馴鹿用鼻子蹭了蹭你的手套。', '馴鹿噴了一口白氣。'][(Math.random() * 3) | 0]); } });
  ctx.animate(() => { if (pet < 0) return; pet += 1 / 60; hp.rotation.z = Math.sin(pet * 9) * 0.25 * Math.max(0, 1 - pet / 1.5); if (pet > 1.5) { pet = -1; hp.rotation.z = 0; } });
  ctx.animate((t) => { const k = Math.sin(t * 0.25 + ph); const down = k > 0.2 ? 1 : 0; hp.position.y += ((down ? 0.6 : 1.55) - hp.position.y) * 0.03; hp.rotation.x += ((down ? 0.9 : 0) - hp.rotation.x) * 0.03; neck.rotation.x = 0.7 + (1.55 - hp.position.y) * 0.8; });
  ctx.addCollider(x, z, 0.8);
}
export function snowmobile(ctx, { x, z, rot = 0 }) {
  const y = ctx.heightAt(x, z), g = new THREE.Group();
  const paint = stdMat({ color: 0xd8302a, roughness: 0.35, metalness: 0.3 }), dark = stdMat({ color: 0x1a1a1a, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 2), paint); body.position.y = 0.55; g.add(body);
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.45, 0.9, 4), paint); nose.rotation.x = -Math.PI / 2; nose.rotation.y = Math.PI / 4; nose.position.set(0, 0.55, 1.35); nose.scale.set(1, 1, 0.6); g.add(nose);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 1), dark); seat.position.set(0, 0.9, -0.3); g.add(seat);
  const shield = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.4), keep(new THREE.MeshStandardMaterial({ color: 0x223040, transparent: true, opacity: 0.5, roughness: 0.05 }))); shield.position.set(0, 1.05, 0.55); shield.rotation.x = -0.5; g.add(shield);
  for (const sx of [-0.45, 0.45]) { const ski = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 1.3), dark); ski.position.set(sx, 0.05, 1.1); g.add(ski); }
  const track = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 1.4), dark); track.position.set(0, 0.2, -0.5); g.add(track);
  const lightM = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), new THREE.MeshBasicMaterial({ color: 0xfff4d8, toneMapped: false })); lightM.position.set(0, 0.6, 1.72); g.add(lightM);
  g.position.set(x, y, z); g.rotation.y = rot; g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
  ctx.addCollider(x, z, 1.1);
}
export function stringLights(ctx, pts, colors = [0xffd890, 0xff8a5a, 0x8ad8ff, 0xa8ff8a]) {
  const bulbGeo = new THREE.SphereGeometry(0.06, 6, 4);
  const mats = colors.map((c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
  const lm = new THREE.LineBasicMaterial({ color: 0x222222 });
  const bulbs = [];
  for (let s = 0; s < pts.length - 1; s++) {
    const a = pts[s], b = pts[s + 1], line = [];
    for (let i = 0; i <= 20; i++) { const k = i / 20; const v = new THREE.Vector3(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * 0.5, a[2] + (b[2] - a[2]) * k); line.push(v); if (i % 2 === 1) { const m = new THREE.Mesh(bulbGeo, mats[(i + s) % mats.length]); m.position.copy(v).y -= 0.07; ctx.root.add(m); bulbs.push(m); } }
    ctx.root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(line), lm));
  }
  ctx.animate((t) => { bulbs.forEach((b, i) => { b.visible = Math.sin(t * 1.5 + i * 0.7) > -0.85; }); });
}

// ================= 水上屋：茅草屋改造、插入式泳池、提基火把、躺椅毛巾、獨木舟、梯子、跳躍海豚、海面花瓣 =================
// 水上屋：空心可進入。木門可開關、後牆大窗直接看出去是真的海；屋內柚木地板、竹牆、藤編天花板、
// 掛蚊帳的床、藤椅、桌燈（可開關）、吊扇（可開關）、兩幅掛畫、地毯、角落木箱（打開有老漁夫的筆記）
const FISHING_NOTES = [
  '老漁夫的筆記：「拋進水面的氣泡圈，就是 Perfect Cast，魚會來得更快。」',
  '老漁夫的筆記：「稀有魚挑時間也挑天氣，圖鑑裡的剪影提示要看仔細。」',
  '老漁夫的筆記：「張力條變紅就鬆一下線，硬拉只會斷線。」',
  '老漁夫的筆記：「魚跳出水面甩頭時，往反方向壓竿。」',
  '老漁夫的筆記：「每張地圖都有絕美取景點，走過去拍張明信片吧。」',
];
export function villaHut(ctx, { x, y, z, rot = 0, funs = { door: 'door', lamp: 'lamp', fan: 'fan', chest: 'chest' } }) {
  const g = new THREE.Group();
  const wallM = photoMat('planks', 2, 1, { color: 0xd8aa80, emissive: 0x3a2412, emissiveIntensity: 0.6 });
  const W = 5, D = 4, H = 2.6, T = 0.12;
  const box = (w, h, d, px, py, pz, m = wallM) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  // 外牆：前牆（門洞 1.1 m）、後牆（大窗 2.6×1.2）、左右牆
  box(1.95, H, T, -1.525, H / 2, D / 2); box(1.95, H, T, 1.525, H / 2, D / 2); box(1.1, H - 2.05, T, 0, (H + 2.05) / 2, D / 2);
  box(W, 0.8, T, 0, 0.4, -D / 2); box(W, H - 2.0, T, 0, 2.0 + (H - 2.0) / 2, -D / 2); box(1.2, 1.2, T, -1.9, 1.4, -D / 2); box(1.2, 1.2, T, 1.9, 1.4, -D / 2);
  box(T, H, D, -W / 2, H / 2, 0); box(T, H, D, W / 2, H / 2, 0);
  // 室內面材
  const bamboo = photoMat('bamboo_wall', 2.4, 1.2, { color: 0xe8d8b8 });
  const inner = (w, h, px, py, pz, ry) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bamboo); o.position.set(px, py, pz); o.rotation.y = ry; o.receiveShadow = true; g.add(o); return o; };
  inner(D - 0.2, H, -W / 2 + 0.07, H / 2, 0, Math.PI / 2); inner(D - 0.2, H, W / 2 - 0.07, H / 2, 0, -Math.PI / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, D - 0.2), photoMat('teak_floor', 2, 1.6, { roughness: 0.4 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.025; floor.receiveShadow = true; g.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, D - 0.2), photoMat('rattan', 3, 2.4, { color: 0xd8c8a8 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H - 0.02; g.add(ceil);
  // 屋頂
  const tt = thatchTex().clone(); tt.repeat.set(5, 2); tt.needsUpdate = true;
  const roofG = new THREE.ConeGeometry(4.4, 2.8, 4, 3); roofG.rotateY(Math.PI / 4); roofG.scale(1, 1, 0.8);
  const roof = new THREE.Mesh(roofG, stdMat({ map: tt, roughness: 1 })); roof.position.y = 4; roof.castShadow = true; g.add(roof);
  const eave = new THREE.Mesh(new THREE.ConeGeometry(4.6, 0.4, 4, 1, true), stdMat({ map: tt, roughness: 1, side: THREE.DoubleSide })); eave.rotation.y = Math.PI / 4; eave.scale.set(1, 1, 0.8); eave.position.y = 2.75; g.add(eave);
  const frameM = stdMat({ color: 0x4a3020, roughness: 0.8 });
  // 前牆窗（從外面看是拉上窗簾、透出暖光）
  const winT = once('villaWin', () => cnv(64, 64, (gg, w, h) => { const gr = gg.createRadialGradient(32, 40, 2, 32, 36, 40); gr.addColorStop(0, '#ffe0a0'); gr.addColorStop(0.5, '#e08a40'); gr.addColorStop(1, '#5a2a10'); gg.fillStyle = gr; gg.fillRect(0, 0, w, h); gg.fillStyle = 'rgba(250,240,220,.75)'; gg.beginPath(); gg.moveTo(0, 0); gg.quadraticCurveTo(14, 30, 6, 64); gg.lineTo(0, 64); gg.fill(); gg.beginPath(); gg.moveTo(64, 0); gg.quadraticCurveTo(50, 30, 58, 64); gg.lineTo(64, 64); gg.fill(); }));
  const winM = keep(new THREE.MeshStandardMaterial({ map: winT, emissiveMap: winT, color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }));
  for (const wx of [-1.4, 1.4]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), winM); w.position.set(wx, 1.5, D / 2 + T / 2 + 0.005); g.add(w);
    const fh = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.06), frameM); fh.position.set(wx, 1.5, D / 2 + 0.1); g.add(fh);
    const fv = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.06), frameM); fv.position.set(wx, 1.5, D / 2 + 0.1); g.add(fv);
    for (const sx of [-0.75, 0.75]) { const sh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 0.05), photoMat('planks', 0.3, 1, { color: 0x3a7a8a })); sh.position.set(wx + sx, 1.5, D / 2 + 0.11); g.add(sh); }
    const wi = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), stdMat({ color: 0xf0e8d8, roughness: 1 })); wi.position.set(wx, 1.5, D / 2 - T / 2 - 0.005); wi.rotation.y = Math.PI; g.add(wi); // 室內看是窗簾
  }
  // 後牆大窗框（沒有玻璃，直接看海）
  for (const [fw, fh2, fx, fy] of [[2.7, 0.08, 0, 2.0], [2.7, 0.08, 0, 0.8], [0.08, 1.2, -1.32, 1.4], [0.08, 1.2, 1.32, 1.4], [0.06, 1.2, 0, 1.4]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(fw, fh2, 0.18), frameM); f.position.set(fx, fy, -D / 2); g.add(f); }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 0.4), photoMat('teak_floor', 1, 0.2)); sill.position.set(0, 0.82, -D / 2 + 0.12); g.add(sill);
  // 門：鉸鏈在左側，可以開關
  const doorPivot = new THREE.Group(); doorPivot.position.set(-0.52, 0, D / 2); g.add(doorPivot);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.04, 0.06), photoMat('planks', 0.4, 1, { color: 0x7a5034 })); door.position.set(0.52, 1.02, 0); door.castShadow = true; doorPivot.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), stdMat({ color: 0xc8a040, metalness: 0.8, roughness: 0.3 })); knob.position.set(0.9, 1, 0.06); doorPivot.add(knob);
  const knob2 = knob.clone(); knob2.position.z = -0.06; doorPivot.add(knob2);
  const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), keep(new THREE.MeshBasicMaterial({ color: 0xffd090, toneMapped: false }))); sconce.position.set(0.85, 2.2, D / 2 + 0.15); g.add(sconce);
  // ---- 室內 ----
  const teak = photoMat('teak_floor', 0.6, 0.6, { color: 0xc89870 });
  const linen = photoMat('linen', 1, 1, { color: 0xfffaf0 });
  // 床（靠左後角）＋枕頭＋毯子＋蚊帳
  const bx = -1.35, bz = -0.75;
  box(1.6, 0.32, 2.1, bx, 0.18, bz, teak); box(1.5, 0.2, 2.0, bx, 0.44, bz, linen);
  for (const px of [-0.38, 0.38]) { const pl = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.38, 4, 8), linen); pl.rotation.z = Math.PI / 2; pl.position.set(bx + px, 0.62, bz - 0.8); g.add(pl); }
  box(1.52, 0.04, 0.7, bx, 0.56, bz + 0.55, stdMat({ color: 0x2a8ab0, roughness: 0.9 }));
  const headboard = box(1.6, 0.9, 0.08, bx, 0.75, bz - 1.04, photoMat('rattan', 1, 0.6, { color: 0xd8b888 }));
  const net = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.1, 16, 1, true), keep(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, roughness: 1 }))); net.position.set(bx, 1.55, bz); g.add(net);
  // 床頭桌＋桌燈（藤編燈罩）
  box(0.45, 0.5, 0.4, bx + 1.05, 0.25, bz - 0.75, teak);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.25, 14, 1, true), keep(new THREE.MeshStandardMaterial({ map: photoMat('rattan', 0.5, 0.3).map, color: 0xffffff, emissive: 0xffa850, emissiveIntensity: 1.2, side: THREE.DoubleSide }))); shade.position.set(bx + 1.05, 0.82, bz - 0.75); g.add(shade);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.22, 8), frameM); lampStem.position.set(bx + 1.05, 0.6, bz - 0.75); g.add(lampStem);
  // 藤椅＋小茶几
  const rat = photoMat('rattan', 0.6, 0.6, { color: 0xd8b888 });
  const chair = new THREE.Group(); chair.position.set(1.55, 0, -1.2); chair.rotation.y = -0.6; g.add(chair);
  { const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.42, 16), rat); seat.position.y = 0.21; chair.add(seat);
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.75, 16, 1, true, Math.PI * 0.55, Math.PI * 0.9), keep(new THREE.MeshStandardMaterial({ map: rat.map, color: 0xd8b888, side: THREE.DoubleSide }))); back.position.y = 0.75; chair.add(back);
    const cush = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 16), stdMat({ color: 0xe86a4a, roughness: 1 })); cush.position.y = 0.46; chair.add(cush); }
  box(0.5, 0.45, 0.5, 0.75, 0.225, -1.45, teak);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.09, 12), stdMat({ color: 0xf0f0e8, roughness: 0.3 })); cup.position.set(0.7, 0.5, -1.45); g.add(cup);
  // 掛畫
  const artM = (n) => keep(new THREE.MeshStandardMaterial({ map: decorTex('art_' + n), roughness: 0.6 }));
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), artM('seascape')); p1.position.set(-W / 2 + 0.09, 1.6, 0.6); p1.rotation.y = Math.PI / 2; g.add(p1);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.73), artM('fish_print')); p2.position.set(W / 2 - 0.09, 1.6, 0.3); p2.rotation.y = -Math.PI / 2; g.add(p2);
  for (const [pp, w2, h2] of [[p1, 1.2, 0.8], [p2, 1.1, 0.73]]) { const fr = new THREE.Mesh(new THREE.BoxGeometry(w2 + 0.08, h2 + 0.08, 0.03), frameM); fr.position.copy(pp.position); fr.rotation.copy(pp.rotation); fr.translateZ(-0.02); g.add(fr); }
  // 地毯
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), stdMat({ map: weaveTex(), color: 0xc87a4a, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0.6, 0.03, 0.3); g.add(rug);
  // 吊扇
  const fan = new THREE.Group(); fan.position.set(0.3, H - 0.35, 0.1); g.add(fan);
  { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), frameM); rod.position.y = 0.17; fan.add(rod);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 12), frameM); fan.add(hub);
    for (let k = 0; k < 4; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.015, 0.16), rat); bl.position.set(Math.cos(k * Math.PI / 2) * 0.45, -0.02, Math.sin(k * Math.PI / 2) * 0.45); bl.rotation.y = -k * Math.PI / 2; bl.rotation.x = 0.15; fan.add(bl); } }
  // 木箱（藏寶箱）
  const chest = new THREE.Group(); chest.position.set(1.85, 0, 1.25); chest.rotation.y = -Math.PI / 2; g.add(chest);
  const chestM = photoMat('wood_crate', 0.6, 0.4, { color: 0x9a6a40 });
  { const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.42, 0.5), chestM); body.position.y = 0.21; chest.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 0.52), stdMat({ color: 0x3a3a3a, metalness: 0.7 })); band.position.y = 0.3; chest.add(band); }
  const lid = new THREE.Group(); lid.position.set(0, 0.42, -0.25); chest.add(lid);
  { const lt = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.8, 12, 1, false, 0, Math.PI), chestM); lt.rotation.z = Math.PI / 2; lt.position.z = 0.25; lid.add(lt); }
  const glint = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), keep(new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false }))); glint.position.set(0, 0.38, 0); glint.visible = false; chest.add(glint);
  g.position.set(x, y, z); g.rotation.y = rot; ctx.root.add(g); g.updateMatrixWorld(true);
  const W2 = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(g.matrixWorld);
  // 燈：門燈（外）＋室內暖光（桌燈）
  const lp = W2(0.85, 2.2, D / 2 + 0.8); ctx.addLight(lp, 0xffb070, 4, 7);
  const inL = ctx.addLight(W2(-0.2, 1.6, -0.5), 0xffb468, 3.2, 6);
  // 牆的碰撞（沿牆一排小圓，門洞另外一顆，開門時移除）
  const wallPts = [];
  for (let t = -W / 2; t <= W / 2 + 0.01; t += 0.35) { wallPts.push([t, -D / 2]); if (Math.abs(t) > 0.62) wallPts.push([t, D / 2]); }
  for (let t = -D / 2; t <= D / 2 + 0.01; t += 0.35) { wallPts.push([-W / 2, t]); wallPts.push([W / 2, t]); }
  for (const [lx, lz] of wallPts) { const p = W2(lx, 0, lz); ctx.addCollider(p.x, p.z, 0.12); }
  { const p = W2(bx, 0, bz); ctx.addCollider(p.x, p.z, 0.75); const q = W2(bx, 0, bz + 0.55); ctx.addCollider(q.x, q.z, 0.6); }
  { const p = W2(1.55, 0, -1.2); ctx.addCollider(p.x, p.z, 0.35); }
  const dp = W2(0, 0, D / 2); const doorCol = { x: dp.x, z: dp.z, r: 0.5, parent: null }; ctx.world.colliders.push(doorCol);
  // ---- 互動 ----
  const st = { door: false, doorT: 0, lamp: true, fan: true, chest: false, chestT: 0 };
  const toast = (game, m) => game.hud?.toast?.(m) ?? game.toast?.(m);
  const di = W2(0, 0, D / 2 + 0.2);
  ctx.addInteract({ fun: funs.door, x: di.x, z: di.z, r: 1.7, label: () => (st.door ? '關門' : '開門'), use: () => { st.door = !st.door; doorCol.r = st.door ? 0 : 0.5; } });
  const li = W2(bx + 1.05, 0, bz - 0.4);
  ctx.addInteract({ fun: funs.lamp, x: li.x, z: li.z, r: 1.3, label: () => (st.lamp ? '關掉桌燈' : '打開桌燈'), use: () => { st.lamp = !st.lamp; shade.material.emissiveIntensity = st.lamp ? 1.2 : 0.05; if (inL) inL.visible = st.lamp; } });
  const fi = W2(0.3, 0, 0.4);
  ctx.addInteract({ fun: funs.fan, x: fi.x, z: fi.z, r: 0.9, label: () => (st.fan ? '關掉吊扇' : '打開吊扇'), use: () => { st.fan = !st.fan; } });
  const ci = W2(1.3, 0, 1.25);
  ctx.addInteract({ fun: funs.chest, x: ci.x, z: ci.z, r: 1.1, label: () => (st.chest ? '蓋上木箱' : '打開木箱'), use: (game) => { st.chest = !st.chest; if (st.chest) { toast(game, FISHING_NOTES[(Math.random() * FISHING_NOTES.length) | 0]); if (Reward.daily('villa_chest')) { Save.data.baits.bait_mealworm = (Save.data.baits.bait_mealworm || 0) + 5; Save.save(); setTimeout(() => game.toast?.('箱底還有一包麵包蟲餌（+5），今天的份拿走吧！', 'ok'), 1800); } } } });
  let fanV = 1;
  ctx.animate((t, dt = 1 / 60) => {
    st.doorT += ((st.door ? 1 : 0) - st.doorT) * 0.12; doorPivot.rotation.y = st.doorT * 1.65;
    st.chestT += ((st.chest ? 1 : 0) - st.chestT) * 0.12; lid.rotation.x = -st.chestT * 1.9; glint.visible = st.chestT > 0.3; glint.scale.setScalar(0.8 + Math.sin(t * 6) * 0.2);
    fanV += ((st.fan ? 1 : 0) - fanV) * 0.02; fan.rotation.y += fanV * 0.12;
    net.rotation.y = Math.sin(t * 0.8) * 0.02 * (0.3 + fanV);
  });
}
// 泳池馬賽克磁磚（藍白小方磚＋磚縫）
const poolTileTex = () => once('poolTile', () => { const t = cnv(256, 256, (g) => {
  g.fillStyle = '#e8f4f8'; g.fillRect(0, 0, 256, 256);
  const cols = ['#2a9ac8', '#3ab0d8', '#1a88b8', '#48bce0', '#2aa4d0'];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = cols[(x * 7 + y * 13 + ((x * y) % 5)) % cols.length]; g.fillRect(x * 16 + 1.5, y * 16 + 1.5, 13, 13); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
// 露台上的插入式泳池：柚木外牆＋石材壓邊、池內藍色馬賽克、半透明池水、不鏽鋼扶梯
export function plungePool(ctx, { x, y, z, w = 3, d = 2 }) {
  const g = new THREE.Group(); g.position.set(x, y, z); ctx.root.add(g);
  const Hh = 0.55, R = 0.22;                       // 池壁高度、壓邊寬
  const side = photoMat('teak_floor', 2, 0.4, { color: 0xc89870 });
  const cope = photoMat('ancient_stone', 1.5, 0.3, { color: 0xf4ece0 });
  const tile = (rx, ry) => { const t = poolTileTex().clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return keep(new THREE.MeshStandardMaterial({ map: t, roughness: 0.2, metalness: 0 })); };
  const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  // 外牆四面（中空）
  add(new THREE.BoxGeometry(w + R * 2, Hh, R), side, 0, Hh / 2, -(d + R) / 2);
  add(new THREE.BoxGeometry(w + R * 2, Hh, R), side, 0, Hh / 2, (d + R) / 2);
  add(new THREE.BoxGeometry(R, Hh, d), side, -(w + R) / 2, Hh / 2, 0);
  add(new THREE.BoxGeometry(R, Hh, d), side, (w + R) / 2, Hh / 2, 0);
  // 石材壓邊
  add(new THREE.BoxGeometry(w + R * 2 + 0.06, 0.06, R + 0.06), cope, 0, Hh + 0.03, -(d + R) / 2);
  add(new THREE.BoxGeometry(w + R * 2 + 0.06, 0.06, R + 0.06), cope, 0, Hh + 0.03, (d + R) / 2);
  add(new THREE.BoxGeometry(R + 0.06, 0.06, d), cope, -(w + R) / 2, Hh + 0.03, 0);
  add(new THREE.BoxGeometry(R + 0.06, 0.06, d), cope, (w + R) / 2, Hh + 0.03, 0);
  // 池內：磁磚池底＋四面內壁
  const floor = add(new THREE.PlaneGeometry(w, d), tile(w * 2, d * 2), 0, 0.02, 0); floor.rotation.x = -Math.PI / 2;
  for (const [pw, px, pz, ry] of [[w, 0, -d / 2 + 0.001, 0], [w, 0, d / 2 - 0.001, Math.PI], [d, -w / 2 + 0.001, 0, Math.PI / 2], [d, w / 2 - 0.001, 0, -Math.PI / 2]]) {
    const m = add(new THREE.PlaneGeometry(pw, Hh), tile(pw * 2, Hh * 2), px, Hh / 2, pz); m.rotation.y = ry;
  }
  // 腰線：池壁上緣一圈深藍磚
  const band = keep(new THREE.MeshStandardMaterial({ color: 0x14507a, roughness: 0.3 }));
  for (const [pw, px, pz, ry] of [[w, 0, -d / 2 + 0.003, 0], [w, 0, d / 2 - 0.003, Math.PI], [d, -w / 2 + 0.003, 0, Math.PI / 2], [d, w / 2 - 0.003, 0, -Math.PI / 2]]) {
    const m = add(new THREE.PlaneGeometry(pw, 0.08), band, px, Hh - 0.1, pz); m.rotation.y = ry;
  }
  // 池水：半透明、看得到池底磁磚
  const water = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 16, 10), keep(new THREE.MeshPhysicalMaterial({ color: 0x5ad8f0, emissive: 0x0a6a8a, emissiveIntensity: 0.35, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false })));
  water.rotation.x = -Math.PI / 2; water.position.y = Hh - 0.12; water.renderOrder = 2; g.add(water);
  const p = water.geometry.attributes.position;
  ctx.animate((t) => { for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4 + t * 2) * 0.01 + Math.cos(p.getY(i) * 5 + t * 1.6) * 0.01); p.needsUpdate = true; });
  // 不鏽鋼扶梯（掛在池邊）
  const chrome = stdMat({ color: 0xe0e4e8, metalness: 0.95, roughness: 0.12 });
  for (const sx of [-0.22, 0.22]) {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(w / 2 - 0.5 + sx, 0.1, -d / 2 + 0.12), new THREE.Vector3(w / 2 - 0.5 + sx, Hh + 0.25, -d / 2 + 0.12), new THREE.Vector3(w / 2 - 0.5 + sx, Hh + 0.32, -d / 2 - 0.12), new THREE.Vector3(w / 2 - 0.5 + sx, Hh + 0.05, -d / 2 - 0.3)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.02, 6), chrome));
  }
  for (const yy of [0.18, 0.36]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.025, 0.08), chrome); st.position.set(w / 2 - 0.5, yy, -d / 2 + 0.12); g.add(st); }
  ctx.addCollider(x, z, Math.max(w, d) * 0.55);
}
const flameTexF = () => once('tikiFlame', () => cnv(64, 128, (g) => { const gr = g.createRadialGradient(32, 96, 2, 32, 80, 60); gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.3, 'rgba(255,170,50,.95)'); gr.addColorStop(0.7, 'rgba(255,80,10,.35)'); gr.addColorStop(1, 'rgba(255,40,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(32, 4); g.bezierCurveTo(58, 50, 58, 112, 32, 124); g.bezierCurveTo(6, 112, 6, 50, 32, 4); g.fill(); }));
export function tikiTorches(ctx, list) {
  const pole = photoMat('planks', 0.2, 1, { color: 0x6a4a2a });
  const fls = [];
  for (const [x, y, z] of list) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.8, 6), pole); p.position.set(x, y + 0.9, z); ctx.root.add(p);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.07, 0.25, 8), stdMat({ color: 0x3a2a1a })); cup.position.set(x, y + 1.85, z); ctx.root.add(cup);
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTexF(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); f.center.set(0.5, 0.05); f.position.set(x, y + 1.95, z); ctx.root.add(f); fls.push({ f, ph: Math.random() * 6 });
  }
  ctx.animate((t) => { for (const o of fls) { const k = 0.85 + Math.sin(t * 11 + o.ph) * 0.12 + Math.sin(t * 27 + o.ph) * 0.06; o.f.scale.set(0.32 * k, 0.75 * k, 1); } });
}
export function deckLounger(ctx, { x, y, z, rot = 0, towel = 0xffffff }) {
  const g = new THREE.Group(); const wood = photoMat('planks', 0.4, 1, { color: 0xb08860 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 1.5), wood); base.position.y = 0.32; g.add(base);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.7), wood); back.position.set(0, 0.55, -0.85); back.rotation.x = 0.7; g.add(back);
  const cush = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 1.45), stdMat({ color: 0xf4f0e8, roughness: 1 })); cush.position.y = 0.41; g.add(cush);
  const tw = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.8), stdMat({ map: once('towel' + towel, () => cnv(32, 32, (gg) => { gg.fillStyle = '#' + towel.toString(16).padStart(6, '0'); gg.fillRect(0, 0, 32, 32); gg.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < 32; k += 8) gg.fillRect(0, k, 32, 3); })), roughness: 1 })); tw.position.set(0, 0.47, 0.25); g.add(tw);
  for (const [lx, lz] of [[-0.3, 0.65], [0.3, 0.65], [-0.3, -0.6], [0.3, -0.6]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.06), wood); l.position.set(lx, 0.15, lz); g.add(l); }
  g.position.set(x, y, z); g.rotation.y = rot; g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
}
export function kayak(ctx, { x, z, rot = 0, color = 0xffb020 }) {
  const geo = new THREE.SphereGeometry(1, 16, 8); geo.scale(0.35, 0.18, 1.9);
  const g = new THREE.Group(); const k = new THREE.Mesh(geo, stdMat({ color, roughness: 0.35 })); g.add(k);
  const cock = new THREE.Mesh(new THREE.CircleGeometry(1, 16), stdMat({ color: 0x1a1a1a })); cock.rotation.x = -Math.PI / 2; cock.scale.set(0.22, 0.5, 1); cock.position.y = 0.181; g.add(cock);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 5), stdMat({ color: 0x333 })); pad.rotation.z = Math.PI / 2; pad.position.y = 0.22; g.add(pad);
  ctx.root.add(g); const ph = Math.random() * 6;
  ctx.animate((t) => { g.position.set(x, ctx.world.waveAt(x, z, t) + 0.05, z); g.rotation.set(Math.sin(t * 0.9 + ph) * 0.04, rot + Math.sin(t * 0.2) * 0.1, Math.sin(t * 1.1 + ph) * 0.06); });
}
export function dolphins(ctx, { x, z, n = 3, every = 7 }) {
  const skin = stdMat({ color: 0x6a7a8a, roughness: 0.35 });
  const make = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), skin); body.scale.set(0.35, 0.38, 1.3); g.add(body);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 8), skin); beak.rotation.x = Math.PI / 2; beak.position.z = 1.45; g.add(beak);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 4), skin); fin.position.set(0, 0.45, -0.1); fin.rotation.x = -0.4; fin.scale.z = 0.3; g.add(fin);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.3), skin); tail.position.z = -1.35; g.add(tail);
    ctx.root.add(g); return g;
  };
  const L = Array.from({ length: n }, (_, i) => ({ g: make(), off: i * 0.5 }));
  ctx.animate((t) => {
    for (const d of L) {
      const c = ((t - d.off) % every) / 1.6; // 0..1 為跳躍
      if (c < 0 || c > 1) { d.g.visible = false; continue; }
      d.g.visible = true;
      const cyc = Math.floor((t - d.off) / every), ang = cyc * 1.7;
      const ox = x + Math.cos(ang) * 6 + d.off * 2, oz = z + Math.sin(ang) * 6;
      const dir = new THREE.Vector3(Math.cos(ang + 1.2), 0, Math.sin(ang + 1.2));
      const px = ox + dir.x * (c - 0.5) * 7, pz = oz + dir.z * (c - 0.5) * 7, py = -0.6 + Math.sin(c * Math.PI) * 2.4;
      d.g.position.set(px, py, pz); d.g.rotation.set(-Math.cos(c * Math.PI) * 0.9, Math.atan2(dir.x, dir.z), 0);
      if (Math.abs(c - 0.06) < 0.02 || Math.abs(c - 0.94) < 0.02) ctx.world.ripples?.spawn(px, 0.05, pz, 5, 2, 0.4);
    }
  });
}
export function petals(ctx, { n = 80, r = 14, cx = 0, cz = -4 }) {
  const geo = new THREE.CircleGeometry(0.07, 5); geo.rotateX(-Math.PI / 2); geo.scale(1, 1, 1.6);
  const cols = [0xfff4f0, 0xffc8d8, 0xffe0a0];
  const ims = cols.map((c) => new THREE.InstancedMesh(geo, stdMat({ color: c, roughness: 0.7, side: THREE.DoubleSide }), Math.ceil(n / 3)));
  const L = []; for (let i = 0; i < n; i++) L.push({ a: Math.random() * TAU, r: Math.sqrt(Math.random()) * r, ry: Math.random() * 6, sp: (Math.random() - 0.5) * 0.01 });
  ims.forEach((m) => ctx.root.add(m));
  const m4 = new THREE.Matrix4();
  ctx.animate((t) => { L.forEach((p, i) => { const a = p.a + t * p.sp; const x = cx + Math.cos(a) * p.r, z = cz + Math.sin(a) * p.r; m4.makeRotationY(p.ry + t * 0.05); m4.setPosition(x, ctx.world.waveAt(x, z, t) + 0.03, z); ims[i % 3].setMatrixAt(i / 3 | 0, m4); }); ims.forEach((m) => (m.instanceMatrix.needsUpdate = true)); });
}

// ================= 桂林：水牛、石拱橋、涼亭 =================
export function waterBuffalo(ctx, { x, z, rot = 0 }) {
  const g = new THREE.Group(); g.name = 'buffalo'; const hide = stdMat({ color: 0x2e2a28, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), hide); body.scale.set(0.75, 0.55, 1.3); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), hide); head.scale.set(0.9, 0.85, 1.2); head.position.set(0, 0.35, 1.35); g.add(head);
  const hornM = stdMat({ color: 0x8a7a68, roughness: 0.6 });
  for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 5, 12, Math.PI * 0.85), hornM); h.position.set(sx * 0.25, 0.65, 1.2); h.rotation.set(-0.3, sx * 0.25, sx > 0 ? -0.2 : Math.PI + 0.2); g.add(h); }
  g.scale.setScalar(1.3); ctx.root.add(g); const ph = Math.random() * 6;
  ctx.animate((t) => { g.position.set(x, -0.15 + Math.sin(t * 0.7 + ph) * 0.04, z); g.rotation.y = rot + Math.sin(t * 0.15 + ph) * 0.3; head.rotation.x = Math.sin(t * 0.4 + ph) * 0.12; });
  let lr = 0; ctx.animate((t) => { if (t - lr > 2.5) { lr = t; ctx.world.ripples?.spawn(x, 0.04, z, 3, 1.6, 0.3); } });
}
export function archBridge(ctx, { x, z, span = 26, rot = 0, rise = 9 }) {
  const shape = new THREE.Shape();
  const hw = span / 2 + 4;
  shape.moveTo(-hw, -3); shape.lineTo(-hw, rise + 1.2); shape.lineTo(hw, rise + 1.2); shape.lineTo(hw, -3); shape.lineTo(span / 2, -3);
  shape.absarc(0, -3, span / 2, 0, Math.PI, false); shape.lineTo(-hw, -3);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 4, bevelEnabled: false, curveSegments: 24 }); geo.translate(0, 0, -2);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.12, uv.getY(i) * 0.12);
  const m = new THREE.Mesh(geo, photoMat('rock', 1, 1, { color: 0xb8b4a8 })); m.castShadow = true;
  const g = new THREE.Group(); g.add(m);
  const railM = photoMat('rock', 0.5, 0.2, { color: 0xa8a498 });
  for (const sz of [-1.9, 1.9]) { const r = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.7, 0.25), railM); r.position.set(0, rise + 1.55, sz); g.add(r); }
  g.position.set(x, 0, z); g.rotation.y = rot; ctx.root.add(g);
}
export function pavilion(ctx, { x, z, rot = 0 }) {
  const y = ctx.heightAt(x, z), g = new THREE.Group();
  const red = stdMat({ color: 0x9a2a1a, roughness: 0.6 }), tile = stdMat({ color: 0x2a3a3a, roughness: 0.7 });
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.5, 6), photoMat('rock', 1, 0.3, { color: 0xc8c0b0 })); plat.position.y = 0.25; g.add(plat);
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 8), red); c.position.set(Math.cos(a) * 2, 1.8, Math.sin(a) * 2); g.add(c); }
  const roofG = new THREE.ConeGeometry(3.4, 1.6, 6, 3, true); const rp = roofG.attributes.position; for (let i = 0; i < rp.count; i++) { const yy = rp.getY(i); const rr = Math.hypot(rp.getX(i), rp.getZ(i)); rp.setY(i, yy + Math.pow(rr / 3.4, 3) * 0.6 - (rr / 3.4) * 0.2); } roofG.computeVertexNormals();
  const roof = new THREE.Mesh(roofG, stdMat({ color: 0x2a3a3a, roughness: 0.7, side: THREE.DoubleSide })); roof.position.y = 3.8; g.add(roof);
  const fin = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), stdMat({ color: 0xc8a040, metalness: 0.7, roughness: 0.3 })); fin.position.y = 4.7; g.add(fin);
  const lan = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), keep(new THREE.MeshStandardMaterial({ color: 0xc8301a, emissive: 0xff4a1a, emissiveIntensity: 0.9 }))); lan.scale.y = 0.8; lan.position.y = 2.7; g.add(lan);
  g.position.set(x, y, z); g.rotation.y = rot; g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
}

// ================= 遊艇海釣：戰鬥椅、外伸桿、塔架、竿架、沉船桅杆、潛水浮標、鯨魚、飛魚 =================
// ---- 遊艇用貼圖：菱格車縫皮革、冰桶塑膠殼、駕駛台儀表板 ----
export const leatherTex = (base = '#1a2a4a', stitch = 'rgba(255,255,255,.35)') => once('leather' + base, () => cnv(128, 128, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.06})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.beginPath(); for (let k = -128; k <= 256; k += 32) { g.moveTo(k, 0); g.lineTo(k + 128, 128); g.moveTo(k, 128); g.lineTo(k + 128, 0); } g.stroke();
  g.strokeStyle = stitch; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); for (let k = -128; k <= 256; k += 32) { g.moveTo(k + 2, 0); g.lineTo(k + 130, 128); g.moveTo(k + 2, 128); g.lineTo(k + 130, 0); } g.stroke();
}));
const coolerTex = () => once('coolerTex', () => cnv(256, 128, (g) => {
  g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.04})`; g.fillRect(Math.random() * 256, Math.random() * 128, 2, 2); }
  g.fillStyle = '#1a6a9a'; g.fillRect(0, 92, 256, 12); g.fillStyle = '#d83a2a'; g.fillRect(0, 106, 256, 5);
  g.fillStyle = '#1a3a5a'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText('ICE  BOX', 128, 62);
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.strokeRect(10, 20, 236, 64);
  g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 124, 256, 4);
}));
const dashTex = () => once('dashTex', () => cnv(256, 128, (g) => {
  g.fillStyle = '#16181c'; g.fillRect(0, 0, 256, 128);
  // 中間兩塊導航／聲納螢幕
  for (const [x, c] of [[70, '#0a3a5a'], [134, '#0a2a1a']]) { g.fillStyle = '#05070a'; g.fillRect(x - 4, 14, 60, 50); g.fillStyle = c; g.fillRect(x, 18, 52, 42);
    g.strokeStyle = x === 70 ? '#4ad8ff' : '#5aff8a'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i <= 52; i += 4) g.lineTo(x + i, 50 - Math.abs(Math.sin(i * 0.3 + x)) * 18); g.stroke(); }
  // 左右圓形儀表
  for (const [x, y] of [[28, 38], [228, 38], [40, 92], [216, 92]]) { g.fillStyle = '#e8e8e0'; g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 1; for (let k = 0; k < 9; k++) { const a = Math.PI * 0.8 + k * 0.2; g.beginPath(); g.moveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); g.stroke(); }
    g.strokeStyle = '#ff5a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(-0.6 + x) * 10, y + Math.sin(-0.6 + x) * 10); g.stroke(); }
  // 開關列與油門把手底座
  for (let i = 0; i < 10; i++) { g.fillStyle = i % 3 ? '#3a3e44' : '#2aa84a'; g.fillRect(74 + i * 11, 80, 8, 10); }
  g.fillStyle = '#2a2e34'; g.fillRect(84, 98, 88, 22);
}));

// 遊艇船艙：中空可走進去，左右留側走道通往船尾，後門進艙；前方駕駛台（方向盤、儀表、船長椅），左側 L 型沙發
export function yachtCabin(ctx, g, white) {
  const X = 1.4, Z0 = 1.2, Z1 = 5.6, F = 1.5, TOP = 3.35, T = 0.08, DOOR = 0.55;
  const glassM = physMat({ color: 0x101820, roughness: 0.05, metalness: 0.4, clearcoat: 1, transparent: true, opacity: 0.55 });
  const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  const L = Z1 - Z0, zc = (Z0 + Z1) / 2;
  // 側牆：下半實牆、中間長窗、上緣
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(T, 0.95, L), white, sx * X, F + 0.475, zc);
    add(new THREE.BoxGeometry(T * 0.6, 0.65, L - 0.3), glassM, sx * X, F + 1.275, zc);
    add(new THREE.BoxGeometry(T, 0.25, L), white, sx * X, TOP - 0.125, zc);
    for (const z of [Z0 + 0.05, zc, Z1 - 0.05]) add(new THREE.BoxGeometry(T + 0.02, 0.7, 0.1), white, sx * X, F + 1.27, z);
  }
  // 前牆：下半實牆＋擋風玻璃
  add(new THREE.BoxGeometry(X * 2, 0.95, T), white, 0, F + 0.475, Z0);
  const ws = add(new THREE.BoxGeometry(X * 2, 0.8, T * 0.6), glassM, 0, F + 1.35, Z0 + 0.05); ws.rotation.x = 0.12;
  add(new THREE.BoxGeometry(X * 2, 0.1, T), white, 0, TOP - 0.05, Z0);
  // 後牆：中間是門洞（拉門收在一側）
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(X - DOOR, TOP - F, T), white, sx * (DOOR + (X - DOOR) / 2), (F + TOP) / 2, Z1);
  add(new THREE.BoxGeometry(DOOR * 2, 0.3, T), white, 0, TOP - 0.15, Z1);
  add(new THREE.BoxGeometry(0.9, TOP - F - 0.35, 0.03), glassM, DOOR + 0.35, F + (TOP - F - 0.3) / 2, Z1 + 0.07);
  // 天花板（上面就是飛橋）、艙內柚木地板
  add(new THREE.BoxGeometry(X * 2 + 0.4, 0.1, L + 0.5), white, 0, TOP + 0.05, zc);
  const fl = add(new THREE.PlaneGeometry(X * 2 - 0.1, L - 0.1), photoMat('teak_floor', 2, 3, { color: 0xd8a878 }), 0, F + 0.02, zc); fl.rotation.x = -Math.PI / 2;
  // 駕駛台（右前方）：儀表板、方向盤、油門、船長椅
  const dark = stdMat({ color: 0x22262c, roughness: 0.5 }), chrome = stdMat({ color: 0xe0e0e0, metalness: 0.95, roughness: 0.12 });
  add(new THREE.BoxGeometry(1.3, 0.85, 0.55), white, 0.6, F + 0.425, Z0 + 0.32);
  const dash = add(new THREE.PlaneGeometry(1.25, 0.5), stdMat({ map: dashTex(), roughness: 0.35, emissive: 0xffffff, emissiveMap: dashTex(), emissiveIntensity: 0.35 }), 0.6, F + 0.95, Z0 + 0.46); dash.rotation.x = -0.9;
  const wheel = new THREE.Group(); wheel.position.set(0.6, F + 1.1, Z0 + 0.75); wheel.rotation.x = -0.5; g.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 24), chrome));
  for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.38, 5), chrome); sp.rotation.z = k * Math.PI / 3; wheel.add(sp); }
  wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 10).rotateX(Math.PI / 2), dark));
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 6), chrome); col.rotation.x = Math.PI / 2 - 0.5; col.position.set(0.6, F + 1.02, Z0 + 0.6); g.add(col);
  for (const dx of [0.05, 0.13]) { const th = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 5), chrome); th.position.set(1.05 + dx, F + 1.0, Z0 + 0.55); th.rotation.x = -0.4; g.add(th); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), dark); kn.position.set(1.05 + dx, F + 1.09, Z0 + 0.6); g.add(kn); }
  const leather = stdMat({ map: leatherTex('#e8e0d0', 'rgba(120,90,60,.5)'), roughness: 0.55 });
  const seat = new THREE.Group(); seat.position.set(0.6, F, Z0 + 1.45); g.add(seat);
  { const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.45, 10), chrome); ped.position.y = 0.22; seat.add(ped);
    const cu = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.5), leather); cu.position.y = 0.52; seat.add(cu);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.12), leather); bk.position.set(0, 0.85, 0.24); bk.rotation.x = 0.15; seat.add(bk);
    for (const sx of [-1, 1]) { const ar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.42), leather); ar.position.set(sx * 0.3, 0.72, 0.02); seat.add(ar); } }
  // 左側 L 型沙發＋小桌
  const linen = photoMat('linen', 1, 1, { color: 0xf0e8dc });
  add(new THREE.BoxGeometry(0.6, 0.42, 2.6), linen, -X + 0.36, F + 0.21, zc + 0.3);
  add(new THREE.BoxGeometry(0.14, 0.5, 2.6), linen, -X + 0.12, F + 0.62, zc + 0.3);
  add(new THREE.BoxGeometry(1.0, 0.42, 0.6), linen, -X + 0.86, F + 0.21, zc + 1.3);
  const tb = add(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 20), photoMat('teak_floor', 0.4, 0.4, { color: 0xc89868 }), -0.5, F + 0.65, zc + 0.1);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 8), chrome, -0.5, F + 0.31, zc + 0.1);
  ctx.addLight(new THREE.Vector3(0, TOP - 0.2, zc), 0xfff0d8, 1.2, 4, g);
  // 牆的碰撞（後門留空）＋家具碰撞
  for (let t = -X; t <= X + 0.01; t += 0.25) { ctx.addCollider(t, Z0, 0.1, g); if (Math.abs(t) > DOOR) ctx.addCollider(t, Z1, 0.1, g); }
  for (let t = Z0; t <= Z1 + 0.01; t += 0.25) { ctx.addCollider(-X, t, 0.1, g); ctx.addCollider(X, t, 0.1, g); }
  ctx.addCollider(0.6, Z0 + 0.35, 0.35, g); ctx.addCollider(0.6, Z0 + 1.45, 0.28, g);
  for (const z of [zc - 0.6, zc + 0.2, zc + 1.0]) ctx.addCollider(-X + 0.36, z, 0.32, g);
  ctx.addCollider(-0.5, zc + 0.1, 0.3, g);
  // 互動：握住方向盤
  let turn = 0;
  ctx.addInteract({ fun: 'helm', x: 0.6, z: Z0 + 1.05, r: 0.75, label: '握住方向盤', use: (game) => { turn = 1; AudioEngine.horn?.(); game.toast?.('你握住方向盤，船長椅很好坐。遊艇正穩穩地漂在沉船上方。'); } });
  ctx.animate((t, dt) => { if (turn > 0) { turn = Math.max(0, turn - (dt || 0.016) * 0.5); wheel.rotation.z = Math.sin(turn * 9) * 0.8 * turn; } });
  return { Z0, Z1, X };
}

export function sportfishGear(ctx, g) {
  const chrome = stdMat({ color: 0xe0e0e0, metalness: 0.95, roughness: 0.12 }), white = stdMat({ color: 0xf4f4f2, roughness: 0.3 });
  // 戰鬥椅（船尾甲板中央）
  const ch = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.6, 12), chrome); post.position.y = 0.3; ch.add(post);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.15, 0.6), stdMat({ map: leatherTex('#1a2a4a'), roughness: 0.5 })); seat.position.y = 0.65; ch.add(seat);
  for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.55), seat.material); arm.position.set(sx * 0.4, 0.82, 0.02); ch.add(arm); const ap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), chrome); ap.position.set(sx * 0.4, 0.72, -0.15); ch.add(ap); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.12), seat.material); back.position.set(0, 1.0, 0.3); back.rotation.x = -0.15; ch.add(back);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.25), chrome); foot.position.set(0, 0.35, -0.7); ch.add(foot);
  const fbar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 6), chrome); fbar.rotation.x = Math.PI / 2 - 0.6; fbar.position.set(0, 0.5, -0.4); ch.add(fbar);
  const gimbal = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), chrome); gimbal.position.set(0, 0.75, -0.35); ch.add(gimbal);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.05, 16), chrome); plate.position.y = 0.02; ch.add(plate);
  ch.position.set(0, 1.5, -4.2); ch.rotation.y = Math.PI; g.add(ch);
  ctx.addCollider(0, -4.2, 0.45, g);
  // 互動：坐上搏魚椅（面向開闊的海面）
  let seated = null, back0 = null;
  ctx.addInteract({ fun: 'chair', x: 0, z: -4.2, r: 1.5, label: () => (seated ? '離開搏魚椅' : '坐上搏魚椅'), use: (game) => {
    const p = game.player;
    if (!seated) { back0 = p.pos.clone(); seated = p; p.pos.set(0, 1.4, -4.25); p.yaw = 0; p.pitch = -0.05; p.frozen = true; game.toast?.('坐上搏魚椅，腳踩踏板、竿子插進中間的竿座，等大魚！'); }
    else { p.frozen = false; p.pos.copy(back0); seated = null; }
  } });
  ctx.animate(() => { if (seated) { seated.frozen = true; seated.pos.x = 0; seated.pos.z = -4.25; seated.pos.y = 1.4; } });
  // 外伸桿（左右各一根，斜向外上方）
  for (const sx of [-1, 1]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 9, 6), chrome); o.geometry.translate(0, 4.5, 0); o.position.set(sx * 1.95, 3.4, 4.2); o.rotation.set(0.3, 0, sx * -0.42); g.add(o); }
  // 塔架（飛橋上方）
  for (const [lx, lz] of [[-1.3, 2.2], [1.3, 2.2], [-1.3, 4.8], [1.3, 4.8]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3, 8), chrome); l.position.set(lx * 0.8, 5, lz); l.rotation.x = lz < 3 ? 0.1 : -0.1; l.rotation.z = lx > 0 ? -0.12 : 0.12; g.add(l); }
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 2.2), white); top.position.set(0, 6.5, 3.5); g.add(top);
  const tRail = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.04, 6, 20), chrome); tRail.rotation.x = Math.PI / 2; tRail.scale.set(0.95, 1.1, 1); tRail.position.set(0, 7.1, 3.5); g.add(tRail);
  // 甲板竿架上的釣竿
  const rodM = stdMat({ color: 0x1a1a1a, roughness: 0.4 }), reelM = stdMat({ color: 0xc8a040, metalness: 0.8, roughness: 0.25 });
  for (const x of [-1.8, -0.6, 0.6, 1.8]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 2.6, 6), rodM); rod.position.set(x, 3.2, 7.6); rod.rotation.x = 0.35 + Math.abs(x) * 0.05; rod.rotation.z = x * 0.12; g.add(rod);
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 12), reelM); reel.rotation.z = Math.PI / 2; reel.position.set(x, 2.25, 7.35); g.add(reel);
  }
  // 冰桶
  { const ct = coolerTex(); const side = stdMat({ map: ct, roughness: 0.45 }), plain = stdMat({ color: 0xf2f2ee, roughness: 0.45 });
    const cooler = new THREE.Mesh(new THREE.BoxGeometry(1, 0.55, 0.6), [side, side, plain, plain, side, side]); cooler.position.set(1.6, 1.78, -1.6); cooler.castShadow = true; g.add(cooler);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.09, 0.64), stdMat({ color: 0x1a6a9a, roughness: 0.35 })); lid.position.set(1.6, 2.1, -1.6); g.add(lid);
    const dark = stdMat({ color: 0x222428, roughness: 0.5 });
    for (const sx of [-1, 1]) { const hd = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.3), dark); hd.position.set(1.6 + sx * 0.53, 1.95, -1.6); g.add(hd); }
    for (const sx of [-1, 1]) { const lt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.03), dark); lt.position.set(1.6 + sx * 0.3, 2.05, -1.28); g.add(lt); }
    ctx.addCollider(1.6, -1.6, 0.5, g); }
}
export function wreckMast(ctx, { x, z }) {
  const rust = stdMat({ map: hullTex('#5a3a28', '#3a2a20', { rust: 3 }), roughness: 0.85, metalness: 0.3 });
  const g = new THREE.Group();
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 14, 8), rust); mast.position.y = 2; g.add(mast);
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 6), rust); yard.rotation.z = Math.PI / 2 - 0.3; yard.position.y = 6.5; g.add(yard);
  const crow = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.7, 0.6, 10, 1, true), stdMat({ map: hullTex('#5a3a28', '#3a2a20', { rust: 3 }), roughness: 0.85, side: THREE.DoubleSide })); crow.position.y = 8.3; g.add(crow);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6, 4, 1), rust); bow.rotation.set(0.9, 0.6, 0); bow.position.set(6, -0.5, 3); g.add(bow);
  g.position.set(x, -1, z); g.rotation.z = 0.28; g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
  // 桅頂的海鳥
  const bm = stdMat({ color: 0xf0f0f0 });
  for (const ox of [-0.5, 0.4]) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.2, 3, 6), bm); b.rotation.z = Math.PI / 2; b.position.set(ox, 8.7, 0); g.add(b); }
  let lr = 0; ctx.animate((t) => { if (t - lr > 1.6) { lr = t; ctx.world.ripples?.spawn(x + 1.5, 0.05, z, 4, 2, 0.3); } });
}
export function diveBuoy(ctx, { x, z }) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), stdMat({ color: 0xff5a1a, roughness: 0.4 })); g.add(b);
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 5), stdMat({ color: 0xdddddd })); p.position.y = 1; g.add(p);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.45), stdMat({ map: once('diveFlag', () => cnv(64, 48, (gg) => { gg.fillStyle = '#d82a2a'; gg.fillRect(0, 0, 64, 48); gg.strokeStyle = '#fff'; gg.lineWidth = 8; gg.beginPath(); gg.moveTo(0, 0); gg.lineTo(64, 48); gg.stroke(); })), side: THREE.DoubleSide })); flag.position.set(0.3, 1.55, 0); g.add(flag);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0xfff0a0, toneMapped: false })); lamp.position.y = 1.85; g.add(lamp);
  ctx.root.add(g);
  ctx.animate((t) => { g.position.set(x, ctx.world.waveAt(x, z, t) + 0.15, z); g.rotation.set(Math.sin(t * 1.1) * 0.15, 0, Math.sin(t * 0.9) * 0.15); flag.rotation.y = Math.sin(t * 3) * 0.3; lamp.visible = (t % 2) < 0.25; });
}
export function whale(ctx, { x, z, every = 14 }) {
  const skin = stdMat({ color: 0x3a4450, roughness: 0.5 }), belly = stdMat({ color: 0xd8d8d0, roughness: 0.6 });
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), skin); body.scale.set(2.2, 2, 8); g.add(body);
  const bl = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, TAU, Math.PI * 0.55, Math.PI * 0.45), belly); bl.scale.set(2.15, 1.95, 7.8); g.add(bl);
  for (const sx of [-1, 1]) { const f = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), skin); f.scale.set(3.2, 0.2, 0.9); f.position.set(sx * 3, -0.6, 2.5); f.rotation.y = sx * 0.5; f.rotation.z = sx * -0.4; g.add(f); }
  const fluke = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), skin); fluke.scale.set(3.4, 0.2, 1.1); fluke.position.z = -8.4; g.add(fluke);
  g.visible = false; ctx.root.add(g);
  const tex = once('spray', () => null);
  const spout = []; for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 })); ctx.root.add(s); spout.push(s); }
  ctx.animate((t) => {
    const cyc = t % every, k = cyc / 3;
    // 先噴氣、再躍身
    const sp = cyc > 0 && cyc < 2.5 ? 1 - cyc / 2.5 : 0;
    spout.forEach((s, i) => { const h = (i / 16) * 9 * (1 - sp * 0.3); s.position.set(x + Math.sin(i) * 0.6, h, z - 40); s.scale.setScalar(1 + i * 0.25); s.material.opacity = sp * 0.5 * (1 - i / 20); });
    const bk = (cyc - 5) / 3.2;
    if (bk < 0 || bk > 1) { g.visible = false; return; }
    g.visible = true;
    g.position.set(x, -9 + Math.sin(bk * Math.PI) * 15, z); g.rotation.set(-1.2 + bk * 2.2, 0.4, Math.sin(bk * 3) * 0.3);
    if (Math.abs(bk - 0.88) < 0.02) for (let i = 0; i < 3; i++) ctx.world.ripples?.spawn(x + (Math.random() - 0.5) * 8, 0.05, z + (Math.random() - 0.5) * 8, 14, 3, 0.5);
  });
}
export function flyingFish(ctx, { x, z, n = 6, every = 6 }) {
  const m = stdMat({ color: 0x4a7ab0, metalness: 0.5, roughness: 0.3, side: THREE.DoubleSide });
  const L = []; for (let i = 0; i < n; i++) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.25, 3, 6), m); b.rotation.x = Math.PI / 2; g.add(b); const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), m); w.rotation.x = -Math.PI / 2; g.add(w); ctx.root.add(g); L.push({ g, off: i * 0.25, dx: (Math.random() - 0.5) * 3 }); }
  ctx.animate((t) => { const cyc = Math.floor(t / every), c = (t % every); const a = cyc * 2.1; for (const f of L) { const k = (c - f.off) / 1.6; if (k < 0 || k > 1) { f.g.visible = false; continue; } f.g.visible = true; const ox = x + Math.cos(a) * 10 + f.dx, oz = z + Math.sin(a) * 10; f.g.position.set(ox + Math.cos(a + 1.4) * (k - 0.5) * 14, Math.sin(k * Math.PI) * 1.4, oz + Math.sin(a + 1.4) * (k - 0.5) * 14); f.g.rotation.y = -(a + 1.4) + Math.PI / 2; } });
}

// ================= 天空之島：發光靈樹、升空天燈、雲海巨魟、石拱遺跡 =================
export function spiritTree(ctx, { x, z, s = 1 }) {
  const y = ctx.heightAt(x, z), g = new THREE.Group();
  const bark = stdMat({ color: 0x5a4a5a, roughness: 0.9 });
  const trunk = new THREE.Mesh(displace(new THREE.CylinderGeometry(0.5, 1.1, 6, 10, 6), 0.12, 1.2, 3), bark); trunk.position.y = 3; g.add(trunk);
  const branches = [];
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 4, 6), bark); b.position.set(Math.cos(a) * 1.4, 6.6, Math.sin(a) * 1.4); b.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(b); branches.push([Math.cos(a) * 3, 7.6, Math.sin(a) * 3]); }
  // 樹冠：數百片小葉團組成的發光花冠（粉紫、淡藍交錯，像夜裡的櫻花），不再是一大塊紫色
  const leafM = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 }));
  const nL = 420, leafG = displace(new THREE.IcosahedronGeometry(0.34, 0), 0.3, 3, 2);
  const leaves = new THREE.InstancedMesh(leafG, leafM, nL), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), cc = new THREE.Color();
  const pal = [0xc8a0ff, 0xff9ad8, 0x9ad8ff, 0xe8c8ff];
  for (let i = 0; i < nL; i++) {
    const u = Math.random() * TAU, v = Math.acos(1 - Math.random() * 1.15), rr = 3.6 * (0.75 + Math.random() * 0.3);
    const px = Math.sin(v) * Math.cos(u) * rr * 1.15, py = 7.6 + Math.cos(v) * rr * 0.7, pz = Math.sin(v) * Math.sin(u) * rr * 1.15;
    e.set(Math.random() * 3, Math.random() * 3, 0); q.setFromEuler(e); const sc = 0.6 + Math.random() * 0.8;
    m4.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(sc, sc * 0.6, sc)); leaves.setMatrixAt(i, m4);
    leaves.setColorAt(i, cc.setHex(pal[(Math.random() * pal.length) | 0]).multiplyScalar(0.55 + Math.random() * 0.45));
  }
  g.add(leaves);
  // 垂掛的發光果實／小燈
  const fruitM = keep(new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false }));
  const lineM = new THREE.LineBasicMaterial({ color: 0x6a5a7a });
  const fruits = [];
  for (let k = 0; k < 22; k++) { const a = Math.random() * TAU, r = 1.5 + Math.random() * 3; const fx = Math.cos(a) * r, fz = Math.sin(a) * r, fy = 7.2 - Math.random() * 1.5; const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), fruitM); f.position.set(fx, fy, fz); g.add(f); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(fx, fy, fz), new THREE.Vector3(fx, 7.8, fz)]), lineM)); fruits.push({ f, ph: Math.random() * 6 }); }
  g.position.set(x, y - 0.2, z); g.scale.setScalar(s); g.traverse((o) => (o.castShadow = o.isMesh)); ctx.root.add(g);
  ctx.addLight(new THREE.Vector3(x, y + 7 * s, z), 0xb090ff, 8, 16);
  ctx.animate((t) => { for (const o of fruits) o.f.scale.setScalar(0.8 + Math.sin(t * 1.5 + o.ph) * 0.25); leafM.opacity = 0.85 + Math.sin(t * 0.6) * 0.07; leaves.rotation.y = Math.sin(t * 0.2) * 0.03; });
  ctx.addCollider(x, z, 1.2 * s);
  // 互動：在靈樹下許願、放飛一盞天燈
  const lGeo = new THREE.CylinderGeometry(0.35, 0.25, 0.7, 10, 1, true), lMat = keep(new THREE.MeshStandardMaterial({ color: 0xffd8a0, emissive: 0xff9a40, emissiveIntensity: 2.2, side: THREE.DoubleSide }));
  const flying = [];
  ctx.addInteract({ fun: 'skylantern', x: x + 1.8 * s, z: z + 1.8 * s, r: 2.6, label: '許個願，放飛一盞天燈', use: (game) => {
    if (flying.length >= 6) return;
    Reward.buff(game, 'treat_wish', 'wish_15');
    const p = game.player.pos; const m = new THREE.Mesh(lGeo, lMat); m.position.set(p.x, p.y + 1.4, p.z); ctx.root.add(m);
    flying.push({ m, t: 0, dx: (Math.random() - 0.5) * 0.6, ph: Math.random() * 6 });
    game.toast?.('天燈帶著你的願望慢慢升上星空。');
  } });
  ctx.animate((t) => { for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.t += 1 / 60; f.m.position.y += 0.6 / 60 + f.t * 0.002; f.m.position.x += (f.dx + Math.sin(t * 0.5 + f.ph) * 0.3) / 60; f.m.rotation.y += 0.004; if (f.t > 60) { ctx.root.remove(f.m); flying.splice(i, 1); } } });
}
export function skyLanterns(ctx, { n = 30, r = 60, y0 = -20, y1 = 70 }) {
  const geo = new THREE.CylinderGeometry(0.35, 0.25, 0.7, 8); const m = keep(new THREE.MeshStandardMaterial({ color: 0xffc890, emissive: 0xff8a30, emissiveIntensity: 1.8, roughness: 0.8 }));
  const im = new THREE.InstancedMesh(geo, m, n), m4 = new THREE.Matrix4();
  const L = []; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, rr = 25 + Math.random() * r; L.push({ x: Math.cos(a) * rr, z: Math.sin(a) * rr, ph: Math.random(), sp: 0.012 + Math.random() * 0.01 }); }
  ctx.root.add(im);
  ctx.animate((t) => { L.forEach((l, i) => { const k = (l.ph + t * l.sp) % 1; m4.makeTranslation(l.x + Math.sin(t * 0.3 + i) * 2, y0 + k * (y1 - y0), l.z + Math.cos(t * 0.25 + i) * 2); const sc = Math.min(1, k * 10, (1 - k) * 6); m4.scale(new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, m4); }); im.instanceMatrix.needsUpdate = true; });
}
export function skyManta(ctx, { y = -12, r = 70, speed = 0.05, s = 6 }) {
  const geo = new THREE.CircleGeometry(1, 32); geo.rotateX(-Math.PI / 2); geo.scale(1.5, 1, 1);
  const p = geo.attributes.position, base = Float32Array.from(p.array);
  const m = keep(new THREE.MeshStandardMaterial({ color: 0x2a2a4a, emissive: 0x3a6aff, emissiveIntensity: 0.25, roughness: 0.5, side: THREE.DoubleSide }));
  const body = new THREE.Mesh(geo, m);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.06, 2.4, 4), m); tail.rotation.x = Math.PI / 2; tail.position.z = -2;
  const spots = new THREE.Points(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 30 }, () => new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.05, (Math.random() - 0.5) * 1.4))), new THREE.PointsMaterial({ color: 0x9adcff, size: 0.12, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  const g = new THREE.Group(); g.add(body, tail, spots); g.scale.setScalar(s); ctx.root.add(g);
  ctx.animate((t) => {
    for (let i = 0; i < p.count; i++) { const xx = base[i * 3], zz = base[i * 3 + 2]; p.setY(i, Math.sin(t * 1.4 - zz * 1.5) * Math.abs(xx) * 0.35); }
    p.needsUpdate = true;
    const a = t * speed; g.position.set(Math.cos(a) * r, y + Math.sin(t * 0.3) * 4, Math.sin(a) * r); g.rotation.y = -a; g.rotation.z = Math.sin(t * 0.4) * 0.15;
  });
}
export function ruinArch(ctx, { x, z, rot = 0 }) {
  const y = ctx.heightAt(x, z), g = new THREE.Group();
  const st = photoMat('ancient_stone', 0.8, 1.6, { color: 0xc8c0d8 });
  for (const sx of [-1.6, 1.6]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 4.2, 10), st); c.position.set(sx, 2.1, 0); g.add(c); }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.6, 1), st); lintel.position.y = 4.5; lintel.rotation.z = 0.05; g.add(lintel);
  const rune = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 24), keep(new THREE.MeshBasicMaterial({ color: 0x8ad8ff, toneMapped: false, side: THREE.DoubleSide }))); rune.position.set(0, 4.5, 0.51); g.add(rune);
  const broken = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 1.2, 10), st); broken.position.set(3.4, 0.3, 0.8); broken.rotation.z = Math.PI / 2; g.add(broken);
  const vine = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.06, 5, 20, Math.PI), stdMat({ color: 0x3a6a3a })); vine.position.y = 2.8; vine.rotation.z = 0; g.add(vine);
  g.position.set(x, y - 0.1, z); g.rotation.y = rot; g.traverse((o) => (o.castShadow = o.isMesh)); ctx.root.add(g);
  ctx.animate((t) => { rune.rotation.z = t * 0.4; rune.material.color.setHSL(0.55 + Math.sin(t * 0.5) * 0.05, 0.9, 0.6 + Math.sin(t * 2) * 0.1); });
  ctx.addCollider(x - 1.6 * Math.cos(rot), z + 1.6 * Math.sin(rot), 0.5); ctx.addCollider(x + 1.6 * Math.cos(rot), z - 1.6 * Math.sin(rot), 0.5);
}

// ---------- 05：港式街屋（一樓店面＋半開鐵捲門、霓虹圖案招牌會閃、樓上磁磚外牆＋各家窗戶亮暗不同、冷氣機滴水、晾衣竿） ----------
const decorLoader = new THREE.TextureLoader();
export function decorTex(name) {
  return once('decor_' + name, () => { const t = decorLoader.load(`${import.meta.env.BASE_URL}decor/${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.keep = true; return t; });
}
export function neonImage(ctx, parent, name, { x, y, z, s = 1.6, rot = 0, flicker = 0.3 }) {
  const m = new THREE.MeshBasicMaterial({ map: decorTex('neon_' + name), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, color: 0xffffff });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(s, s), m); p.position.set(x, y, z); p.rotation.y = rot; parent.add(p);
  const ph = Math.random() * 50;
  ctx.animate((t) => { const k = (t + ph) % 9; let v = 1.25 + Math.sin(t * 2.1 + ph) * 0.08; if (k < flicker) v *= (Math.sin(k * 90) > 0 ? 0.25 : 1); m.color.setScalar(v); });
  return p;
}
export function hkShopfront(ctx, { x, z, y = 0, w = 5.5, floors = 4, rot = 0, neon = 'fish', tile = 'grimy_tiles', seed = 1 }) {
  const g = new THREE.Group();
  const fh = 3.1, H = fh * floors;
  let s = seed * 7919; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // 外牆（四面），正面另外鋪磁磚
  const wallM = photoMat(tile, w / 2.2, H / 2.2, { color: [0xd8e8d8, 0xe8d8c8, 0xd0d8e8][seed % 3] });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, H, 6), wallM); body.position.set(0, H / 2, -3); body.castShadow = true; g.add(body);
  // 一樓店面：內部發光盒、鐵捲門半開、雨遮
  // 店內：從窗戶圖集取一格（洗衣店、辦公室、粉紅燈的小店…）當店內景象
  { const cell = (seed * 5) % 16, cx = cell % 4, cy = (cell / 4) | 0; const pg = new THREE.PlaneGeometry(w - 0.6, 2.6); const uv = pg.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + 0.08 + uv.getX(i) * 0.84) / 4, 1 - (cy + 0.08 + (1 - uv.getY(i)) * 0.84) / 4);
    const shopIn = new THREE.Mesh(pg, keep(new THREE.MeshBasicMaterial({ map: decorTex('win_apartments_b'), color: 0xd8d8d8 }))); shopIn.position.set(0, 1.35, 0.03); g.add(shopIn); }
  const shutter = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.6, 1.1), photoMat('corrugated_metal', (w - 0.6) / 1.5, 0.7, { color: 0xb8c0c8, metalness: 0.5 })); shutter.position.set(0, 2.1, 0.14); g.add(shutter);
  const box = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.4, 0.4), stdMat({ color: 0x5a5a5e, metalness: 0.6, roughness: 0.5 })); box.position.set(0, 2.85, 0.2); g.add(box);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 1.4), photoMat('corrugated_metal', 2, 1, { color: 0x6a8aa0 })); awning.position.set(0, 3.15, 0.7); awning.rotation.x = 0.12; awning.castShadow = true; g.add(awning);
  // 樓上窗戶：從窗戶圖集隨機取格，有些暗、有些亮
  const atlas = [decorTex('win_apartments_a'), decorTex('win_apartments_b')];
  const winMs = atlas.map((t) => keep(new THREE.MeshBasicMaterial({ map: t, color: 0xb8b8b8 })));
  const nWin = Math.max(2, Math.round(w / 2.2));
  for (let f = 1; f < floors; f++) for (let k = 0; k < nWin; k++) {
    const cell = (r() * 16) | 0, cx = cell % 4, cy = (cell / 4) | 0;
    const pg = new THREE.PlaneGeometry(1.5, 1.4); const uv = pg.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + 0.06 + uv.getX(i) * 0.88) / 4, 1 - (cy + 0.06 + (1 - uv.getY(i)) * 0.88) / 4);
    const wm = new THREE.Mesh(pg, winMs[(r() * 2) | 0]); const wx = -w / 2 + (k + 0.5) * (w / nWin);
    wm.position.set(wx, f * fh + 1.5, 0.01); g.add(wm);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 0.12), stdMat({ color: 0x8a8a86 })); frame.position.set(wx, f * fh + 0.78, 0.05); g.add(frame);
    if (r() < 0.55) { const ac = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.5, 0.5), stdMat({ color: 0xd8d8d0, roughness: 0.6 })); ac.position.set(wx + 0.55, f * fh + 0.45, 0.28); ac.castShadow = true; g.add(ac);
      const grill = new THREE.Mesh(new THREE.CircleGeometry(0.18, 12), stdMat({ color: 0x3a3a3a })); grill.position.set(wx + 0.55, f * fh + 0.45, 0.535); g.add(grill); }
    if (r() < 0.3) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.6, 4), stdMat({ color: 0x9a9a9a, metalness: 0.8 })); pole.rotation.x = Math.PI / 2; pole.position.set(wx - 0.3, f * fh + 2.25, 0.8); g.add(pole);
      for (let c = 0; c < 3; c++) { const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.55), stdMat({ color: [0xd84a4a, 0x4a7ad8, 0xe8e0c8, 0x4aa86a][(r() * 4) | 0], side: THREE.DoubleSide, roughness: 1 })); cl.position.set(wx - 0.3, f * fh + 1.95, 0.3 + c * 0.42); cl.rotation.y = Math.PI / 2; g.add(cl); } }
  }
  // 直立霓虹招牌（伸出牆面，從側面看得到）
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3, 2.4), stdMat({ color: 0x1a1a1e, roughness: 0.6 })); blade.position.set(w / 2 - 0.4, 5.6, 1.3); g.add(blade);
  neonImage(ctx, g, neon, { x: w / 2 - 0.33, y: 5.6, z: 1.3, s: 2.3, rot: Math.PI / 2 });
  neonImage(ctx, g, neon, { x: w / 2 - 0.47, y: 5.6, z: 1.3, s: 2.3, rot: -Math.PI / 2 });
  // 正面再掛一塊大的橫向霓虹（面向碼頭，一眼就看到）
  neonImage(ctx, g, neon, { x: -w / 4, y: 3.75, z: 0.12, s: 1.5, rot: 0, flicker: 0.6 });
  // 屋頂水塔與天線
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.2, 12), stdMat({ color: 0x8a8a80, roughness: 0.8 })); tank.position.set(-w / 4, H + 0.6, -2); g.add(tank);
  g.position.set(x, y, z); g.rotation.y = rot; ctx.root.add(g);
  ctx.addCollider(x, z - Math.cos(rot) * 3, Math.max(w / 2, 3));
  return g;
}

// ---------- 08 紅樹林夜色 ----------
// 同步閃爍的螢火蟲樹（馬來西亞紅樹林的真實奇景：整棵樹的螢火蟲一起亮、一起暗）
const glowDot = () => once('glowDot', () => cnv(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.25, 'rgba(220,255,120,.8)'); gr.addColorStop(1, 'rgba(160,255,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }));
export function fireflyTrees(ctx, pts, { n = 90 } = {}) {
  const trees = [];
  for (const p of pts) {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 2.6 * (p.s || 1), h = 2.2 + Math.random() * 3.2 * (p.s || 1);
      pos[i * 3] = p.x + Math.cos(a) * r; pos[i * 3 + 1] = (p.y ?? 0) + h; pos[i * 3 + 2] = p.z + Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: glowDot(), size: 0.6, color: 0xd8ff7a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, sizeAttenuation: true });
    const pt = new THREE.Points(geo, mat); ctx.root.add(pt); trees.push({ pt, ph: Math.random() * 0.25 });
  }
  let night = 1;
  ctx.onLighting((st) => { night = st.night; });
  ctx.animate((t) => {
    // 節奏：亮 0.35 秒、暗 0.55 秒；整群幾乎同步，只差一點點
    for (const tr of trees) { const c = ((t + tr.ph) % 0.9) / 0.9; const k = c < 0.38 ? Math.sin(c / 0.38 * Math.PI) : 0; tr.pt.material.opacity = (0.12 + k * 0.88) * Math.max(0.15, night); tr.pt.visible = night > 0.2; }
  });
}
// 夜裡水邊反光的動物眼睛：一對對亮點，偶爾眨眼、偶爾消失換位置
export function nightEyes(ctx, list) {
  const m = keep(new THREE.MeshBasicMaterial({ color: 0xffd84a, toneMapped: false, transparent: true }));
  const red = keep(new THREE.MeshBasicMaterial({ color: 0xff6a3a, toneMapped: false, transparent: true }));
  const g0 = new THREE.SphereGeometry(0.055, 8, 6);
  const haloY = new THREE.SpriteMaterial({ map: glowDot(), color: 0xffc830, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
  const haloR = new THREE.SpriteMaterial({ map: glowDot(), color: 0xff5020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
  const pairs = [];
  list.forEach(([x, y, z, gap = 0.16, kind = 0], i) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.lookAt(0, y, 0);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(g0, kind ? red : m); e.position.x = s * gap / 2; g.add(e);
      const halo = new THREE.Sprite(kind ? haloR : haloY); halo.position.x = s * gap / 2; halo.scale.setScalar(0.42); g.add(halo);
    }
    ctx.root.add(g); pairs.push({ g, ph: Math.random() * 20, sp: 0.7 + Math.random() * 0.6 });
  });
  let night = 1;
  ctx.onLighting((st) => { night = st.night; });
  ctx.animate((t) => {
    for (const p of pairs) {
      const c = (t * p.sp + p.ph) % 14;
      const on = night > 0.4 && c < 9;              // 每 14 秒裡有 5 秒不見（走開了）
      const blink = (c % 3.1) < 0.12 ? 0.1 : 1;     // 眨眼
      p.g.visible = on; p.g.scale.set(1, blink, 1);
    }
  });
}
// 水面低霧：幾層緩慢漂移的霧片，貼著水面
const mistTex = () => once('mistTex', () => cnv(256, 256, (g) => { for (let i = 0; i < 40; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = 30 + Math.random() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); } }));
// 霧的範圍：中間（玩家附近）是空的，往外漸漸變濃，最外圈再淡掉
const mistRing = () => once('mistRing', () => cnv(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#000'); gr.addColorStop(0.28, '#000'); gr.addColorStop(0.55, '#fff'); gr.addColorStop(0.85, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }));
export function waterMist(ctx, { r = 60, y = 0.3, n = 3, color = 0xc8d8d0, opacity = 0.35 } = {}) {
  const layers = [];
  for (let i = 0; i < n; i++) {
    const t = mistTex().clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: t, alphaMap: mistRing(), color, transparent: true, opacity: opacity * (1 - i * 0.2), depthWrite: false, fog: true }));
    m.rotation.x = -Math.PI / 2; m.position.y = y + i * 0.45; m.renderOrder = 2; ctx.root.add(m); layers.push({ m, t, sp: (i % 2 ? -1 : 1) * (0.004 + i * 0.002), ox: 0, oy: 0 });
  }
  // 霧片跟著玩家走（中間的空洞永遠在身邊），貼圖反向位移，霧的花紋仍然固定在世界上
  ctx.animate(() => { const c = ctx.world.camera.position; for (const l of layers) { l.ox += l.sp / 60; l.oy += l.sp * 0.4 / 60; l.m.position.x = c.x; l.m.position.z = c.z; l.t.offset.x = l.ox + c.x / (r * 2) * 3; l.t.offset.y = l.oy - c.z / (r * 2) * 3; } });
}

// ---------- 11 極光映雪 ----------
// 極光把雪地染成淡綠：一盞會呼吸的綠紫半球光；冰面上一片黑冰，映出流動的極光光帶
const auroraStreak = () => once('auroraStreak', () => cnv(512, 256, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) {
    const y0 = 34 + i * 62 + Math.random() * 10;
    const gr = g.createLinearGradient(0, y0 - 40, 0, y0 + 40);
    const c = i === 2 ? "110,120,255" : "60,255,150";
    gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(0.5, `rgba(${c},${0.6 + Math.random() * 0.4})`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, y0);
    for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 - 40 + Math.sin(x * 0.015 + i) * 18);
    for (let x = w; x >= 0; x -= 16) g.lineTo(x, y0 + 40 + Math.sin(x * 0.015 + i) * 18);
    g.fill();
  }
}));
export function auroraGlow(ctx, { x = 0, z = 0, r = 26, y } = {}) {
  const hemi = new THREE.HemisphereLight(0x4affa8, 0x000000, 0); ctx.scene.add(hemi);
  const t0 = auroraStreak().clone(); t0.wrapS = t0.wrapT = THREE.RepeatWrapping; t0.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: t0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  t0.repeat.set(0.6, 1); t0.rotation = 0.3; const sheet = new THREE.Mesh(new THREE.CircleGeometry(r, 48), mat); sheet.rotation.x = -Math.PI / 2; sheet.scale.set(1, 0.6, 1);
  sheet.position.set(x, (y ?? ctx.heightAt(x, z)) + 0.06, z); sheet.renderOrder = 3; ctx.root.add(sheet);
  // 邊緣淡出：用 alphaMap
  const edge = once('auroraEdge', () => cnv(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(0.6, '#aaa'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }));
  mat.alphaMap = edge;
  let night = 1;
  ctx.onLighting((st) => { night = THREE.MathUtils.smoothstep(st.night, 0.3, 0.9); });
  ctx.animate((t) => {
    const pulse = 0.6 + 0.4 * Math.sin(t * 0.35) * Math.sin(t * 0.13 + 1);
    hemi.intensity = 0.8 * pulse * night;
    hemi.color.setHSL(0.42 + Math.sin(t * 0.07) * 0.06, 1, 0.6);
    t0.offset.x = t * 0.008; t0.offset.y = Math.sin(t * 0.05) * 0.1;
    mat.opacity = 0.42 * pulse * night;
  });
}

// 特殊釣點標記：水面上一圈慢慢轉、會呼吸的光環，中間往上飄的小光點，遠遠就看得到「這裡不一樣」
const spotRingTex = () => once('spotRing', () => cnv(256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 60, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,.08)'); gr.addColorStop(0.8, 'rgba(255,255,255,.9)'); gr.addColorStop(0.88, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 6; i++) { g.save(); g.translate(128, 128); g.rotate(i / 6 * TAU); g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(96, -9, 40, 18); g.restore(); }
}));
const sparkTex = () => once('spotSpark', () => cnv(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }));
export function specialSpots(ctx, spots) {
  for (const s of spots) {
    if (!s.special) continue;
    const col = new THREE.Color(s.special);
    const g = new THREE.Group(); g.position.set(s.x, ctx.waterLevel, s.z);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(s.r * 2, s.r * 2), keep(new THREE.MeshBasicMaterial({ map: spotRingTex(), color: col, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; ring.renderOrder = 3; g.add(ring);
    const inner = ring.clone(); inner.material = ring.material.clone(); inner.scale.setScalar(0.55); g.add(inner);
    const N = 26, pos = new Float32Array(N * 3), ph = [];
    for (let i = 0; i < N; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * s.r * 0.8; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 2] = Math.sin(a) * r; ph.push(Math.random() * 4); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(pg, keep(new THREE.PointsMaterial({ map: sparkTex(), color: col, size: 0.45, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
    g.add(pts); ctx.scene.add(g);
    ctx.animate((t) => {
      g.position.y = ctx.world.waveAt(s.x, s.z, t) * 0.6 + ctx.waterLevel;
      ring.rotation.z = t * 0.12; inner.rotation.z = -t * 0.2;
      const b = 0.75 + Math.sin(t * 1.6) * 0.25; ring.material.opacity = 0.42 * b; inner.material.opacity = 0.3 * (1.5 - b);
      for (let i = 0; i < N; i++) pos[i * 3 + 1] = ((t * 0.5 + ph[i]) % 4);
      pg.attributes.position.needsUpdate = true;
    });
  }
}
