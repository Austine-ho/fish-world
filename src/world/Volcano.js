// 火山地熱區的地景：彩虹溫泉、泥漿池、石灰華梯田、硫磺噴氣孔、木棧道、警告牌
// 參考黃石公園與冰島 Hverir 的地熱景觀：溫泉邊緣的嗜熱菌色帶、冒泡的灰泥池、層層白色梯田、黃色硫磺結晶
import * as THREE from 'three';
import { stdMat } from '../shaders/common.glsl.js';
import { photoMat } from './CityKit.js';
import { displace } from './Props.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { Reward } from '../gameplay/Rewards.js';

const TAU = Math.PI * 2;
const cache = {};
const once = (k, f) => (cache[k] ||= f());
function cnv(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.keep = true; return t;
}
const keep = (m) => { m.userData.keep = true; return m; };
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const puffTex = () => once('vpuff', () => cnv(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }));

// 一團慢慢飄的蒸氣（可以帶顏色：彩虹溫泉上方的蒸氣會被池水映成淡藍）
function steam(ctx, x, y, z, { n = 12, spread = 1.5, rise = 6, size = 2, color = 0xf4f2ee, op = 0.32, speed = 0.12 } = {}) {
  const ps = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color, transparent: true, depthWrite: false })); ctx.root.add(s); ps.push({ s, ph: i / n, ox: (Math.random() - 0.5) * spread * 2, oz: (Math.random() - 0.5) * spread * 2 }); }
  ctx.animate((t) => { for (const p of ps) { const k = (t * speed + p.ph) % 1; p.s.position.set(x + p.ox * (1 - k * 0.5) + k * 2.5 + Math.sin(k * 5 + p.ph * 9) * 0.5, y + 0.3 + k * rise, z + p.oz * (1 - k * 0.5)); p.s.scale.setScalar(size * (0.6 + k * 2.4)); p.s.material.opacity = Math.sin(k * Math.PI) * op; } });
}
// 地面最高點（讓池子、梯田蓋在斜坡上不會被地形吃掉）
const topAt = (ctx, x, z, r) => { let m = -1e9; for (let a = 0; a < TAU; a += TAU / 12) for (const k of [0, 0.5, 1]) m = Math.max(m, ctx.heightAt(x + Math.cos(a) * r * k, z + Math.sin(a) * r * k)); return m; };
// 往下延伸埋進地裡的圓台（池邊的矽華土丘）
function mound(r0, r1, h, seed) {
  const g = new THREE.CylinderGeometry(r0, r1, h, 48, 3); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + Math.sin(a * 5 + seed) * 0.05 + Math.sin(a * 9 + seed * 2) * 0.03; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals(); g.translate(0, -h / 2, 0); return g;
}

// 矽華（白灰色，帶橘褐色流痕）
function sinterTex() {
  return once('sinter', () => cnv(512, 512, (g, w, h) => {
    const r = rng(4);
    g.fillStyle = '#e4ddce'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${200 + r() * 40},${180 + r() * 40},${150 + r() * 30},${0.15 + r() * 0.2})`; g.beginPath(); g.ellipse(r() * w, r() * h, 10 + r() * 60, 6 + r() * 30, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, len = 30 + r() * 140; const lg = g.createLinearGradient(0, y, 0, y + len); lg.addColorStop(0, 'rgba(190,110,40,.5)'); lg.addColorStop(1, 'rgba(190,110,40,0)'); g.fillStyle = lg; g.fillRect(x, y, 2 + r() * 6, len); }
    for (let i = 0; i < 5000; i++) { const v = r() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${r() * 0.07})`; g.fillRect(r() * w, r() * h, 2, 2); }
    // 一圈一圈的沉積紋
    g.strokeStyle = 'rgba(160,140,110,.25)'; for (let y = 6; y < h; y += 9 + r() * 8) { g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + y) * 3); g.stroke(); }
  }));
}
// 彩虹溫泉：中心深藍 → 青綠 → 黃 → 橘 → 鐵鏽紅，邊緣有放射狀的菌毯「手指」
function prismaticTex() {
  return once('prismatic', () => cnv(1024, 1024, (g, w, h) => {
    const r = rng(8), cx = w / 2, cy = h / 2;
    const stops = [[0, '#0e3a6a'], [0.2, '#1a6aa0'], [0.42, '#3a9ab0'], [0.55, '#7ab8a0'], [0.63, '#b8b86a'], [0.72, '#c89a48'], [0.84, '#a8683a'], [0.94, '#7a5a44'], [1, '#8a7a68']];
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, w / 2); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // 菌毯的放射狀條紋
    for (let i = 0; i < 260; i++) {
      const a = r() * TAU, r0 = w * (0.3 + r() * 0.12), r1 = w * (0.42 + r() * 0.08);
      g.strokeStyle = r() < 0.5 ? `rgba(200,130,60,${0.12 + r() * 0.2})` : `rgba(140,80,40,${0.1 + r() * 0.2})`; g.lineWidth = 2 + r() * 8;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); const b = a + (r() - 0.5) * 0.08; g.quadraticCurveTo(cx + Math.cos(a + 0.02) * (r0 + r1) / 2, cy + Math.sin(a + 0.02) * (r0 + r1) / 2, cx + Math.cos(b) * r1, cy + Math.sin(b) * r1); g.stroke();
    }
    // 中心的熱泉口
    const hole = g.createRadialGradient(cx, cy, 0, cx, cy, w * 0.09); hole.addColorStop(0, 'rgba(2,10,40,1)'); hole.addColorStop(1, 'rgba(2,10,40,0)'); g.fillStyle = hole; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) { const v = r() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${r() * 0.05})`; g.fillRect(r() * w, r() * h, 2, 2); }
    // 不規則的色塊，讓色帶不要像標靶一樣整齊
    for (let i = 0; i < 120; i++) { const a = r() * TAU, d = w * (0.15 + r() * 0.3); g.fillStyle = `rgba(${r() < 0.5 ? '40,110,140' : '170,150,90'},${0.08 + r() * 0.1})`; g.beginPath(); g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 20 + r() * 60, 10 + r() * 30, a, 0, 7); g.fill(); }
  }));
}
function mudTex() {
  return once('mud', () => cnv(512, 512, (g, w, h) => {
    const r = rng(12);
    g.fillStyle = '#6a665e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const v = 100 + r() * 60; g.fillStyle = `rgba(${v},${v * 0.96 | 0},${v * 0.88 | 0},${0.3 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * w, r() * h, 8 + r() * 50, 6 + r() * 30, r() * 3, 0, 7); g.fill(); }
    // 冒泡留下的同心圓紋
    for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h; for (let k = 1; k < 4; k++) { g.strokeStyle = `rgba(60,55,50,${0.35 - k * 0.08})`; g.lineWidth = 2; g.beginPath(); g.arc(x, y, k * (6 + r() * 6), 0, 7); g.stroke(); } }
    const v = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w / 2); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(70,50,30,.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  }));
}
// 硫磺結晶斑（邊緣羽化的黃斑，貼在地上）
function sulfurTex() {
  return once('sulfurPatch', () => cnv(256, 256, (g, w, h) => {
    const r = rng(17);
    for (let i = 0; i < 70; i++) { const a = r() * TAU, d = r() * w * 0.32, x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d, s = 10 + r() * 34;
      const gr = g.createRadialGradient(x, y, 0, x, y, s); const c = r() < 0.7 ? '240,214,60' : (r() < 0.5 ? '250,240,180' : '200,120,40'); gr.addColorStop(0, `rgba(${c},.85)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
  }));
}

// ---------- 彩虹溫泉（可以煮溫泉蛋） ----------
export function prismaticSpring(ctx, { x, z, r = 3.2 }) {
  const y = topAt(ctx, x, z, r + 2) + 0.12;
  const apron = new THREE.Mesh(mound(r + 0.9, r + 3.6, 2.2, 3), stdMat({ map: sinterTex(), roughness: 0.85 })); apron.position.set(x, y, z); apron.receiveShadow = true; ctx.root.add(apron);
    const poolM = keep(new THREE.MeshPhysicalMaterial({ map: prismaticTex(), emissiveMap: prismaticTex(), emissive: 0xffffff, emissiveIntensity: 0.06, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 }));
  const pool = new THREE.Mesh(new THREE.CircleGeometry(r + 0.1, 64), poolM); pool.rotation.x = -Math.PI / 2; pool.position.set(x, y + 0.03, z); ctx.root.add(pool);
  steam(ctx, x, y, z, { n: 16, spread: r * 0.6, rise: 9, size: 3, color: 0xd8ecf4, op: 0.28, speed: 0.07 });
  const glow = ctx.addLight(new THREE.Vector3(x, y + 1.5, z), 0x4ab0ff, 2.5, 9);
  ctx.addCollider(x, z, r + 0.2);
  // 煮蛋：竹籃吊在木架上，放進池子邊緣的熱水
  const wood = photoMat('planks', 0.3, 0.6, { color: 0x6a4a30 });
  const ex = x + (r - 0.3), ez = z;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.8, 6), wood); post.position.set(ex + 0.9, y + 0.9, ez); ctx.root.add(post);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6), wood); arm.rotation.z = Math.PI / 2; arm.position.set(ex + 0.35, y + 1.75, ez); ctx.root.add(arm);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), stdMat({ color: 0xc8b088 })); ctx.root.add(rope);
  const basket = new THREE.Group(); ctx.root.add(basket);
  const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.18, 12, 1, true), photoMat('rattan', 1, 0.3, { color: 0xb89060, side: THREE.DoubleSide })); basket.add(bk);
  const eggM = stdMat({ color: 0xf4ecdc, roughness: 0.5 });
  for (let k = 0; k < 4; k++) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), eggM); e.scale.y = 1.3; e.position.set(Math.cos(k * 1.6) * 0.08, 0.04, Math.sin(k * 1.6) * 0.08); basket.add(e); }
  const st = { cook: -1, low: 0, game: null };
  ctx.addInteract({ fun: 'onsenegg', x: ex + 1.4, z: ez, r: 1.8, label: () => (st.cook >= 0 ? '蛋在熱水裡咕嘟咕嘟…' : '把雞蛋放進溫泉煮'), use: (game) => {
    if (st.cook >= 0) return; st.cook = 6; st.game = game; AudioEngine.plop?.(); game.toast?.('竹籃慢慢降進溫泉邊的熱水裡，等一下下…');
  } });
  let lastT = 0;
  ctx.animate((t) => {
    const dt = Math.min(0.05, t - lastT); lastT = t;
    if (st.cook >= 0) { st.cook -= dt; st.low = Math.min(1, st.low + dt * 0.8); if (st.cook < 0) { st.low = 0; AudioEngine.coin?.(); const g = st.game; g.toast?.('溫泉蛋煮好了！蛋白滑嫩、蛋黃半熟，吃完全身暖呼呼。'); Reward.buff(g, 'treat_egg', 'onsen_egg'); } }
    const by = y + 1.25 - st.low * 1.25;
    basket.position.set(ex - 0.2, by, ez); rope.scale.y = Math.max(0.05, y + 1.73 - by - 0.09); rope.position.set(ex - 0.2, (y + 1.73 + by + 0.09) / 2, ez);
    if (glow) glow.intensity = 2.2 + Math.sin(t * 0.8) * 0.3;
    poolM.emissiveIntensity = 0.1 + Math.sin(t * 0.6) * 0.02;
  });
  return y;
}

// ---------- 泥漿池（冒泡、可以丟石頭） ----------
export function mudPots(ctx, { x, z }) {
  const pots = [[0, 0, 1.6], [2.6, 1.2, 1.0], [-1.6, 2.2, 0.8]];
  const mudM = keep(new THREE.MeshStandardMaterial({ map: mudTex(), roughness: 0.35, metalness: 0 }));
  const rimM = stdMat({ map: sinterTex(), color: 0x8a847a, roughness: 0.95 });
  const bubbleM = keep(new THREE.MeshStandardMaterial({ color: 0x6a665e, roughness: 0.2 }));
  const bubbles = [];
  let first = null;
  for (const [ox, oz, r] of pots) {
    const px = x + ox, pz = z + oz, y = topAt(ctx, px, pz, r + 0.8) + 0.05;
    const m = new THREE.Mesh(mound(r + 0.3, r + 1.4, 1.5, ox * 3), rimM); m.position.set(px, y, pz); m.receiveShadow = true; ctx.root.add(m);
    const d = new THREE.Mesh(new THREE.CircleGeometry(r, 32), mudM); d.rotation.x = -Math.PI / 2; d.position.set(px, y + 0.02, pz); ctx.root.add(d);
    for (let k = 0; k < Math.round(r * 4); k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8, 0, TAU, 0, Math.PI / 2), bubbleM); ctx.root.add(b); const a = Math.random() * TAU, rr = Math.random() * r * 0.75; bubbles.push({ b, x: px + Math.cos(a) * rr, y: y + 0.03, z: pz + Math.sin(a) * rr, s: 0.12 + Math.random() * r * 0.12, t: Math.random() * 3, sp: 0.5 + Math.random() * 0.6 }); }
    steam(ctx, px, y, pz, { n: 5, spread: r * 0.4, rise: 4, size: 1.2, op: 0.18, speed: 0.1 });
    ctx.addCollider(px, pz, r + 0.1);
    first ||= { px, pz, y, r };
  }
  // 丟石頭：濺起一圈泥點
  const splats = []; for (let i = 0; i < 18; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), bubbleM); s.visible = false; ctx.root.add(s); splats.push({ s, v: new THREE.Vector3(), life: 0 }); }
  const MSG = ['噗——泥漿冒出一個大泡泡，濺了一點在鞋子上。', '石頭慢慢沉下去，泥漿咕嘟一聲把它吞了。', '泥池像在打嗝一樣，啵、啵、啵。'];
  ctx.addInteract({ fun: 'mudpot', x: first.px + first.r + 1.1, z: first.pz, r: 1.8, label: '往泥漿池丟一顆小石頭', use: (game) => {
    AudioEngine.splash?.(0.4); game.toast?.(MSG[(Math.random() * MSG.length) | 0]);
    for (const p of splats) { p.life = 1; p.s.visible = true; p.s.position.set(first.px, first.y, first.pz); const a = Math.random() * TAU, sp = 1 + Math.random() * 2; p.v.set(Math.cos(a) * sp, 3 + Math.random() * 3, Math.sin(a) * sp); }
  } });
  let lastT = 0;
  ctx.animate((t) => {
    const dt = Math.min(0.05, t - lastT); lastT = t;
    for (const q of bubbles) { const k = ((t * q.sp + q.t) % 3) / 3; const grow = k < 0.85 ? k / 0.85 : 0; q.b.position.set(q.x, q.y - 0.02, q.z); q.b.scale.set(q.s * grow, q.s * grow * 0.8, q.s * grow); q.b.visible = grow > 0.05; }
    for (const p of splats) { if (p.life <= 0) continue; p.life -= dt * 0.9; p.v.y -= 9.8 * dt; p.s.position.addScaledVector(p.v, dt); if (p.life <= 0 || p.s.position.y < first.y - 0.1) { p.s.visible = false; p.life = 0; } }
  });
}

// ---------- 石灰華梯田：一層層往湖邊降下，每層積著溫水，可以一階一階走上去 ----------
export function sinterTerraces(ctx, { x, z, toward = [0, -30], n = 5 }) {
  const dx = toward[0] - x, dz = toward[1] - z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
  const wallM = stdMat({ map: sinterTex(), roughness: 0.9 });
  const waterM = keep(new THREE.MeshPhysicalMaterial({ color: 0x5ac8c8, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.85, emissive: 0x0a3a3a, emissiveIntensity: 0.4, clearcoat: 1 }));
  let topY = topAt(ctx, x, z, 2.8) + 0.5;
  for (let k = 0; k < n; k++) {
    const cx = x + ux * k * 1.9, cz = z + uz * k * 1.9, r = 2.6 - k * 0.12;
    const y = Math.max(topY - k * 0.42, topAt(ctx, cx, cz, r) + 0.1);
    const geo = mound(r, r + 0.25, y - ctx.heightAt(cx, cz) + 1.2, k + 7);
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const lobe = 1 + Math.sin(a * 6 + k) * 0.06 + Math.sin(a * 11 + k * 2) * 0.04; p.setX(i, p.getX(i) * lobe); p.setZ(i, p.getZ(i) * lobe); } geo.computeVertexNormals();
    const wall = new THREE.Mesh(geo, wallM); wall.position.set(cx, y, cz); wall.castShadow = true; wall.receiveShadow = true; ctx.root.add(wall);
    const wat = new THREE.Mesh(new THREE.CircleGeometry(r * 0.85, 32), waterM); wat.rotation.x = -Math.PI / 2; wat.position.set(cx, y + 0.015, cz); ctx.root.add(wat);
    ctx.addPlatform({ x: cx, z: cz, y: y + 0.02, w: r * 1.35, d: r * 1.35, rot: Math.atan2(ux, uz) });
    if (k % 2 === 0) steam(ctx, cx, y, cz, { n: 6, spread: r * 0.5, rise: 4, size: 1.6, op: 0.2, speed: 0.08 });
    topY = y;
  }
  // 最上層的出水口
  const src = new THREE.Mesh(mound(0.4, 0.9, 0.6, 2), wallM); src.position.set(x - ux * 1.6, topAt(ctx, x, z, 2.8) + 0.85, z - uz * 1.6); ctx.root.add(src);
  steam(ctx, src.position.x, src.position.y, src.position.z, { n: 8, spread: 0.4, rise: 6, size: 1.4, op: 0.3, speed: 0.12 });
  ctx.addInteract({ fun: 'terrace', x: x - ux * 2.4, z: z - uz * 2.4, r: 1.6, label: '把手伸進最上層的溫水', use: (game) => game.toast?.('水溫溫的，大概 40 度，白色的石頭摸起來像粗糙的蛋殼。') });
}

// ---------- 硫磺噴氣孔：地上一片黃色結晶斑＋從石縫冒出的白煙 ----------
export function fumarole(ctx, { x, z, s = 1, smoke = true }) {
  const y = ctx.heightAt(x, z);
  const m = keep(new THREE.MeshStandardMaterial({ map: sulfurTex(), transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  const d = new THREE.Mesh(new THREE.PlaneGeometry(5 * s, 5 * s, 8, 8), m); d.rotation.x = -Math.PI / 2;
  const p = d.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const wx = x + p.getX(i), wz = z - p.getY(i); p.setZ(i, ctx.heightAt(wx, wz) - y + 0.04); }
  d.position.set(x, y, z); ctx.root.add(d);
  const rockM = stdMat({ color: 0x5a5048, roughness: 0.9 }, { surface: { flat: 'sulfur_crust', steep: 'basalt_rock', scale: 1.2, photo: 0.8 } });
  for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(displace(new THREE.IcosahedronGeometry(0.4 * s, 1), 0.2, 2, k), rockM); const a = k / 4 * TAU; r.position.set(x + Math.cos(a) * 0.6 * s, y + 0.1, z + Math.sin(a) * 0.6 * s); r.scale.y = 0.6; ctx.root.add(r); }
  if (smoke) steam(ctx, x, y, z, { n: 10, spread: 0.3, rise: 10 * s, size: 1.5 * s, op: 0.35, speed: 0.14 });
}

// ---------- 木棧道（一段一段跟著地形，兩側扶手） ----------
export function boardwalk(ctx, pts, { w = 1.4, lift = 0.32, minY = null } = {}) {
  const plank = photoMat('planks', 1, 2, { color: 0x8a6440 });
  const postM = photoMat('planks', 0.2, 1, { color: 0x5a3a22 });
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), rot = Math.atan2(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(len / 1.6));
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, cx = ax + (bx - ax) * (t0 + t1) / 2, cz = az + (bz - az) * (t0 + t1) / 2, sl = len / n;
      let y = 0; for (const t of [t0, (t0 + t1) / 2, t1]) y = Math.max(y, ctx.heightAt(ax + (bx - ax) * t, az + (bz - az) * t)); y += lift; if (minY) y = Math.max(y, minY(cx, cz));
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, sl + 0.02), plank); deck.position.set(cx, y, cz); deck.rotation.y = rot; deck.castShadow = true; deck.receiveShadow = true; ctx.root.add(deck);
      ctx.addPlatform({ x: cx, z: cz, y: y + 0.04, w, d: sl + 0.05, rot });
      for (const s of [-1, 1]) {
        const ox = Math.cos(rot) * s * (w / 2 - 0.05), oz = -Math.sin(rot) * s * (w / 2 - 0.05);
        const pz = cz - Math.cos(rot) * sl / 2, px = cx - Math.sin(rot) * sl / 2;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 0.08), postM); post.position.set(px + ox, y + 0.2, pz + oz); ctx.root.add(post);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, sl), postM); rail.position.set(cx + ox, y + 0.8, cz + oz); rail.rotation.y = rot; ctx.root.add(rail);
        // 棧道兩側擋住，不會從側邊掉進熱泉
        for (let q = 0; q <= 2; q++) { const tq = q / 2 - 0.5; ctx.addCollider(cx + ox * 1.25 + Math.sin(rot) * sl * tq, cz + oz * 1.25 + Math.cos(rot) * sl * tq, 0.1); }
      }
    }
  }
}

// ---------- 警告牌（黃色三角＋熱泉蒸氣圖示，不用文字） ----------
export function warnSign(ctx, { x, z, rot = 0 }) {
  const y = ctx.heightAt(x, z);
  const tex = once('warnSign', () => cnv(256, 256, (g, w, h) => {
    g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0c020'; g.beginPath(); g.moveTo(w / 2, 22); g.lineTo(w - 22, h - 34); g.lineTo(22, h - 34); g.closePath(); g.fill();
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 10; g.stroke();
    g.fillStyle = '#1a1a1a'; g.fillRect(w / 2 - 50, h - 80, 100, 14);
    g.lineWidth = 8; g.lineCap = 'round'; for (const ox of [-28, 0, 28]) { g.beginPath(); g.moveTo(w / 2 + ox, h - 92); g.bezierCurveTo(w / 2 + ox - 16, h - 112, w / 2 + ox + 16, h - 128, w / 2 + ox, h - 150); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 800; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }));
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.04), [stdMat({ color: 0x2a2a2a }), stdMat({ color: 0x2a2a2a }), stdMat({ color: 0x2a2a2a }), stdMat({ color: 0x2a2a2a }), stdMat({ map: tex, roughness: 0.5 }), stdMat({ color: 0x3a3a3a, metalness: 0.5 })]);
  board.position.y = 1.35; g.add(board);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 6), stdMat({ color: 0x6a6a6a, metalness: 0.6, roughness: 0.4 })); pole.position.y = 0.7; g.add(pole);
  g.position.set(x, y, z); g.rotation.y = rot; g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
}
