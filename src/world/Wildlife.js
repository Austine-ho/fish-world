// 野生動物：鹿（吃草、抬頭張望、玩家靠近會逃跑）、蒼鷺（淺灘佇立、啄魚、受驚飛走）、
// 野鴨（水面划行留下漣漪）、鳥群（樹冠上盤旋）、蜻蜓（岸邊點水）。全部程序化建模。
import * as THREE from 'three';
import { stdMat as baseMat } from '../shaders/common.glsl.js';
import { Quality } from '../core/Quality.js';
import { bird } from './RealProps.js';

const TAU = Math.PI * 2;
// 動物：毛皮／羽毛紋理；眼睛、嘴、蹄等光滑的部位不加
const stdMat = (p, o) => { const m = baseMat(p, o); m.userData.autoTex = (p.roughness ?? 1) >= 0.7 ? 'fur' : null; return m; };
const cap = (r, l, m, seg = 10) => { const g = new THREE.CapsuleGeometry(r, l, 4, seg); const x = new THREE.Mesh(g, m); x.castShadow = true; return x; };
const ease = (a, b, k) => a + (b - a) * k;
const angLerp = (a, b, k) => { let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * k; };

function playerPos(ctx, out) { const p = ctx.world.game?.player; if (p) return p.worldPos(out); return ctx.world.camera.getWorldPosition(out); }

// ---------- 鹿 ----------
export function buildDeer(fawn = false, rein = false) {
  const coat = stdMat({ color: rein ? 0x6a5444 : fawn ? 0x8a5a34 : 0x7a5030, roughness: 0.92 });
  const belly = stdMat({ color: 0xcdb49a, roughness: 0.95 });
  const dark = stdMat({ color: 0x1c1410, roughness: 0.5 });
  const g = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 0.95; g.add(body);
  const torso = cap(0.2, 0.62, coat); torso.rotation.z = Math.PI / 2; torso.scale.set(1, 1, 0.85); body.add(torso);
  const bel = cap(0.15, 0.46, belly); bel.rotation.z = Math.PI / 2; bel.position.y = -0.08; bel.scale.set(1, 1, 0.8); body.add(bel);
  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), belly); rump.position.set(-0.52, 0.04, 0); body.add(rump);
  const tail = cap(0.035, 0.08, coat, 6); tail.position.set(-0.56, 0.12, 0); tail.rotation.z = -0.6; body.add(tail);
  // 頸與頭
  const neck = new THREE.Group(); neck.position.set(0.38, 0.1, 0); body.add(neck);
  const nm = cap(rein ? 0.115 : 0.085, 0.34, rein ? stdMat({ color: 0xd8ccb8, roughness: 1 }) : coat); nm.position.set(0.08, 0.2, 0); nm.rotation.z = -0.45; neck.add(nm);
  const head = new THREE.Group(); head.position.set(0.2, 0.42, 0); neck.add(head);
  const skull = cap(0.075, 0.12, coat); skull.rotation.z = Math.PI / 2 + 0.35; head.add(skull);
  const snout = cap(0.045, 0.1, coat); snout.position.set(0.13, -0.05, 0); snout.rotation.z = Math.PI / 2 + 0.5; head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), dark); nose.position.set(0.2, -0.09, 0); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.13, 6), coat); ear.scale.z = 0.4; ear.position.set(-0.04, 0.09, s * 0.07); ear.rotation.set(s * 0.6, 0, -0.3); head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), dark); eye.position.set(0.05, 0.02, s * 0.06); head.add(eye);
    if (rein) { // 馴鹿：大弧度的角，前面有眉叉
      const am = baseMat({ color: 0xb8a288, roughness: 0.8 }); am.userData.autoTex = 'bark'; const T = (p, r) => { const a = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(q[0], q[1], q[2] * s))), 14, r, 6), am); head.add(a); };
      T([[-0.02, 0.06, 0.04], [-0.16, 0.24, 0.16], [-0.2, 0.46, 0.3], [-0.06, 0.68, 0.34], [0.08, 0.78, 0.28]], 0.015); T([[0, 0.08, 0.05], [0.1, 0.18, 0.07], [0.2, 0.2, 0.05]], 0.011); T([[-0.2, 0.46, 0.3], [-0.32, 0.56, 0.32]], 0.01); T([[-0.1, 0.62, 0.34], [-0.16, 0.76, 0.36]], 0.009); T([[-0.14, 0.24, 0.15], [-0.02, 0.34, 0.2]], 0.01); T([[0.0, 0.74, 0.32], [-0.02, 0.86, 0.32]], 0.008);
    } else if (!fawn) { // 鹿角
      const ant = new THREE.Group(); ant.position.set(-0.02, 0.08, s * 0.04); head.add(ant);
      const am = stdMat({ color: 0xcbb89a, roughness: 0.8 });
      const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.28, 5), am); a1.position.y = 0.14; a1.rotation.set(s * 0.4, 0, -0.3); ant.add(a1);
      const a2 = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.14, 5), am); a2.position.set(0.06, 0.2, s * 0.05); a2.rotation.set(s * 0.2, 0, -0.9); ant.add(a2);
      const a3 = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.009, 0.12, 5), am); a3.position.set(-0.03, 0.28, s * 0.08); a3.rotation.set(s * 0.5, 0, 0.2); ant.add(a3);
    }
  }
  // 腿（上段＋下段＋蹄）
  const legs = [];
  for (const [x, z] of [[0.32, 0.11], [0.32, -0.11], [-0.36, 0.11], [-0.36, -0.11]]) {
    const hip = new THREE.Group(); hip.position.set(x, -0.08, z); body.add(hip);
    const up = cap(0.045, 0.32, coat, 6); up.position.y = -0.2; hip.add(up);
    const knee = new THREE.Group(); knee.position.y = -0.4; hip.add(knee);
    const lo = cap(0.025, 0.36, coat, 6); lo.position.y = -0.2; knee.add(lo);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.05, 6), dark); hoof.position.y = -0.42; knee.add(hoof);
    legs.push({ hip, knee, front: x > 0 });
  }
  if (fawn) g.scale.setScalar(0.65);
  return { g, body, neck, head, legs };
}

export function addDeer(ctx, { x, z, area = 10, fawn = false, count = 1 }) {
  for (let i = 0; i < count; i++) {
    const d = buildDeer(fawn && i > 0);
    const home = new THREE.Vector3(x + (i - count / 2) * 2.5, 0, z + (Math.random() - 0.5) * 3);
    d.g.position.copy(home); d.g.position.y = ctx.heightAt(home.x, home.z);
    ctx.root.add(d.g);
    const st = { mode: 'graze', t: Math.random() * 5, yaw: Math.random() * TAU, target: home.clone(), speed: 0, phase: Math.random() * 10, gone: 0 };
    const pp = new THREE.Vector3();
    let last = 0;
    ctx.animate((time) => {
      const dt = Math.min(0.05, time - last || 0.016); last = time;
      st.t -= dt; st.phase += dt * (1 + st.speed * 2.2);
      const pos = d.g.position;
      playerPos(ctx, pp);
      const near = Math.hypot(pp.x - pos.x, pp.z - pos.z);
      if (near < 14 && st.mode !== 'flee') { st.mode = 'flee'; st.t = 6; const a = Math.atan2(pos.x - pp.x, pos.z - pp.z); st.target.set(pos.x + Math.sin(a) * 30, 0, pos.z + Math.cos(a) * 30); }
      if (st.t <= 0) {
        if (st.mode === 'flee') { st.mode = 'walk'; st.target.copy(home); st.t = 20; }
        else if (st.mode === 'graze') { st.mode = Math.random() < 0.4 ? 'alert' : 'walk'; st.t = 2 + Math.random() * 3; if (st.mode === 'walk') st.target.set(home.x + (Math.random() - 0.5) * area * 2, 0, home.z + (Math.random() - 0.5) * area * 2); }
        else { st.mode = 'graze'; st.t = 4 + Math.random() * 6; }
      }
      const tgtSpeed = st.mode === 'flee' ? 6 : st.mode === 'walk' ? 0.9 : 0;
      st.speed = ease(st.speed, tgtSpeed, 1 - Math.exp(-dt * 3));
      if (st.speed > 0.05) {
        const dx = st.target.x - pos.x, dz = st.target.z - pos.z, dist = Math.hypot(dx, dz);
        if (dist < 0.6 && st.mode === 'walk') { st.mode = 'graze'; st.t = 5 + Math.random() * 5; }
        else {
          const wantYaw = Math.atan2(dx, dz);
          st.yaw = angLerp(st.yaw, wantYaw, 1 - Math.exp(-dt * 3));
          const nx = pos.x + Math.sin(st.yaw) * st.speed * dt, nz = pos.z + Math.cos(st.yaw) * st.speed * dt;
          const h = ctx.heightAt(nx, nz);
          if (h > ctx.waterLevel + 0.15) { pos.x = nx; pos.z = nz; } else { st.target.copy(home); }
        }
      }
      pos.y = ctx.heightAt(pos.x, pos.z);
      d.g.rotation.y = st.yaw - Math.PI / 2;
      // 姿勢
      const run = st.speed > 2.5;
      const freq = run ? 9 : 5;
      const amp = Math.min(1, st.speed / 1.2) * (run ? 0.7 : 0.35);
      d.legs.forEach((l, k) => {
        const ph = st.phase * freq / 2 + (run ? (l.front ? 0 : Math.PI * 0.6) + (k % 2) * 0.3 : k * Math.PI * 0.5 + (l.front ? 0 : Math.PI));
        l.hip.rotation.z = Math.sin(ph) * amp;
        l.knee.rotation.z = (l.front ? -1 : 1) * Math.max(0, Math.sin(ph + 1)) * amp * 1.2;
      });
      d.body.position.y = 0.95 + (run ? Math.abs(Math.sin(st.phase * freq / 2)) * 0.12 : 0);
      const headDown = st.mode === 'graze' ? 1 : 0;
      d.neck.rotation.z = ease(d.neck.rotation.z, headDown ? -1.25 : st.mode === 'alert' ? 0.25 : 0, 1 - Math.exp(-dt * 2.5));
      d.head.rotation.z = headDown ? Math.sin(time * 3 + st.phase) * 0.1 - 0.3 : 0;
      d.head.rotation.y = st.mode === 'alert' ? Math.sin(time * 0.8) * 0.6 : 0;
    });
  }
}

// ---------- 蒼鷺 ----------
export function addHeron(ctx, { x, z }) {
  const grey = stdMat({ color: 0x9ea4aa, roughness: 0.9 });
  const white = stdMat({ color: 0xe8e8e4, roughness: 0.9 });
  const dark = stdMat({ color: 0x2a2c30, roughness: 0.7 });
  const beakM = stdMat({ color: 0xd8a030, roughness: 0.5 });
  const g = new THREE.Group();
  const body = cap(0.12, 0.3, grey); body.rotation.z = Math.PI / 2 - 0.5; body.position.y = 0.85; g.add(body);
  const neck = new THREE.Group(); neck.position.set(0.12, 0.98, 0); g.add(neck);
  const n1 = cap(0.035, 0.3, white, 6); n1.position.set(0.04, 0.17, 0); n1.rotation.z = -0.25; neck.add(n1);
  const head = new THREE.Group(); head.position.set(0.1, 0.36, 0); neck.add(head);
  head.add(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), white)));
  const crest = cap(0.01, 0.12, dark, 4); crest.position.set(-0.07, 0.02, 0); crest.rotation.z = 1.3; head.add(crest);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.17, 6), beakM); beak.rotation.z = -Math.PI / 2; beak.position.set(0.12, -0.01, 0); head.add(beak);
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(0, 0.9, s * 0.08); g.add(w);
    const wm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.6), grey); wm.position.z = s * 0.3; wm.scale.set(1, 1, 0.05); w.add(wm);
    wings.push({ w, wm, s });
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 5), dark); leg.position.set(-0.02, 0.38, s * 0.05); g.add(leg);
  }
  const y0 = ctx.waterLevel - 0.15;
  g.position.set(x, y0, z); g.rotation.y = Math.random() * TAU;
  ctx.root.add(g);
  const st = { mode: 'stand', t: 3, fly: 0, vel: new THREE.Vector3() };
  const pp = new THREE.Vector3();
  let last = 0;
  ctx.animate((time) => {
    const dt = Math.min(0.05, time - last || 0.016); last = time;
    st.t -= dt;
    playerPos(ctx, pp);
    const near = Math.hypot(pp.x - g.position.x, pp.z - g.position.z);
    if (st.mode !== 'fly' && near < 9) { st.mode = 'fly'; st.fly = 0; st.vel.set(g.position.x - pp.x, 0, g.position.z - pp.z).normalize().multiplyScalar(5); }
    if (st.mode === 'stand') {
      neck.rotation.z = ease(neck.rotation.z, Math.sin(time * 0.4) * 0.1, 0.05);
      if (st.t <= 0) { st.mode = 'strike'; st.t = 0.7; }
    } else if (st.mode === 'strike') {
      const k = 1 - st.t / 0.7;
      neck.rotation.z = -Math.sin(k * Math.PI) * 1.4;
      if (st.t <= 0.35 && st.t + dt > 0.35) ctx.world.ripples.spawn(g.position.x + Math.sin(g.rotation.y + Math.PI / 2) * 0.5, ctx.waterLevel, g.position.z + Math.cos(g.rotation.y + Math.PI / 2) * 0.5, 0.6, 0.5, 0.4);
      if (st.t <= 0) { st.mode = 'stand'; st.t = 6 + Math.random() * 10; }
    } else {
      st.fly += dt;
      wings.forEach(({ w, s }) => (w.rotation.x = s * Math.sin(time * 9) * 0.9));
      g.position.addScaledVector(st.vel, dt); g.position.y += dt * (st.fly < 3 ? 2.2 : 0.4);
      g.rotation.y = Math.atan2(st.vel.x, st.vel.z) - Math.PI / 2;
      neck.rotation.z = 0.9;
      if (st.fly > 14) { g.position.set(x, y0, z); st.mode = 'stand'; st.t = 4; wings.forEach(({ w }) => (w.rotation.x = 0)); }
    }
  });
}

// ---------- 野鴨 ----------
export function addDucks(ctx, { x, z, n = 3, r = 6 }) {
  const brown = stdMat({ color: 0x6a5038, roughness: 0.85 });
  const green = stdMat({ color: 0x1f5a3a, roughness: 0.35, metalness: 0.2 });
  const yellow = stdMat({ color: 0xd8b030, roughness: 0.5 });
  const white = stdMat({ color: 0xe8e4dc, roughness: 0.8 });
  for (let i = 0; i < n; i++) {
    const male = i % 2 === 0;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), brown); body.scale.set(1.5, 0.75, 0.95); g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 6), brown); tail.rotation.z = Math.PI / 2 + 0.4; tail.position.set(-0.24, 0.05, 0); g.add(tail);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), male ? green : brown); head.position.set(0.18, 0.17, 0); g.add(head);
    if (male) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 10), white); ring.rotation.y = Math.PI / 2; ring.position.set(0.15, 0.1, 0); g.add(ring); }
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.045), yellow); bill.position.set(0.27, 0.15, 0); g.add(bill);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    ctx.root.add(g);
    const st = { a: (i / n) * TAU, rad: r * (0.5 + Math.random() * 0.5), sp: 0.12 + Math.random() * 0.08, ph: Math.random() * 10, dip: 0 };
    ctx.animate((t) => {
      st.a += st.sp * 0.016 * (Math.sin(t * 0.2 + st.ph) > -0.3 ? 1 : 0.2);
      const px = x + Math.cos(st.a) * st.rad + Math.sin(t * 0.13 + st.ph) * 1.5, pz = z + Math.sin(st.a) * st.rad * 0.7;
      const prev = g.position.clone();
      const wave = ctx.world.waveAt ? ctx.world.waveAt(px, pz, t) : 0;
      // 偶爾把頭鑽進水裡覓食
      const dive = Math.max(0, Math.sin(t * 0.5 + st.ph * 3) - 0.92) * 12;
      g.position.set(px, ctx.waterLevel + wave + 0.02, pz);
      g.rotation.z = -dive * 0.9;
      const mv = g.position.clone().sub(prev);
      if (mv.lengthSq() > 1e-7) g.rotation.y = Math.atan2(-mv.z, mv.x);
      if (Math.random() < 0.02) ctx.world.ripples.spawn(px, ctx.waterLevel, pz, 0.7, 0.5, 0.25);
    });
  }
}

// ---------- 鳥群（樹冠上盤旋）----------
export function addBirds(ctx, { x, z, y = 28, n = 9, r = 30, gull = ['03', '07', '09', '12', '14', '17'].includes(ctx.world.map?.id) }) {
  const birds = [];
  for (let i = 0; i < n * Math.max(0.5, Quality.foliage || 1); i++) {
    const { g, L, R } = bird(gull, 1.25);
    ctx.root.add(g);
    birds.push({ g, L, R, a: Math.random() * TAU, rr: r * (0.6 + Math.random() * 0.5), h: y + Math.random() * 6, sp: 0.18 + Math.random() * 0.08, ph: Math.random() * 10 });
  }
  ctx.animate((t) => {
    for (const b of birds) {
      b.a += b.sp * 0.016;
      const glide = Math.sin(t * 0.5 + b.ph) > 0.3;
      const flap = glide ? 0.15 : Math.sin(t * 14 + b.ph) * 0.9;
      b.L.rotation.x = flap; b.R.rotation.x = -flap;
      b.g.position.set(x + Math.cos(b.a) * b.rr, b.h + Math.sin(t * 0.7 + b.ph) * 1.5, z + Math.sin(b.a) * b.rr * 0.8);
      b.g.rotation.y = -b.a - Math.PI / 2 + Math.PI;
      b.g.rotation.x = 0.25;
    }
  });
}

// ---------- 蜻蜓 ----------
export function addDragonflies(ctx, { x, z, n = 6, r = 8 }) {
  const body = stdMat({ color: 0x2a6a8a, roughness: 0.3, metalness: 0.4, emissive: 0x0a2030 });
  const wing = new THREE.MeshBasicMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
  const flies = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    const b = cap(0.008, 0.07, body, 4); b.rotation.z = Math.PI / 2; g.add(b);
    const w = [];
    for (const s of [-1, 1]) for (const o of [0.01, -0.012]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.06), wing); p.rotation.x = Math.PI / 2; p.position.set(o, 0.004, s * 0.032); g.add(p); w.push(p); }
    ctx.root.add(g);
    flies.push({ g, w, home: new THREE.Vector3(x + (Math.random() - 0.5) * r * 2, 0, z + (Math.random() - 0.5) * r * 2), tgt: new THREE.Vector3(), t: 0, ph: Math.random() * 10 });
  }
  ctx.animate((t) => {
    for (const f of flies) {
      f.t -= 0.016;
      if (f.t <= 0) { f.t = 0.6 + Math.random() * 2; f.tgt.set(f.home.x + (Math.random() - 0.5) * 4, ctx.waterLevel + 0.3 + Math.random() * 0.9, f.home.z + (Math.random() - 0.5) * 4); }
      const p = f.g.position;
      if (!p.lengthSq()) p.copy(f.tgt);
      const prev = p.clone();
      p.lerp(f.tgt, 0.05);
      const mv = p.clone().sub(prev);
      if (mv.lengthSq() > 1e-6) f.g.rotation.y = Math.atan2(-mv.z, mv.x);
      f.w.forEach((w, k) => (w.rotation.y = Math.sin(t * 60 + k) * 0.4));
    }
  });
}
