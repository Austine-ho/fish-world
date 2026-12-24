// 釣蝦場與潮間帶的近看物件：速克達、餌料冷藏櫃、烤蝦攤、塑膠凳、水桶、竹蟹籠。
// 造型用側面輪廓擠出＋倒角，表面細節用 Canvas 貼圖；其他純色零件由 autoSurface 補上紋理。
import * as THREE from 'three';
import { stdMat, physMat } from '../shaders/common.glsl.js';
import { photoMat } from './CityKit.js';
import { bake } from './RealProps.js';

const TAU = Math.PI * 2;
const memo = {};
const once = (k, f) => (memo[k] ||= f());
export function labelTex(key, w, h, draw) {
  return once('lb_' + key, () => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.keep = true; return t;
  });
}
const tag = (m, kind) => { m.userData.autoTex = kind; return m; };
const mesh = (g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const tube = (pts, r, seg = 20, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rs, false);
// 倒角方塊
function rbox(w, h, d, r = 0.02, seg = 3) {
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, TAU);
  const b = Math.min(r, d / 2 - 0.001), g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: true, bevelSize: b * 0.6, bevelThickness: b, bevelSegments: seg, curveSegments: 5 });
  g.translate(0, 0, -(d - b * 2) / 2); return g;
}
// 側面輪廓（z 前後、y 高度）往兩側擠出成車殼，taper 讓上緣收窄
function shell(pts, w, bevel = 0.05, taper = 0) {
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); sh.splineThru(pts.slice(1).concat([pts[0]]).map((p) => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(sh, { depth: w - bevel * 2, bevelEnabled: true, bevelSize: bevel * 0.5, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20, steps: 4 });
  g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(-Math.PI / 2);
  if (taper) { g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = (p.getY(i) - b.min.y) / (b.max.y - b.min.y); p.setX(i, p.getX(i) * (1 - taper * k)); } }
  g.computeVertexNormals(); return g;
}

// ---------- 速克達 ----------
export function scooter(color = 0xe8e8e8, plate = 'NKX-3817') {
  const g = new THREE.Group();
  const paint = physMat({ color, roughness: 0.32, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.25 }); tag(paint, 'gloss');
  const black = tag(stdMat({ color: 0x1c1d1f, roughness: 0.7 }), 'plastic');
  const seatM = tag(stdMat({ color: 0x17171a, roughness: 0.6 }), 'cloth');
  const rubber = tag(stdMat({ color: 0x131313, roughness: 0.92 }), 'plastic');
  const steel = tag(stdMat({ color: 0xb4b8bc, metalness: 0.9, roughness: 0.3 }), 'metal');
  const lens = (c, e = 0) => { const m = physMat({ color: c, roughness: 0.08, clearcoat: 1, emissive: c, emissiveIntensity: e }); m.userData.autoTex = null; return m; };
  // 輪胎＋鋁圈（五爪）＋碟盤
  for (const z of [0.64, -0.6]) {
    const w = new THREE.Group(); w.position.set(0, 0.235, z); g.add(w);
    mesh(w, new THREE.TorusGeometry(0.18, 0.056, 12, 36), rubber, 0, 0, 0, 0, Math.PI / 2, 0);
    mesh(w, new THREE.CylinderGeometry(0.135, 0.135, 0.075, 28, 1, true), steel, 0, 0, 0, 0, 0, Math.PI / 2);
    mesh(w, new THREE.CylinderGeometry(0.04, 0.04, 0.12, 14), steel, 0, 0, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; mesh(w, new THREE.BoxGeometry(0.03, 0.12, 0.026), steel, 0, Math.cos(a) * 0.082, Math.sin(a) * 0.082, a, 0, 0); }
    if (z > 0) mesh(w, new THREE.CylinderGeometry(0.095, 0.095, 0.005, 24), steel, 0.055, 0, 0, 0, 0, Math.PI / 2);
  }
  // 前叉、前土除、前面板
  for (const s of [-1, 1]) mesh(g, tube([[s * 0.075, 0.235, 0.64], [s * 0.075, 0.45, 0.58], [s * 0.05, 0.62, 0.52]], 0.018, 10), black);
  mesh(g, shell([[0.86, 0.36], [0.8, 0.47], [0.64, 0.505], [0.48, 0.47], [0.42, 0.4], [0.5, 0.42], [0.64, 0.455], [0.78, 0.42]], 0.15, 0.04), paint);
  mesh(g, shell([[0.56, 0.34], [0.61, 0.6], [0.57, 0.86], [0.49, 0.99], [0.43, 0.97], [0.43, 0.72], [0.4, 0.45], [0.44, 0.3]], 0.36, 0.07, 0.34), paint);
  mesh(g, shell([[0.45, 0.32], [0.45, 0.6], [0.44, 0.9], [0.41, 0.9], [0.385, 0.6], [0.38, 0.32]], 0.33, 0.03, 0.25), black);
  // 龍頭：頭燈殼、儀表、把手、握把、煞車拉桿、後照鏡
  mesh(g, shell([[0.56, 0.98], [0.59, 1.05], [0.53, 1.12], [0.42, 1.13], [0.36, 1.06], [0.42, 0.98]], 0.27, 0.06, 0.1), paint);
  const hl = mesh(g, new THREE.SphereGeometry(0.075, 20, 14, 0, TAU, 0, Math.PI / 2), lens(0xe8f0f8), 0, 1.045, 0.565, Math.PI / 2 - 0.15, 0, 0); hl.scale.set(1.25, 0.55, 0.85);
  for (const s of [-1, 1]) { const b = mesh(g, new THREE.SphereGeometry(0.035, 14, 10), lens(0xff8a1a), s * 0.115, 0.78, 0.555); b.scale.set(1, 1.5, 0.6); }
  const dash = mesh(g, new THREE.CircleGeometry(0.06, 24), new THREE.MeshStandardMaterial({ roughness: 0.25, map: labelTex('speedo', 128, 128, (c, w) => { c.fillStyle = '#0c0e10'; c.fillRect(0, 0, w, w); c.strokeStyle = '#d8dde2'; c.lineWidth = 3; for (let i = 0; i <= 12; i++) { const a = 2.4 + i * 0.37; c.beginPath(); c.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); c.lineTo(64 + Math.cos(a) * 55, 64 + Math.sin(a) * 55); c.stroke(); } c.strokeStyle = '#ff4a2a'; c.lineWidth = 4; c.beginPath(); c.moveTo(64, 64); c.lineTo(34, 86); c.stroke(); }) }), 0, 1.128, 0.44, -Math.PI / 2 + 0.35, 0, 0); dash.castShadow = false;
  mesh(g, tube([[-0.33, 1.07, 0.37], [-0.16, 1.07, 0.44], [0, 1.06, 0.46], [0.16, 1.07, 0.44], [0.33, 1.07, 0.37]], 0.013, 20), steel);
  for (const s of [-1, 1]) {
    mesh(g, new THREE.CylinderGeometry(0.019, 0.019, 0.12, 12), rubber, s * 0.3, 1.071, 0.382, 0, s * 0.4, Math.PI / 2);
    mesh(g, tube([[s * 0.2, 1.065, 0.46], [s * 0.27, 1.06, 0.45], [s * 0.35, 1.05, 0.41]], 0.006, 8, 6), steel);
    mesh(g, tube([[s * 0.17, 1.08, 0.44], [s * 0.21, 1.18, 0.42], [s * 0.25, 1.24, 0.41]], 0.006, 8, 6), black);
    const mir = mesh(g, new THREE.SphereGeometry(0.055, 18, 12), black, s * 0.265, 1.265, 0.41); mir.scale.set(1.15, 0.8, 0.3);
    const gl = mesh(g, new THREE.CircleGeometry(0.046, 20), stdMat({ color: 0xc8d4dc, metalness: 1, roughness: 0.05 }), s * 0.265, 1.265, 0.392, 0, Math.PI, 0); gl.scale.set(1.15, 0.8, 1); gl.material.userData.autoTex = null;
  }
  // 腳踏板（橡膠止滑條）、車身、座墊、扶手
  mesh(g, rbox(0.34, 0.09, 0.5, 0.03), paint, 0, 0.31, 0.2);
  mesh(g, rbox(0.3, 0.02, 0.42, 0.008), rubber, 0, 0.36, 0.2);
  for (let i = 0; i < 6; i++) mesh(g, new THREE.BoxGeometry(0.28, 0.008, 0.018), black, 0, 0.373, 0.06 + i * 0.055);
  mesh(g, shell([[0.02, 0.3], [0.03, 0.5], [0, 0.68], [-0.3, 0.735], [-0.66, 0.77], [-0.82, 0.74], [-0.74, 0.62], [-0.52, 0.5], [-0.3, 0.4], [-0.16, 0.3]], 0.34, 0.09, 0.12), paint);
  mesh(g, shell([[0.0, 0.3], [-0.02, 0.42], [-0.3, 0.38], [-0.56, 0.4], [-0.66, 0.3], [-0.4, 0.2], [-0.12, 0.22]], 0.23, 0.04), black);
  mesh(g, shell([[0.05, 0.7], [0.04, 0.765], [-0.1, 0.785], [-0.32, 0.79], [-0.42, 0.83], [-0.7, 0.845], [-0.76, 0.8], [-0.7, 0.765], [-0.3, 0.725]], 0.29, 0.055, 0.12), seatM);
  mesh(g, tube([[0.11, 0.79, -0.6], [0.12, 0.83, -0.78], [0, 0.84, -0.86], [-0.12, 0.83, -0.78], [-0.11, 0.79, -0.6]], 0.013, 24), steel);
  // 尾燈、方向燈、後土除、車牌
  const tl = mesh(g, new THREE.SphereGeometry(0.06, 18, 12), lens(0xb8100c, 0.15), 0, 0.7, -0.785); tl.scale.set(1.5, 0.7, 0.5);
  for (const s of [-1, 1]) { const b = mesh(g, new THREE.SphereGeometry(0.03, 12, 8), lens(0xff8a1a), s * 0.115, 0.695, -0.76); b.scale.set(1.2, 0.8, 0.7); }
  mesh(g, tube([[0, 0.58, -0.72], [0, 0.5, -0.84], [0, 0.38, -0.9]], 0.05, 10), black);
  const pl = mesh(g, new THREE.PlaneGeometry(0.2, 0.105), new THREE.MeshStandardMaterial({ roughness: 0.45, map: labelTex('plate' + plate, 256, 134, (c, w, h) => { c.fillStyle = '#f2f4f2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1a1a1a'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#141414'; c.font = 'bold 54px "Arial Narrow", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(plate, w / 2, h / 2 + 4, w - 26); }) }), 0, 0.53, -0.905, 0.25, Math.PI, 0); pl.castShadow = false;
  // 引擎、傳動蓋、排氣管、避震器、中柱
  mesh(g, rbox(0.1, 0.17, 0.5, 0.05), black, -0.13, 0.27, -0.42);
  mesh(g, new THREE.CylinderGeometry(0.08, 0.08, 0.03, 22), steel, -0.19, 0.28, -0.27, 0, 0, Math.PI / 2);
  mesh(g, tube([[0.08, 0.2, -0.1], [0.12, 0.17, -0.28], [0.15, 0.24, -0.45]], 0.016, 12), steel);
  mesh(g, new THREE.CapsuleGeometry(0.052, 0.3, 6, 16), black, 0.165, 0.3, -0.62, Math.PI / 2 - 0.22, 0, 0);
  mesh(g, rbox(0.012, 0.06, 0.24, 0.005), steel, 0.218, 0.305, -0.62, -0.22, 0, 0);
  mesh(g, new THREE.CylinderGeometry(0.016, 0.016, 0.04, 10), steel, 0.165, 0.35, -0.85, Math.PI / 2 - 0.22, 0, 0);
  const coil = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU * 7; coil.push([-0.15 + Math.cos(a) * 0.026, 0.36 + i / 60 * 0.2, -0.6 + Math.sin(a) * 0.026 + i / 60 * 0.05]); }
  mesh(g, tube(coil, 0.006, 90, 5), tag(stdMat({ color: 0xc83a20, roughness: 0.5 }), 'paint'));
  for (const s of [-1, 1]) mesh(g, tube([[s * 0.06, 0.24, -0.12], [s * 0.12, 0.1, -0.16], [s * 0.16, 0.015, -0.18]], 0.012, 8, 6), steel);
  return bake(g);
}

// ---------- 餌料冷藏櫃：不鏽鋼框、斜玻璃、裡面一盒盒雞肝蝦餌 ----------
export function baitCabinet() {
  const g = new THREE.Group();   // 正面朝 +x
  const ss = photoMatSteel(), dark = tag(stdMat({ color: 0x24282c, roughness: 0.6 }), 'plastic');
  const W = 1.6, D = 0.72;
  mesh(g, rbox(D, 0.5, W, 0.015), ss, 0, 0.33, 0);
  // 正面貼皮：店招
  const front = labelTex('baitfront', 1024, 320, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0f6a4a'); gr.addColorStop(1, '#0a4632'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f4e8b0'; c.lineWidth = 8; c.strokeRect(16, 16, w - 32, h - 32);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff4c8'; c.font = 'bold 118px "PingFang TC","Noto Sans TC",sans-serif'; c.fillText('雞肝蝦餌', w / 2, 128);
    c.fillStyle = '#ffd04a'; c.font = 'bold 58px "PingFang TC","Noto Sans TC",sans-serif'; c.fillText('新鮮現切・一份 60', w / 2, 240);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${Math.random() < 0.6 ? '30,24,14' : '255,255,255'},${Math.random() * 0.13})`; c.fillRect(Math.random() * w, h - Math.random() ** 2 * h, 2 + Math.random() * 3, 1 + Math.random() * 2); }
    for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.14})`; c.lineWidth = 1; const x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 20 + Math.random() * 60, y + Math.random() * 16 - 8); c.stroke(); }
  });
  mesh(g, new THREE.PlaneGeometry(W - 0.12, 0.42), stdMat({ map: front, roughness: 0.5 }), D / 2 + 0.02, 0.33, 0, 0, Math.PI / 2, 0);
  for (const [x, z] of [[-0.28, -0.7], [0.28, -0.7], [-0.28, 0.7], [0.28, 0.7]]) mesh(g, new THREE.CylinderGeometry(0.03, 0.036, 0.08, 12), dark, x, 0.04, z);
  // 背面機械室散熱百葉
  for (let i = 0; i < 7; i++) mesh(g, new THREE.BoxGeometry(0.012, 0.02, 0.7), dark, -D / 2 - 0.008, 0.2 + i * 0.045, 0.3);
  // 玻璃櫃：框、層板、燈管、玻璃
  const y0 = 0.58, hG = 0.5;
  mesh(g, new THREE.BoxGeometry(D - 0.04, 0.02, W - 0.04), ss, 0, y0 + 0.01, 0);
  mesh(g, new THREE.BoxGeometry(0.02, hG, W), ss, -D / 2 + 0.01, y0 + hG / 2, 0);
  mesh(g, rbox(D * 0.62, 0.05, W + 0.02, 0.012), ss, -D * 0.19, y0 + hG + 0.02, 0);
  for (const z of [-W / 2 + 0.012, W / 2 - 0.012]) { mesh(g, tube([[D / 2 - 0.02, y0, z], [D / 2 - 0.05, y0 + hG * 0.5, z], [0.08, y0 + hG, z]], 0.012, 12, 6), ss); }
  const led = mesh(g, new THREE.BoxGeometry(0.03, 0.02, W - 0.12), new THREE.MeshBasicMaterial({ color: 0xf2fbff, toneMapped: false }), 0.0, y0 + hG - 0.02, 0); led.castShadow = false;
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xd8f0f4, transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 });
  const fg = new THREE.PlaneGeometry(W - 0.03, 0.62); const fgm = mesh(g, fg, glassM, D / 2 - 0.15, y0 + hG / 2, 0, 0, Math.PI / 2, 0); fgm.rotation.order = 'YXZ'; fgm.rotation.x = -0.55; fgm.castShadow = false;
  for (const s of [-1, 1]) { const sh = new THREE.Shape([[-D / 2, 0], [D / 2 - 0.02, 0], [0.08, hG], [-D / 2, hG]].map((p) => new THREE.Vector2(...p))); const m = mesh(g, new THREE.ShapeGeometry(sh), glassM, 0, y0, s * (W / 2 - 0.012)); m.castShadow = false; }
  // 碎冰與餌盒
  const ice = tag(stdMat({ color: 0xe4f2f8, roughness: 0.25, emissive: 0x5a7a88, emissiveIntensity: 0.2 }), null);
  const iceG = new THREE.IcosahedronGeometry(0.022, 0), im = new THREE.InstancedMesh(iceG, ice, 420), o = new THREE.Object3D();
  for (let i = 0; i < 420; i++) { o.position.set((Math.random() - 0.5) * (D - 0.14), y0 + 0.03 + Math.random() * 0.03, (Math.random() - 0.5) * (W - 0.12)); o.rotation.set(Math.random() * 6, Math.random() * 6, 0); o.scale.setScalar(0.6 + Math.random() * 0.9); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
  g.add(im);
  const liver = labelTex('liver', 256, 256, (c, w, h) => {
    c.fillStyle = '#4a1210'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = Math.random() * w, y = Math.random() * h, r = 12 + Math.random() * 20, gr = c.createRadialGradient(x - r * 0.3, y - r * 0.4, 1, x, y, r); const k = Math.random(); gr.addColorStop(0, `rgb(${190 + k * 40},${84 + k * 40},${70 + k * 30})`); gr.addColorStop(0.35, `rgb(${128 + k * 30},${38 + k * 14},32)`); gr.addColorStop(1, 'rgba(60,14,12,.95)'); c.fillStyle = gr; c.beginPath(); c.ellipse(x, y, r, r * 0.7, Math.random() * 3, 0, 7); c.fill(); }
    for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(255,235,225,.55)'; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 3, 1.4, Math.random() * 3, 0, 7); c.fill(); }
  });
  const shrimp = labelTex('krilltub', 256, 256, (c, w, h) => { c.fillStyle = '#c87a62'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.save(); c.translate(Math.random() * w, Math.random() * h); c.rotate(Math.random() * 6.28); c.strokeStyle = `hsl(${8 + Math.random() * 14},${55 + Math.random() * 25}%,${58 + Math.random() * 24}%)`; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 12, 0, 3.4); c.stroke(); c.fillStyle = '#1a0c0a'; c.fillRect(11, -2, 3, 3); c.restore(); } });
  const tubM = physMat({ color: 0xf2f6f6, roughness: 0.25, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const meats = [stdMat({ map: liver, roughness: 0.22 }), stdMat({ map: shrimp, roughness: 0.3 })];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
    const x = -0.15 + j * 0.25, z = -0.6 + i * 0.3;
    mesh(g, new THREE.CylinderGeometry(0.095, 0.08, 0.1, 22, 1, true), tubM, x, y0 + 0.1, z).castShadow = false;
    const m = mesh(g, new THREE.SphereGeometry(0.09, 20, 8, 0, TAU, 0, Math.PI / 2), meats[(i + j) % 3 === 2 ? 1 : 0], x, y0 + 0.115, z); m.scale.y = 0.35; m.rotation.y = i * 1.3;
  }
  // 台面上：電子秤、夾子、價格立牌
  const top = y0 + hG + 0.045;
  mesh(g, rbox(0.2, 0.05, 0.24, 0.015), dark, -0.18, top + 0.025, 0.42); mesh(g, rbox(0.19, 0.012, 0.23, 0.005), ss, -0.18, top + 0.058, 0.42);
  const sign = mesh(g, new THREE.PlaneGeometry(0.34, 0.2), stdMat({ roughness: 0.7, side: THREE.DoubleSide, map: labelTex('baitcard', 340, 200, (c, w, h) => { c.fillStyle = '#ffe23a'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8140c'; c.textAlign = 'center'; c.font = 'bold 74px "PingFang TC","Noto Sans TC",sans-serif'; c.fillText('20 份', w / 2, 82); c.font = 'bold 82px Arial'; c.fillText('$60', w / 2, 172); }) }), -0.14, top + 0.12, -0.42, 0, Math.PI / 2, 0); sign.rotation.order = 'YXZ'; sign.rotation.x = -0.2;
  return bake(g);
}
export const photoMatSteel = () => once('ssteel', () => { const m = tag(stdMat({ color: 0xc2c8cc, metalness: 0.62, roughness: 0.38 }), 'metal'); m.userData.keep = true; return m; });

// ---------- 烤蝦攤 ----------
export function grillStall() {
  const g = new THREE.Group();   // 顧客面朝 +z
  const ss = photoMatSteel(), iron = tag(stdMat({ color: 0x2c2a28, metalness: 0.6, roughness: 0.65 }), 'metal');
  const wood = photoMat('planks', 1.6, 0.5, { color: 0xb08a68 });
  // 台身：木板外皮、不鏽鋼檯面、下層層架
  mesh(g, rbox(3, 0.06, 1.02, 0.015), ss, 0, 0.88, 0);
  mesh(g, new THREE.BoxGeometry(2.9, 0.74, 0.03), wood, 0, 0.47, 0.46);
  for (const s of [-1, 1]) mesh(g, new THREE.BoxGeometry(0.03, 0.74, 0.92), wood, s * 1.44, 0.47, 0);
  mesh(g, new THREE.BoxGeometry(2.86, 0.03, 0.88), ss, 0, 0.16, 0); mesh(g, new THREE.BoxGeometry(2.86, 0.03, 0.88), ss, 0, 0.5, -0.02);
  for (const x of [-1.42, 1.42]) for (const z of [-0.44, 0.44]) mesh(g, new THREE.CylinderGeometry(0.025, 0.025, 0.86, 10), ss, x, 0.43, z);
  const ban = labelTex('grillban', 1024, 256, (c, w, h) => {
    c.fillStyle = '#b81a10'; c.fillRect(0, 0, w, h); c.fillStyle = '#8a0f08'; for (let x = 0; x < w; x += 128) c.fillRect(x, 0, 64, h);
    c.globalAlpha = 0.85; c.fillStyle = '#b81a10'; c.fillRect(0, 34, w, h - 68); c.globalAlpha = 1;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; c.strokeStyle = '#4a0804'; c.fillStyle = '#ffe9a0'; c.font = 'bold 132px "PingFang TC","Noto Sans TC",sans-serif'; c.strokeText('鹽烤泰國蝦', w / 2, h / 2 + 4); c.fillText('鹽烤泰國蝦', w / 2, h / 2 + 4);
    for (let i = 0; i < 2400; i++) { c.fillStyle = `rgba(20,10,6,${Math.random() * 0.16})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
  });
  mesh(g, new THREE.PlaneGeometry(2.5, 0.6), stdMat({ map: ban, roughness: 0.8 }), 0, 0.5, 0.478);
  // 炭烤槽：鐵槽＋炭塊＋灰＋烤網
  const gx = -0.55;
  for (const [w, d, x, z] of [[1.5, 0.03, gx, 0.31], [1.5, 0.03, gx, -0.31], [0.03, 0.62, gx - 0.75, 0], [0.03, 0.62, gx + 0.75, 0]]) mesh(g, new THREE.BoxGeometry(w, 0.16, d), iron, x, 0.99, z);
  const ember = labelTex('ember', 512, 256, (c, w, h) => {
    c.fillStyle = '#181210'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = Math.random() * w, y = Math.random() * h, r = 9 + Math.random() * 15, k = Math.random(), gr = c.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, k > 0.35 ? `rgb(255,${110 + k * 110},${20 + k * 40})` : '#5a4a42'); gr.addColorStop(0.55, k > 0.35 ? '#a82a08' : '#3a3230'); gr.addColorStop(1, 'rgba(16,10,8,.9)'); c.fillStyle = gr; c.beginPath(); for (let a = 0; a < 6; a++) c.lineTo(x + Math.cos(a) * r * (0.7 + Math.random() * 0.4), y + Math.sin(a) * r * (0.6 + Math.random() * 0.4)); c.fill(); }
    for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(200,192,184,${Math.random() * 0.4})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
  const coal = mesh(g, new THREE.PlaneGeometry(1.46, 0.58, 40, 16), new THREE.MeshStandardMaterial({ map: ember, emissiveMap: ember, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 1 }), gx, 0.965, 0, -Math.PI / 2, 0, 0);
  { const p = coal.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.random() * 0.035); coal.geometry.computeVertexNormals(); } coal.castShadow = false;
  const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0045, 0.0045, 1, 5), ss, 44), o = new THREE.Object3D();
  for (let i = 0; i < 44; i++) { const lon = i < 12; o.position.set(lon ? gx : gx - 0.72 + (i - 12) * 0.0465, 1.075, lon ? -0.28 + i * 0.051 : 0); o.rotation.set(lon ? 0 : Math.PI / 2, 0, lon ? Math.PI / 2 : 0); o.scale.set(1, lon ? 1.5 : 0.62, 1); o.updateMatrix(); bars.setMatrixAt(i, o.matrix); } g.add(bars);
  for (let i = 0; i < 7; i++) { const p = grilledPrawn(); p.position.set(gx - 0.6 + i * 0.2, 1.1, 0); p.rotation.y = Math.PI / 2 + (i % 2 ? 0.08 : -0.06); g.add(p); }
  // 右側：粗鹽盆、調味罐、夾子、紙盤與烤好的蝦、檸檬
  const saltM = tag(stdMat({ color: 0xf4f4f0, roughness: 0.9 }), null), bowl = tag(stdMat({ color: 0xd8dcdc, metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide }), 'metal');
  mesh(g, new THREE.SphereGeometry(0.14, 24, 10, 0, TAU, Math.PI / 2, Math.PI / 2), bowl, 0.52, 1.04, -0.2); const sm = mesh(g, new THREE.SphereGeometry(0.128, 24, 8, 0, TAU, 0, Math.PI / 2), saltM, 0.52, 1.02, -0.2); sm.scale.y = 0.4;
  [['#8a1a10', '辣椒粉'], ['#3a5a24', '香蒜鹽'], ['#6a4a1a', '胡椒']].forEach(([c0, t], i) => {
    const lab = labelTex('jar' + t, 256, 96, (c, w, h) => { c.fillStyle = c0; c.fillRect(0, 0, w, h); c.fillStyle = '#f6eed8'; c.fillRect(0, 16, w, h - 32); c.fillStyle = '#1a1208'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 40px "PingFang TC","Noto Sans TC",sans-serif'; c.fillText(t, w * 0.25, h / 2); c.fillText(t, w * 0.75, h / 2); });
    mesh(g, new THREE.CylinderGeometry(0.045, 0.045, 0.13, 20), stdMat({ map: lab, roughness: 0.35 }), 0.8 + i * 0.13, 0.98, -0.28, 0, 1.2, 0); mesh(g, new THREE.CylinderGeometry(0.047, 0.047, 0.03, 20), iron, 0.8 + i * 0.13, 1.06, -0.28);
  });
  const paper = tag(stdMat({ color: 0xf4f0e6, roughness: 0.95, side: THREE.DoubleSide }), 'cloth');
  mesh(g, new THREE.CylinderGeometry(0.19, 0.14, 0.03, 28, 1, true), paper, 0.98, 0.93, 0.12); mesh(g, new THREE.CircleGeometry(0.145, 28), paper, 0.98, 0.917, 0.12, -Math.PI / 2, 0, 0);
  for (let i = 0; i < 3; i++) { const p = grilledPrawn(false); p.position.set(0.94 + i * 0.05, 0.945, 0.12); p.rotation.y = 0.3 + i * 0.25; g.add(p); }
  const lem = labelTex('lemon', 128, 128, (c, w) => { c.fillStyle = '#e8c820'; c.fillRect(0, 0, w, w); c.fillStyle = '#f8f0b0'; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.fill(); for (let i = 0; i < 8; i++) { c.save(); c.translate(64, 64); c.rotate(i / 8 * TAU); c.fillStyle = '#f2d83a'; c.beginPath(); c.moveTo(0, -5); c.lineTo(-17, -48); c.quadraticCurveTo(0, -56, 17, -48); c.fill(); c.restore(); } });
  for (const [x, z] of [[1.24, 0.05], [1.3, 0.16]]) { const l = mesh(g, new THREE.CylinderGeometry(0.036, 0.03, 0.022, 20), [tag(stdMat({ color: 0xe8c820, roughness: 0.5 }), 'plastic'), stdMat({ map: lem, roughness: 0.35 }), stdMat({ map: lem, roughness: 0.35 })], x, 0.925, z); l.rotation.y = x; }
  for (const s of [-1, 1]) mesh(g, tube([[0.4, 0.925, 0.3 + s * 0.012], [0.55, 0.93, 0.3 + s * 0.03], [0.72, 0.925, 0.3 + s * 0.008]], 0.006, 10, 5), ss);
  // 排煙罩與掛燈
  const hood = new THREE.CylinderGeometry(0.3, 1.02, 0.5, 4, 1, true); hood.rotateY(Math.PI / 4); const hm = mesh(g, hood, ss, gx, 2.35, 0); hm.scale.z = 0.62;
  mesh(g, new THREE.CylinderGeometry(0.14, 0.14, 2.1, 20), ss, gx, 3.6, 0);
  for (const s of [-1, 1]) mesh(g, new THREE.CylinderGeometry(0.02, 0.02, 1.25, 8), ss, gx + s * 0.72, 1.55, -0.42);
  return bake(g);
}
// 串好的鹽烤蝦：彎身、分節、尾扇、長螯、竹籤
export function grilledPrawn(stick = true) {
  const g = new THREE.Group();
  const skin = once('prawnM', () => { const m = stdMat({ roughness: 0.38, map: labelTex('prawnskin', 256, 128, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d8481c'); gr.addColorStop(0.5, '#ff8a4a'); gr.addColorStop(1, '#ffc89a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { c.fillStyle = 'rgba(120,24,6,.55)'; c.fillRect(x, 0, 4, h); c.fillStyle = 'rgba(255,225,200,.4)'; c.fillRect(x + 5, 0, 5, h); }
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(40,14,6,${0.2 + Math.random() * 0.4})`; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h * 0.6, 4 + Math.random() * 9, 3 + Math.random() * 4, 0, 0, 7); c.fill(); }
    for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(255,255,255,${0.4 + Math.random() * 0.5})`; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } }) }); m.userData.keep = true; return m; });
  const claw = once('clawM', () => { const m = tag(stdMat({ color: 0x9a3414, roughness: 0.45 }), 'plastic'); m.userData.keep = true; return m; });
  const body = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.1, 0, 0], [0.04, 0.012, 0], [-0.03, 0.012, 0], [-0.09, 0.002, 0], [-0.13, -0.004, 0]].map((p) => new THREE.Vector3(...p))), 24, 0.021, 10, false);
  { const p = body.attributes.position, uv = body.attributes.uv; for (let i = 0; i < p.count; i++) { const t = uv.getX(i), seg = 1 + Math.abs(Math.sin(t * 22)) * 0.07, k = (t < 0.4 ? 1.12 - t * 0.2 : 1.05 - (t - 0.4) * 1.1) * seg * Math.min(1, 0.35 + t * 7); p.setZ(i, p.getZ(i) * k); p.setY(i, p.getY(i) * (0.4 + k * 0.6)); } body.computeVertexNormals(); }
  mesh(g, body, skin);
  for (let i = -1; i <= 1; i++) { const f = mesh(g, new THREE.SphereGeometry(0.018, 8, 6), skin, -0.148, -0.004, i * 0.013, 0, i * 0.5, 0); f.scale.set(1.3, 0.2, 0.55); }
  for (const s of [-1, 1]) {
    mesh(g, tube([[0.08, 0, s * 0.015], [0.12, 0.004, s * 0.05], [0.19, 0.002, s * 0.045], [0.24, 0, s * 0.03]], 0.0045, 12, 5), claw);
    mesh(g, tube([[0.11, 0.008, s * 0.006], [0.18, 0.03, s * 0.03], [0.26, 0.01, s * 0.07]], 0.0012, 10, 3), claw);
    for (let k = 0; k < 4; k++) mesh(g, tube([[0.05 - k * 0.022, -0.008, s * 0.015], [0.055 - k * 0.024, -0.012, s * 0.035], [0.03 - k * 0.024, -0.02, s * 0.05]], 0.002, 5, 3), claw);
    const eye = mesh(g, new THREE.SphereGeometry(0.0045, 8, 6), stdMat({ color: 0x0a0606, roughness: 0.2 }), 0.108, 0.012, s * 0.012); eye.material.userData.autoTex = null;
  }
  if (stick) mesh(g, new THREE.CylinderGeometry(0.0028, 0.002, 0.42, 6), tag(stdMat({ color: 0xc8a468, roughness: 0.8 }), 'wood'), -0.02, 0, 0, 0, 0, Math.PI / 2);
  return bake(g);
}

// ---------- 塑膠凳（台灣常見的方凳：四片斜腳、凳面有洞、邊緣加厚） ----------
export function plasticStool(color) {
  const parts = once('stoolG', () => {
    const q = (s, r) => { const x = s - r, sh = new THREE.Shape(); sh.absarc(x, x, r, 0, Math.PI / 2); sh.absarc(-x, x, r, Math.PI / 2, Math.PI); sh.absarc(-x, -x, r, Math.PI, Math.PI * 1.5); sh.absarc(x, -x, r, Math.PI * 1.5, TAU); return sh; };
    const top = q(0.145, 0.035); const hole = new THREE.Path(); hole.absarc(0, 0, 0.022, 0, TAU, true); top.holes.push(hole);
    const seat = new THREE.ExtrudeGeometry(top, { depth: 0.014, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 6 }); seat.rotateX(-Math.PI / 2);
    // 一片腳：梯形中間挖空
    const leg = new THREE.Shape([[-0.145, 0], [0.145, 0], [0.18, -0.4], [0.125, -0.4], [0.095, -0.16], [-0.095, -0.16], [-0.125, -0.4], [-0.18, -0.4]].map((p) => new THREE.Vector2(...p)));
    const side = new THREE.ExtrudeGeometry(leg, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 });
    return { seat, side };
  });
  const m = once('stoolM' + color, () => { const x = tag(stdMat({ color, roughness: 0.42 }), 'plastic'); x.userData.keep = true; return x; });
  const g = new THREE.Group();
  mesh(g, parts.seat.clone(), m, 0, 0.4, 0);
  for (let i = 0; i < 4; i++) { const p = new THREE.Group(); p.rotation.y = i * Math.PI / 2; const s = mesh(p, parts.side.clone(), m, 0, 0.405, 0.142); s.rotation.x = -0.085; g.add(p); }
  return bake(g);
}

// ---------- 水桶：捲邊、環肋、鐵把手、半桶水 ----------
export function pail(color, r = 0.16, h = 0.3) {
  const g = new THREE.Group(), m = tag(stdMat({ color, roughness: 0.48, side: THREE.DoubleSide }), 'plastic');
  mesh(g, new THREE.LatheGeometry([[0, 0.004], [r * 0.8, 0.004], [r * 0.82, 0.02], [r * 0.9, h * 0.55], [r * 0.925, h * 0.56], [r * 0.925, h * 0.6], [r * 0.91, h * 0.61], [r * 0.98, h * 0.94], [r * 1.05, h * 0.95], [r * 1.05, h], [r * 0.99, h]].map((p) => new THREE.Vector2(...p)), 32), m, 0, 0, 0);
  const w = physMat({ color: 0x4a6a68, roughness: 0.06, transparent: true, opacity: 0.8 }); mesh(g, new THREE.CircleGeometry(r * 0.92, 24), w, 0, h * 0.62, 0, -Math.PI / 2, 0, 0).castShadow = false;
  const steel = photoMatSteel(); mesh(g, tube([[-r * 1.04, h * 0.9, 0], [-r * 0.98, h * 0.98, r * 0.5], [0, h * 1.02, r * 1.12], [r * 0.98, h * 0.98, r * 0.5], [r * 1.04, h * 0.9, 0]], 0.004, 24, 5), steel);
  mesh(g, new THREE.CylinderGeometry(0.011, 0.011, 0.09, 10), tag(stdMat({ color: 0xf0f0ea, roughness: 0.5 }), 'plastic'), 0, h * 1.02, r * 1.12, 0, 0, Math.PI / 2);
  return bake(g);
}

// ---------- 竹編蟹籠：直竹條、三圈竹箍、漏斗入口 ----------
export function crabPot() {
  const g = new THREE.Group(), bam = tag(stdMat({ color: 0xb08a4a, roughness: 0.8 }), 'wood'), rope = tag(stdMat({ color: 0x8a7448, roughness: 1 }), 'cloth');
  const n = 26, im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.62, 0.006), bam, n + 14), o = new THREE.Object3D();
  const R = (y) => 0.27 + Math.cos(y * 4) * 0.045;
  for (let i = 0; i < n; i++) { const a = i / n * TAU; o.position.set(Math.cos(a) * 0.295, 0, Math.sin(a) * 0.295); o.rotation.set(0, -a + Math.PI / 2, 0); o.scale.set(1, 1, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; o.position.set(Math.cos(a) * 0.19, 0.2, Math.sin(a) * 0.19); o.rotation.set(0, -a + Math.PI / 2, 0); o.rotateX(-0.85); o.scale.set(0.8, 0.42, 1); o.updateMatrix(); im.setMatrixAt(n + i, o.matrix); }
  im.castShadow = true; g.add(im);
  for (const y of [-0.29, -0.1, 0.1, 0.29]) mesh(g, new THREE.TorusGeometry(R(y) + 0.012, 0.011, 6, 36), bam, 0, y, 0, Math.PI / 2, 0, 0);
  mesh(g, new THREE.TorusGeometry(0.1, 0.012, 6, 24), rope, 0, 0.09, 0, Math.PI / 2, 0, 0);
  for (let i = 0; i < 5; i++) mesh(g, new THREE.CylinderGeometry(0.006, 0.006, 0.56, 5), bam, -0.2 + i * 0.1, -0.3, 0, Math.PI / 2, 0, 0).scale.y = Math.sqrt(1 - (0.4 * (i - 2)) ** 2 * 0.9);
  mesh(g, tube([[0.28, 0.29, 0], [0.42, 0.36, 0.1], [0.7, 0.2, 0.28], [1.0, 0.24, 0.3]], 0.009, 24, 6), rope);
  return bake(g);
}
