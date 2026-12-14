// 各主題的情境物件（依實景常見元素設計）：
// 夜空流星、海島水上屋＋吊床＋躺椅、綠洲貝都因帳篷＋金屬燈籠＋駱駝、溶洞螢光蟲＋螢光菇、
// 紅樹林高腳屋、桂林岸邊白牆黛瓦民居＋鸕鶿。房屋窗戶有明有暗、燈光會微微閃。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stdMat } from '../shaders/common.glsl.js';
import { Quality } from '../core/Quality.js';
import { photoMat, weaveTex } from './CityKit.js';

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
export function bungalow(ctx, { x, z, rot = 0, walkTo = null }) {
  const g = new THREE.Group();
  const wood = photoMat('planks', 1, 1, { color: 0xc8a078 });
  const deckM = photoMat('planks', 2, 1.4, { color: 0xd8b088 });
  const postM = stdMat({ color: 0x6a5038, roughness: 0.9 });
  const posts = [];
  for (const px of [-2.6, 0, 2.6]) for (const pz of [-2.4, 0, 2.4, 4.2]) { const p = new THREE.CylinderGeometry(0.12, 0.14, 4.2, 8); p.translate(px, -0.6, pz); posts.push(p); }
  g.add(new THREE.Mesh(mergeGeometries(posts), postM));
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6, 0.18, 7.4), deckM); deck.position.set(0, 1.5, 0.9); deck.receiveShadow = true; g.add(deck);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.4, 4.2), stdMat({ map: weaveTex(), color: 0xe8d8b8, roughness: 0.95 })); walls.position.set(0, 2.8, -0.3); walls.castShadow = true; g.add(walls);
  const roofG = new THREE.ConeGeometry(4.4, 2.6, 4, 1, true); roofG.rotateY(Math.PI / 4); roofG.scale(1.05, 1, 1.15);
  const tt = thatchTex().clone(); tt.repeat.set(4, 2); tt.needsUpdate = true;
  const roof = new THREE.Mesh(roofG, stdMat({ map: tt, roughness: 1, side: THREE.DoubleSide })); roof.position.set(0, 5.2, -0.3); roof.castShadow = true; g.add(roof);
  // 落地門窗（暖光）
  windows(ctx, g, [[-1.2, 2.6, 1.81, 1.2, 1.6, 0], [0.6, 2.6, 1.81, 1.6, 1.8, 0], [2.31, 2.8, -0.3, 1.4, 1.2, Math.PI / 2], [-2.31, 2.8, -0.6, 1.4, 1.2, -Math.PI / 2]], 0xffc888);
  // 露台欄杆＋躺椅＋吊床
  const railM = wood;
  for (const sx of [-2.95, 2.95]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 7.2), railM); r.position.set(sx, 2.4, 0.9); g.add(r); for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.08), railM); p.position.set(sx, 1.95, -2.5 + k * 1.4); g.add(p); } }
  lounger(g, -1.6, 1.6, 3.4, 0.1); lounger(g, 1.6, 1.6, 3.4, -0.1);
  const net = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2, 6, 6), stdMat({ map: weaveTex(), color: 0xf0e8d8, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })); net.rotation.x = -Math.PI / 2; net.position.set(0, 1.0, 5.4); g.add(net);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), keep(new THREE.MeshBasicMaterial({ color: 0xffd8a0, toneMapped: false }))); lamp.position.set(2.8, 2.6, 4.4); g.add(lamp);
  g.position.set(x, ctx.waterLevel, z); g.rotation.y = rot; ctx.root.add(g);
  // 木棧道接到岸邊
  if (walkTo) {
    const ox = x + Math.sin(rot) * -2.8, oz = z + Math.cos(rot) * -2.8;
    const dx = walkTo.x - ox, dz = walkTo.z - oz, len = Math.hypot(dx, dz);
    const wg = new THREE.Group();
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, len), photoMat('planks', 0.5, len / 4, { color: 0xc8a078 })); plank.position.y = 1.45; wg.add(plank);
    const ps = []; for (let s = 0; s < len; s += 2.5) for (const sx of [-0.65, 0.65]) { const p = new THREE.CylinderGeometry(0.08, 0.08, 3, 6); p.translate(sx, 0, -len / 2 + s); ps.push(p); }
    wg.add(new THREE.Mesh(mergeGeometries(ps), postM));
    wg.position.set((ox + walkTo.x) / 2, ctx.waterLevel, (oz + walkTo.z) / 2); wg.rotation.y = Math.atan2(dx, dz); ctx.root.add(wg);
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
  ctx.animate((t) => { gH.rotation.z = Math.sin(t * 0.9) * 0.05; });
}

// ---------- 沙漠綠洲：貝都因帳篷、地毯、坐墊、金屬鏤空燈籠、駱駝 ----------
const rugTex = () => once('rug', () => cnv(256, 256, (g, w, h) => {
  g.fillStyle = '#8a1e1a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d8a040'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
  g.strokeStyle = '#1a2a4a'; g.lineWidth = 6; g.strokeRect(30, 30, w - 60, h - 60);
  for (let i = 0; i < 5; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); const s = 90 - i * 16; g.fillStyle = ['#d8a040', '#1a2a4a', '#e8d8b0', '#8a1e1a', '#d8a040'][i]; g.fillRect(-s / 2, -s / 2, s, s); g.restore(); }
  for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}));
const tentClothTex = () => once('tentCloth', () => cnv(256, 256, (g, w, h) => {
  g.fillStyle = '#3a2a22'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 42) { g.fillStyle = 'rgba(230,210,170,.55)'; g.fillRect(x, 0, 6, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 6, 0, 2, h); }
  for (let i = 0; i < 3000; i++) { const v = Math.random() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},.04)`; g.fillRect(Math.random() * w, Math.random() * h, 3, 1); }
}));
export function brassLantern(ctx, parent, x, y, z, light = true) {
  const g = new THREE.Group();
  const brass = stdMat({ color: 0xb08030, metalness: 0.85, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.34, 8, 1, true), brass); g.add(body);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.28, 8), keep(new THREE.MeshBasicMaterial({ color: 0xffb860, toneMapped: false }))); g.add(glow);
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.22, 8), brass); top.position.y = 0.28; g.add(top);
  g.position.set(x, y, z); parent.add(g);
  if (light) { const wp = new THREE.Vector3(); g.updateWorldMatrix(true, false); g.getWorldPosition(wp); const l = ctx.addLight(wp, 0xffa850, 3, 7); if (l) { const ph = Math.random() * 5; ctx.animate((t) => { l.intensity = 9 * (0.85 + Math.sin(t * 9 + ph) * 0.08 + Math.sin(t * 23) * 0.05); }); } }
  return g;
}
export function bedouinTent(ctx, { x, z, rot = 0 }) {
  const g = new THREE.Group();
  const y = ctx.heightAt(x, z);
  const cloth = stdMat({ map: tentClothTex(), roughness: 1, side: THREE.DoubleSide });
  const W = 7, D = 4.5;
  const geo = new THREE.PlaneGeometry(W, D, 14, 8);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (W / 2), v = p.getY(i) / (D / 2); const peaks = 0.35 * Math.abs(Math.sin(u * Math.PI * 1.5)); p.setZ(i, 2.1 - v * v * 0.9 + peaks - 0.25 * u * u); }
  geo.computeVertexNormals();
  const roof = new THREE.Mesh(geo, cloth); roof.rotation.x = -Math.PI / 2; roof.castShadow = true; g.add(roof);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.3), cloth); back.position.set(0, 0.6, -D / 2); g.add(back);
  for (const sx of [-1, 1]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(D, 1.2), cloth); side.rotation.y = Math.PI / 2; side.position.set(sx * W / 2, 0.6, 0); g.add(side); }
  const poleM = stdMat({ color: 0x5a4030 });
  for (const px of [-W / 2 + 0.2, -1.2, 1.2, W / 2 - 0.2]) for (const pz of [-D / 2 + 0.1, D / 2 - 0.1]) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.5, 6), poleM); pl.position.set(px, 0.75, pz); g.add(pl); }
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3), stdMat({ map: rugTex(), roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.03, 0.2); g.add(rug);
  const rug2 = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), stdMat({ map: rugTex(), roughness: 1 })); rug2.rotation.set(-Math.PI / 2, 0, 0.2); rug2.position.set(1.8, 0.025, 2.6); g.add(rug2);
  const cushCols = [0xc83a2a, 0xd8a040, 0x2a4a7a, 0x6a2a5a];
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), stdMat({ color: cushCols[i % 4], roughness: 0.9 })); c.scale.set(1.2, 0.45, 0.8); c.position.set(-1.8 + i * 0.72, 0.18, -1.4); g.add(c); }
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 20), stdMat({ color: 0xc09040, metalness: 0.9, roughness: 0.3 })); tray.position.set(0, 0.32, 0.3); g.add(tray);
  const tleg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.3, 8), poleM); tleg.position.set(0, 0.15, 0.3); g.add(tleg);
  const pot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.09, 0.01], [0.11, 0.08], [0.05, 0.16], [0.03, 0.26]].map(([a, b]) => new THREE.Vector2(a, b)), 12), stdMat({ color: 0xc8a050, metalness: 0.9, roughness: 0.25 })); pot.position.set(0.1, 0.34, 0.3); g.add(pot);
  g.position.set(x, y, z); g.rotation.y = rot; ctx.root.add(g);
  brassLantern(ctx, g, -2.2, 1.3, D / 2 - 0.1, true);
  brassLantern(ctx, g, 2.2, 1.3, D / 2 - 0.1, false);
  for (const [lx, lz] of [[-1, 2.9], [2.6, 3.4], [-3.2, 2.4]]) brassLantern(ctx, g, lx, 0.17, lz, false);
  ctx.addCollider(x, z, 3);
  return g;
}
// 駱駝（坐臥或站立的剪影級造型）
export function camel(ctx, { x, z, rot = 0, sit = false }) {
  const g = new THREE.Group();
  const fur = stdMat({ color: 0xb08a5a, roughness: 1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), fur); body.scale.set(0.8, 0.75, 1.6); g.add(body);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), fur); hump.scale.set(0.8, 0.9, 1); hump.position.set(0, 0.45, -0.05); g.add(hump);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.2, 8), fur); neck.position.set(0, 0.45, 0.95); neck.rotation.x = 0.75; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), fur); head.scale.set(0.8, 0.8, 1.6); head.position.set(0, 0.92, 1.38); g.add(head);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.7), stdMat({ map: rugTex(), roughness: 1 })); saddle.position.set(0, 0.32, -0.55); saddle.rotation.x = 0.15; g.add(saddle);
  const legH = sit ? 0 : 1.15;
  if (!sit) for (const [lx, lz] of [[-0.25, 0.6], [0.25, 0.6], [-0.25, -0.6], [0.25, -0.6]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, legH + 0.2, 6), fur); l.position.set(lx, -legH / 2 - 0.2, lz); g.add(l); }
  g.position.set(x, ctx.heightAt(x, z) + (sit ? 0.42 : legH + 0.42), z); g.rotation.y = rot;
  g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
  const ph = Math.random() * 6;
  ctx.animate((t) => { head.position.y = 0.92 + Math.sin(t * 0.6 + ph) * 0.05; neck.rotation.x = 0.75 + Math.sin(t * 0.6 + ph) * 0.04; });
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
  ctx.root.add(new THREE.LineSegments(g2, new THREE.LineBasicMaterial({ color: 0x5adcd0, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })));
  ctx.animate((t) => { pm.size = 0.35 * (0.85 + Math.sin(t * 0.7) * 0.15); });
}
export function glowShrooms(ctx, pts, scatter) {
  const stem = new THREE.CylinderGeometry(0.03, 0.045, 0.25, 6); stem.translate(0, 0.125, 0);
  const cap = new THREE.SphereGeometry(0.11, 10, 6, 0, TAU, 0, Math.PI / 2); cap.scale(1, 0.6, 1); cap.translate(0, 0.24, 0);
  const geo = mergeGeometries([nm(stem), nm(cap)]);
  const a = pts.filter((_, i) => i % 2 === 0), b = pts.filter((_, i) => i % 2 === 1);
  scatter(ctx, geo, keep(new THREE.MeshStandardMaterial({ color: 0x2a3a40, emissive: 0x4affe0, emissiveIntensity: 2.2, roughness: 0.6 })), a, { shadow: false });
  scatter(ctx, geo, keep(new THREE.MeshStandardMaterial({ color: 0x302a40, emissive: 0xa070ff, emissiveIntensity: 2.2, roughness: 0.6 })), b, { shadow: false });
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
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.6, d + 0.1), stdMat({ color: 0x6a6a64, roughness: 1 })); base.position.y = 0.3; g.add(base);
  const tile = stdMat({ color: 0x2a2c30, roughness: 0.7 });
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
