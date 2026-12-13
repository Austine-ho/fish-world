// 程序化道具庫：樹木、岩石、碼頭、木屋、船隻、燈籠、霓虹招牌…（零外部模型）
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { stdMat, physMat, patchMaterial, WS } from '../shaders/common.glsl.js';
import { Quality } from '../core/Quality.js';

const TAU = Math.PI * 2;

// ---------- 幾何工具 ----------
export function colorize(geo, color) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}
export function jitterColors(geo, amt = 0.08, rnd = Math.random) {
  const c = geo.attributes.color;
  for (let i = 0; i < c.count; i += 3) {
    const k = 1 + (rnd() - 0.5) * amt * 2;
    for (let j = 0; j < 3 && i + j < c.count; j++) { c.setXYZ(i + j, c.getX(i + j) * k, c.getY(i + j) * k, c.getZ(i + j) * k); }
  }
  return geo;
}
export function merge(list, keepNormals = false) {
  const g = mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)), false);
  if (!keepNormals) g.computeVertexNormals();
  return g;
}
const tr = (g, x, y, z) => { g.translate(x, y, z); return g; };
const rotX = (g, a) => { g.rotateX(a); return g; };
const rotY = (g, a) => { g.rotateY(a); return g; };
const rotZ = (g, a) => { g.rotateZ(a); return g; };

export function displace(geo, amt, freq = 1.5, seed = 0) {
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * freq + seed) * Math.cos(v.y * freq * 1.3 + seed * 2) * Math.sin(v.z * freq * 0.9 + seed * 3) + Math.sin(v.x * freq * 2.7 + v.z * 3.1 + seed) * 0.4;
    v.multiplyScalar(1 + n * amt);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------- 程序化貼圖 ----------
const texCache = {};
function canvasTex(key, w, h, draw, repeat = true) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  texCache[key] = t;
  return t;
}
export function woodTex(tone = '#7a5434') {
  return canvasTex('wood' + tone, 256, 256, (g, w, h) => {
    g.fillStyle = tone; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const y = i * 32;
      g.fillStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.1})`; g.fillRect(0, y, w, 32);
      g.fillStyle = 'rgba(20,10,0,0.7)'; g.fillRect(0, y, w, 2);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,220,170' : '40,20,5'},${0.05 + Math.random() * 0.08})`;
        g.beginPath(); const yy = y + 4 + Math.random() * 26; g.moveTo(0, yy);
        for (let x = 0; x <= w; x += 32) g.lineTo(x, yy + Math.sin(x * 0.05 + k) * 1.5);
        g.stroke();
      }
      g.fillStyle = 'rgba(30,20,10,0.6)';
      g.fillRect(Math.random() * w, y + 10, 3, 3);
    }
  });
}
export function neonTex(text, color = '#ff3df0', sub = '', bg = 'rgba(5,0,15,0.85)') {
  return canvasTex('neon' + text + color + sub, 512, 256, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = color; g.lineWidth = 6; g.shadowColor = color; g.shadowBlur = 25;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.font = 'bold 110px "PingFang TC","Microsoft JhengHei",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.shadowBlur = 40;
    g.fillText(text, w / 2, sub ? h / 2 - 22 : h / 2);
    g.fillStyle = color; g.fillText(text, w / 2, sub ? h / 2 - 22 : h / 2);
    if (sub) { g.font = 'bold 40px sans-serif'; g.fillStyle = '#fff'; g.fillText(sub, w / 2, h / 2 + 62); }
  }, false);
}
export function graffitiTex(seed = 1) {
  return canvasTex('graf' + seed, 512, 128, (g, w, h) => {
    g.fillStyle = '#8a8a86'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.1})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    const cols = ['#ff4f81', '#38d6ff', '#ffd23f', '#7cff6b', '#b46bff', '#ff8a3d'];
    for (let i = 0; i < 6; i++) {
      g.strokeStyle = cols[(i + seed) % cols.length]; g.lineWidth = 8 + Math.random() * 10; g.lineCap = 'round';
      g.beginPath(); let x = Math.random() * w, y = 30 + Math.random() * 70; g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (Math.random() - 0.3) * 80; y = 20 + Math.random() * 90; g.quadraticCurveTo(x - 30, y - 40, x, y); }
      g.stroke();
    }
    g.font = 'bold 54px Impact, sans-serif'; g.fillStyle = cols[seed % cols.length]; g.strokeStyle = '#111'; g.lineWidth = 4;
    const tags = ['FLOOD', 'AFTER', 'TIDE', 'RUST', 'ECHO'];
    g.save(); g.translate(w * 0.55, h * 0.6); g.rotate(-0.08); g.strokeText(tags[seed % tags.length], 0, 0); g.fillText(tags[seed % tags.length], 0, 0); g.restore();
  });
}
export function roadTex() {
  return canvasTex('road', 512, 512, (g, w, h) => {
    g.fillStyle = '#3a3c3e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? 255 : 0},${Math.random() < 0.5 ? 255 : 0},${Math.random() < 0.5 ? 255 : 0},0.05)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.fillStyle = '#e8e2c8';
    for (let y = 0; y < h; y += 64) g.fillRect(w / 2 - 5, y, 10, 36);
    g.fillRect(40, 0, 8, h); g.fillRect(w - 48, 0, 8, h);
    g.fillStyle = '#d9b43a'; g.fillRect(w / 2 - 70, 0, 6, h);
  });
}
export function iceTex() {
  return canvasTex('ice', 512, 512, (g, w, h) => {
    g.fillStyle = '#d8eef8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.5})`; g.lineWidth = 0.5 + Math.random() * 1.5;
      g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 120; y += (Math.random() - 0.5) * 120; g.lineTo(x, y); }
      g.stroke();
    }
  });
}
export function fabricTex(c1 = '#d9692f', c2 = '#b84d1c') {
  return canvasTex('fab' + c1, 128, 128, (g, w, h) => {
    g.fillStyle = c1; g.fillRect(0, 0, w, h);
    g.fillStyle = c2; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h);
  });
}
export function windowsTex(lit = 0.35, tone = '#ffd38a') {
  return canvasTex('win' + lit + tone, 256, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let y = 8; y < h; y += 32) for (let x = 8; x < w; x += 32) {
      if (Math.random() < lit) { g.fillStyle = tone; g.globalAlpha = 0.4 + Math.random() * 0.6; g.fillRect(x, y, 18, 20); }
    }
    g.globalAlpha = 1;
  });
}

// ---------- 樹木與植被（合併幾何＋頂點色，單一材質） ----------
let _folMat = null, _folMatRough = null;
export function foliageMaterial() {
  _folMat ||= stdMat({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }, { foliage: true, bend: 0.012, sss: 0.55 });
  return _folMat;
}
export function grassMaterial() {
  _folMatRough ||= stdMat({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }, { foliage: true, bend: 0.5, sss: 0.7 });
  return _folMatRough;
}

export function pineGeo(snow = false, leaf = 0x1f3d26) {
  // 樹幹：漸細、微彎
  const trunk = new THREE.CylinderGeometry(0.07, 0.26, 7.2, 8, 6);
  { const p = trunk.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 3.6; p.setX(i, p.getX(i) + Math.sin(y * 0.7) * 0.05); } }
  const parts = [jitterColors(colorize(tr(trunk, 0, 3.6, 0), 0x4a3222), 0.18)];
  // 枝層：多層鋸齒狀、邊緣下垂的針葉層，內深外淺
  const tiers = 9, base = new THREE.Color(leaf), tip = base.clone().lerp(new THREE.Color(0x6a8a4a), 0.35), dark = base.clone().multiplyScalar(0.55);
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = 2.5 * (1 - t * 0.86) + 0.15, h = 1.5 - t * 0.5, y = 1.7 + t * 5.6;
    const seg = 14;
    const g = new THREE.ConeGeometry(r, h, seg, 2, true);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const ph = Math.random() * 6.28;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k), yy = p.getY(k);
      const rad = Math.hypot(x, z), a = Math.atan2(z, x);
      const rim = rad / r; // 0 中心～1 外緣
      const jag = 1 + (Math.sin(a * 7 + ph) * 0.5 + Math.sin(a * 13 + ph * 2) * 0.3) * 0.22 * rim;
      p.setX(k, x * jag); p.setZ(k, z * jag);
      p.setY(k, yy - rim * rim * 0.45 * (1 + Math.sin(a * 5 + ph) * 0.4)); // 枝梢下垂
      const c = dark.clone().lerp(rim > 0.6 ? tip : base, Math.min(1, rim * 1.2)).multiplyScalar(0.88 + Math.random() * 0.24);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    g.rotateY(Math.random() * 6.28);
    g.computeVertexNormals();
    parts.push(tr(g, 0, y + h / 2, 0));
    if (snow && i % 2 === 0) parts.push(colorize(tr(new THREE.ConeGeometry(r * 0.75, h * 0.3, 12, 1, true), 0, y + h * 0.78, 0), 0xeef4fa));
  }
  return merge(parts, true);
}
export function palmGeo() {
  const parts = [];
  let x = 0, y = 0;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.CylinderGeometry(0.17 - i * 0.012, 0.2 - i * 0.012, 1.3, 7);
    seg.rotateZ(-0.05 - i * 0.035);
    parts.push(colorize(tr(seg, x, y + 0.65, 0), i % 2 ? 0x8a6b48 : 0x7a5c3d));
    x += Math.sin(0.05 + i * 0.035) * 1.3; y += 1.25;
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const f = new THREE.PlaneGeometry(3.6, 0.7, 6, 1);
    const p = f.attributes.position;
    for (let k = 0; k < p.count; k++) { const fx = p.getX(k) + 1.8; p.setY(k, p.getY(k) * (1 - fx / 4)); p.setZ(k, -fx * fx * 0.12); }
    f.rotateX(-Math.PI / 2); f.translate(1.8, 0, 0);
    f.rotateZ(0.25); f.rotateY(a);
    parts.push(jitterColors(colorize(tr(f, x, y, 0), i % 2 ? 0x2f6b2a : 0x3b7d31), 0.2));
  }
  parts.push(colorize(tr(new THREE.SphereGeometry(0.35, 6, 5), x, y - 0.2, 0), 0x5a4026));
  return merge(parts);
}
export function broadleafGeo(leaf = 0x3a6b2c, trunk = 0x5a4130, h = 3) {
  const parts = [colorize(tr(new THREE.CylinderGeometry(0.2, 0.35, h, 7), 0, h / 2, 0), trunk)];
  for (let i = 0; i < 6; i++) {
    const s = 1.4 + Math.random() * 1.1;
    const g = new THREE.IcosahedronGeometry(s, 1);
    parts.push(jitterColors(colorize(tr(g, (Math.random() - 0.5) * 2.4, h + 0.6 + Math.random() * 1.8, (Math.random() - 0.5) * 2.4), leaf), 0.18));
  }
  return merge(parts);
}
export function mangroveGeo() {
  const parts = [colorize(tr(new THREE.CylinderGeometry(0.18, 0.3, 3.2, 6), 0, 2.4, 0), 0x4a3a2c)];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + Math.random() * 0.4;
    const root = new THREE.TorusGeometry(1.3 + Math.random() * 0.5, 0.06, 4, 10, Math.PI * 0.75);
    root.rotateY(a); root.translate(Math.cos(a) * -1.1, 0.4, Math.sin(a) * 1.1);
    parts.push(colorize(root, 0x3e3226));
  }
  for (let i = 0; i < 6; i++) {
    const g = new THREE.IcosahedronGeometry(1.4 + Math.random() * 0.8, 1);
    g.scale(1.3, 0.7, 1.3);
    parts.push(jitterColors(colorize(tr(g, (Math.random() - 0.5) * 3, 4.2 + Math.random() * 1.2, (Math.random() - 0.5) * 3), 0x2c4a22), 0.2));
  }
  return merge(parts);
}
export function grassGeo(color = 0x5c8a3a, h = 0.6) {
  const parts = [];
  // 一叢 9 片細長、向外彎的錐形草葉
  for (let i = 0; i < 9; i++) {
    const bh = h * (0.6 + Math.random() * 0.6);
    const p = new THREE.PlaneGeometry(0.07, bh, 1, 3);
    const pos = p.attributes.position;
    const lean = 0.15 + Math.random() * 0.25;
    for (let k = 0; k < pos.count; k++) {
      const t = (pos.getY(k) + bh / 2) / bh; // 0 底 → 1 頂
      pos.setX(k, pos.getX(k) * (1 - t * 0.92));
      pos.setZ(k, t * t * lean * bh);
    }
    p.translate(0, bh / 2, 0);
    p.rotateY(Math.random() * Math.PI * 2);
    p.translate((Math.random() - 0.5) * 0.35, 0, (Math.random() - 0.5) * 0.35);
    p.computeVertexNormals();
    parts.push(jitterColors(colorize(p, color), 0.2));
  }
  return merge(parts);
}
export function reedGeo(color = 0x7d8a4a) {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const c = new THREE.CylinderGeometry(0.015, 0.03, 1.6 + Math.random(), 3);
    c.translate(0, 0.9, 0); c.rotateZ((Math.random() - 0.5) * 0.3); c.translate((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5);
    parts.push(colorize(c, color));
  }
  return merge(parts);
}
export function bambooGeo() {
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const h = 6 + Math.random() * 4;
    const c = new THREE.CylinderGeometry(0.06, 0.08, h, 5);
    c.translate(0, h / 2, 0); c.rotateZ((Math.random() - 0.5) * 0.2);
    c.translate((Math.random() - 0.5) * 1.2, 0, (Math.random() - 0.5) * 1.2);
    parts.push(colorize(c, 0x6f8c3a));
    for (let k = 0; k < 4; k++) {
      const l = new THREE.IcosahedronGeometry(0.7, 0); l.scale(1.4, 0.35, 1);
      parts.push(jitterColors(colorize(tr(l, (Math.random() - 0.5) * 2, h * (0.6 + k * 0.1), (Math.random() - 0.5) * 2), 0x4f7a2c), 0.2));
    }
  }
  return merge(parts);
}
export function deadTreeGeo() {
  const parts = [colorize(tr(new THREE.CylinderGeometry(0.1, 0.22, 3.5, 5), 0, 1.75, 0), 0x2a2420)];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.CylinderGeometry(0.03, 0.08, 1.6, 4);
    b.translate(0, 0.8, 0); b.rotateZ(0.7 + Math.random() * 0.4); b.rotateY(Math.random() * TAU); b.translate(0, 1.8 + i * 0.4, 0);
    parts.push(colorize(b, 0x2a2420));
  }
  return merge(parts);
}
export function rockGeo(color = 0x77736c, detail = 1, seed = Math.random() * 10) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  if (detail >= 2) { g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); }
  displace(g, 0.28, 1.7, seed);
  if (detail >= 2) { displace(g, 0.06, 5.3, seed + 4); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getY(i) < -0.35) p.setY(i, -0.35 + (p.getY(i) + 0.35) * 0.3); } g.computeVertexNormals(); } }
  g.scale(1, 0.65, 1);
  return jitterColors(colorize(g, color), 0.12);
}
export function coralGeo() {
  const cols = [0xff6f61, 0xffb347, 0xb565d9, 0x3ec7c2, 0xf25c9a, 0xffe066];
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const t = Math.random();
    let g;
    if (t < 0.4) { g = new THREE.IcosahedronGeometry(0.5 + Math.random() * 0.4, 1); g.scale(1, 0.6, 1); displace(g, 0.3, 4, i); }
    else if (t < 0.7) { g = new THREE.CylinderGeometry(0.05, 0.12, 1.2, 5); g.rotateZ((Math.random() - 0.5) * 0.8); g.translate(0, 0.5, 0); }
    else { g = new THREE.TorusGeometry(0.4, 0.12, 5, 10, Math.PI); g.rotateY(Math.random() * 3); }
    g.translate((Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6);
    parts.push(colorize(g, cols[(Math.random() * cols.length) | 0]));
  }
  return merge(parts);
}

// 以 InstancedMesh 散佈（list: [{x,y,z,s,r}]）
export function scatter(ctx, geo, mat, list, { shadow = true, receive = false } = {}) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  const o = new THREE.Object3D();
  list.forEach((it, i) => {
    o.position.set(it.x, it.y, it.z);
    o.rotation.set(it.rx || 0, it.r ?? Math.random() * TAU, it.rz || 0);
    const s = it.s ?? 1;
    o.scale.set(s * (it.sx || 1), s * (it.sy || 1), s * (it.sz || 1));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.castShadow = shadow; m.receiveShadow = receive;
  m.computeBoundingSphere();
  ctx.root.add(m);
  return m;
}

// 在地形上隨機找點（cond(x,z,h) 決定是否接受）
export function placeOnTerrain(ctx, n, area, cond, minS = 0.8, maxS = 1.3) {
  const out = [];
  let tries = 0;
  const count = Math.round(n);
  while (out.length < count && tries++ < count * 40) {
    const x = area.x + (ctx.rnd() - 0.5) * area.w;
    const z = area.z + (ctx.rnd() - 0.5) * area.d;
    const h = ctx.heightAt(x, z);
    if (!cond(x, z, h)) continue;
    out.push({ x, y: h - 0.1, z, s: minS + ctx.rnd() * (maxS - minS), r: ctx.rnd() * TAU });
  }
  return out;
}

// ---------- 建築與平台 ----------
const _mats = {};
export function M(key, make) { return (_mats[key] ||= make()); }
export const woodMat = (tone = '#7a5434') => M('wood' + tone, () => stdMat({ map: woodTex(tone), roughness: 0.82 }));

// 木棧道／碼頭（沿 dir 方向延伸）；回傳平台登記
export function dock(ctx, { x, z, y = 0.6, len = 12, width = 2.4, rot = 0, posts = true, tone = '#7a5434', rail = false, parent = null }) {
  const g = new THREE.Group();
  const mat = woodMat(tone);
  const boards = Math.ceil(len / 0.32);
  const geos = [];
  for (let i = 0; i < boards; i++) {
    const b = new THREE.BoxGeometry(width, 0.08, 0.28);
    b.translate((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.015, -i * 0.32 - 0.16);
    geos.push(b);
  }
  const deck = new THREE.Mesh(mergeGeometries(geos), mat);
  deck.receiveShadow = true; deck.castShadow = true;
  g.add(deck);
  if (posts) {
    const pg = [];
    for (let i = 0; i <= len; i += 2.4) for (const sx of [-1, 1]) {
      const p = new THREE.CylinderGeometry(0.1, 0.12, 4, 6); p.translate(sx * (width / 2 - 0.1), -2, -i); pg.push(p);
    }
    const pm = new THREE.Mesh(mergeGeometries(pg), woodMat('#4d3624')); pm.castShadow = true; g.add(pm);
  }
  if (rail) {
    const rg = [];
    for (const sx of [-1, 1]) {
      const r = new THREE.BoxGeometry(0.08, 0.08, len); r.translate(sx * (width / 2 - 0.05), 0.95, -len / 2); rg.push(r);
      for (let i = 0; i <= len; i += 1.6) { const p = new THREE.BoxGeometry(0.07, 0.95, 0.07); p.translate(sx * (width / 2 - 0.05), 0.48, -i); rg.push(p); }
    }
    const rm = new THREE.Mesh(mergeGeometries(rg), mat); rm.castShadow = true; g.add(rm);
  }
  g.position.set(x, y, z); g.rotation.y = rot;
  (parent || ctx.root).add(g);
  ctx.addPlatform({ x, z, y: y + 0.04, w: width, d: len, rot, anchor: 'start', parent });
  return g;
}

export function cabin(ctx, { x, z, rot = 0, y = null, w = 6, d = 5, h = 3, tone = '#6b4a30', roof = 0x40302a, lit = true }) {
  const gy = y ?? ctx.heightAt(x, z);
  const g = new THREE.Group();
  const logs = [];
  for (let i = 0; i < Math.ceil(h / 0.3); i++) {
    for (const [lx, lz, len, ry] of [[0, d / 2, w, 0], [0, -d / 2, w, 0], [w / 2, 0, d, Math.PI / 2], [-w / 2, 0, d, Math.PI / 2]]) {
      const c = new THREE.CylinderGeometry(0.16, 0.16, len + 0.4, 6); c.rotateZ(Math.PI / 2); c.rotateY(ry); c.translate(lx, 0.16 + i * 0.3, lz); logs.push(c);
    }
  }
  const wall = new THREE.Mesh(mergeGeometries(logs), woodMat(tone)); wall.castShadow = true; wall.receiveShadow = true; g.add(wall);
  const fill = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, h, d - 0.1), stdMat({ color: 0x3d2a1c, roughness: 0.9 })); fill.position.y = h / 2; g.add(fill);
  // 屋頂
  const roofG = new THREE.BufferGeometry();
  const rh = 1.8, ow = w / 2 + 0.6, od = d / 2 + 0.7;
  const v = [-ow, h, od, ow, h, od, 0, h + rh, od, -ow, h, -od, ow, h, -od, 0, h + rh, -od];
  roofG.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  roofG.setIndex([0, 1, 2, 3, 5, 4, 0, 2, 5, 0, 5, 3, 1, 4, 5, 1, 5, 2]);
  roofG.computeVertexNormals();
  const rm = new THREE.Mesh(roofG, stdMat({ color: roof, roughness: 0.75, side: THREE.DoubleSide })); rm.castShadow = true; g.add(rm);
  // 窗戶（暖光）
  const winMat = stdMat({ color: 0x221a10, emissive: 0xffb35c, emissiveIntensity: lit ? 2.2 : 0.05 });
  for (const sx of [-1.4, 1.4]) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.9), winMat); wn.position.set(sx, 1.6, d / 2 + 0.2); g.add(wn); }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.9), stdMat({ color: 0x3a2516 })); door.position.set(0, 0.95, d / 2 + 0.2); g.add(door);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2, 0.6), stdMat({ color: 0x6c6560, roughness: 1 })); chimney.position.set(w / 4, h + 1.4, -0.6); chimney.castShadow = true; g.add(chimney);
  g.position.set(x, gy, z); g.rotation.y = rot;
  ctx.root.add(g);
  ctx.addCollider(x, z, Math.max(w, d) * 0.62);
  if (lit) ctx.addLight(new THREE.Vector3(x, gy + 1.6, z).add(new THREE.Vector3(0, 0, d / 2 + 1.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot)), 0xffa850, 6, 9);
  return g;
}

export function lantern(ctx, { x, y, z, color = 0xffaa55, light = true, parent = null, scale = 1, intensity = 4, range = 7 }) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 8), stdMat({ color: 0x1a1008, emissive: color, emissiveIntensity: 1.6, roughness: 0.6 }));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 8), stdMat({ color: 0x2a2018 }));
  cap.position.y = 0.25; g.add(body, cap);
  g.position.set(x, y, z); g.scale.setScalar(scale);
  (parent || ctx.root).add(g);
  if (light) ctx.addLight(new THREE.Vector3(x, y, z), color, intensity, range, parent);
  return g;
}

export function tent(ctx, { x, z, rot = 0 }) {
  const y = ctx.heightAt(x, z);
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(2.2, 2.6, 4, 1, true); geo.rotateY(Math.PI / 4);
  const m = new THREE.Mesh(geo, stdMat({ map: fabricTex(), roughness: 0.9, side: THREE.DoubleSide, emissive: 0xff7a2a, emissiveIntensity: 0.25 }));
  m.position.y = 1.3; m.castShadow = true; g.add(m);
  g.position.set(x, y, z); g.rotation.y = rot;
  ctx.root.add(g); ctx.addCollider(x, z, 1.9);
  ctx.addLight(new THREE.Vector3(x, y + 1.1, z), 0xff9a50, 5, 6);
  return g;
}

export function campfire(ctx, { x, z }) {
  const y = ctx.heightAt(x, z);
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 5), stdMat({ color: 0x3a2618 }));
    l.rotation.z = Math.PI / 2 - 0.4; l.rotation.y = (i / 5) * TAU; l.position.y = 0.2; g.add(l);
  }
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 7), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  fire.position.y = 0.45; g.add(fire); g.userData.fire = fire;
  g.position.set(x, y, z); ctx.root.add(g);
  ctx.addLight(new THREE.Vector3(x, y + 0.8, z), 0xff8030, 8, 10);
  ctx.animate((t) => { fire.scale.set(1 + Math.sin(t * 13) * 0.1, 1 + Math.sin(t * 9.3) * 0.2, 1 + Math.cos(t * 11) * 0.1); });
  return g;
}

// 霓虹招牌
export function neonSign(ctx, { x, y, z, rot = 0, text, sub = '', color = '#ff3df0', w = 4, flicker = true, parent = null }) {
  const tex = neonTex(text, color, sub);
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 2.4, roughness: 0.4 });
  patchMaterial(mat);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), mat);
  m.position.set(x, y, z); m.rotation.y = rot;
  (parent || ctx.root).add(m);
  if (flicker) { const ph = Math.random() * 10; ctx.animate((t) => { mat.emissiveIntensity = 2.4 * (Math.sin(t * 37 + ph) > 0.97 || Math.sin(t * 0.7 + ph) > 0.995 ? 0.2 : 1); }); }
  ctx.addLight(new THREE.Vector3(x, y, z).add(new THREE.Vector3(0, 0, 1.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot)), new THREE.Color(color).getHex(), 10, 14);
  return m;
}

export function streetLight(ctx, { x, y, z, tilt = 0, on = true, color = 0xffc77a }) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 6, 6), stdMat({ color: 0x3c4044, metalness: 0.7, roughness: 0.45 }));
  pole.position.y = 3; g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), pole.material); arm.position.set(0.6, 5.95, 0); g.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.25), stdMat({ color: 0x222, emissive: color, emissiveIntensity: on ? 3 : 0 }));
  head.position.set(1.2, 5.88, 0); g.add(head);
  g.position.set(x, y, z); g.rotation.z = tilt; g.traverse((o) => (o.castShadow = true));
  ctx.root.add(g);
  if (on) ctx.addLight(new THREE.Vector3(x + 1.2, y + 5.5, z), color, 8, 14);
  return g;
}

export function container(ctx, { x, y, z, rot = 0, color = 0xb5432f }) {
  const mat = M('cont' + color, () => {
    const t = canvasTex('cont' + color, 256, 128, (g, w, h) => {
      g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.fillRect(0, 0, w, h);
      for (let x2 = 0; x2 < w; x2 += 10) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x2, 0, 3, h); }
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,50,20,${Math.random() * 0.3})`; g.fillRect(Math.random() * w, Math.random() * h, 6, 12); }
    });
    return stdMat({ map: t, roughness: 0.55, metalness: 0.5 });
  });
  const m = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 2.45), mat);
  m.position.set(x, y + 1.3, z); m.rotation.y = rot; m.castShadow = true; m.receiveShadow = true;
  ctx.root.add(m);
  return m;
}

// 大樓立面：樓層線、深色玻璃窗、窗框、雨水污痕（白底，乘上 color）
export function facadeTex(variant = 0) {
  return canvasTex('facade' + variant, 256, 512, (g, w, h) => {
    g.fillStyle = '#d8d8d4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 30, 4 + Math.random() * 30); }
    for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y + 29, w, 3); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 28, w, 1); }
    for (let y = 8; y < h; y += 32) for (let x = 8; x < w; x += 32) {
      if (variant === 1 && (x / 32 | 0) % 4 === 3) continue;
      const broken = Math.random() < 0.12;
      g.fillStyle = '#5a5a58'; g.fillRect(x - 1, y - 1, 20, 22);
      const v = broken ? 20 + Math.random() * 15 : 50 + Math.random() * 40;
      g.fillStyle = `rgb(${v * 0.85},${v},${v * 1.1})`; g.fillRect(x, y, 18, 20);
      if (!broken) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 2, y + 2, 5, 16); }
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 8, y, 2, 20);
    }
    for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h * 0.7; const gr = g.createLinearGradient(0, y, 0, y + 80 + Math.random() * 120); gr.addColorStop(0, 'rgba(40,34,26,.35)'); gr.addColorStop(1, 'rgba(40,34,26,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + Math.random() * 6, 200); }
  });
}

export function building(ctx, { x, z, y = -3, w = 10, d = 10, h = 20, color = 0x6a6e72, lit = 0.15, broken = 0 }) {
  const wt = windowsTex(lit);
  const ft = facadeTex((Math.random() * 2) | 0);
  const mat = new THREE.MeshStandardMaterial({ color, map: ft, roughness: 0.85, emissiveMap: wt, emissive: 0xffffff, emissiveIntensity: lit > 0 ? 1.2 : 0 });
  patchMaterial(mat);
  const geo = new THREE.BoxGeometry(w, h, d, 1, Math.max(1, (h / 4) | 0), 1);
  if (broken) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > h / 2 - 0.1) p.setY(i, p.getY(i) - Math.random() * broken);
    geo.computeVertexNormals();
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true;
  ctx.root.add(m);
  return m;
}

export function bus(ctx, { x, y, z, rot = 0, tilt = 0.15 }) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(10, 3, 2.6), stdMat({ color: 0xd8a32a, roughness: 0.6, metalness: 0.3 }));
  body.position.y = 1.6; g.add(body);
  const win = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.9, 2.65), stdMat({ color: 0x1b2430, roughness: 0.1, metalness: 0.6 }));
  win.position.y = 2.3; g.add(win);
  const rust = new THREE.Mesh(new THREE.BoxGeometry(10.02, 0.6, 2.62), stdMat({ color: 0x6b3b1d, roughness: 1 }));
  rust.position.y = 0.4; g.add(rust);
  for (const wx of [-3.5, 3.5]) for (const wz of [-1.3, 1.3]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 12), stdMat({ color: 0x111 })); wh.rotation.x = Math.PI / 2; wh.position.set(wx, 0.4, wz); g.add(wh);
  }
  g.position.set(x, y, z); g.rotation.set(0, rot, tilt);
  g.traverse((o) => (o.castShadow = true));
  ctx.root.add(g);
  return g;
}

// 光照充足的水晶
export function crystal(ctx, { x, y, z, color = 0x8fd8ff, s = 1 }) {
  const g = new THREE.OctahedronGeometry(0.6, 0); g.scale(0.6, 1.8, 0.6);
  const mat = M('crys' + color, () => physMat({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.05, transmission: 0.3, thickness: 1, transparent: true, opacity: 0.9 }));
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 3, (Math.random() - 0.5) * 0.5);
  ctx.root.add(m);
  return m;
}

// 瀑布／雲瀑（垂直流動平面）
export function cascade(ctx, { x, y, z, w = 4, h = 6, rot = 0, color = 0xeaf6ff, opacity = 0.85, glow = 0 }) {
  // 瀑布：垂直水流條紋＋白色泡沫，邊緣不規則，頂端外翻、底部水霧較亮
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: WS.uTime, uColor: { value: new THREE.Color(color) }, uOp: { value: opacity }, uGlow: { value: glow } },
    vertexShader: `varying vec2 vUv; uniform float uTime; void main(){ vUv = uv; vec3 p = position;
      p.z += pow(uv.y, 6.0) * 0.7 + (1.0 - uv.y) * (1.0 - uv.y) * 0.5 + sin(uv.y * 5.0 + uv.x * 3.0) * 0.05;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uColor; uniform float uOp; uniform float uGlow; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 uv = vUv;
        float fall = uTime * (1.6 + (1.0 - uv.y) * 1.4);
        float streak = n(vec2(uv.x * 22.0, uv.y * 1.2 + fall));
        float fine = n(vec2(uv.x * 48.0, uv.y * 3.0 + fall * 1.6));
        float clump = n(vec2(uv.x * 7.0, uv.y * 2.0 + fall * 0.8));
        float body = streak * 0.5 + fine * 0.25 + clump * 0.35;
        float en = n(vec2(uv.y * 5.0 + fall * 0.3, 7.0)) * 0.14;
        float edge = smoothstep(en, 0.1 + en, uv.x) * smoothstep(1.0 - en, 0.9 - en, uv.x);
        float foam = smoothstep(0.5, 0.82, body);
        float bottom = 1.0 - smoothstep(0.0, 0.18, uv.y);
        vec3 deep = uColor * vec3(0.42, 0.55, 0.6);
        vec3 col = mix(deep, uColor * 1.05, foam);
        col = mix(col, uColor * 1.15, bottom * 0.6);
        float a = mix(0.28, 0.95, foam) * edge * uOp;
        a = max(a, bottom * 0.75 * edge * uOp * (0.6 + fine * 0.4));
        a *= smoothstep(0.0, 0.04, uv.y) * smoothstep(1.0, 0.86 - en, uv.y + clump * 0.06);
        gl_FragColor = vec4(col * (1.0 + uGlow), a);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 12, 24), mat);
  m.position.set(x, y + h / 2, z); m.rotation.y = rot; m.renderOrder = 18;
  ctx.root.add(m);
  return m;
}

// 熔岩流（自發光流動材質）
export function lavaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: WS.uTime },
    vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform float uTime; varying vec2 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 p = vW * 0.25 + vec2(uTime * 0.05, uTime * 0.03);
        float v = n(p) * 0.5 + n(p * 2.3 - uTime * 0.07) * 0.3 + n(p * 5.0) * 0.2;
        float crust = smoothstep(0.42, 0.62, v);
        vec3 hot = mix(vec3(4.0, 0.9, 0.1), vec3(6.0, 2.6, 0.4), n(p * 3.0 + uTime * 0.2));
        vec3 col = mix(hot, vec3(0.05, 0.03, 0.03), crust);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
