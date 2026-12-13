// 程序化玩家人像：體型、髮型、五官、服飾配件、手持釣竿，含呼吸與擦拭釣竿微動畫
import * as THREE from 'three';
import { stdMat, physMat } from '../shaders/common.glsl.js';
import { buildHumanAvatar, avatarAssetsReady, rotateBoneWorld } from './HumanAvatar.js';

export const AVATAR_OPTIONS = {
  body: [['m', '體型 A'], ['f', '體型 B']],
  build: [[0, '纖細'], [1, '標準'], [2, '壯碩']],
  skin: ['#f6d6bd', '#e8b896', '#c98e66', '#9a6440', '#6b4229'],
  hair: [['short', '短髮'], ['long', '長髮'], ['ponytail', '馬尾'], ['bun', '丸子頭'], ['buzz', '平頭'], ['none', '光頭']],
  hairColor: ['#1d1612', '#4a2f1d', '#8a5a2b', '#d6b06b', '#b8b8b8', '#c0442c', '#3b5bd6'],
  face: [[0, '自然'], [1, '鬍子'], [2, '雀斑'], [3, '八字鬍']],
  top: [['vest', '釣魚背心'], ['jacket', '防風外套'], ['tee', 'T 恤'], ['hoodie', '連帽衫']],
  topColor: ['#5b6b3a', '#2d4a6b', '#b0482e', '#d9c9a3', '#262626', '#e8e8e8', '#7a3fa0', '#e0a32a'],
  hat: [['straw', '草帽'], ['cap', '棒球帽'], ['beanie', '毛帽'], ['bucket', '漁夫帽'], ['none-hat', '不戴帽']],
  pants: ['#3b4a5c', '#5a4a36', '#2a2a2a', '#6b6f4a', '#8a8f99'],
};

// 軟木握把貼圖（程序化顆粒）
let _cork = null;
function corkTex() {
  if (_cork) return _cork;
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#b08a5a'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 128, y = Math.random() * 256, r = Math.random() * 2.2 + 0.4;
    const k = Math.random();
    g.fillStyle = k < 0.5 ? `rgba(90,60,30,${0.25 + Math.random() * 0.4})` : `rgba(220,190,140,${0.2 + Math.random() * 0.3})`;
    g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2); g.fill();
  }
  for (let y = 0; y < 256; y += 16) { g.fillStyle = 'rgba(70,45,20,0.35)'; g.fillRect(0, y, 128, 1.2); }   // 軟木環接縫
  _cork = new THREE.CanvasTexture(c); _cork.colorSpace = THREE.SRGBColorSpace; _cork.wrapS = _cork.wrapT = THREE.RepeatWrapping;
  return _cork;
}

const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

export function buildRod(tier = 0) {
  const colors = [0x5a4632, 0x2a4a6a, 0x161616, 0x5a1f1f, 0x9fd9ff];
  const wraps = [0xc9a55c, 0xd8d8d8, 0xb8862a, 0xd9c27a, 0xffffff];
  const col = colors[tier % colors.length];
  const root = new THREE.Group();
  const metal = physMat({ color: 0x9aa0a8, metalness: 1, roughness: 0.28, clearcoat: 0.6 });
  const darkMetal = physMat({ color: 0x2a2c30, metalness: 0.9, roughness: 0.35, clearcoat: 0.5 });
  const rubber = stdMat({ color: 0x1a1a1a, roughness: 0.75 });
  const wrapM = physMat({ color: wraps[tier % wraps.length], roughness: 0.35, metalness: 0.2, clearcoat: 1 });

  // 握把：橡膠尾蓋＋軟木後握把＋金屬捲線器座＋軟木前握把
  const cap = new THREE.Mesh(lathe([[0, 0], [0.019, 0], [0.022, 0.012], [0.021, 0.03]], 16), rubber); root.add(cap);
  const cork = stdMat({ map: corkTex(), roughness: 0.95, bumpMap: corkTex(), bumpScale: 1.2 });
  const rear = new THREE.Mesh(lathe([[0.021, 0.03], [0.023, 0.08], [0.022, 0.2], [0.019, 0.26]], 18), cork); root.add(rear);
  const seat = new THREE.Mesh(lathe([[0.017, 0.26], [0.019, 0.27], [0.0165, 0.29], [0.0165, 0.35], [0.019, 0.37], [0.017, 0.38]], 16), darkMetal); root.add(seat);
  const front = new THREE.Mesh(lathe([[0.017, 0.38], [0.019, 0.4], [0.016, 0.47], [0.012, 0.49]], 18), cork); root.add(front);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.0012, 4, 10, Math.PI), metal); hook.position.set(0, 0.5, 0.012); hook.rotation.y = Math.PI / 2; root.add(hook);

  // 紡車式捲線器（掛在竿下方 +z）
  const reel = new THREE.Group(); reel.position.set(0, 0.32, 0.0); root.add(reel);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.05, 0.006), darkMetal); foot.position.set(0, 0, 0.02); reel.add(foot);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.05, 8), darkMetal); stem.position.set(0, -0.004, 0.045); stem.rotation.x = Math.PI / 2; reel.add(stem);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.03, 18, 14), physMat({ color: 0x23262b, metalness: 0.8, roughness: 0.3, clearcoat: 1 }));
  body.scale.set(0.75, 0.9, 1.05); body.position.set(0, -0.012, 0.078); reel.add(body);
  // 轉子與線杯（沿竿身方向，朝前）
  const rot = new THREE.Group(); rot.position.set(0, 0.012, 0.078); reel.add(rot);
  const rotor = new THREE.Mesh(lathe([[0.012, 0], [0.026, 0.006], [0.028, 0.022], [0.022, 0.03]], 20), metal); rot.add(rotor);
  const spool = new THREE.Mesh(lathe([[0.022, 0.03], [0.024, 0.034], [0.02, 0.036], [0.02, 0.054], [0.026, 0.058], [0.018, 0.062], [0, 0.064]], 22), physMat({ color: tier >= 3 ? 0xb8862a : 0xb9bec6, metalness: 1, roughness: 0.22, clearcoat: 1 }));
  rot.add(spool);
  const lineWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.0215, 0.0215, 0.017, 22, 1, true), stdMat({ color: 0xe8efe0, roughness: 0.4 })); lineWrap.position.y = 0.045; rot.add(lineWrap);
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0017, 5, 24, Math.PI), metal); bail.position.y = 0.04; bail.rotation.y = Math.PI / 2; rot.add(bail);
  // 搖臂與把手
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.006, 0.045), darkMetal); arm.position.set(0.026, -0.014, 0.078); arm.rotation.x = 0.4; reel.add(arm);
  const knob = new THREE.Mesh(lathe([[0, 0], [0.007, 0.002], [0.008, 0.014], [0.006, 0.02], [0, 0.021]], 12), stdMat({ color: 0xd8c08a, roughness: 0.6 }));
  knob.rotation.z = -Math.PI / 2; knob.position.set(0.03, -0.004, 0.098); reel.add(knob);
  root.userData.reel = rot;

  // 竿身：連續漸細，6 節可彎曲；導線環（腳架＋陶瓷環）與綁線
  const rodMat = tier >= 4
    ? physMat({ color: col, emissive: 0x6fc8ff, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.6, clearcoat: 1 })
    : physMat({ color: col, roughness: 0.32, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
  const ringM = physMat({ color: 0x1b1d20, metalness: 0.6, roughness: 0.15, clearcoat: 1 });
  const segs = [];
  let parent = root;
  const N = 6, L = 0.36, R0 = 0.0115, R1 = 0.0018;
  const rAt = (t) => R0 + (R1 - R0) * Math.pow(t, 0.85);
  for (let i = 0; i < N; i++) {
    const piv = new THREE.Group();
    piv.position.y = i === 0 ? 0.49 : L;
    const t0 = i / N, t1 = (i + 1) / N;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(rAt(t1), rAt(t0), L, 12), rodMat);
    s.position.y = L / 2; piv.add(s);
    if (i < N - 1 || true) {
      const gr = 0.016 * (1 - t1 * 0.75) + 0.003;      // 導線環越往前越小
      const g = new THREE.Group(); g.position.set(0, L * 0.82, 0); piv.add(g);
      const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, gr * 1.3, 4), metal); legs.rotation.x = Math.PI / 2; legs.position.z = gr * 0.65; g.add(legs);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(gr * 0.75, 0.0016 + gr * 0.08, 5, 16), metal); ring.position.z = gr * 1.35; g.add(ring);
      const insert = new THREE.Mesh(new THREE.TorusGeometry(gr * 0.65, 0.001 + gr * 0.04, 4, 16), ringM); insert.position.z = gr * 1.35; g.add(insert);
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(rAt(t0 + (t1 - t0) * 0.82) + 0.0008, rAt(t0 + (t1 - t0) * 0.82) + 0.0008, 0.022, 12), wrapM); g.add(wrap);
    }
    if (i === 0) { const w = new THREE.Mesh(new THREE.CylinderGeometry(R0 + 0.001, R0 + 0.001, 0.03, 12), wrapM); w.position.y = 0.02; piv.add(w); }
    parent.add(piv); segs.push(piv); parent = piv;
  }
  const tipTop = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 6), metal); tipTop.position.y = L; parent.add(tipTop);
  const tip = new THREE.Object3D(); tip.position.y = L; parent.add(tip);
  root.userData.segs = segs;
  root.userData.tip = tip;
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // bend: 0..1, side: -1..1
  root.userData.bend = (b, side = 0) => {
    segs.forEach((s, i) => { const k = (i + 1) / N; s.rotation.x = b * k * 0.45; s.rotation.z = side * b * k * 0.2; });
  };
  return root;
}

function buildLegacyAvatar(opt) {
  const o = { body: 'm', build: 1, skin: 1, hair: 'short', hairColor: 0, face: 0, top: 'vest', topColor: 0, hat: 'straw', glasses: false, pants: 0, ...opt };
  const female = o.body === 'f';
  const buildK = [0.88, 1, 1.15][o.build] ?? 1;
  const skin = stdMat({ color: AVATAR_OPTIONS.skin[o.skin] || '#e8b896', roughness: 0.6 });
  const hairM = stdMat({ color: AVATAR_OPTIONS.hairColor[o.hairColor] || '#222', roughness: 0.7 });
  const topCol = AVATAR_OPTIONS.topColor[o.topColor] || '#5b6b3a';
  const topM = stdMat({ color: o.top === 'vest' ? '#e8e4da' : topCol, roughness: 0.85 });
  const vestM = stdMat({ color: topCol, roughness: 0.9 });
  const pantsM = stdMat({ color: AVATAR_OPTIONS.pants[o.pants] || '#3b4a5c', roughness: 0.9 });
  const shoeM = stdMat({ color: 0x2b211a, roughness: 0.8 });
  const dark = stdMat({ color: 0x15110e, roughness: 0.4 });

  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 0.92; root.add(hips);
  const cap = (r, l, m) => { const g = new THREE.CapsuleGeometry(r, l, 4, 10); const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; return mesh; };

  // 腿
  const legs = [];
  for (const sx of [-1, 1]) {
    const thigh = new THREE.Group(); thigh.position.set(sx * (female ? 0.1 : 0.095) * buildK, -0.02, 0); hips.add(thigh);
    const tm = cap(0.075 * buildK, 0.32, pantsM); tm.position.y = -0.22; thigh.add(tm);
    const knee = new THREE.Group(); knee.position.y = -0.44; thigh.add(knee);
    const sm = cap(0.06 * buildK, 0.32, pantsM); sm.position.y = -0.2; knee.add(sm);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.22), shoeM); shoe.position.set(0, -0.43, 0.04); shoe.castShadow = true; knee.add(shoe);
    legs.push({ thigh, knee });
  }
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.16 * buildK, 12, 10), pantsM); pelvis.scale.set(female ? 1.12 : 1, 0.7, 0.8); hips.add(pelvis);

  // 軀幹
  const spine = new THREE.Group(); spine.position.y = 0.04; hips.add(spine);
  const shoulderW = (female ? 0.17 : 0.2) * buildK;
  const torso = cap(0.16 * buildK, 0.28, topM); torso.scale.set(female ? 1.0 : 1.12, 1, 0.72); torso.position.y = 0.26; spine.add(torso);
  if (o.top === 'vest') {
    const vest = cap(0.168 * buildK, 0.24, vestM); vest.scale.set(female ? 1.03 : 1.15, 1, 0.76); vest.position.y = 0.25; spine.add(vest);
    for (const [px, py] of [[-0.08, 0.2], [0.08, 0.2], [-0.08, 0.34], [0.08, 0.34]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.03), vestM); p.position.set(px * buildK, py, 0.13 * buildK); spine.add(p);
    }
  }
  if (o.top === 'jacket') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 12), topM); collar.rotation.x = Math.PI / 2; collar.position.y = 0.48; spine.add(collar);
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.38, 0.01), dark); zip.position.set(0, 0.27, 0.125 * buildK); spine.add(zip);
  }
  if (o.top === 'hoodie') {
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.045, 6, 12), topM); hood.rotation.x = Math.PI / 2.4; hood.position.set(0, 0.47, -0.05); spine.add(hood);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.03), topM); pocket.position.set(0, 0.12, 0.12 * buildK); spine.add(pocket);
  }

  // 手臂
  const armM = o.top === 'tee' || o.top === 'vest' ? topM : topM;
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * (shoulderW + 0.03), 0.43, 0); spine.add(sh);
    const ua = cap(0.05 * buildK, 0.2, armM); ua.position.y = -0.14; sh.add(ua);
    const el = new THREE.Group(); el.position.y = -0.28; sh.add(el);
    const fa = cap(0.042 * buildK, 0.18, o.top === 'tee' ? skin : armM); fa.position.y = -0.12; el.add(fa);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skin); hand.scale.set(0.9, 1.1, 0.7); hand.position.y = -0.26; el.add(hand);
    const grip = new THREE.Object3D(); grip.position.y = -0.27; el.add(grip);
    arms.push({ sh, el, grip });
  }

  // 頭部
  const neck = new THREE.Group(); neck.position.y = 0.5; spine.add(neck);
  const nm = cap(0.05, 0.06, skin); nm.position.y = 0.03; neck.add(nm);
  const head = new THREE.Group(); head.position.y = 0.17; neck.add(head);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), skin); hm.scale.set(0.95, 1.08, 1); hm.castShadow = true; head.add(hm);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), skin); ear.scale.set(0.5, 1, 0.8); ear.position.set(sx * 0.11, 0, 0); head.add(ear);
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), stdMat({ color: 0xffffff, roughness: 0.2 })); eyeW.scale.set(1, 0.8, 0.5); eyeW.position.set(sx * 0.04, 0.02, 0.1); head.add(eyeW);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), dark); pupil.position.set(sx * 0.04, 0.02, 0.112); head.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.007, 0.01), hairM); brow.position.set(sx * 0.042, 0.052, 0.104); brow.rotation.z = sx * -0.12; head.add(brow);
    if (o.face === 2) { const fr = new THREE.Mesh(new THREE.CircleGeometry(0.014, 8), stdMat({ color: 0xe48a7a, transparent: true, opacity: 0.6 })); fr.position.set(sx * 0.062, -0.018, 0.098); fr.rotation.y = sx * 0.5; head.add(fr); }
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.035, 6), skin); nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.005, 0.12); head.add(nose);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 4, 10, Math.PI), stdMat({ color: 0x8a3a32 })); mouth.rotation.z = Math.PI; mouth.position.set(0, -0.045, 0.104); head.add(mouth);
  if (o.face === 1) { const beard = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.4), hairM); beard.position.set(0, -0.01, 0.02); beard.scale.set(1.05, 1.1, 1.05); head.add(beard); }
  if (o.face === 3) { const mus = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 4, 10, Math.PI), hairM); mus.position.set(0, -0.028, 0.108); head.add(mus); }

  // 頭髮
  if (o.hair !== 'none') {
    const thin = o.hair === 'buzz';
    const top = new THREE.Mesh(new THREE.SphereGeometry(thin ? 0.119 : 0.126, 18, 12, 0, Math.PI * 2, 0, Math.PI * (thin ? 0.42 : 0.5)), hairM);
    top.scale.set(0.97, 1.1, 1.04); top.position.set(0, 0.012, -0.008); top.rotation.x = -0.25; head.add(top);
    if (o.hair === 'long') { const back = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.07), hairM); back.position.set(0, -0.12, -0.08); head.add(back); }
    if (o.hair === 'ponytail') { const pt = cap(0.035, 0.18, hairM); pt.position.set(0, -0.06, -0.14); pt.rotation.x = 0.4; head.add(pt); }
    if (o.hair === 'bun') { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), hairM); bun.position.set(0, 0.11, -0.07); head.add(bun); }
  }
  addHeadwear(head, o, topCol);

  const s = female ? 0.96 : 1;
  root.scale.setScalar(s);

  const avatar = {
    group: root, hips, spine, neck, head, arms, legs,
    rod: null,
    attachRod(rod) {
      if (this.rod) this.rod.parent?.remove(this.rod);
      this.rod = rod;
      arms[1].grip.add(rod);
      rod.position.set(0, 0, 0);
      rod.rotation.set(2.05, 0, 0);
    },
    pose: 'idle',
    walk: 0,
    t0: Math.random() * 10,
    update(dt, t) {
      t += this.t0;
      const br = Math.sin(t * 1.6);
      spine.scale.set(1 + br * 0.008, 1 + br * 0.012, 1 + br * 0.01);
      head.rotation.y = Math.sin(t * 0.31) * 0.35;
      head.rotation.x = Math.sin(t * 0.23) * 0.08;
      // 走路
      const w = this.walk;
      legs[0].thigh.rotation.x = Math.sin(t * 8) * 0.5 * w;
      legs[1].thigh.rotation.x = -Math.sin(t * 8) * 0.5 * w;
      legs[0].knee.rotation.x = Math.max(0, -Math.sin(t * 8)) * 0.7 * w;
      legs[1].knee.rotation.x = Math.max(0, Math.sin(t * 8)) * 0.7 * w;
      hips.position.y = 0.92 + Math.abs(Math.sin(t * 8)) * 0.03 * w;
      // 右手持竿
      arms[1].sh.rotation.set(-0.55, 0, 0.12);
      arms[1].el.rotation.set(-0.75, 0, 0);
      // 左手：擦拭釣竿循環
      const cyc = (t % 9) / 9;
      if (this.pose === 'idle' && cyc > 0.7 && w < 0.1) {
        const k = (cyc - 0.7) / 0.3;
        const swipe = Math.sin(k * Math.PI * 4) * 0.25;
        arms[0].sh.rotation.set(-0.9 - swipe * 0.6, 0, -0.45);
        arms[0].el.rotation.set(-0.9 + swipe, 0, 0);
        head.rotation.y = 0.35; head.rotation.x = 0.25;
      } else if (this.pose === 'fight') {
        arms[0].sh.rotation.set(-0.8, 0, -0.35); arms[0].el.rotation.set(-0.9, 0, 0);
        arms[1].sh.rotation.set(-0.9 + Math.sin(t * 20) * 0.05, 0, 0.1);
      } else {
        arms[0].sh.rotation.set(Math.sin(t * 8) * 0.4 * w, 0, -0.08);
        arms[0].el.rotation.set(-0.2, 0, 0);
      }
    },
  };
  return avatar;
}

// 帽子與眼鏡（以頭部中心為原點，頭半徑約 0.115）
export function addHeadwear(head, o, topCol, g = { y: 0.02, z: 0.118, w: 0.042 }) {
  // 帽子
  const hatCol = { straw: 0xd9bf7a, cap: new THREE.Color(topCol).getHex(), beanie: 0xa33b2f, bucket: 0x8a8a5a }[o.hat];
  if (o.hat === 'straw') {
    const m = stdMat({ color: hatCol, roughness: 0.95 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.012, 24), m); brim.position.y = 0.075; head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.11, 18), m); crown.position.y = 0.13; head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.131, 0.131, 0.025, 18), stdMat({ color: 0x5a2a1a })); band.position.y = 0.09; head.add(band);
  } else if (o.hat === 'cap') {
    const m = stdMat({ color: hatCol, roughness: 0.8 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), m); dome.position.y = 0.03; head.add(dome);
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.01, 0.12), m); bill.position.set(0, 0.035, 0.15); bill.rotation.x = 0.12; head.add(bill);
  } else if (o.hat === 'beanie') {
    const m = stdMat({ color: hatCol, roughness: 1 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), m); dome.position.y = 0.02; dome.scale.y = 1.15; head.add(dome);
    const fold = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.022, 6, 18), m); fold.rotation.x = Math.PI / 2; fold.position.y = 0.035; head.add(fold);
  } else if (o.hat === 'bucket') {
    const m = stdMat({ color: hatCol, roughness: 0.95 });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.135, 0.12, 16), m); crown.position.y = 0.1; head.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 20, 1, true), stdMat({ color: hatCol, side: THREE.DoubleSide })); brim.position.y = 0.04; head.add(brim);
  }
  if (o.glasses) {
    const gm = physMat({ color: 0x0a0a0a, roughness: 0.05, metalness: 0.5, clearcoat: 1 });
    for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.026, 14), gm); l.position.set(sx * g.w, g.y, g.z); head.add(l); }
    const br = new THREE.Mesh(new THREE.BoxGeometry(g.w * 2.6, 0.006, 0.006), gm); br.position.set(0, g.y + 0.01, g.z); head.add(br);
    for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.005, g.z), gm); arm.position.set(sx * (g.w + 0.028), g.y + 0.008, g.z / 2); head.add(arm); }
  }

}

// ---------- 對外：有真實人物模型就用模型，否則退回程序化人物 ----------
export function buildAvatar(opt) {
  const o = { body: 'm', build: 1, skin: 1, hair: 'short', hairColor: 0, face: 0, top: 'vest', topColor: 0, hat: 'straw', glasses: false, pants: 0, ...opt };
  if (!avatarAssetsReady()) return buildLegacyAvatar(o);
  const topCol = AVATAR_OPTIONS.topColor[o.topColor] || '#5b6b3a';
  const sleeves = { vest: [1, 0], tee: [1, 0], jacket: [1, 1], hoodie: [1, 1] }[o.top] || [1, 0];
  const H = buildHumanAvatar(o, {
    skinColor: AVATAR_OPTIONS.skin[o.skin] || '#e8b896',
    hairColor: AVATAR_OPTIONS.hairColor[o.hairColor] || '#222',
    shirt: o.top === 'vest' ? '#e8e4da' : topCol,
    vest: o.top === 'vest' ? topCol : null,
    pants: AVATAR_OPTIONS.pants[o.pants] || '#3b4a5c',
    shoe: '#2b211a',
    sleeveU: sleeves[0], sleeveL: sleeves[1],
  });
  const hw = new THREE.Group(); hw.scale.setScalar(1.12); H.headAnchor.add(hw);
  addHeadwear(hw, o, topCol, { y: -0.016, z: 0.088, w: H.female ? 0.03 : 0.032 });
  hw.traverse((c) => { if (c.isMesh) c.castShadow = true; });

  const root = H.root;
  const upR = H.bone('upperarm_r'), loR = H.bone('lowerarm_r'), handR = H.bone('hand_r');
  const upL = H.bone('upperarm_l'), loL = H.bone('lowerarm_l');
  const spine = H.bone('spine_03');
  const rodMount = new THREE.Group(); root.add(rodMount);
  const ax = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), qRoot = new THREE.Quaternion();
  let wIdle = 1, wWalk = 0, wRun = 0;

  const avatar = {
    group: root, rod: null, pose: 'idle', walk: 0, t0: Math.random() * 10, human: true,
    attachRod(rod) {
      if (this.rod) this.rod.parent?.remove(this.rod);
      this.rod = rod; rodMount.add(rod);
      rod.position.set(0, -0.12, 0);
      rod.rotation.set(1.05, 0, 0);
    },
    update(dt, t) {
      t += this.t0;
      // 走路／跑步／站立 動作權重平滑切換
      const w = this.walk;
      const tw = w < 0.05 ? [1, 0, 0] : w < 0.75 ? [0, 1, 0] : [0, 0, 1];
      const k = 1 - Math.exp(-dt * 8);
      wIdle += (tw[0] - wIdle) * k; wWalk += (tw[1] - wWalk) * k; wRun += (tw[2] - wRun) * k;
      H.act.idle?.setEffectiveWeight(wIdle); H.act.walk?.setEffectiveWeight(wWalk); H.act.run?.setEffectiveWeight(wRun);
      if (H.act.walk) H.act.walk.timeScale = 0.8 + w * 0.6;
      H.mixer.update(dt);
      root.updateMatrixWorld(true);
      // 右手拿竿：上臂前抬、前臂彎起（世界空間旋轉，與骨頭軸向無關）
      root.getWorldQuaternion(qRoot);
      ax.set(1, 0, 0).applyQuaternion(qRoot);           // 身體左右軸
      const fight = this.pose === 'fight';
      const shake = fight ? Math.sin(t * 20) * 0.04 : 0;
      rotateBoneWorld(upR, ax, -(fight ? 0.75 : 0.45) * (1 - wRun * 0.5) - shake);
      rotateBoneWorld(loR, ax, -(fight ? 1.0 : 0.95));
      if (fight) { rotateBoneWorld(upL, ax, -0.85); rotateBoneWorld(loL, ax, -1.1); }
      // 釣竿跟著右手
      handR.getWorldPosition(tmp); root.worldToLocal(tmp);
      rodMount.position.copy(tmp);
      rodMount.rotation.set(fight ? 0.25 : 0, 0, 0);
      void spine; void up;
    },
  };
  avatar.update(0, 0);
  return avatar;
}
