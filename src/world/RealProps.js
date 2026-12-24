// 近看也要像真的共用零件：生鏽轎車、飛鳥、水牛、野花、經幡、燈籠、冷氣機、花葉卡片。
// bake()：把一組零件依材質合併成少數幾個網格，手機上少很多 draw call。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stdMat, physMat } from '../shaders/common.glsl.js';
import { paintTex } from './Paint.js';

const TAU = Math.PI * 2, cache = {};
const once = (k, f) => (cache[k] ||= f());
const tag = (m, kind) => { m.userData.autoTex = kind; return m; };
const keep = (m) => { m.userData.keep = true; return m; };
export function cnvTex(key, w, h, draw) {
  return once('t_' + key, () => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.keep = true; return t;
  });
}

export function bake(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), by = new Map(), drop = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.geometry.attributes.normal) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {}; g.clearGroups();
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(m);
    if (m.determinant() < 0) { for (const a of Object.values(g.attributes)) { const n = a.itemSize, r = a.array; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < n; k++) { const t = r[(i + 1) * n + k]; r[(i + 1) * n + k] = r[(i + 2) * n + k]; r[(i + 2) * n + k] = t; } } }
    const key = o.material.uuid + (o.castShadow ? 1 : 0); let e = by.get(key); if (!e) by.set(key, (e = { mat: o.material, cast: o.castShadow, list: [] })); e.list.push(g); drop.push(o);
  });
  drop.forEach((o) => o.parent.remove(o));
  for (const e of by.values()) { const m = new THREE.Mesh(mergeGeometries(e.list), e.mat); m.castShadow = e.cast; m.receiveShadow = true; group.add(m); }
  return group;
}
const put = (g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const tube = (pts, r, seg = 16, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rs, false);
const taper = (geo, seg, rs, f) => { const p = geo.attributes.position, c = geo.parameters.path, v = new THREE.Vector3(); for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, v); const k = f(i / seg); for (let j = 0; j <= rs; j++) { const n = i * (rs + 1) + j; p.setXYZ(n, v.x + (p.getX(n) - v.x) * k, v.y + (p.getY(n) - v.y) * k, v.z + (p.getZ(n) - v.z) * k); } } geo.computeVertexNormals(); return geo; };

// ---------- 棄置轎車（車頭朝 +x，長 4.2 m） ----------
export function sedan(col = '#4a6a8a') {
  const g = new THREE.Group();
  const paint = stdMat({ map: once('carTex' + col, () => { const t = paintTex(col, { seams: 'none', rust: 1.1, grime: 0.55, scratches: 0.8, seed: 13 }).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.45, 0.45); t.needsUpdate = true; t.userData.keep = true; return t; }), roughness: 0.55, metalness: 0.25 });
  const glass = tag(physMat({ color: 0x141c20, roughness: 0.18, metalness: 0.3, clearcoat: 1 }), 'gloss'), dark = tag(stdMat({ color: 0x16171a, roughness: 0.85 }), 'plastic');
  const chrome = tag(stdMat({ color: 0x9a9a96, metalness: 0.8, roughness: 0.4 }), 'metal');
  const ext = (sh, d, b) => { const e = new THREE.ExtrudeGeometry(sh, { depth: d - b * 2, bevelEnabled: true, bevelSize: b * 0.7, bevelThickness: b, bevelSegments: 4, curveSegments: 14 }); e.translate(0, 0, -(d - b * 2) / 2); return e; };
  const s = new THREE.Shape();
  s.moveTo(-1.74, 0.34); s.lineTo(-2.0, 0.4); s.quadraticCurveTo(-2.12, 0.62, -2.04, 0.86); s.quadraticCurveTo(-1.98, 0.95, -1.7, 0.96); s.lineTo(-1.2, 0.99); s.lineTo(0.8, 0.98); s.quadraticCurveTo(1.6, 0.92, 1.92, 0.8); s.quadraticCurveTo(2.12, 0.68, 2.06, 0.42); s.lineTo(1.74, 0.34);
  s.absarc(1.3, 0.36, 0.42, 0, Math.PI, false); s.lineTo(-0.88, 0.3); s.absarc(-1.3, 0.36, 0.42, 0, Math.PI, false);
  put(g, ext(s, 1.72, 0.12), paint);
  // 車廂：上緣內縮
  const narrow = (e, y0, y1, k) => { const p = e.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - k * Math.max(0, Math.min(1, (p.getY(i) - y0) / (y1 - y0))))); e.computeVertexNormals(); return e; };
  const cab = new THREE.Shape([[-1.5, 0.95], [-0.98, 1.42], [-0.6, 1.47], [0.1, 1.47], [0.36, 1.42], [1.02, 0.95]].map((p) => new THREE.Vector2(...p)));
  put(g, narrow(ext(cab, 1.5, 0.05), 0.95, 1.47, 0.16), glass);
  const roof = new THREE.Shape([[-1.0, 1.42], [-0.6, 1.49], [0.1, 1.49], [0.38, 1.42]].map((p) => new THREE.Vector2(...p))); put(g, ext(roof, 1.3, 0.05), paint);
  for (const z of [-1, 1]) {
    for (const [a, b] of [[[-1.46, 0.97, 0.75], [-0.98, 1.44, 0.63]], [[1.0, 0.97, 0.75], [0.36, 1.44, 0.63]], [[-0.22, 0.97, 0.765], [-0.24, 1.46, 0.645]]]) put(g, tube([[a[0], a[1], a[2] * z], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 * z], [b[0], b[1], b[2] * z]], 0.035, 4, 6), paint);
    for (const x of [-0.98, -0.2, 0.72]) put(g, new THREE.BoxGeometry(0.012, 0.56, 0.01), dark, x, 0.66, 0.862 * z);
    put(g, new THREE.BoxGeometry(1.7, 0.012, 0.01), dark, -0.13, 0.385, 0.862 * z); put(g, new THREE.BoxGeometry(3.5, 0.03, 0.02), dark, 0, 0.62, 0.862 * z);
    for (const x of [-0.78, 0.0]) put(g, new THREE.BoxGeometry(0.15, 0.025, 0.03), chrome, x, 0.8, 0.875 * z);
    put(g, new THREE.SphereGeometry(0.09, 10, 8), paint, 0.78, 1.03, 0.9 * z).scale.set(0.6, 0.75, 1);
    put(g, new THREE.SphereGeometry(0.13, 14, 10), once('hl', () => keep(tag(physMat({ color: 0xc8d0d0, roughness: 0.25, clearcoat: 1 }), 'gloss'))), 2.09, 0.68, 0.6 * z).scale.set(0.45, 0.6, 1.3);
    put(g, new THREE.BoxGeometry(0.05, 0.14, 0.34), once('tl', () => keep(tag(stdMat({ color: 0x7a1410, roughness: 0.35 }), 'gloss'))), -2.13, 0.76, 0.6 * z);
    for (const x of [-1.3, 1.3]) {
      put(g, new THREE.TorusGeometry(0.25, 0.09, 10, 24), dark, x, 0.34, 0.78 * z); put(g, new THREE.CylinderGeometry(0.21, 0.21, 0.1, 20), chrome, x, 0.34, 0.77 * z, Math.PI / 2, 0, 0);
      put(g, new THREE.CylinderGeometry(0.41, 0.41, 1.3, 16, 1, true), dark, x, 0.37, 0, Math.PI / 2, 0, 0);
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; put(g, new THREE.BoxGeometry(0.05, 0.13, 0.02), dark, x + Math.sin(a) * 0.12, 0.34 + Math.cos(a) * 0.12, 0.825 * z, 0, 0, -a); }
    }
  }
  put(g, new THREE.BoxGeometry(0.14, 0.16, 1.66), dark, 2.13, 0.43, 0); put(g, new THREE.BoxGeometry(0.14, 0.16, 1.66), dark, -2.12, 0.46, 0);
  put(g, new THREE.BoxGeometry(0.04, 0.13, 0.8), dark, 2.15, 0.65, 0); for (let k = 0; k < 4; k++) put(g, new THREE.BoxGeometry(0.045, 0.01, 0.8), chrome, 2.155, 0.605 + k * 0.03, 0);
  put(g, new THREE.BoxGeometry(3.6, 0.1, 1.5), dark, 0, 0.32, 0);
  for (const z of [-0.4, 0.3]) put(g, tube([[1.02, 0.99, z], [0.8, 1.13, z + 0.12], [0.62, 1.265, z + 0.3]], 0.008, 6, 4), dark);
  return bake(g);
}

// ---------- 飛鳥：流線身體＋一根根飛羽的翅膀（海鷗白灰、其他深褐） ----------
const wingTex = (gull) => cnvTex('wing' + gull, 256, 128, (c, w, h) => {
  const a = gull ? ['#eef0f0', '#a8b0b6', '#2a2c30'] : ['#4a3c30', '#33291f', '#17120e'];
  // 上緣是前緣；左邊接身體、右邊是翼尖
  for (let i = 0; i < 21; i++) { const k = i / 20, x = 10 + k * 205, len = 92 - k * 26 - Math.abs(k - 0.55) * 12, ang = -0.08 - k * k * 1.05; c.save(); c.translate(x, 24 + k * 4); c.rotate(ang); const g = c.createLinearGradient(0, 0, 0, len); g.addColorStop(0, a[1]); g.addColorStop(0.75, a[k > 0.7 ? 2 : 1]); g.addColorStop(1, k > 0.7 ? a[2] : a[0]); c.fillStyle = g; c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(-9, len * 0.8, 0, len); c.quadraticCurveTo(9, len * 0.8, 8, 0); c.fill(); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, len * 0.96); c.moveTo(-8, 4); c.quadraticCurveTo(-9, len * 0.8, 0, len); c.stroke(); c.restore(); }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 24; i++) { const k = i / 23; c.fillStyle = r === 0 ? a[0] : a[1]; c.globalAlpha = 0.9; c.beginPath(); c.ellipse(8 + k * (205 - r * 8), 44 - r * 11 + k * 4, 8, 13, -k * 0.7, 0, 7); c.fill(); c.globalAlpha = 0.25; c.strokeStyle = '#000'; c.stroke(); c.globalAlpha = 1; }
  c.fillStyle = a[1]; c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(120, 4, 228, 26); c.lineTo(222, 34); c.quadraticCurveTo(120, 22, 0, 30); c.fill();
});
const wingMat = (gull) => once('wingM' + gull, () => keep(stdMat({ map: wingTex(gull), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 })));
// 翅膀沿 +z 伸展 span，前緣朝 -x；翼根略寬、有弧度
export function wingGeo(span = 0.62, chord = 0.3) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = 0.5 - p.getY(i); p.setXYZ(i, (v - 0.25) * chord + u * u * chord * 0.25, Math.sin(u * 2.4) * span * 0.1 - v * v * chord * 0.14, u * span); }
  g.computeVertexNormals(); return g;
}
export function bird(gull = false, s = 1) {
  const g = new THREE.Group(), m = once('birdM' + gull, () => keep(tag(stdMat({ color: gull ? 0xe8eaea : 0x352a20, roughness: 0.9 }), 'fur'))), bk = once('beak' + gull, () => keep(tag(stdMat({ color: gull ? 0xe0a030 : 0x1a1614, roughness: 0.5 }), null)));
  const body = new THREE.LatheGeometry([[0, -0.2], [0.02, -0.17], [0.045, -0.08], [0.058, 0.02], [0.048, 0.1], [0.034, 0.14], [0.036, 0.17], [0.024, 0.2], [0, 0.212]].map((q) => new THREE.Vector2(...q)), 12); body.rotateZ(Math.PI / 2);
  put(g, body, m); put(g, new THREE.ConeGeometry(0.011, 0.055, 6), bk, -0.232, 0, 0, 0, 0, Math.PI / 2);
  bake(g);
  const tail = new THREE.Mesh(once('tailG', () => { const t = wingGeo(0.17, 0.2); t.userData.keep = true; return t; }), wingMat(gull)); tail.rotation.set(0, Math.PI / 2, 0); tail.position.set(0.11, 0, 0.02); g.add(tail);
  const wg = once('wingG', () => wingGeo()); const L = new THREE.Mesh(wg, wingMat(gull)), R = new THREE.Mesh(wg, wingMat(gull)); R.scale.z = -1; L.position.set(-0.05, 0.03, 0.02); R.position.set(-0.05, 0.03, -0.02); g.add(L, R);
  g.scale.setScalar(s); return { g, L, R };
}
export { wingMat };

// ---------- 水牛（泡在水裡，只露出背和頭） ----------
export function buffaloModel() {
  const g = new THREE.Group(), hide = tag(stdMat({ color: 0x3a3532, roughness: 0.62 }), 'fur'), dark = tag(stdMat({ color: 0x0c0a0a, roughness: 0.15 }), null), hornM = tag(stdMat({ color: 0x5a5048, roughness: 0.6 }), 'bark'), nose = tag(stdMat({ color: 0x1a1616, roughness: 0.3 }), 'plastic');
  const bg = new THREE.SphereGeometry(1, 30, 20), p = bg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const hump = Math.exp(-((z - 0.5) ** 2) * 6) * 0.2, hip = Math.exp(-((z + 0.62) ** 2) * 14) * 0.14, spine = Math.exp(-x * x * 40) * 0.07; const k = y > 0 ? 1 : 0.9; p.setXYZ(i, x * 0.72 * (1 - 0.18 * z * z), y * 0.56 * k + (y > 0 ? (hump + hip + spine) * y : 0), z * 1.35); }
  bg.computeVertexNormals(); const body = new THREE.Group(); put(body, bg, hide); put(body, taper(tube([[0, 0.25, 0.95], [0, 0.32, 1.25], [0, 0.34, 1.5]], 0.36, 10, 14), 10, 14, (t) => 1.05 - t * 0.25), hide); bake(body); g.add(body);
  const h = new THREE.Group(); h.position.set(0, 0.36, 1.42); g.add(h); const H = new THREE.Group(); h.add(H);
  put(H, new THREE.SphereGeometry(0.29, 20, 14), hide).scale.set(0.92, 0.9, 1);
  put(H, taper(tube([[0, 0.03, 0.1], [0, -0.03, 0.36], [0, -0.1, 0.62]], 0.235, 10, 14), 10, 14, (t) => 1 - t * 0.28), hide);
  put(H, new THREE.SphereGeometry(0.175, 16, 12), nose, 0, -0.1, 0.63).scale.set(1.08, 0.8, 0.6);
  for (const s of [-1, 1]) {
    put(H, new THREE.SphereGeometry(0.03, 8, 6), dark, s * 0.07, -0.05, 0.725); put(H, new THREE.SphereGeometry(0.042, 12, 8), dark, s * 0.222, 0.09, 0.16); put(H, new THREE.SphereGeometry(0.065, 10, 8), hide, s * 0.205, 0.125, 0.14);
    const ear = put(H, new THREE.SphereGeometry(0.15, 12, 8), hide, s * 0.38, 0.04, -0.04, 0, 0, s * -0.25); ear.scale.set(1.15, 0.5, 0.28);
    put(H, taper(tube([[s * 0.12, 0.2, -0.02], [s * 0.42, 0.24, -0.14], [s * 0.66, 0.36, -0.36], [s * 0.62, 0.52, -0.6], [s * 0.42, 0.62, -0.72]], 0.088, 22, 8), 22, 8, (t) => 1.05 - t * 0.95), hornM);
  }
  bake(H); return { g, head: h };
}

// ---------- 野花頭：一片片花瓣（頂點色，由根部往尖端漸層） ----------
export function petalHead(color, kind) {
  const pos = [], col = [], a = new THREE.Color(color), b = a.clone().lerp(new THREE.Color(0xffffff), 0.35), d = a.clone().multiplyScalar(0.45), y = new THREE.Color(0xd89a18);
  const tri = (...v) => v.forEach(([q, c]) => { pos.push(...q); col.push(c.r, c.g, c.b); });
  if (kind === 'star') {
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const t = (i + r * 0.5) / 9 * TAU, w = 0.2, R = 0.05 - r * 0.012, h = 0.004 + r * 0.006, P = (l, o, z) => [Math.cos(t + o) * l, z, Math.sin(t + o) * l]; const m0 = P(0.008, 0, h), l = P(R * 0.66, -w, h + 0.004), rr = P(R * 0.66, w, h + 0.004), tip = P(R, 0, h - 0.003 + r * 0.006); tri([m0, d], [l, a], [rr, a]); tri([l, a], [tip, b], [rr, a]); }
    for (let i = 0; i < 6; i++) { const t = i / 6 * TAU, u = (i + 1) / 6 * TAU; tri([[0, 0.02, 0], y], [[Math.cos(u) * 0.013, 0.01, Math.sin(u) * 0.013], y], [[Math.cos(t) * 0.013, 0.01, Math.sin(t) * 0.013], y]); }
  } else for (let i = 0; i < 6; i++) { const t = i / 6 * TAU, P = (l, o, z) => [Math.cos(t + o) * l, z, Math.sin(t + o) * l]; const b0 = P(0.007, 0, -0.03), l1 = P(0.023, -0.5, 0), r1 = P(0.023, 0.5, 0), l2 = P(0.03, -0.42, 0.02), r2 = P(0.03, 0.42, 0.02), tip = P(0.046, 0, 0.032); tri([b0, d], [l1, a], [r1, a]); tri([l1, a], [l2, a], [r1, a]); tri([r1, a], [l2, a], [r2, a]); tri([l2, a], [tip, b], [r2, a]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g;
}

// ---------- 貼圖：經幡、燈籠、冷氣機正面、花簇 ----------
export const flagTex = () => cnvTex('lungta', 256, 320, (c, w, h) => {
  c.fillStyle = '#e4e4e0'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { c.fillStyle = `rgba(0,0,0,${0.03 + (y % 4) * 0.02})`; c.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 2) { c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(x, 0, 1, h); }
  c.strokeStyle = c.fillStyle = 'rgba(16,12,20,.72)'; c.lineWidth = 3; c.strokeRect(20, 26, w - 40, h - 52); c.lineWidth = 1.5; c.strokeRect(27, 33, w - 54, h - 66);
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let y = 48; y < h - 46; y += 13) for (let x = 38; x < w - 40;) { if (y > 108 && y < 206 && x > 76 && x < 172) { x = 176; continue; } const l = 3 + r() * 7; c.fillRect(x, y, l, 1.8); c.fillRect(x + r() * l, y, 1.6, 4 + r() * 5); x += l + 2; }
  // 中央的馬
  c.beginPath(); c.moveTo(88, 150); c.quadraticCurveTo(112, 136, 138, 144); c.quadraticCurveTo(144, 124, 154, 118); c.lineTo(168, 128); c.lineTo(164, 135); c.lineTo(153, 134); c.quadraticCurveTo(150, 152, 146, 164); c.lineTo(158, 184); c.lineTo(151, 188); c.lineTo(136, 168); c.lineTo(110, 168); c.lineTo(98, 192); c.lineTo(91, 188); c.lineTo(98, 164); c.quadraticCurveTo(84, 166, 78, 180); c.quadraticCurveTo(76, 158, 88, 150); c.fill(); c.beginPath(); c.arc(120, 126, 9, 0, 7); c.fill();
  c.globalCompositeOperation = 'destination-out'; for (let x = 0; x < w; x += 5) c.fillRect(x, h - 4 - r() * 9, 3, 14);
  c.globalCompositeOperation = 'source-over'; const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(60,50,40,.2)'); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, 0, w, h);
});
export const lanternTex = () => cnvTex('redlantern', 512, 256, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a0a04'); g.addColorStop(0.3, '#d8220e'); g.addColorStop(0.55, '#ff5a20'); g.addColorStop(0.8, '#c81c0a'); g.addColorStop(1, '#4a0602'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) { const s = c.createLinearGradient(x, 0, x + 32, 0); s.addColorStop(0, 'rgba(40,0,0,.6)'); s.addColorStop(0.2, 'rgba(255,170,90,.18)'); s.addColorStop(0.8, 'rgba(255,120,60,.05)'); s.addColorStop(1, 'rgba(40,0,0,.6)'); c.fillStyle = s; c.fillRect(x, 0, 32, h); }
  c.fillStyle = '#ffd870'; c.font = 'bold 104px "PingFang TC","Noto Sans TC",serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const x of [w * 0.25, w * 0.75]) c.fillText('蝦', x, h * 0.52);
  c.fillStyle = '#c89028'; c.fillRect(0, 0, w, 26); c.fillRect(0, h - 26, w, 26);
});
export const acTex = () => cnvTex('acfront', 384, 256, (c, w, h) => {
  c.fillStyle = '#c8c8c0'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12);
  const X = 140, Y = 128; c.fillStyle = '#15171a'; c.beginPath(); c.arc(X, Y, 104, 0, 7); c.fill(); c.fillStyle = '#3a3e42'; for (let i = 0; i < 3; i++) { c.save(); c.translate(X, Y); c.rotate(i * TAU / 3 + 0.4); c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(70, -64, 92, -14); c.quadraticCurveTo(60, 14, 0, 14); c.fill(); c.restore(); }
  c.strokeStyle = '#b4b4ac'; c.lineWidth = 3; for (let r = 18; r <= 104; r += 12) { c.beginPath(); c.arc(X, Y, r, 0, 7); c.stroke(); } for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(X + Math.cos(a) * 18, Y + Math.sin(a) * 18); c.lineTo(X + Math.cos(a) * 104, Y + Math.sin(a) * 104); c.stroke(); }
  for (let y = 28; y < h - 26; y += 11) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(268, y, 94, 5); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(268, y + 5, 94, 2); }
  for (let i = 0; i < 34; i++) { const x = Math.random() * w, y = Math.random() * h * 0.7, l = 30 + Math.random() * 110, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(${Math.random() < 0.4 ? '122,66,26' : '44,40,32'},.4)`); g.addColorStop(1, 'rgba(60,40,20,0)'); c.fillStyle = g; c.fillRect(x, y, 2 + Math.random() * 6, l); }
});
export const blossomTex = () => cnvTex('blossom', 256, 256, (c, w) => {
  let s = 31; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  c.strokeStyle = '#6a4a5a'; c.lineWidth = 3; for (let i = 0; i < 6; i++) { const a = r() * 6.28; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); c.stroke(); }
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 104, R = 11 + r() * 9, l = 72 + r() * 24; c.save(); c.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); c.rotate(r() * 6); for (let k = 0; k < 5; k++) { c.rotate(TAU / 5); const g = c.createLinearGradient(0, 0, 0, -R); g.addColorStop(0, `hsl(330,40%,${l - 30}%)`); g.addColorStop(0.6, `hsl(330,10%,${l}%)`); g.addColorStop(1, '#fff'); c.fillStyle = g; c.beginPath(); c.ellipse(0, -R * 0.6, R * 0.42, R * 0.62, 0, 0, 7); c.fill(); } c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(0, 0, R * 0.2, 0, 7); c.fill(); c.restore(); }
});
// 一團花葉：幾片交叉的卡片
export const cardClump = (n = 3, s = 1) => { const L = []; for (let i = 0; i < n; i++) { const p = new THREE.PlaneGeometry(s, s); p.rotateZ(i * 1.3); p.rotateY(i * Math.PI / n); p.rotateX((i % 2 ? 1 : -1) * 0.35); L.push(p); } return mergeGeometries(L); };
