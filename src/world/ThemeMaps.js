// 主題地圖：16 夜市釣蝦場（鐵皮棚、水泥蝦池、日光燈、打氣機、塑膠凳、烤蝦攤）、17 夕陽潮間帶（泥灘、潮溝、棧道、海堤、離岸風車、紅樹林、礁石）
import * as THREE from 'three';
import { stdMat } from '../shaders/common.glsl.js';
import { Quality } from '../core/Quality.js';
import { Save } from '../core/SaveManager.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { photoMat } from './CityKit.js';
import { boardwalk } from './Volcano.js';
import { campfireReal } from './Landmarks.js';
import { vendingMachine } from './Extras.js';

const TAU = Math.PI * 2;
const Y = 0.55; // 蝦場地面高度

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const glowMat = (tex) => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });

// ---------- 16 夜市釣蝦場 ----------
const PONDS = [{ x0: -8.5, x1: 8.5, z0: -16.5, z1: -4.5 }, { x0: 12.5, x1: 19.5, z0: -14.5, z1: -6.5 }];

function pondBox(ctx, p) {
  const w = p.x1 - p.x0, d = p.z1 - p.z0, depth = Y + 1.5;
  // 池壁與池底：反面渲染的盒子，從上面看得到內壁（藍綠磁磚）、看不到頂面
  const tile = photoMat('grimy_tiles', w / 2, depth / 2, { color: 0x7ab8b0, side: THREE.BackSide, roughness: 0.6 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, depth, d), tile);
  box.position.set((p.x0 + p.x1) / 2, Y - depth / 2, (p.z0 + p.z1) / 2); box.receiveShadow = true; ctx.root.add(box);
  // 池邊水泥矮緣
  const rimM = photoMat('concrete', 4, 0.2, { color: 0xc8ccd0 });
  const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
  for (const [x, z, lw, ld] of [[cx, p.z1, w + 0.5, 0.25], [cx, p.z0, w + 0.5, 0.25], [p.x0, cz, 0.25, d], [p.x1, cz, 0.25, d]]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.14, ld), rimM); r.position.set(x, Y + 0.07, z); r.receiveShadow = true; r.castShadow = true; ctx.root.add(r);
  }
}

function stool(color) {
  const g = new THREE.Group();
  const m = stdMat({ color, roughness: 0.45 });
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.04, 20), m); seat.position.y = 0.4; g.add(seat);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.38, 4, 1, true), new THREE.MeshStandardMaterial({ color, roughness: 0.5, side: THREE.DoubleSide }));
  leg.position.y = 0.19; leg.rotation.y = Math.PI / 4; g.add(leg);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

// 掛在池邊的短竿＋浮在水面的小浮標
function shrimpRod(ctx, x, z, dir, t0) {
  const g = new THREE.Group();
  const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 5), stdMat({ color: 0x999999, metalness: 0.8, roughness: 0.3 })); holder.position.y = 0.15; g.add(holder);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, 1.6, 5), stdMat({ color: 0x1a1a1a, roughness: 0.4 }));
  rod.geometry.translate(0, 0.8, 0); rod.rotation.x = -1.05; rod.position.y = 0.22; g.add(rod);
  const tip = new THREE.Vector3(0, 0.22 + Math.cos(1.05) * 1.6, -Math.sin(1.05) * 1.6);
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), new THREE.MeshBasicMaterial({ color: (t0 * 7) % 2 > 1 ? 0xff5a2a : 0x7aff5a, toneMapped: false }));
  const by = -Y + 0.03; bob.position.set(0, by, tip.z); g.add(bob);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([tip, new THREE.Vector3(0, by + 0.08, tip.z)]), new THREE.LineBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.5 }));
  g.add(line);
  g.position.set(x, Y, z); g.rotation.y = dir; ctx.root.add(g);
  ctx.animate((t) => { bob.position.y = by + Math.sin(t * 2.1 + t0) * 0.006 + (Math.sin(t * 0.37 + t0 * 3) > 0.97 ? -0.03 : 0); });
}

function ceilingFan(ctx, x, z, y) {
  const g = new THREE.Group();
  const m = stdMat({ color: 0xd8d8d0, roughness: 0.5 });
  const rodM = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), m); rodM.position.y = 0.25; g.add(rodM);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.12, 14), m); g.add(hub);
  const blades = new THREE.Group(); g.add(blades);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.01, 0.14), m); b.position.x = 0.45; const p = new THREE.Group(); p.rotation.y = (i / 3) * TAU; p.add(b); blades.add(p); }
  g.position.set(x, y - 0.5, z); ctx.root.add(g);
  ctx.animate((t, dt) => { blades.rotation.y += dt * 7; });
}

// 打氣機：池邊的氣管伸進水裡，水面一直冒泡、起白沫
function aerators(ctx, pts) {
  const per = Quality.level === 'low' ? 10 : 22;
  const geo = new THREE.SphereGeometry(0.025, 6, 4);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xe8fff8, roughness: 0.1, transparent: true, opacity: 0.75 }), pts.length * per);
  const seeds = [];
  const hose = stdMat({ color: 0x2a2a2a, roughness: 0.6 });
  const foamM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
  pts.forEach(([x, z], k) => {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, Y + 0.6, 5), hose); h.position.set(x, (Y - 0.6) / 2, z); ctx.root.add(h);
    const foam = new THREE.Mesh(new THREE.CircleGeometry(0.35, 18), foamM); foam.rotation.x = -Math.PI / 2; foam.position.set(x, 0.02, z); ctx.root.add(foam);
    ctx.animate((t) => { foam.scale.setScalar(0.85 + Math.sin(t * 9 + k) * 0.15); });
    for (let i = 0; i < per; i++) seeds.push({ x, z, ph: Math.random(), sp: 0.7 + Math.random() * 0.6, a: Math.random() * TAU, r: Math.random() * 0.18 });
  });
  const o = new THREE.Object3D();
  ctx.root.add(im);
  ctx.animate((t) => {
    seeds.forEach((s, i) => {
      const f = (t * s.sp + s.ph) % 1;
      o.position.set(s.x + Math.cos(s.a + f * 3) * s.r * (0.3 + f), -0.55 + f * 0.6, s.z + Math.sin(s.a + f * 3) * s.r * (0.3 + f));
      o.scale.setScalar(0.5 + f);
      o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
  });
}

function scoreBoardTex() {
  // 今日蝦王榜：前幾名是常客，最後一行放玩家自己釣過最重的蝦
  const d = Save.data;
  const ids = ['prawn_f', 'whiteleg', 'prawn_m', 'redclaw', 'bluepaw', 'goldprawn', 'prawnking'];
  const best = Math.max(0, ...ids.map((id) => d?.dex?.[id]?.maxWeight || 0));
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#050805'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff3a2a'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText('今日蝦王榜', w / 2, 56);
    g.font = 'bold 34px monospace'; g.textAlign = 'left';
    const rows = [['1 阿明', '0.335'], ['2 小胖', '0.298'], ['3 阿珠', '0.271'], ['  你', best ? best.toFixed(3) : '-.---']];
    rows.forEach(([n, v], i) => { g.fillStyle = i === 3 ? '#5aff7a' : '#ffd03a'; g.fillText(n, 40, 120 + i * 52); g.textAlign = 'right'; g.fillText(v + ' kg', w - 40, 120 + i * 52); g.textAlign = 'left'; });
  });
}

export function buildShrimpPond(ctx) {
  // 補光：棚內日光燈、公蝦池、烤爐、入口（手機也至少有前三盞）
  [[0, 4.2, -8, 0xeaf6ff, 16, 16], [16, 4.2, -10, 0xeaf6ff, 12, 12], [14, 2.4, 1.8, 0xffa860, 8, 9], [0, 4.2, -15, 0xeaf6ff, 12, 14], [-11, 3.5, 2, 0xd8e8ff, 8, 10]]
    .forEach(([x, y, z, c, i, r]) => ctx.addLight(new THREE.Vector3(x, y, z), c, i, r));
  ctx.scene.add(new THREE.HemisphereLight(0x8aa0c0, 0x2a2a28, 0.35));
  PONDS.forEach((p) => pondBox(ctx, p));

  // 鐵皮棚：鋼柱、桁架、浪板屋頂、後牆
  const steel = stdMat({ color: 0x5a6670, metalness: 0.7, roughness: 0.45 });
  const roofY = 5.2;
  for (let x = -14; x <= 24; x += 6.33) for (const z of [-22, -9, 4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, roofY - Y, 0.18), steel); post.position.set(x, (roofY + Y) / 2, z); post.castShadow = true; ctx.root.add(post);
    if (!(x > -9 && x < 9 && z === -9) && !(x > 12 && x < 20 && z === -9)) ctx.addCollider(x, z, 0.25);
    else post.visible = false;
  }
  for (const z of [-22, -9, 4]) { const b = new THREE.Mesh(new THREE.BoxGeometry(38.6, 0.25, 0.15), steel); b.position.set(5, roofY - 0.15, z); ctx.root.add(b); }
  for (let x = -14; x <= 24; x += 3.16) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 26.4), steel); b.position.set(x, roofY - 0.1, -9); ctx.root.add(b); }
  const roofM = photoMat('corrugated_metal', 10, 7, { color: 0x9aa4ac, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.5 });
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(39, 27), roofM); roof.rotation.x = Math.PI / 2; roof.position.set(5, roofY, -9); roof.receiveShadow = true; ctx.root.add(roof);
  const wallM = photoMat('corrugated_metal', 10, 1.5, { color: 0x6a8a9a, metalness: 0.4, roughness: 0.55 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(39, roofY - Y), wallM); wall.position.set(5, (roofY + Y) / 2, -22.1); ctx.root.add(wall);
  for (let x = -13; x <= 23; x += 1.5) ctx.addCollider(x, -21.7, 0.4);

  // 日光燈管（一排一排掛在桁架下）
  const tubeM = new THREE.MeshBasicMaterial({ color: 0xf4fbff, toneMapped: false });
  const fixM = stdMat({ color: 0xdddddd, roughness: 0.4 });
  for (const [x0, x1, z0, z1] of [[-7, 7, -16, -5], [13, 19, -13, -8], [-12, 22, 0, 2]]) {
    for (let x = x0; x <= x1; x += 3.5) for (let z = z0; z <= z1; z += 3.6) {
      const fix = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.14), fixM); fix.position.set(x, roofY - 0.55, z); ctx.root.add(fix);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 6), tubeM); t.rotation.z = Math.PI / 2; t.position.set(x, roofY - 0.6, z); ctx.root.add(t);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.5, 3), fixM); wire.position.set(x, roofY - 0.3, z); ctx.root.add(wire);
    }
  }
  ceilingFan(ctx, -4, -10, roofY); ceilingFan(ctx, 4, -10, roofY); ceilingFan(ctx, 16, -10.5, roofY); ceilingFan(ctx, 5, 1, roofY);

  // 打氣機
  aerators(ctx, [[-8, -5], [8, -5], [-8, -16], [8, -16], [0, -16.1], [13, -7], [19, -14]]);

  // 塑膠凳＋池邊的竿：大池三面、公蝦池正面
  const cols = [0x2a6ad8, 0x2a6ad8, 0xd83a2a, 0x2aa05a];
  let k = 0;
  const seat = (x, z, rot, rodDir) => {
    const s = stool(cols[k % cols.length]); s.position.set(x, Y, z); s.rotation.y = rot; ctx.root.add(s); ctx.addCollider(x, z, 0.2);
    if (k % 3 !== 1) shrimpRod(ctx, x + Math.sin(rodDir) * -0.55, z + Math.cos(rodDir) * -0.55, rodDir, k);
    k++;
  };
  for (let x = -6.5; x <= 6.5; x += 2.6) if (Math.abs(x) > 1.4) seat(x, -3.7, 0, 0);
  for (let z = -6.5; z >= -15; z -= 2.4) { seat(-9.4, z, 0, -Math.PI / 2); seat(9.4, z, 0, Math.PI / 2); }
  for (let x = 13.5; x <= 18.5; x += 2.4) seat(x, -5.7, 0, 0);
  // 撈網、水桶
  const bucketM = stdMat({ color: 0xe8a020, roughness: 0.5 });
  for (const [x, z] of [[-7.6, -3.4], [10.2, -4.6], [17.2, -5.2], [-9.6, -10]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.3, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8a020, roughness: 0.5, side: THREE.DoubleSide })); b.position.set(x, Y + 0.15, z); ctx.root.add(b);
    const bot = new THREE.Mesh(new THREE.CircleGeometry(0.13, 14), bucketM); bot.rotation.x = -Math.PI / 2; bot.position.set(x, Y + 0.01, z); ctx.root.add(bot);
  }
  const netM = new THREE.MeshStandardMaterial({ color: 0x2a8a5a, roughness: 0.8, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  for (const [x, z, r] of [[9.6, -3.6, 0.5], [-9.7, -4.2, -0.6]]) {
    const g = new THREE.Group();
    const hd = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 5, 18), stdMat({ color: 0xaaaaaa, metalness: 0.8 })); g.add(hd);
    const bag = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.3, 14, 1, true), netM); bag.rotation.x = Math.PI / 2; bag.position.z = -0.15; g.add(bag);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.4, 5), stdMat({ color: 0x888888, metalness: 0.7 })); pole.position.y = -0.85; g.add(pole);
    g.position.set(x, Y + 1.4, z); g.rotation.set(0.25, r, 0); ctx.root.add(g);
  }

  // 招牌燈箱（後牆上，隔著池子看得到）、價目表、今日蝦王榜
  const sign = canvasTex(1024, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e8281a'); gr.addColorStop(1, '#a81208'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffe85a'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = '#ffe85a'; g.font = 'bold 150px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('鮮釣泰國蝦', w / 2, h / 2 + 6);
  });
  const sb = new THREE.Mesh(new THREE.BoxGeometry(8, 2, 0.25), [stdMat({ color: 0x888888 }), stdMat({ color: 0x888888 }), stdMat({ color: 0x888888 }), stdMat({ color: 0x888888 }), glowMat(sign), stdMat({ color: 0x888888 })]);
  sb.position.set(0, 3.6, -21.9); ctx.root.add(sb);
  const price = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f4f0e0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1a1a1a'; g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.fillText('釣蝦價目', w / 2, 80);
    g.font = '40px sans-serif'; g.textAlign = 'left';
    [['一小時', '350'], ['兩小時', '650'], ['三小時', '900'], ['烤蝦代工', '免費'], ['雞肝蝦餌', '60']].forEach(([a, b], i) => { g.fillStyle = '#1a1a1a'; g.fillText(a, 50, 170 + i * 66); g.fillStyle = '#c81a10'; g.textAlign = 'right'; g.fillText(b, w - 50, 170 + i * 66); g.textAlign = 'left'; });
  });
  const pb = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ map: price, roughness: 0.8, emissive: 0xffffff, emissiveMap: price, emissiveIntensity: 0.25 }));
  pb.position.set(-7.5, 3.2, -22.0); ctx.root.add(pb);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), glowMat(scoreBoardTex()));
  led.position.set(8.2, 3.2, -22.0); ctx.root.add(led);
  // 紅燈籠串（很多蝦場會掛）
  const lanternM = new THREE.MeshBasicMaterial({ color: 0xff3a1a, toneMapped: false });
  for (let x = -13; x <= 23; x += 2) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), lanternM); l.scale.y = 1.25; l.position.set(x, roofY - 0.45 - Math.sin(((x + 13) / 36) * Math.PI * 6) ** 2 * 0.2, 4); ctx.root.add(l); }

  // 烤蝦攤：不鏽鋼台、炭烤爐、串好的鹽烤泰國蝦
  const gx = 14, gz = 1.6;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 1), stdMat({ color: 0xb8b8b8, metalness: 0.85, roughness: 0.3 })); counter.position.set(gx, Y + 0.45, gz); ctx.root.add(counter); ctx.addCollider(gx - 0.8, gz, 0.6); ctx.addCollider(gx + 0.8, gz, 0.6);
  const coal = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.6), new THREE.MeshStandardMaterial({ color: 0x3a1a0a, emissive: 0xff4a10, emissiveIntensity: 1.6 })); coal.position.set(gx - 0.5, Y + 0.93, gz); ctx.root.add(coal);
  const grillM = stdMat({ color: 0x444444, metalness: 0.9, roughness: 0.4 });
  for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.6, 4), grillM); b.rotation.x = Math.PI / 2; b.position.set(gx - 1.15 + i * 0.19, Y + 1.0, gz); ctx.root.add(b); }
  const prawnM = stdMat({ color: 0xff6a2a, roughness: 0.45 });
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.028, 6, 10, Math.PI * 1.3), prawnM); p.rotation.set(Math.PI / 2, 0, i); p.position.set(gx - 1.05 + i * 0.22, Y + 1.04, gz + (i % 2 ? 0.1 : -0.1)); ctx.root.add(p);
  }
  const salt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 12), stdMat({ color: 0xf4f4f0, roughness: 0.3 })); salt.position.set(gx + 1, Y + 1.0, gz); ctx.root.add(salt);
  campfireReal(ctx, { x: gx - 0.5, z: gz, y: Y + 0.95, bare: true, power: 0.25, range: 5 });
  ctx.addInteract({ fun: 'grill', x: gx, z: gz + 1.1, r: 1.6, label: '在烤蝦攤烤蝦（營火烤魚）', use: (game) => game.openCooking() });

  // 飲料機＋老闆的餌料櫃
  vendingMachine(ctx, { x: -12.2, z: 1.5, y: Y, rot: Math.PI / 2, color: 0xd8302a });
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.7), stdMat({ color: 0xe8e8e8, roughness: 0.4 })); cab.position.set(-11.8, Y + 0.5, -1.2); ctx.root.add(cab); ctx.addCollider(-11.8, -1.2, 0.8);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), new THREE.MeshStandardMaterial({ color: 0x9ad8ff, emissive: 0x6ab0d8, emissiveIntensity: 0.6, transparent: true, opacity: 0.6 })); glass.position.set(-11.45, Y + 0.75, -1.2); glass.rotation.y = Math.PI / 2; ctx.root.add(glass);
  ctx.addInteract({ fun: 'liver', x: -10.6, z: -1.2, r: 1.5, label: '跟老闆買雞肝蝦餌（🪙60／20 份）', use: (game) => {
    const d = Save.data;
    if (d.coins < 60) { game.toast('金幣不夠喔，先去釣幾隻蝦吧', 'warn'); return; }
    Save.addCoins(-60); d.baits.bait_liver = (d.baits.bait_liver || 0) + 20; d.gear.bait = 'bait_liver'; Save.save(); AudioEngine.coin();
    game.toast('老闆幫你掛好雞肝了（+20 份，已換上）。泰國蝦最愛這味！', 'ok'); game.hud?.update?.();
  } });

  // 棚外：檳榔樹、路燈、停好的機車、夜裡的田
  const moto = (x, z, rot, c) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 1.3), stdMat({ color: c, roughness: 0.35, metalness: 0.3 })); body.position.y = 0.55; g.add(body);
    const seatM = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.6), stdMat({ color: 0x1a1a1a })); seatM.position.set(0, 0.82, -0.15); g.add(seatM);
    for (const zz of [-0.5, 0.5]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 6, 14), stdMat({ color: 0x111111 })); w.rotation.y = Math.PI / 2; w.position.set(0, 0.25, zz); g.add(w); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.05), stdMat({ color: 0x333333 })); bar.position.set(0, 1.0, 0.55); g.add(bar);
    g.position.set(x, ctx.heightAt(x, z), z); g.rotation.y = rot; g.traverse((o) => (o.castShadow = true)); ctx.root.add(g); ctx.addCollider(x, z, 0.6);
  };
  moto(-16, 6, 0.1, 0xe8e8e8); moto(-17.2, 6.2, 0.05, 0x2a5ab0); moto(-18.4, 6.1, 0.15, 0xc82a2a);
  return { ponds: PONDS };
}

// ---------- 17 夕陽潮間帶 ----------
function windTurbine(ctx, x, z, s, spin) {
  const g = new THREE.Group();
  const white = stdMat({ color: 0xf0f0f0, roughness: 0.5 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 60, 12), white); tower.position.y = 30; g.add(tower);
  const nac = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 6), white); nac.position.set(0, 61, 0.5); g.add(nac);
  const rotor = new THREE.Group(); rotor.position.set(0, 61, 3.6); g.add(rotor);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 8), white); rotor.add(hub);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(2, 30, 0.4), white); b.geometry.translate(0, 16, 0); b.scale.x = 0.7;
    const p = new THREE.Group(); p.rotation.z = (i / 3) * TAU; p.add(b); rotor.add(p);
  }
  const blink = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false })); blink.position.set(0, 62.5, 0); g.add(blink);
  g.position.set(x, ctx.heightAt(x, z) < -2 ? -2 : ctx.heightAt(x, z), z); g.scale.setScalar(s); g.rotation.y = Math.PI; ctx.root.add(g);
  ctx.animate((t, dt) => { rotor.rotation.z += dt * spin; blink.visible = Math.sin(t * 2.5 + x) > 0.6; });
}

export function buildTidalFlat(ctx, { trees, rocks, grass }) {
  ctx.world.wetRough = 0.2;
  // 海堤：長長的水泥堤防＋堤上步道
  const sea = photoMat('concrete', 60, 1, { color: 0xa8a49a });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(220, 2.6, 2.2), sea); wall.position.set(0, ctx.heightAt(0, 17) + 0.6, 17.5); wall.castShadow = true; wall.receiveShadow = true; ctx.root.add(wall);
  for (let x = -100; x <= 100; x += 1.6) ctx.addCollider(x, 17, 0.9);
  // 木棧道從海堤邊伸進泥灘
  boardwalk(ctx, [[-7, 14], [-7, 2], [-11, -10], [-11, -15]], { w: 1.6, lift: 0.45 });
  // 離岸風車排在夕陽前方的海上（剪影），海堤後面也有幾座
  [[-160, -170, 1, 0.5], [-95, -190, 0.95, 0.45], [-30, -200, 1, 0.55], [40, -195, 1, 0.5], [110, -185, 0.95, 0.42], [175, -170, 1, 0.48], [-60, 90, 0.8, 0.5], [60, 95, 0.8, 0.46]]
    .forEach(([x, z, s, sp]) => windTurbine(ctx, x, z, s, sp));
  // 紅樹林（左側）、牡蠣礁石區（右側）、海堤下的草
  trees(ctx, 'mangrove', 40, { x: -38, z: -4, w: 24, d: 30 }, (x, z, h) => h > -0.2 && h < 0.8, 0.6, 1.1);
  rocks(ctx, 40, { x: 26, z: -6, w: 18, d: 18 }, (x, z, h) => h > -0.6 && h < 0.6, 0x5a5448, 0.3, 1.3);
  grass(ctx, 200, { x: 0, z: 15, w: 120, d: 6 }, (x, z, h) => h > 0.5, 0x6a7a3a, 0.7);
  // 泥灘上的小東西：竹蟹籠、水桶、插在泥裡的竹竿
  const bamboo = stdMat({ color: 0xb89a5a, roughness: 0.7 });
  for (const [x, z] of [[4, -18], [-3, -20], [12, -21], [-16, -19]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.2, 6), bamboo); pole.position.set(x, ctx.heightAt(x, z) + 0.9, z); pole.rotation.z = (Math.random() - 0.5) * 0.15; ctx.root.add(pole);
  }
  const trap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.5, 12, 3, true), new THREE.MeshStandardMaterial({ color: 0xa88a4a, roughness: 0.8, wireframe: true }));
  trap.position.set(6, ctx.heightAt(6, -16) + 0.2, -16); trap.rotation.z = Math.PI / 2; ctx.root.add(trap);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.38, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a7ad8, roughness: 0.5, side: THREE.DoubleSide }));
  bucket.position.set(2.2, ctx.heightAt(2.2, 3) + 0.19, 3); ctx.root.add(bucket);
}
