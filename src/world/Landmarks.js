import { Reward } from '../gameplay/Rewards.js';
import { AudioEngine } from '../core/AudioEngine.js';
// 地標道具（寫實版）：營地帳篷、營火（火焰粒子＋火星＋煙）、原木椅、委託告示板、倒木、木造划艇
import * as THREE from 'three';
import { stdMat, physMat } from '../shaders/common.glsl.js';
import { Quests } from '../gameplay/Quests.js';
import oakBark from '../vendor/ez-tree/assets/bark/oak_color_1k.jpg';
import oakBarkN from '../vendor/ez-tree/assets/bark/oak_normal_1k.jpg';

const TAU = Math.PI * 2;
const loader = new THREE.TextureLoader();
const cache = {};
function tex(url, srgb, rx = 1, ry = 1) {
  const k = url + rx + ry;
  if (cache[k]) return cache[k];
  const t = loader.load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return (cache[k] = t);
}
const PLANK = () => `${import.meta.env.BASE_URL}textures/planks/`;
function barkMat(rx = 2, ry = 1, tint = 0xb8a890) { return stdMat({ map: tex(oakBark, true, rx, ry), normalMap: tex(oakBarkN, false, rx, ry), color: tint, roughness: 0.95 }); }
function plankMat(rx = 1, ry = 1, tint = 0xffffff) { return stdMat({ map: tex(PLANK() + 'diff.jpg', true, rx, ry), normalMap: tex(PLANK() + 'nor.jpg', false, rx, ry), roughnessMap: tex(PLANK() + 'rough.jpg', false, rx, ry), color: tint, side: THREE.DoubleSide }); }
const shadowed = (o) => { o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

function canvasTex(draw, w = 512, h = 512) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function canvasFabric(base = '#8a8a5a') {
  return canvasTex((g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.05})`; g.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.03})`; g.fillRect(x, 0, 1, h); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(60,50,30,${Math.random() * 0.12})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(40,35,20,.5)'; for (const y of [0, h - 6]) g.fillRect(0, y, w, 6); // 縫線
  }, 256, 256);
}

// ---------- 帳篷（A 字型）----------
export function tentA(ctx, { x, z, rot = 0, color = '#6f7448' }) {
  const y = ctx.heightAt(x, z);
  const g = new THREE.Group();
  const fab = stdMat({ map: canvasFabric(color), roughness: 0.95, side: THREE.DoubleSide });
  const L = 2.6, W = 2.2, H = 1.55;
  const slope = Math.hypot(W / 2, H);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(L, slope, 8, 4), fab);
    const pos = p.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) / L + 0.5, v = pos.getY(i) / slope + 0.5; pos.setZ(i, Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * -0.05); }
    p.geometry.computeVertexNormals();
    p.position.set(0, H / 2, s * W / 4); p.rotation.set(s * (Math.PI / 2 - Math.atan2(H, W / 2)), 0, 0);
    p.rotation.x = -s * Math.atan2(W / 2, H); p.position.y = H / 2;
    g.add(p);
  }
  // 後側三角
  const tri = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, H)]);
  const back = new THREE.Mesh(new THREE.ShapeGeometry(tri), fab); back.rotation.y = Math.PI / 2; back.position.x = -L / 2; g.add(back);
  // 前門：兩片掀開的門簾
  for (const s of [-1, 1]) {
    const flap = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(s * W / 2, 0), new THREE.Vector2(0, H)])), fab);
    flap.position.x = L / 2; flap.rotation.y = Math.PI / 2 + s * 0.9; g.add(flap);
  }
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(tri), stdMat({ color: 0x1a1810, roughness: 1 })); inner.rotation.y = -Math.PI / 2; inner.position.x = L / 2 - 0.15; inner.scale.set(0.9, 0.92, 1); g.add(inner);
  // 營柱與營繩
  const pole = stdMat({ color: 0x5a5a58, metalness: 0.7, roughness: 0.4 });
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, H + 0.15, 6), pole); p.position.set(sx * (L / 2 + 0.02), (H + 0.15) / 2, 0); g.add(p); }
  const rope = new THREE.LineBasicMaterial({ color: 0xd8d0b8 });
  for (const sx of [-1, 1]) {
    const pts = [new THREE.Vector3(sx * (L / 2 + 0.02), H + 0.1, 0), new THREE.Vector3(sx * (L / 2 + 1.3), 0.02, 0)];
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), rope));
  }
  g.position.set(x, y, z); g.rotation.y = rot;
  ctx.root.add(shadowed(g)); ctx.addCollider(x, z, 1.6);
  return g;
}

// ---------- 營火 ----------
let _fireTex = null;
function fireTex() {
  return (_fireTex ||= canvasTex((g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * 0.62, 0, w / 2, h * 0.62, w * 0.48);
    gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.25, 'rgba(255,200,90,.9)'); gr.addColorStop(0.55, 'rgba(255,110,30,.45)'); gr.addColorStop(1, 'rgba(255,60,10,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, 128, 128));
}
let _smokeTex = null;
function smokeTex() {
  return (_smokeTex ||= canvasTex((g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(200,200,200,.5)'); gr.addColorStop(1, 'rgba(200,200,200,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, 64, 64));
}

export function campfireReal(ctx, { x, z, y = null, bare = false, power = 1, range = 12 }) {
  y ??= ctx.heightAt(x, z);
  const g = new THREE.Group();
  // 石圈
  const stoneM = stdMat({ color: 0x7a7670, roughness: 0.9 }, { surface: { flat: 'rock', steep: 'rock', scale: 2.5, photo: 0.6 } });
  for (let i = 0; i < (bare ? 0 : 11); i++) {
    const a = (i / 11) * TAU;
    const geo = new THREE.IcosahedronGeometry(0.16 + Math.random() * 0.06, 1);
    const st = new THREE.Mesh(geo, stoneM); st.scale.set(1.2, 0.75, 1); st.position.set(Math.cos(a) * 0.62, 0.07, Math.sin(a) * 0.62); st.rotation.set(Math.random(), Math.random() * 3, Math.random());
    g.add(st);
  }
  // 交叉木柴（燒焦端）
  const bark = barkMat(1, 1, 0x8a7a68);
  const charM = stdMat({ color: 0x15110e, roughness: 1, emissive: 0xff4a10, emissiveIntensity: 0.6 });
  for (let i = 0; i < (bare ? 0 : 6); i++) {
    const a = (i / 6) * TAU;
    const log = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.85, 8), bark); log.add(m);
    const end = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.12, 8), charM); end.position.y = 0.45; log.add(end);
    log.rotation.z = Math.PI / 2 - 0.5; log.rotation.y = a; log.position.set(Math.cos(a) * 0.16, 0.2, Math.sin(a) * 0.16);
    g.add(log);
  }
  const embers = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ color: 0xff5a1a })); embers.rotation.x = -Math.PI / 2; embers.position.y = 0.04; g.add(embers);
  // 火焰＋火星＋煙（sprite 粒子）
  const flames = [], sparks = [], smoke = [];
  const fm = new THREE.SpriteMaterial({ map: fireTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(fm.clone()); g.add(s); flames.push({ s, t: Math.random(), sp: 0.9 + Math.random() * 0.6, ox: (Math.random() - 0.5) * 0.3, oz: (Math.random() - 0.5) * 0.3 }); }
  const sm = new THREE.SpriteMaterial({ color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(sm.clone()); s.scale.setScalar(0.03); g.add(s); sparks.push({ s, t: Math.random() * 2, vx: 0, vz: 0 }); }
  const smm = new THREE.SpriteMaterial({ map: smokeTex(), depthWrite: false, transparent: true, color: 0x9a9890 });
  for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(smm.clone()); g.add(s); smoke.push({ s, t: Math.random() * 4 }); }
  g.position.set(x, y, z);
  ctx.root.add(g); if (!bare) ctx.addCollider(x, z, 0.8);
  g.traverse((c) => { if (c.isMesh && c !== embers) c.castShadow = true; });
  const light = ctx.addLight(new THREE.Vector3(x, y + 0.8, z), 0xff8030, 10 * power, range);
  // 互動：添一根柴（火一下子竄高、火星四濺，幾秒後慢慢退回來）
  let boost = 0;
  if (!bare) ctx.addInteract({ fun: 'campfire', x, z, r: 2.0, label: '添一根柴火', use: (game) => {
    boost = 1; Reward.buff(game, 'treat_fire'); AudioEngine.crackle?.();
    for (const p of sparks) { p.t = 0.6 + Math.random() * 1.6; p.s.position.set((Math.random() - 0.5) * 0.3, 0.4, (Math.random() - 0.5) * 0.3); p.vx = (Math.random() - 0.5) * 1.6; p.vz = (Math.random() - 0.5) * 1.6; }
    game.toast?.(['火劈啪一聲竄了起來，暖呼呼的。', '火星往夜空飛上去，像小小的流星。', '木頭的香味飄過來，好想烤棉花糖。'][(Math.random() * 3) | 0]);
  } });
  let last = 0;
  ctx.animate((t) => {
    const dt = Math.min(0.05, t - last || 0.016); last = t;
    if (boost > 0) { boost = Math.max(0, boost - dt / 6); }
    const bk = 1 + boost * 0.9;
    for (const f of flames) {
      f.t += dt * f.sp; if (f.t > 1) { f.t = 0; f.ox = (Math.random() - 0.5) * 0.3; f.oz = (Math.random() - 0.5) * 0.3; }
      const k = f.t;
      f.s.position.set(f.ox * (1 - k), 0.25 + k * 0.9, f.oz * (1 - k));
      const sc = (0.55 - k * 0.35) * (1 + Math.sin(t * 20 + f.sp * 9) * 0.1) * bk;
      f.s.scale.set(sc, sc * 1.5, 1);
      f.s.material.opacity = Math.sin(k * Math.PI) * 0.9;
    }
    for (const p of sparks) {
      p.t -= dt;
      if (p.t <= 0) { p.t = 1.2 + Math.random() * 1.8; p.s.position.set((Math.random() - 0.5) * 0.3, 0.4, (Math.random() - 0.5) * 0.3); p.vx = (Math.random() - 0.5) * 0.4; p.vz = (Math.random() - 0.5) * 0.4; }
      p.s.position.x += p.vx * dt + Math.sin(t * 3 + p.vx * 10) * dt * 0.2; p.s.position.z += p.vz * dt; p.s.position.y += dt * (1.4 + boost * 1.8);
      p.s.material.opacity = Math.min(1, p.t);
    }
    for (const p of smoke) {
      p.t += dt * 0.35; if (p.t > 4) p.t = 0;
      const k = p.t / 4;
      p.s.position.set(Math.sin(p.t * 1.3) * 0.2 + k * 0.6, 1.2 + k * 3.5, Math.cos(p.t) * 0.2);
      p.s.scale.setScalar(0.5 + k * 2.2);
      p.s.material.opacity = Math.sin(k * Math.PI) * 0.22;
    }
    if (light) light.intensity = 30 * power * (1 + boost * 1.3) * (0.85 + Math.sin(t * 17) * 0.08 + Math.sin(t * 7.3) * 0.07);
  });
  return g;
}

export function logSeat(ctx, { x, z, rot = 0, len = 1.6 }) {
  const y = ctx.heightAt(x, z);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, len, 12), barkMat(2, 1));
  m.rotation.z = Math.PI / 2; m.rotation.y = rot; m.position.set(x, y + 0.18, z);
  const end = stdMat({ color: 0xb08a5a, roughness: 0.9 });
  m.material = [m.material, end, end];
  ctx.root.add(shadowed(m));
  return m;
}

// ---------- 委託告示板（顯示今日委託內容）----------
export function questBoard(ctx, { x, z, rot = 0 }) {
  const y = ctx.heightAt(x, z);
  const g = new THREE.Group();
  const wood = plankMat(1, 1, 0xc8b8a0);
  const post = barkMat(1, 2, 0x9a8a78);
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.4, 8), post); p.position.set(sx * 0.75, 1.2, 0); g.add(p); }
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 0.06), wood); board.position.y = 1.45; g.add(board);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.05, 0.5), wood); roof.position.set(0, 2.38, 0.05); roof.rotation.x = 0.25; g.add(roof);
  const paper = new THREE.CanvasTexture(document.createElement('canvas'));
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.92), stdMat({ map: paper, roughness: 0.95 }));
  pm.position.set(0, 1.45, 0.035); g.add(pm);
  const draw = () => {
    const c = document.createElement('canvas'); c.width = 768; c.height = 470;
    const q = c.getContext('2d');
    q.fillStyle = '#e8dcc0'; q.fillRect(0, 0, 768, 470);
    for (let i = 0; i < 3000; i++) { q.fillStyle = `rgba(120,90,50,${Math.random() * 0.05})`; q.fillRect(Math.random() * 768, Math.random() * 470, 2, 2); }
    q.fillStyle = '#3a2a18'; q.font = 'bold 46px "PingFang TC","Noto Sans TC",sans-serif'; q.fillText('📜 今日委託', 30, 64);
    q.font = '32px "PingFang TC","Noto Sans TC",sans-serif';
    Quests.get(ctx.map).forEach((it, i) => {
      q.fillStyle = it.done ? '#4a7a3a' : '#3a2a18';
      q.fillText(`${it.done ? '✔' : '□'} ${it.text}`, 34, 150 + i * 92);
      q.fillStyle = '#8a5a1a'; q.font = '26px "PingFang TC","Noto Sans TC",sans-serif';
      q.fillText(`報酬 🪙 ${it.reward}　進度 ${Math.min(it.have, it.need)}/${it.need}`, 72, 190 + i * 92);
      q.font = '32px "PingFang TC","Noto Sans TC",sans-serif';
    });
    pm.material.map.image = c; pm.material.map.needsUpdate = true;
  };
  pm.material.map.colorSpace = THREE.SRGBColorSpace;
  draw();
  Quests.listeners.add(draw);
  g.position.set(x, y, z); g.rotation.y = rot;
  ctx.root.add(shadowed(g)); ctx.addCollider(x, z, 0.9);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc070 })); lamp.position.set(0.85, 2.15, 0.25); g.add(lamp);
  return g;
}

// ---------- 倒木（橫在深潭上）----------
export function fallenLog(ctx, { x1, z1, x2, z2, r = 0.45 }) {
  const a = new THREE.Vector3(x1, ctx.heightAt(x1, z1) + r * 0.6, z1);
  const b = new THREE.Vector3(x2, Math.max(ctx.heightAt(x2, z2), ctx.waterLevel - r * 0.9), z2);
  const len = a.distanceTo(b);
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r, len, 14, 8), barkMat(3, Math.max(2, len / 2), 0xa09080));
  const pos = trunk.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) { const yy = pos.getY(i); pos.setX(i, pos.getX(i) * (1 + Math.sin(yy * 2.1) * 0.05)); pos.setZ(i, pos.getZ(i) * (1 + Math.cos(yy * 1.7) * 0.05)); }
  trunk.geometry.computeVertexNormals();
  g.add(trunk);
  // 根盤
  const root = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.9, r * 1.2, 0.5, 12, 1), barkMat(4, 1, 0x7a6a58)); root.position.y = -len / 2; g.add(root);
  // 斷枝
  for (let i = 0; i < 5; i++) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 0.9 + Math.random(), 6), barkMat(1, 1));
    const yy = (Math.random() - 0.3) * len * 0.8;
    br.position.set(Math.cos(i * 2.3) * r, yy, Math.sin(i * 2.3) * r);
    br.rotation.set(Math.cos(i * 2.3) * 1.1, 0, -Math.sin(i * 2.3) * 1.1);
    g.add(br);
  }
  g.position.copy(a).lerp(b, 0.5);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  ctx.root.add(shadowed(g));
  return g;
}

// ---------- 木造划艇 ----------
export function rowboat(ctx, { x, z, rot = 0, tilt = 0.12 }) {
  const y = Math.max(ctx.heightAt(x, z), ctx.waterLevel - 0.1);
  const g = new THREE.Group();
  const L = 3.6, W = 1.25, D = 0.55;
  const NU = 24, NV = 12;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= NU; i++) {
    const u = i / NU, xx = (u - 0.5) * L;
    const bow = Math.pow(Math.abs(u - 0.45) / 0.55, 2.2);
    const halfW = (W / 2) * Math.max(0.02, 1 - bow);
    const sheer = D + Math.pow(Math.abs(u - 0.5) * 2, 2) * 0.18;
    for (let j = 0; j <= NV; j++) {
      const v = j / NV, a = Math.PI * v;
      const zz = -Math.cos(a) * halfW;
      const yy = -Math.sin(a) * D * (1 - bow * 0.5) + sheer - D;
      pos.push(xx, yy + D, zz); uv.push(u * 4, v * 2);
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); hg.setIndex(idx); hg.computeVertexNormals();
  const hull = new THREE.Mesh(hg, plankMat(1, 1, 0x9ab0b8)); g.add(hull);
  // 船緣與座板
  const rimM = plankMat(2, 0.2, 0x8a6a4a);
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= NU; i++) { const k = i * (NV + 1) + (s < 0 ? 0 : NV); pts.push(new THREE.Vector3(pos[k * 3], pos[k * 3 + 1] + 0.02, pos[k * 3 + 2])); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.035, 6), rimM));
  }
  const seatM = plankMat(1, 0.3, 0xb09070);
  for (const sx of [-0.7, 0.35, 1.2]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, W * (sx > 1 ? 0.55 : 0.95)), seatM); st.position.set(sx, D * 0.72, 0); g.add(st); }
  // 船槳
  const oarM = plankMat(0.3, 2, 0xc8a878);
  for (const s of [-1, 1]) {
    const oar = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6), oarM); shaft.rotation.z = Math.PI / 2; oar.add(shaft);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.16), oarM); blade.position.x = 1.25; oar.add(blade);
    oar.position.set(-0.1, D * 0.85, s * 0.3); oar.rotation.y = s * 0.08; oar.rotation.x = s * 0.1;
    g.add(oar);
  }
  // 船底積水
  const water = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.6, W * 0.4), physMat({ color: 0x3a4a40, roughness: 0.05, transmission: 0, metalness: 0.1, clearcoat: 1 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.1; g.add(water);
  g.position.set(x, y, z); g.rotation.set(0, rot, tilt);
  ctx.root.add(shadowed(g)); ctx.addCollider(x, z, 1.4);
  return g;
}
