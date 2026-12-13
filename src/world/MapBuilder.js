// 依 MapRegistry 程序化生成各場景的地形裝飾、建築、載具、植被與特效
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stdMat, physMat, WS } from '../shaders/common.glsl.js';
import { Quality } from '../core/Quality.js';
import {
  pineGeo, palmGeo, broadleafGeo, mangroveGeo, grassGeo, reedGeo, bambooGeo, deadTreeGeo, rockGeo, coralGeo,
  scatter, placeOnTerrain, foliageMaterial, grassMaterial, dock, cabin, lantern, tent, campfire, neonSign, streetLight,
  container, building, bus, crystal, cascade, lavaMaterial, woodMat, colorize, merge, displace, graffitiTex, roadTex, iceTex, fabricTex, M,
} from './Props.js';
import { createParticles, createLightShaft } from './Effects.js';
import { placeTrees, isTreeKind } from './RealTrees.js';
import { placeNature, natureReady } from './Nature.js';
import { tentA, campfireReal, logSeat, questBoard, fallenLog, rowboat } from './Landmarks.js';
import { addDeer, addHeron, addDucks, addBirds, addDragonflies } from './Wildlife.js';
import { placePalms } from './RealPalm.js';

const TAU = Math.PI * 2;
const F = () => Quality.foliage;
let _rockMat = null;
const rockMat = () => (_rockMat ||= stdMat({ vertexColors: true, roughness: 0.9 }, Quality.level === 'low' ? {} : { surface: { flat: 'cliff', steep: 'rock', scale: 0.6, photo: 0.5 } }));

function rocks(ctx, n, area, cond, color = 0x77736c, minS = 0.4, maxS = 1.6) {
  const pts = placeOnTerrain(ctx, n, area, cond, minS, maxS);
  pts.forEach((p) => (p.y += 0.15));
  scatter(ctx, rockGeo(color, Quality.level === 'high' ? 3 : Quality.level === 'medium' ? 2 : 1, ctx.rnd() * 9), rockMat(), pts, { receive: true });
  pts.forEach((p) => { if (p.s > 0.9) ctx.addCollider(p.x, p.z, p.s * 0.9); });
  return pts;
}
// geo 可以是幾何，或寫實樹種名稱（'pine'、'oak'…）；遠景樹 (collide=false) 在非高畫質用便宜的舊樹
const OLD_TREE = { pine: () => pineGeo(), pineDark: () => pineGeo(false, 0x233d24), pineSnow: () => pineGeo(true, 0x24402e), oak: () => broadleafGeo(0x3a6a2c), ash: () => broadleafGeo(0x3a6a2c), aspen: () => broadleafGeo(0x5a7a2c), mangrove: () => broadleafGeo(0x34502a), karstTree: () => broadleafGeo(0x3a6a2c), blossom: () => broadleafGeo(0xc89ad8), dryBush: () => broadleafGeo(0x8a8a5a, 0x5a4130, 0.6), bush: () => broadleafGeo(0x4a6a3a, 0x5a4130, 0.6) };
// 找淺水處放蒼鷺
function heronNear(ctx, x0, z0, span = 30) {
  for (let k = 0; k < 120; k++) { const hx = x0 + (ctx.rnd() - 0.5) * span, hz = z0 + (ctx.rnd() - 0.5) * span; const d = ctx.waterLevel - ctx.heightAt(hx, hz); if (d > 0.1 && d < 0.4) { addHeron(ctx, { x: hx, z: hz }); return; } }
}
function palms(ctx, n, area, cond, minS = 0.85, maxS = 1.2) {
  const pts = placeOnTerrain(ctx, n, area, cond, minS, maxS);
  placePalms(ctx, pts, scatter);
  return pts;
}
function trees(ctx, geo, n, area, cond, minS, maxS, mat = foliageMaterial(), collide = true) {
  const pts = placeOnTerrain(ctx, n * F(), area, cond, minS, maxS);
  if (isTreeKind(geo)) {
    const cheap = Quality.level === 'low' || (!collide && Quality.level !== 'high');
    if (cheap) scatter(ctx, (OLD_TREE[geo] || OLD_TREE.pine)(), foliageMaterial(), pts);
    else placeTrees(ctx, geo, pts, scatter, { shadow: collide });
  } else scatter(ctx, geo, mat, pts);
  if (collide) pts.forEach((p) => ctx.addCollider(p.x, p.z, 0.4 * p.s));
  return pts;
}
// 掃描植物／青苔岩石（模型未載入時不放）
function plants(ctx, kind, n, area, cond, minS, maxS, opts = {}) {
  const pts = placeOnTerrain(ctx, n * (kind === 'mossRock' ? 1 : F()), area, cond, minS, maxS);
  if (opts.minY != null) pts.forEach((p) => (p.y = Math.max(p.y, opts.minY)));
  if (kind === 'mossRock') pts.forEach((p) => (p.y -= 0.25 * p.s));
  if (!placeNature(ctx, kind, pts, scatter, opts)) return [];
  if (opts.collide) pts.forEach((p) => { if (p.s > 0.8) ctx.addCollider(p.x, p.z, p.s * 0.7); });
  return pts;
}
function grass(ctx, n, area, cond, color, h = 0.6) {
  if (natureReady() && Quality.level !== 'low') {
    const pts = placeOnTerrain(ctx, n * 3 * F(), area, cond, h * 0.7, h * 1.5);
    const tint = new THREE.Color(color).multiplyScalar(1.15).getHex();
    placeNature(ctx, 'grass', pts, scatter, { tint });
    return;
  }
  const pts = placeOnTerrain(ctx, n * F(), area, cond, 0.6, 1.4);
  scatter(ctx, grassGeo(color, h), grassMaterial(), pts, { shadow: false });
}

// 依太陽方向擺放丁達爾光束
function godRays(ctx, list, { color = 0xffe2b0, base = 0.22, height = 34, rTop = 0.8, rBot = 4 } = {}) {
  const shafts = list.map(([x, z]) => {
    const s = createLightShaft({ radiusTop: rTop, radiusBottom: rBot, height, color, intensity: base });
    s.position.set(x, ctx.heightAt(x, z) + height * 0.85, z);
    ctx.root.add(s);
    return s;
  });
  ctx.onLighting((st) => {
    const d = st.sunDir.clone();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.y > 0.05 ? d : new THREE.Vector3(0, 1, 0));
    const k = THREE.MathUtils.smoothstep(st.sunDir.y, 0.02, 0.15) * (1 - THREE.MathUtils.smoothstep(st.sunDir.y, 0.55, 0.85));
    const fogBoost = ctx.world.weather === 'fog' ? 1.6 : ctx.world.weather === 'rain' ? 0.4 : 1;
    shafts.forEach((s) => { s.quaternion.copy(q); s.material.uniforms.uInt.value = base * k * fogBoost; s.material.uniforms.uColor.value.copy(st.lightColor); });
  });
  return shafts;
}

// 魚群（CPU 繞圈游動的 InstancedMesh）
function fishSchool(ctx, { x, z, y = -1.2, r = 6, n = 30, color = 0xffd040, size = 0.25 }) {
  const g = new THREE.SphereGeometry(0.5, 8, 6); g.scale(1, 0.4, 0.25);
  const tail = new THREE.ConeGeometry(0.2, 0.3, 4); tail.rotateZ(Math.PI / 2); tail.translate(-0.55, 0, 0); tail.scale(1, 1, 0.3);
  const geo = mergeGeometries([g.toNonIndexed(), tail.toNonIndexed()]);
  geo.computeVertexNormals();
  const mat = stdMat({ color, roughness: 0.3, metalness: 0.4, emissive: color, emissiveIntensity: 0.15 });
  const count = Math.max(8, Math.round(n * Quality.particles));
  const im = new THREE.InstancedMesh(geo, mat, count);
  const seeds = Array.from({ length: count }, () => ({ a: ctx.rnd() * TAU, rr: r * (0.4 + ctx.rnd() * 0.6), yy: y + (ctx.rnd() - 0.5) * 0.8, sp: 0.3 + ctx.rnd() * 0.3 }));
  const o = new THREE.Object3D();
  ctx.root.add(im);
  ctx.animate((t) => {
    seeds.forEach((s, i) => {
      const a = s.a + t * s.sp;
      o.position.set(x + Math.cos(a) * s.rr, s.yy + Math.sin(t * 2 + i) * 0.1, z + Math.sin(a) * s.rr);
      o.rotation.set(0, -a - Math.PI / 2 + Math.sin(t * 8 + i) * 0.2, 0);
      o.scale.setScalar(size * (0.8 + (i % 5) * 0.08));
      o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
  });
}

function snowField(ctx) {
  const s = createParticles({ count: 1500, area: [60, 30, 60], center: [0, 8, 0], color: 0xffffff, size: 0.09, mode: 1, speed: 1, additive: false, opacity: 0.9, follow: true, soft: 0.6 });
  s.visible = false;
  ctx.scene.add(s);
  ctx.world.snow = s;
}

// ---------- 載具 ----------
function registerVehicle(ctx, group, o) {
  ctx.root.add(group);
  ctx.vehicle = { group, x: 0, z: 0, ...o };
  (o.rects || []).forEach((r) => ctx.addPlatform({ ...r, parent: group, anchor: 'center' }));
}

function boatHull(len, beam, depth, color, bowTaper = 0.35) {
  const g = new THREE.BoxGeometry(beam, depth, len, 6, 2, 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = (-z / (len / 2));
    let k = 1;
    if (t > 1 - bowTaper * 2) k = Math.max(0.02, 1 - Math.pow((t - (1 - bowTaper * 2)) / (bowTaper * 2), 1.6));
    const bottom = (0.5 - y / depth);
    const kb = 1 - bottom * 0.35;
    p.setX(i, x * k * kb);
    if (t > 0.6 && y > 0) p.setY(i, y + (t - 0.6) * depth * 0.4);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, stdMat({ color, roughness: 0.55, metalness: 0.1 }));
}

function rail(group, pts, y, mat) {
  const geos = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const c = new THREE.CylinderGeometry(0.03, 0.03, len, 6);
    c.rotateX(Math.PI / 2); c.rotateY(Math.atan2(bx - ax, bz - az)); c.translate((ax + bx) / 2, y, (az + bz) / 2);
    geos.push(c.toNonIndexed());
    const post = new THREE.CylinderGeometry(0.025, 0.025, 0.9, 5); post.translate(ax, y - 0.45, az); geos.push(post.toNonIndexed());
  }
  const last = pts[pts.length - 1];
  const post = new THREE.CylinderGeometry(0.025, 0.025, 0.9, 5); post.translate(last[0], y - 0.45, last[1]); geos.push(post.toNonIndexed());
  const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
  mesh.castShadow = true;
  group.add(mesh);
}

function trawler(ctx) {
  const g = new THREE.Group();
  const hull = boatHull(15, 5, 3, 0x7a2a22); hull.position.y = -0.3; hull.castShadow = true; g.add(hull);
  const stripe = boatHull(15.1, 5.05, 0.4, 0xe8e0d0); stripe.position.y = 1.0; g.add(stripe);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 12.5), woodMat('#6a5a48')); deck.position.set(0, 1.2, -0.8); deck.receiveShadow = true; g.add(deck);
  const cabinM = stdMat({ color: 0xe0ddd5, roughness: 0.6 });
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 3.2), cabinM); cab.position.set(0, 2.4, 4.4); cab.castShadow = true; g.add(cab);
  const win = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.7, 2.6), stdMat({ color: 0x223, emissive: 0xffc070, emissiveIntensity: 1.2 })); win.position.set(0, 3.0, 4.4); g.add(win);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4, 0.15, 3.6), stdMat({ color: 0x8a2a22 })); roof.position.set(0, 3.7, 4.4); g.add(roof);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 8, 8), stdMat({ color: 0x555, metalness: 0.7, roughness: 0.4 })); mast.position.set(0, 5, 1.5); mast.castShadow = true; g.add(mast);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6, 6), mast.material); boom.rotation.x = 1.1; boom.position.set(0, 6, -0.8); g.add(boom);
  for (let i = 0; i < 4; i++) { const net = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.12, 6, 12), stdMat({ color: 0x3a6a4a, roughness: 1 })); net.rotation.x = Math.PI / 2; net.position.set(1.2 - (i % 2) * 2.4, 1.35, -4 - (i > 1 ? 1.5 : 0)); g.add(net); }
  rail(g, [[-2.2, 2.6], [-2.2, -5.5], [0, -7.4], [2.2, -5.5], [2.2, 2.6]], 2.2, stdMat({ color: 0xcfcfcf, metalness: 0.6, roughness: 0.35 }));
  // 探照燈
  const spot = new THREE.SpotLight(0xfff2d8, 120, 90, 0.22, 0.5, 1.2);
  spot.position.set(0, 4, 3.0); g.add(spot); g.add(spot.target);
  const beam = createLightShaft({ radiusTop: 0.15, radiusBottom: 7, height: 60, color: 0xfff2d8, intensity: 0.16, noise: true });
  beam.position.copy(spot.position); g.add(beam);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.5, 10), stdMat({ color: 0x222, emissive: 0xffffff, emissiveIntensity: 4 })); lamp.position.copy(spot.position); g.add(lamp);
  ctx.animate((t) => {
    const a = Math.sin(t * 0.35) * 1.1;
    const dir = new THREE.Vector3(Math.sin(a), -0.28, -Math.cos(a)).normalize();
    spot.target.position.copy(spot.position).addScaledVector(dir, 40);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  });
  lantern(ctx, { x: 1.9, y: 2.8, z: 2.9, color: 0xff4a3a, parent: g, intensity: 2, range: 4 });
  lantern(ctx, { x: -1.9, y: 2.8, z: 2.9, color: 0x3aff6a, parent: g, intensity: 2, range: 4 });
  registerVehicle(ctx, g, { length: 15, beam: 5, draft: -0.1, pitchK: 0.9, rollK: 0.8, rects: [{ x: 0, z: -1.8, y: 1.27, w: 3.8, d: 9.5 }] });
}

function canoe(ctx) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const L = 2.4, B = 0.55;
  shape.moveTo(0, -L); shape.quadraticCurveTo(B * 1.4, 0, 0, L); shape.quadraticCurveTo(-B * 1.4, 0, 0, -L);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: false, curveSegments: 16 });
  geo.rotateX(Math.PI / 2); geo.translate(0, 0.25, 0);
  const hull = new THREE.Mesh(geo, woodMat('#6a4a2e')); hull.castShadow = true; g.add(hull);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 3.6), woodMat('#8a6a48')); floor.position.y = 0.02; g.add(floor);
  for (const z of [-1.1, 1.1]) { const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.25), woodMat('#8a6a48')); seat.position.set(0, 0.18, z); g.add(seat); }
  const paddle = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 5), woodMat('#9a7a58')); paddle.add(shaft);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.45, 0.02), woodMat('#9a7a58')); blade.position.y = -0.9; paddle.add(blade);
  paddle.rotation.set(0.2, 0, 1.3); paddle.position.set(0.25, 0.25, 0.6); g.add(paddle);
  lantern(ctx, { x: 0, y: 0.45, z: -2.6, parent: g, color: 0xffb060, intensity: 2, range: 6, scale: 0.6 });
  registerVehicle(ctx, g, { length: 4.8, beam: 1.1, draft: -0.12, pitchK: 0.4, rollK: 0.3, drift: true, rects: [{ x: 0, z: 0, y: 0.06, w: 0.6, d: 3.4 }] });
}

function raft(ctx) {
  const g = new THREE.Group();
  const geos = [];
  for (let i = 0; i < 9; i++) { const c = new THREE.CylinderGeometry(0.13, 0.13, 6.4, 8); c.rotateX(Math.PI / 2); c.translate(-1.05 + i * 0.265, 0, 0); const p = c.attributes.position; for (let k = 0; k < p.count; k++) { const z = p.getZ(k); if (z < -2.6) p.setY(k, p.getY(k) + (-(z + 2.6)) * 0.35); } geos.push(c); }
  const bam = new THREE.Mesh(mergeGeometries(geos), stdMat({ color: 0x9aa050, roughness: 0.6 })); bam.castShadow = true; bam.receiveShadow = true; g.add(bam);
  for (const z of [-2, 0, 2]) { const tie = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.06, 0.1), stdMat({ color: 0x5a4a30 })); tie.position.set(0, 0.13, z); g.add(tie); }
  // 竹篷
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.6, 16, 1, true, 0, Math.PI), stdMat({ color: 0x8a7040, roughness: 1, side: THREE.DoubleSide }));
  canopy.rotation.x = Math.PI / 2; canopy.rotation.y = Math.PI / 2; canopy.rotation.z = Math.PI / 2; canopy.position.set(0, 0.6, 2.0); canopy.castShadow = true; g.add(canopy);
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8), woodMat('#6a5030')); stool.position.set(0.6, 0.3, 0.2); g.add(stool);
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.35, 10, 1, true), stdMat({ color: 0xa08050, side: THREE.DoubleSide })); basket.position.set(-0.7, 0.32, 0.6); g.add(basket);
  lantern(ctx, { x: 0.8, y: 1.3, z: -2.6, parent: g, color: 0xff6a3a, intensity: 3, range: 6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 5), woodMat('#5a4030')); pole.position.set(0.8, 0.7, -2.6); g.add(pole);
  registerVehicle(ctx, g, { length: 6.4, beam: 2.4, draft: -0.04, pitchK: 0.5, rollK: 0.4, drift: true, rects: [{ x: 0, z: -0.6, y: 0.14, w: 2.2, d: 4.6 }] });
}

function yacht(ctx) {
  const g = new THREE.Group();
  const white = physMat({ color: 0xf4f4f2, roughness: 0.25, clearcoat: 1 });
  const hull = boatHull(17, 5.2, 2.6, 0xf4f4f2, 0.4); hull.material = white; hull.position.y = 0.1; hull.castShadow = true; g.add(hull);
  const navy = boatHull(17.05, 5.25, 0.5, 0x1a2a4a, 0.4); navy.position.y = -0.85; g.add(navy);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 13), woodMat('#b08a5a')); deck.position.set(0, 1.45, -1.2); deck.receiveShadow = true; g.add(deck);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.8, 5), white); cab.position.set(0, 2.4, 3.4); cab.castShadow = true; g.add(cab);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.8, 4.2), physMat({ color: 0x101820, roughness: 0.05, metalness: 0.6, clearcoat: 1 })); glass.position.set(0, 2.6, 3.2); g.add(glass);
  const fly = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 3.6), white); fly.position.set(0, 3.4, 3.6); g.add(fly);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.2), stdMat({ color: 0x333 })); radar.position.set(0, 4.6, 4); g.add(radar);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 6, 16, Math.PI), white); arch.position.set(0, 3.4, 4.6); g.add(arch);
  ctx.animate((t) => (radar.rotation.y = t * 2));
  for (const x of [-1.8, -0.6, 0.6, 1.8]) { const rh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), stdMat({ color: 0xcccccc, metalness: 0.9, roughness: 0.2 })); rh.position.set(x, 1.7, 5.8); rh.rotation.x = 0.4; g.add(rh); }
  rail(g, [[-2.3, 1], [-2.3, -5.5], [0, -8.2], [2.3, -5.5], [2.3, 1]], 2.35, stdMat({ color: 0xd8d8d8, metalness: 0.9, roughness: 0.15 }));
  registerVehicle(ctx, g, { length: 17, beam: 5.2, draft: -0.2, pitchK: 0.6, rollK: 0.5, rects: [{ x: 0, z: -2.2, y: 1.51, w: 4.2, d: 9.6 }, { x: 0, z: 6.3, y: 1.51, w: 3.6, d: 1.6 }] });
}

// ---------- 各場景 ----------
export const BUILDERS = {
  lobby(ctx) {
    dock(ctx, { x: 0, z: 3, y: 0.55, len: 13, width: 2.6, rail: false });
    cabin(ctx, { x: 10, z: 10, rot: -0.5 });
    campfire(ctx, { x: 4, z: 9 });
    lantern(ctx, { x: 1.2, y: 1.6, z: -9.6 });
    lantern(ctx, { x: -1.2, y: 1.6, z: -4, light: false });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 5), woodMat('#4d3624')); post.position.set(1.2, 1.0, -9.6); ctx.root.add(post);
    trees(ctx, 'pine', 120, { x: 0, z: 50, w: 200, d: 90 }, (x, z, h) => h > 0.6 && !(Math.abs(x) < 8 && z < 16) && Math.hypot(x - 10, z - 10) > 6, 0.8, 1.4);
    trees(ctx, 'pine', 80, { x: 0, z: -150, w: 400, d: 140 }, (x, z, h) => h > 1, 1, 1.8, foliageMaterial(), false);
    rocks(ctx, 30, { x: 0, z: 3, w: 60, d: 8 }, (x, z, h) => h > -0.8 && h < 1 && Math.abs(x) > 2);
    grass(ctx, 300, { x: 0, z: 15, w: 70, d: 24 }, (x, z, h) => h > 0.4 && Math.abs(x) > 1.5, 0x4d6b2f);
    const c = new THREE.Group(); canoe({ ...ctx, root: c, addPlatform() {}, animate() {} }); c.position.set(-2.4, 0.05, -5); c.rotation.y = 0.15; ctx.root.add(c);
    const ff = createParticles({ count: 80, area: [40, 4, 30], center: [0, 1.5, 6], color: 0xffd36a, size: 0.12, mode: 3, speed: 0.6 }); ctx.scene.add(ff);
  },

  '01'(ctx) {
    const zc = (x) => -20 + Math.sin(x * 0.035) * 5;
    const clear = (x, z) => !(Math.abs(x) < 7 && z > -8 && z < 12);
    trees(ctx, 'pineDark', 240, { x: 0, z: -20, w: 240, d: 200 }, (x, z, h) => Math.abs(z - zc(x)) > 13 && h > 0.5 && clear(x, z), 0.8, 1.6);
    trees(ctx, 'oak', 30, { x: 0, z: 0, w: 120, d: 30 }, (x, z, h) => h > 0.6 && clear(x, z) && Math.abs(z - zc(x)) > 12, 0.7, 1.1);
    rocks(ctx, 30, { x: 0, z: -20, w: 140, d: 30 }, (x, z, h) => h < 0.4 && h > -1.6, 0x6e6a64, 0.3, 1.0);
    plants(ctx, 'mossRock', 45, { x: 0, z: -20, w: 150, d: 34 }, (x, z, h) => h < 0.9 && h > -1.2 && clear(x, z), 0.5, 1.6, { shadow: true, collide: true });
    plants(ctx, 'mossRock', 16, { x: 22, z: -33, w: 16, d: 8 }, () => true, 1.4, 2.6, { shadow: true });
    rocks(ctx, 8, { x: 22, z: -32, w: 14, d: 8 }, () => true, 0x5e5a55, 1.2, 2.0);
    // 林下植被：蕨類＋灌木（岸邊到樹林之間最密）
    plants(ctx, 'fern', 800, { x: 0, z: -20, w: 200, d: 120 }, (x, z, h) => h > 0.45 && h < 12 && clear(x, z) && Math.abs(z - zc(x)) > 8, 2.6, 4.4);
    plants(ctx, 'shrub', 260, { x: 0, z: -20, w: 200, d: 120 }, (x, z, h) => h > 0.5 && h < 12 && clear(x, z) && Math.abs(z - zc(x)) > 9, 3.0, 5.5);
    plants(ctx, 'fern', 120, { x: 0, z: 6, w: 60, d: 24 }, (x, z, h) => h > 0.45 && clear(x, z), 2.2, 3.6);
    grass(ctx, 500, { x: 0, z: 10, w: 140, d: 30 }, (x, z, h) => h > 0.5 && clear(x, z), 0x56782f);
    grass(ctx, 200, { x: 0, z: -40, w: 140, d: 20 }, (x, z, h) => h > 0.5, 0x56782f);
    // 瀑布：後方岩壁壓扁往後退、上緣有突出的岩唇，水從岩唇一路落進下方水潭
    const by = ctx.heightAt(22, -33);
    const rockWall = new THREE.Mesh(displace(new THREE.IcosahedronGeometry(4, 3), 0.22, 1.1, 3), rockMat());
    rockWall.geometry = colorize(rockWall.geometry, 0x5a5650);
    rockWall.position.set(22, by + 1.2, -38.2); rockWall.scale.set(2.3, 1.55, 0.75); rockWall.castShadow = true; ctx.root.add(rockWall);
    const top = by + 1.2 + 4 * 1.55 * 0.78;
    const lip = new THREE.Mesh(displace(new THREE.BoxGeometry(4.6, 0.7, 2.4, 6, 2, 4), 0.12, 2, 5), rockMat());
    lip.geometry = colorize(lip.geometry, 0x4e4a45);
    lip.position.set(22, top - 0.25, -34.6); lip.castShadow = true; ctx.root.add(lip);
    for (const [dx, sc] of [[-3.3, 1.5], [3.4, 1.7]]) {
      const side = new THREE.Mesh(displace(new THREE.IcosahedronGeometry(1.6, 2), 0.2, 1.4, 4), rockMat());
      side.geometry = colorize(side.geometry, 0x57534d);
      side.position.set(22 + dx, by + 0.6, -33.4); side.scale.set(1, sc, 0.9); side.castShadow = true; ctx.root.add(side);
    }
    cascade(ctx, { x: 22, y: -0.3, z: -33.5, w: 3.4, h: top + 0.1 });
    // 落水處：白色水花圈＋水霧
    const ring = document.createElement('canvas'); ring.width = ring.height = 128;
    { const g = ring.getContext('2d'); const rg = g.createRadialGradient(64, 64, 8, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,255,.95)'); rg.addColorStop(0.45, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); }
    const splash = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ring), transparent: true, depthWrite: false, opacity: 0.8 }));
    splash.rotation.x = -Math.PI / 2; splash.position.set(22, ctx.waterLevel + 0.04, -32.6); splash.scale.set(1.3, 0.8, 1); splash.renderOrder = 17; ctx.root.add(splash);
    const foam = createParticles({ count: 200, area: [4.5, 1.6, 2.4], center: [22, 0.5, -32.4], color: 0xffffff, size: 0.32, mode: 2, speed: 3, additive: false, opacity: 0.6, soft: 0.8 });
    ctx.scene.add(foam);
    const mist = createParticles({ count: 60, area: [6, 3, 3], center: [22, 1.6, -32], color: 0xeaf4ff, size: 1.1, mode: 2, speed: 1.2, additive: false, opacity: 0.18, soft: 1 });
    ctx.scene.add(mist);
    // 地標：營地、委託告示板、深潭倒木、擱淺的划艇
    tentA(ctx, { x: -12, z: 7, rot: 0.5 });
    campfireReal(ctx, { x: -8.5, z: 4 });
    logSeat(ctx, { x: -8.4, z: 5.9, rot: 0.1 });
    logSeat(ctx, { x: -10.4, z: 3.2, rot: 1.4 });
    questBoard(ctx, { x: 4.2, z: 0.5, rot: -0.5 });
    fallenLog(ctx, { x1: -21, z1: -10.5, x2: -12.5, z2: -19 });
    rowboat(ctx, { x: 9.5, z: -10.8, rot: 2.2, tilt: 0.1 });
    // 野生動物
    addDeer(ctx, { x: -34, z: -40, area: 9, count: 3, fawn: true });
    addDeer(ctx, { x: 40, z: 16, area: 8, count: 1 });
    {
      // 蒼鷺：找對岸淺水處
      for (let k = 0; k < 60; k++) { const hx = 18 + k * 0.5, hz = zc(hx) - 6 + (k % 5); const d = ctx.waterLevel - ctx.heightAt(hx, hz); if (d > 0.1 && d < 0.4) { addHeron(ctx, { x: hx, z: hz }); break; } }
    }
    addDucks(ctx, { x: 6, z: -23, n: 4, r: 5 });
    addBirds(ctx, { x: 0, z: -30, y: 26, n: 9, r: 34 });
    addDragonflies(ctx, { x: -4, z: -13, n: 5, r: 6 });
    addDragonflies(ctx, { x: 16, z: -15, n: 4, r: 5 });
    godRays(ctx, [[-8, -28], [6, -36], [30, -10], [-26, -8], [-16, -44]], { base: 0.1 });
    ctx.scene.add(createParticles({ count: 300, area: [40, 10, 40], center: [0, 3, -10], color: 0xffe6b0, size: 0.05, mode: 0, speed: 0.3, follow: true }));
    snowField(ctx);
  },

  '02'(ctx) {
    dock(ctx, { x: 0, z: -5, y: 0.5, len: 18, width: 2.2, rail: true, tone: '#8a6a48' });
    const L = (x, z) => Math.hypot(x, z + 70);
    trees(ctx, 'pineSnow', 220, { x: 0, z: -70, w: 300, d: 300 }, (x, z, h) => L(x, z) > 66 && h > 0.6 && h < 40 && !(Math.abs(x) < 8 && z > -8 && z < 10), 0.9, 1.7);
    rocks(ctx, 50, { x: 0, z: -70, w: 150, d: 150 }, (x, z, h) => L(x, z) > 56 && L(x, z) < 72, 0x76747a, 0.4, 1.8);
    grass(ctx, 250, { x: 0, z: 5, w: 80, d: 24 }, (x, z, h) => h > 0.3 && h < 3 && Math.abs(x) > 1.5, 0x6c7448, 0.4);
    // 第一關同一套：青苔岩石、灌木、蕨類、小松樹、營地與野鳥
    const open2 = (x, z) => !(Math.abs(x) < 6 && z > -10 && z < 12);
    plants(ctx, 'mossRock', 40, { x: 0, z: -70, w: 150, d: 150 }, (x, z, h) => L(x, z) > 53 && L(x, z) < 64 && h > -0.9 && h < 1.2 && open2(x, z), 0.6, 1.8, { shadow: true, collide: true });
    plants(ctx, 'shrub', 160, { x: 0, z: -40, w: 220, d: 140 }, (x, z, h) => L(x, z) > 60 && h > 0.5 && h < 18 && open2(x, z), 2.4, 4.2, { tint: 0x9aa08a });
    plants(ctx, 'fern', 260, { x: 0, z: -40, w: 200, d: 120 }, (x, z, h) => L(x, z) > 59 && h > 0.4 && h < 14 && open2(x, z), 2.2, 3.6);
    trees(ctx, 'pineSmall', 40, { x: 0, z: -30, w: 160, d: 80 }, (x, z, h) => L(x, z) > 62 && h > 0.6 && h < 10 && open2(x, z), 0.8, 1.3);
    tentA(ctx, { x: -11, z: 9, rot: 0.6, color: '#7a5a3a' });
    campfireReal(ctx, { x: -7.5, z: 7 });
    logSeat(ctx, { x: -7.2, z: 9, rot: 0.2 });
    rowboat(ctx, { x: 7, z: -9, rot: 2.5, tilt: 0.08 });
    addDucks(ctx, { x: 12, z: -30, n: 4, r: 6 });
    addBirds(ctx, { x: 0, z: -70, y: 40, n: 8, r: 50 });
    heronNear(ctx, -20, -16, 30);
    // 薄冰
    const iceM = physMat({ map: iceTex(), color: 0xe8f6ff, roughness: 0.15, transmission: 0.2, transparent: true, opacity: 0.82, clearcoat: 1 });
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI / 2 + (ctx.rnd() - 0.5) * 2.2, r = 53 + ctx.rnd() * 6;
      const x = Math.cos(a) * r, z = -70 - Math.sin(a) * r;
      if (Math.abs(x) < 3) continue;
      const geo = new THREE.CylinderGeometry(1 + ctx.rnd() * 2, 1 + ctx.rnd() * 2, 0.08, 6 + (ctx.rnd() * 3 | 0));
      const m = new THREE.Mesh(geo, iceM); m.position.set(x, 0.02, z); m.rotation.y = ctx.rnd() * 3; m.receiveShadow = true; ctx.root.add(m);
      const ph = ctx.rnd() * 6; ctx.animate((t) => { m.position.y = 0.02 + Math.sin(t * 0.8 + ph) * 0.015; });
    }
    snowField(ctx);
  },

  '03'(ctx) {
    const pts = [[-5, -3], [4, -6], [8, 3], [-7, 6], [1, 9], [-11, -1], [10, -2], [-3, 11], [6, 9]].map(([x, z]) => ({ x, z, y: ctx.heightAt(x, z) - 0.1, s: 0.85 + ctx.rnd() * 0.3, r: ctx.rnd() * TAU }));
    placePalms(ctx, pts.filter((p) => !(Math.abs(p.x) < 3 && p.z < -4)), scatter);
    plants(ctx, 'shrub', 40, { x: 0, z: 2, w: 26, d: 24 }, (x, z, h) => h > 0.6 && !(Math.abs(x) < 4 && z < -3), 2.2, 3.6, { tint: 0xa8c088 });
    addBirds(ctx, { x: 0, z: -20, y: 22, n: 7, r: 30 });
    heronNear(ctx, 10, -12, 24);
    const corals = placeOnTerrain(ctx, 160 * F(), { x: 0, z: 0, w: 120, d: 120 }, (x, z, h) => h < -0.8 && h > -3, 0.6, 1.6);
    scatter(ctx, coralGeo(), stdMat({ vertexColors: true, roughness: 0.7 }), corals, { shadow: false });
    rocks(ctx, 12, { x: 0, z: 0, w: 34, d: 34 }, (x, z, h) => h > -0.3 && h < 0.4, 0x8a8478, 0.3, 0.8);
    grass(ctx, 80, { x: 0, z: 0, w: 24, d: 24 }, (x, z, h) => h > 0.7, 0x6a8a3a, 0.5);
    fishSchool(ctx, { x: -18, z: -22, y: -1.0, r: 5, n: 40, color: 0x3ad0ff, size: 0.22 });
    fishSchool(ctx, { x: 22, z: -12, y: -1.2, r: 4, n: 30, color: 0xffd23a, size: 0.25 });
    // 漂流木與遮陽傘
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3, 7), woodMat('#9a8a70')); log.rotation.z = Math.PI / 2; log.rotation.y = 0.7; log.position.set(6, ctx.heightAt(6, -7) + 0.15, -7); ctx.root.add(log);
    const um = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), stdMat({ color: 0xeeeeee })); pole.position.y = 1.2; um.add(pole);
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.5, 8, 1, true), stdMat({ map: fabricTex('#e84a5a', '#ffffff'), side: THREE.DoubleSide })); top.position.y = 2.3; um.add(top);
    um.position.set(-3, ctx.heightAt(-3, 2), 2); um.traverse((o) => (o.castShadow = true)); ctx.root.add(um);
  },

  '04'(ctx) {
    // 洞頂穹窿（天窗開口）
    const dome = new THREE.SphereGeometry(37, 56, 28, 0, TAU, 0.11, Math.PI / 2 - 0.11);
    displace(dome, 0.06, 0.25, 2);
    const domeM = stdMat({ color: 0x2b3134, roughness: 0.95, side: THREE.DoubleSide });
    const dm = new THREE.Mesh(dome, domeM); dm.position.set(0, -1, -8); dm.scale.set(1, 0.78, 1); dm.castShadow = true; dm.receiveShadow = true; ctx.root.add(dm);
    const ceil = (x, z) => { const r = Math.hypot(x, z + 8); return -1 + 0.78 * Math.sqrt(Math.max(0, 37 * 37 - r * r)); };
    // 天窗光柱
    const shaft = createLightShaft({ radiusTop: 4, radiusBottom: 7.5, height: 30, color: 0xfff4dc, intensity: 0.45, noise: true });
    shaft.position.set(0, 28, -8); ctx.root.add(shaft);
    ctx.onLighting((st) => {
      const d = st.sunDir.y > 0.05 ? st.sunDir : st.lightDir;
      shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().setY(Math.max(d.y, 0.6)).normalize());
      shaft.material.uniforms.uInt.value = (st.sunDir.y > 0 ? 0.45 : 0.12);
      shaft.material.uniforms.uColor.value.copy(st.lightColor);
    });
    // 鐘乳石／石筍
    const stal = new THREE.ConeGeometry(0.4, 3, 6); stal.rotateX(Math.PI); stal.translate(0, -1.5, 0);
    const sp = [];
    for (let i = 0; i < 90; i++) { const a = ctx.rnd() * TAU, r = 6 + ctx.rnd() * 26; const x = Math.cos(a) * r, z = -8 + Math.sin(a) * r; sp.push({ x, y: ceil(x, z) + 0.3, z, s: 0.5 + ctx.rnd() * 1.4, r: 0 }); }
    scatter(ctx, colorize(stal, 0x4a4a48), rockMat(), sp);
    const sgm = placeOnTerrain(ctx, 40, { x: 0, z: -8, w: 60, d: 60 }, (x, z, h) => h > 0.6 && h < 6 && Math.hypot(x, z - 4) > 4, 0.4, 1.2);
    scatter(ctx, colorize(new THREE.ConeGeometry(0.5, 2.4, 6).translate(0, 1.1, 0), 0x55524c), rockMat(), sgm);
    sgm.forEach((p) => ctx.addCollider(p.x, p.z, 0.5 * p.s));
    plants(ctx, 'mossRock', 36, { x: 0, z: -8, w: 64, d: 64 }, (x, z, h) => h > -0.6 && h < 5 && Math.hypot(x, z - 6) > 5, 0.6, 1.8, { shadow: true, collide: true, tint: 0x8a9a8a });
    // 螢光苔蘚
    const moss = [];
    for (let i = 0; i < 260 * F(); i++) {
      const a = ctx.rnd() * TAU, r = 22 + ctx.rnd() * 12; const x = Math.cos(a) * r, z = -8 + Math.sin(a) * r;
      const h = ctx.heightAt(x, z); if (h < 0.5) continue;
      moss.push({ x, y: h + 0.05, z, s: 0.15 + ctx.rnd() * 0.35 });
    }
    for (let i = 0; i < 160 * F(); i++) { const a = ctx.rnd() * TAU, r = 8 + ctx.rnd() * 24; const x = Math.cos(a) * r, z = -8 + Math.sin(a) * r; moss.push({ x, y: ceil(x, z) - 0.1, z, s: 0.15 + ctx.rnd() * 0.3 }); }
    const mossG = new THREE.IcosahedronGeometry(0.6, 1); mossG.scale(1, 0.5, 1);
    scatter(ctx, mossG, stdMat({ color: 0x0a2a2a, emissive: 0x3affd8, emissiveIntensity: 1.8, roughness: 0.8 }), moss, { shadow: false });
    [[-14, 4, -12], [14, 4, -18], [0, 5, 10]].forEach(([x, y, z]) => ctx.addLight(new THREE.Vector3(x, y, z), 0x3affd8, 3, 14));
    for (const [x, z] of [[-7, -2], [8, 0], [-12, -22]]) for (let k = 0; k < 4; k++) crystal(ctx, { x: x + ctx.rnd() * 1.5, y: ctx.heightAt(x, z) + 0.6, z: z + ctx.rnd() * 1.5, color: k % 2 ? 0x6affff : 0x9a7aff, s: 0.5 + ctx.rnd() * 0.6 });
    ctx.scene.add(createParticles({ count: 260, area: [50, 20, 50], center: [0, 6, -8], color: 0x6affe0, size: 0.07, mode: 0, speed: 0.25 }));
    ctx.scene.add(createParticles({ count: 200, area: [10, 26, 10], center: [0, 12, -8], color: 0xfff4dc, size: 0.05, mode: 0, speed: 0.2 }));
  },

  '05'(ctx) {
    // 前景補光（優先佔用光源名額，手機也保得住）：讓濕地面與貨櫃看得清楚
    [[-7, 5, 3, 0x3affff], [7, 5, 3, 0xff5ad8], [0, 6, 12, 0xffb070]].forEach(([x, y, z, c]) => ctx.addLight(new THREE.Vector3(x, y, z), c, 40, 22));
    ctx.world.wetRough = 0.32;
    const cols = [0xb5432f, 0x2f6ab5, 0x2f9a6a, 0xd8a02a, 0x6a3ab0, 0xc0c0c0];
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (10 + ((i / 2) | 0) % 5 * 6.3), z = 8 + Math.floor(i / 10) * 3;
      const stack = 1 + (ctx.rnd() * 3 | 0);
      for (let k = 0; k < stack; k++) container(ctx, { x, y: 1.4 + k * 2.6, z, rot: 0, color: cols[(ctx.rnd() * cols.length) | 0] });
      ctx.addCollider(x - 2, z, 1.6); ctx.addCollider(x + 2, z, 1.6);
    }
    for (let i = 0; i < 6; i++) container(ctx, { x: -30 + i * 12, y: 1.4, z: 20, color: cols[i % cols.length] });
    // 岸邊繫船柱
    for (let x = -36; x <= 36; x += 6) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.6, 8), stdMat({ color: 0x2a2a2a, metalness: 0.6 })); b.position.set(x, 1.7, -1.4); ctx.root.add(b); }
    // 起重機
    const craneM = stdMat({ color: 0xd8a02a, metalness: 0.5, roughness: 0.5 });
    for (const cx of [-26, 26]) {
      const cg = new THREE.Group();
      for (const [lx, lz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 18, 0.5), craneM); leg.position.set(lx, 9, lz); cg.add(leg); }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 34), craneM); beam.position.set(0, 18, -8); cg.add(beam);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2, 1.6, 2), stdMat({ color: 0x333, emissive: 0xff3a6a, emissiveIntensity: 0.6 })); cab.position.set(0, 16.6, -14); cg.add(cab);
      cg.position.set(cx, 1.4, 6); cg.traverse((o) => (o.castShadow = true)); ctx.root.add(cg);
      ctx.addCollider(cx - 3, 3, 0.6); ctx.addCollider(cx + 3, 3, 0.6); ctx.addCollider(cx - 3, 9, 0.6); ctx.addCollider(cx + 3, 9, 0.6);
    }
    // 對岸大樓與霓虹
    const neon = [['漁港', '#ff3df0', 'NIGHT MARKET'], ['拉麵', '#3affff', 'RAMEN 24H'], ['電魚', '#ffe83a', 'VOLT FISH'], ['港', '#ff5a3a', 'HARBOR 7'], ['夜釣', '#7a5aff', 'AFTERLIGHT'], ['酒', '#3aff8a', 'BAR']];
    for (let i = 0; i < 14; i++) {
      const x = -90 + i * 14 + ctx.rnd() * 4, h = 18 + ctx.rnd() * 40;
      building(ctx, { x, z: -96 - ctx.rnd() * 10, y: 1.4, w: 10 + ctx.rnd() * 4, d: 10, h, color: 0x2a2c34, lit: 0.35 });
      if (i % 2 === 0 || i === 7) { const n = neon[(i / 2 | 0) % neon.length]; neonSign(ctx, { x, y: 6 + ctx.rnd() * (h - 10), z: -88.5, text: n[0], sub: n[2], color: n[1], w: 6 + ctx.rnd() * 3 }); }
    }
    neonSign(ctx, { x: -11, y: 6.2, z: 9.2, text: '釣具', sub: 'TACKLE', color: '#3affff', w: 3.5, rot: 0 });
    neonSign(ctx, { x: 17, y: 3.6, z: 6.7, text: '鮮魚', sub: 'FRESH', color: '#ff3df0', w: 3.2, rot: 0 });
    for (const x of [-18, 5, 22]) {
      streetLight(ctx, { x, y: 1.4, z: 1.5, color: x === 5 ? 0xff5ad8 : 0x5ad8ff });
      const cone = createLightShaft({ radiusTop: 0.2, radiusBottom: 3, height: 5.5, color: x === 5 ? 0xff5ad8 : 0x5ad8ff, intensity: 0.12 });
      cone.position.set(x + 1.2, 7.3, 1.5); ctx.root.add(cone);
    }
    ctx.scene.add(createParticles({ count: 220, area: [80, 16, 60], center: [0, 6, -20], color: 0xff7ae0, size: 0.06, mode: 0, speed: 0.2 }));
  },

  '06'(ctx) {
    const D = (x, z) => Math.hypot(x, z + 24);
    const palms = placeOnTerrain(ctx, 26, { x: 0, z: -24, w: 70, d: 70 }, (x, z, h) => D(x, z) > 21 && D(x, z) < 34 && h > 0.2 && !(Math.abs(x) < 5 && z > -6), 0.8, 1.3);
    placePalms(ctx, palms, scatter);
    // 水邊草叢＋沙地乾灌木（取代一根根直線的蘆葦）
    grass(ctx, 220, { x: 0, z: -24, w: 64, d: 64 }, (x, z, h) => h > 0.15 && h < 0.9 && D(x, z) < 30 && !(Math.abs(x) < 4 && z > -6), 0x8a8a4a, 0.7);
    trees(ctx, 'dryBush', 50, { x: 0, z: -24, w: 110, d: 110 }, (x, z, h) => D(x, z) > 22 && h > 0.4 && !(Math.abs(x) < 6 && z > -8), 0.8, 1.5);
    addBirds(ctx, { x: 0, z: -40, y: 30, n: 6, r: 40 });
    heronNear(ctx, 0, -24, 40);
    rocks(ctx, 20, { x: 0, z: -24, w: 100, d: 100 }, (x, z, h) => D(x, z) > 22 && h > 0, 0xb08a5a, 0.5, 2.5);
    // 帳篷與燈籠
    tentA(ctx, { x: 9, z: 7, rot: -0.7, color: '#b89a6a' });
    campfireReal(ctx, { x: 5.5, z: 5 });
    logSeat(ctx, { x: 5.6, z: 7, rot: -0.2 });
    const tg = new THREE.Group();
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(5, 4, 4, 4), stdMat({ map: fabricTex('#a8452a', '#d8c090'), side: THREE.DoubleSide, roughness: 1 }));
    roof.rotation.x = -Math.PI / 2 + 0.1; roof.position.y = 2.4; tg.add(roof);
    for (const [x, z] of [[-2.3, -1.8], [2.3, -1.8], [-2.3, 1.8], [2.3, 1.8]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 5), woodMat('#6a4a2a')); p.position.set(x, 1.2, z); tg.add(p); }
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), stdMat({ map: fabricTex('#7a2a2a', '#c09030') })); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.03; tg.add(rug);
    tg.position.set(-9, ctx.heightAt(-9, 6), 6); tg.traverse((o) => (o.castShadow = true)); ctx.root.add(tg);
    lantern(ctx, { x: -9, y: ctx.heightAt(-9, 6) + 2.1, z: 6, color: 0xffa040 });
    ctx.scene.add(createParticles({ count: 300, area: [80, 8, 80], center: [0, 2, -10], color: 0xffc080, size: 0.04, mode: 0, speed: 0.6, follow: true }));
  },

  '07'(ctx) {
    trawler(ctx);
    // 遠方浮標燈
    for (let i = 0; i < 4; i++) {
      const x = (ctx.rnd() - 0.5) * 200, z = -60 - ctx.rnd() * 120;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), stdMat({ color: 0x220000, emissive: 0xff3a2a, emissiveIntensity: 6 }));
      b.position.set(x, 1, z); ctx.root.add(b);
      ctx.animate((t) => { b.position.y = ctx.world.waveAt(x, z, t) + 1; b.material.emissiveIntensity = Math.sin(t * 2 + i) > 0.6 ? 8 : 0.2; });
    }
    ctx.scene.add(createParticles({ count: 400, area: [40, 10, 40], center: [0, 3, 0], color: 0xd8e8ff, size: 0.12, mode: 0, speed: 3, additive: false, opacity: 0.35, follow: true, soft: 0.9 }));
  },

  '08'(ctx) {
    canoe(ctx);
    const away = (x, z) => Math.hypot(x, z) > 9;
    // 紅樹林長在淺水裡：樹基固定在水面下一點；林下灌木、蕨類貼著水邊
    const near = (x, z) => Math.hypot(x, z) > 11;
    const mangPts = placeOnTerrain(ctx, 90 * F(), { x: 0, z: 0, w: 150, d: 150 }, (x, z, h) => near(x, z) && h > -2.4, 0.8, 1.3);
    mangPts.forEach((p) => (p.y = -0.5));
    if (Quality.level === 'low') scatter(ctx, OLD_TREE.mangrove(), foliageMaterial(), mangPts); else placeTrees(ctx, 'mangrove', mangPts, scatter, { shadow: true });
    plants(ctx, 'shrub', 120, { x: 0, z: 0, w: 140, d: 140 }, (x, z, h) => near(x, z) && h > -1.6, 2.4, 4.2, { tint: 0x7a9068, minY: -0.15 });
    plants(ctx, 'fern', 200, { x: 0, z: 0, w: 140, d: 140 }, (x, z, h) => near(x, z) && h > -1.4, 2.2, 3.6, { tint: 0x8aa070, minY: -0.05 });
    plants(ctx, 'mossRock', 24, { x: 0, z: 0, w: 90, d: 90 }, (x, z, h) => near(x, z) && h > -1.2, 0.6, 1.4, { minY: -0.3 });
    heronNear(ctx, 0, 0, 40);
    addDragonflies(ctx, { x: 4, z: -10, n: 5, r: 6 });
    ctx.scene.add(createParticles({ count: 420, area: [70, 5, 70], center: [0, 1.6, 0], color: 0xd8ff6a, size: 0.12, mode: 3, speed: 0.6 }));
    ctx.scene.add(createParticles({ count: 120, area: [60, 2, 60], center: [0, 0.6, 0], color: 0xc8d0c8, size: 2.4, mode: 0, speed: 0.1, additive: false, opacity: 0.08, follow: true, soft: 1 }));
  },

  '09'(ctx) {
    // 高架橋
    const conc = stdMat({ color: 0x8a8a86, roughness: 0.9 });
    const deckG = new THREE.BoxGeometry(82, 1, 10, 30, 1, 2);
    const p = deckG.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (Math.abs(x) > 39) p.setX(i, x + (ctx.rnd() - 0.5) * 3); }
    deckG.computeVertexNormals();
    const deck = new THREE.Mesh(deckG, conc); deck.position.set(0, 5, 0); deck.castShadow = true; deck.receiveShadow = true; ctx.root.add(deck);
    for (const x of [-30, -10, 10, 30]) { const pil = new THREE.Mesh(new THREE.BoxGeometry(2, 9, 3), conc); pil.position.set(x, 0.5, 0); pil.castShadow = true; ctx.root.add(pil); }
    const gm = new THREE.MeshStandardMaterial({ map: graffitiTex(2), roughness: 0.9 });
    const gm2 = new THREE.MeshStandardMaterial({ map: graffitiTex(3), roughness: 0.9 });
    for (const [z, m] of [[-4.85, gm], [4.85, gm2]]) for (let x = -36; x < 36; x += 8) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 0.3), m); wall.position.set(x + 4, 5.75, z); wall.castShadow = true; ctx.root.add(wall);
    }
    ctx.addPlatform({ x: 0, z: 0, y: 5.5, w: 78, d: 9.2, rot: 0, anchor: 'center' });
    const tufts = []; for (let i = 0; i < 80 * F(); i++) tufts.push({ x: (ctx.rnd() - 0.5) * 76, y: 5.5, z: (ctx.rnd() > 0.5 ? 1 : -1) * (3.8 + ctx.rnd() * 0.8), s: 0.5 + ctx.rnd() * 0.6 });
    scatter(ctx, grassGeo(0x5a7a34, 0.5), grassMaterial(), tufts, { shadow: false });
    // 水下道路
    const rt = roadTex(); rt.repeat.set(1, 12);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(18, 400), stdMat({ map: rt, roughness: 0.9 })); road.rotation.x = -Math.PI / 2; road.rotation.z = Math.PI / 2; road.position.set(0, -2.55, -20); road.receiveShadow = true; ctx.root.add(road);
    const road2 = new THREE.Mesh(new THREE.PlaneGeometry(18, 400), stdMat({ map: rt, roughness: 0.9 })); road2.rotation.x = -Math.PI / 2; road2.position.set(12, -2.54, 0); road2.receiveShadow = true; ctx.root.add(road2);
    bus(ctx, { x: -15, y: -2.6, z: -14, rot: 0.3, tilt: 0.12 });
    for (const [x, z, t] of [[-8, -11, 0.3], [6, -11, -0.25], [20, -29, 0.4], [-24, -29, 0]]) streetLight(ctx, { x, y: -2.6, z, tilt: t, on: false });
    const carCols = [0x8a2a2a, 0x2a4a8a, 0xc8c8c8, 0x2a6a4a];
    for (let i = 0; i < 6; i++) { const car = new THREE.Mesh(new THREE.BoxGeometry(4, 1.3, 1.8), stdMat({ color: carCols[i % 4], roughness: 0.5, metalness: 0.4 })); car.position.set(-30 + i * 11 + ctx.rnd() * 3, -1.95, -22 + (ctx.rnd() - 0.5) * 6); car.rotation.y = ctx.rnd() * 0.6; ctx.root.add(car); }
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      const x = -80 + i * 11 + ctx.rnd() * 3;
      building(ctx, { x, z: side > 0 ? -45 - ctx.rnd() * 20 : 30 + ctx.rnd() * 15, y: -2.6, w: 9 + ctx.rnd() * 5, d: 9, h: 10 + ctx.rnd() * 30, color: 0x7a7a74, lit: 0, broken: 4 });
    }
    ctx.scene.add(createParticles({ count: 120, area: [60, 10, 60], center: [0, 6, -10], color: 0xffffff, size: 0.04, mode: 0, speed: 0.3, follow: true }));
  },

  '10'(ctx) {
    rocks(ctx, 70, { x: 0, z: -30, w: 120, d: 120 }, (x, z, h) => h > 0.2 && h < 12 && Math.hypot(x, z) > 3, 0x1e1c1c, 0.5, 2.2);
    trees(ctx, deadTreeGeo(), 30, { x: 0, z: -10, w: 120, d: 80 }, (x, z, h) => h > 0.5 && Math.hypot(x, z) > 6, 0.8, 1.4, stdMat({ vertexColors: true, roughness: 0.9 }));
    // 熔岩流
    const lava = lavaMaterial();
    const path = []; let x = 70, z = -175;
    for (let i = 0; i < 40; i++) { path.push([x, z]); x -= 1.2 + Math.sin(i * 0.4) * 0.8; z += 2.6; }
    const ribbon = (pts, w) => {
      const pos = [], idx = [];
      pts.forEach(([px, pz], i) => {
        const [nx, nz] = pts[Math.min(i + 1, pts.length - 1)]; const [qx, qz] = pts[Math.max(i - 1, 0)];
        let dx = nx - qx, dz = nz - qz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        for (const s of [-1, 1]) { const ex = px + -dz * w * s, ez = pz + dx * w * s; pos.push(ex, ctx.heightAt(ex, ez) + 0.25, ez); }
        if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      return new THREE.Mesh(g, lava);
    };
    ctx.root.add(ribbon(path, 2.4));
    const path2 = []; x = 76; z = -178; for (let i = 0; i < 30; i++) { path2.push([x, z]); x += 1.4 + Math.cos(i * 0.3); z += 2.4; }
    ctx.root.add(ribbon(path2, 1.8));
    const crater = new THREE.Mesh(new THREE.CircleGeometry(12, 24), lava); crater.rotation.x = -Math.PI / 2; crater.position.set(70, ctx.heightAt(70, -190) + 1.5, -190); ctx.root.add(crater);
    for (const [px, pz, r] of [[-34, -62, 5], [36, -70, 4]]) { const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 20), lava); pool.rotation.x = -Math.PI / 2; pool.position.set(px, ctx.heightAt(px, pz) + 0.3, pz); ctx.root.add(pool); ctx.addLight(new THREE.Vector3(px, ctx.heightAt(px, pz) + 2, pz), 0xff5a1a, 14, 22); }
    ctx.addLight(new THREE.Vector3(58, 60, -165), 0xff4a10, 40, 80);
    // 夜間火山輪廓：火山口後方的熔岩輝光＋被照亮的噴煙
    const peakY = ctx.heightAt(70, -190);
    const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,140,50,1)'); gr.addColorStop(0.35, 'rgba(255,70,20,.45)'); gr.addColorStop(1, 'rgba(120,20,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const glowMat = (o) => new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: o });
    const halo = new THREE.Sprite(glowMat(0.9)); halo.scale.set(150, 110, 1); halo.position.set(70, peakY + 6, -205); halo.renderOrder = -1; ctx.root.add(halo);
    for (let i = 0; i < 7; i++) { const pl = new THREE.Sprite(glowMat(0.35 - i * 0.035)); const s = 30 + i * 14; pl.scale.set(s, s * 0.8, 1); pl.position.set(70 - i * 6, peakY + 14 + i * 13, -192 - i * 2); ctx.root.add(pl); }
    ctx.addLight(new THREE.Vector3(70, peakY + 10, -175), 0xff5a1a, 60, 120);
    ctx.scene.add(createParticles({ count: 220, area: [56, 8, 56], center: [0, 3, -30], color: 0xeae4e0, size: 4, mode: 2, speed: 0.4, additive: false, opacity: 0.12, soft: 1 }));
    ctx.scene.add(createParticles({ count: 200, area: [80, 30, 80], center: [40, 15, -120], color: 0xff7a2a, size: 0.25, mode: 2, speed: 0.8 }));
    ctx.scene.add(createParticles({ count: 80, area: [4, 3, 4], center: [10, 0.5, -38], color: 0xfff0a0, size: 0.1, mode: 2, speed: 1.5, additive: false, opacity: 0.7 }));
  },

  '11'(ctx) {
    tentA(ctx, { x: 7, z: 3, rot: -0.6, color: '#5a6a7a' });
    campfireReal(ctx, { x: -3.5, z: 2.5 });
    logSeat(ctx, { x: -3.4, z: 4.3, rot: 0.1 });
    // 冰洞邊緣：鑿開的碎冰塊一圈（不規則、霧面，不發光）
    const iceChunk = displace(new THREE.IcosahedronGeometry(0.5, 1), 0.25, 2.5, 3);
    const chunks = [];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + ctx.rnd() * 0.15, r = 1.45 + ctx.rnd() * 0.35; chunks.push({ x: Math.cos(a) * r, y: 0.3, z: -5 + Math.sin(a) * r, s: 0.35 + ctx.rnd() * 0.3, sy: 0.45, r: ctx.rnd() * TAU }); }
    for (let i = 0; i < 9; i++) { const a = ctx.rnd() * TAU, r = 2.2 + ctx.rnd() * 1.4; chunks.push({ x: Math.cos(a) * r, y: 0.32, z: -5 + Math.sin(a) * r, s: 0.2 + ctx.rnd() * 0.25, sy: 0.6, r: ctx.rnd() * TAU }); }
    scatter(ctx, colorize(iceChunk, 0xd6e6f0), stdMat({ vertexColors: true, roughness: 0.55, metalness: 0 }), chunks, { receive: true });
    // 冰洞內壁：半透明藍冰往下延伸
    const wallG = new THREE.CylinderGeometry(1.3, 1.15, 3, 28, 1, true); wallG.translate(0, -1.5, 0);
    const iceWall = new THREE.Mesh(wallG, stdMat({ color: 0x6a94b0, roughness: 0.3, metalness: 0, side: THREE.BackSide, emissive: 0x06182a, emissiveIntensity: 0.3 }));
    iceWall.position.set(0, 0.38, -5); ctx.root.add(iceWall);
    ctx.addCollider(0, -5, 1.4);
    // 椅子與雪橇
    const chair = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), fabricMat()); seat.position.y = 0.45; chair.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.06), fabricMat()); back.position.set(0, 0.7, 0.25); chair.add(back);
    chair.position.set(1.2, 0.35, -2.8); chair.rotation.y = 0.4; ctx.root.add(chair);
    const sled = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 1.8), woodMat('#8a5a3a')); sled.position.set(-4, 0.5, -1); sled.rotation.y = 0.8; ctx.root.add(sled);
    trees(ctx, 'pineSnow', 120, { x: 0, z: 0, w: 400, d: 400 }, (x, z, h) => Math.hypot(x, z) > 60 && h < 30, 1, 1.8, foliageMaterial(), false);
    trees(ctx, 'pineSnow', 30, { x: 0, z: 20, w: 120, d: 50 }, (x, z, h) => Math.hypot(x, z) > 16 && h < 20, 0.8, 1.3);
    rocks(ctx, 18, { x: 0, z: 0, w: 80, d: 80 }, (x, z, h) => Math.hypot(x, z) > 12, 0x8a8e96, 0.5, 1.6);
    for (const [x, z] of [[-7, -3], [9, -7]]) { const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2, 5), stdMat({ color: 0x444 })); fl.position.set(x, 1.3, z); ctx.root.add(fl); const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), stdMat({ color: 0xff5a2a, side: THREE.DoubleSide })); flag.position.set(x + 0.3, 2.1, z); ctx.root.add(flag); ctx.animate((t) => (flag.rotation.y = Math.sin(t * 3 + x) * 0.3)); }
    lantern(ctx, { x: 2.6, y: 0.55, z: -2.4, color: 0xffc070, intensity: 1.2, range: 4, scale: 0.8 });
    snowField(ctx);
    // 冰洞下的幽光
    const glow = new THREE.PointLight(0x3a8aff, 1.5, 4, 2); glow.position.set(0, -1.5, -5); ctx.scene.add(glow);
  },

  '12'(ctx) {
    const Y = 1.8;
    const plank = woodMat('#8a6040');
    const deckMesh = (cx, cz, w, d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), plank); m.position.set(cx, Y - 0.08, cz); m.receiveShadow = true; m.castShadow = true; ctx.root.add(m);
      const sg = [];
      for (let x = -w / 2 + 0.3; x <= w / 2; x += 2.2) for (let z = -d / 2 + 0.3; z <= d / 2; z += 2.2) { const s = new THREE.CylinderGeometry(0.12, 0.14, 6, 6); s.translate(cx + x, Y - 3, cz + z); sg.push(s); }
      const st = new THREE.Mesh(mergeGeometries(sg), woodMat('#4d3624')); st.castShadow = true; ctx.root.add(st);
      ctx.addPlatform({ x: cx, z: cz, y: Y, w, d, rot: 0, anchor: 'center' });
    };
    deckMesh(0, 3, 11, 10);
    deckMesh(14, 6, 9, 8);
    dock(ctx, { x: 5.5, z: 4, y: Y - 0.04, len: 5, width: 2, rot: -Math.PI / 2, posts: false, tone: '#8a6040' });
    // 茅草屋
    const hut = (x, z, rot) => {
      const g = new THREE.Group();
      const wall = new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 4), woodMat('#9a7048')); wall.position.y = 1.3; g.add(wall);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.6, 4), stdMat({ color: 0xb89a5a, roughness: 1 })); roof.rotation.y = Math.PI / 4; roof.position.y = 3.9; roof.scale.set(1, 1, 0.8); g.add(roof);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1), stdMat({ color: 0x221a10, emissive: 0xffb35c, emissiveIntensity: 2.4 })); win.position.set(0, 1.5, 2.01); g.add(win);
      g.position.set(x, Y, z); g.rotation.y = rot; g.traverse((o) => (o.castShadow = true)); ctx.root.add(g);
      ctx.addCollider(x, z, 2.8);
    };
    hut(0, 6, Math.PI); hut(15, 8, Math.PI);
    for (const [x, z] of [[-5, -1.6], [5, -1.6], [-5, 7.5], [10, 2.2], [18.2, 2.2]]) {
      const pst = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 5), woodMat('#4d3624')); pst.position.set(x, Y + 0.65, z); ctx.root.add(pst);
      lantern(ctx, { x, y: Y + 1.45, z, color: 0xffb35c, intensity: 3, range: 7 });
    }
    rail({ add: (m) => ctx.root.add(m) }, [[-5.4, -1.9], [5.4, -1.9]], Y + 0.9, woodMat('#6a4a30'));
    fishSchool(ctx, { x: 2, z: -8, y: -1.2, r: 5, n: 40, color: 0xffe04a, size: 0.25 });
    fishSchool(ctx, { x: -8, z: -4, y: -1.6, r: 3, n: 25, color: 0x6ad8ff, size: 0.2 });
    const corals = placeOnTerrain(ctx, 90 * F(), { x: 0, z: -10, w: 60, d: 50 }, (x, z, h) => h < -1.5, 0.6, 1.4);
    scatter(ctx, coralGeo(), stdMat({ vertexColors: true, roughness: 0.7 }), corals, { shadow: false });
    palms(ctx, 12, { x: 60, z: -90, w: 40, d: 40 }, (x, z, h) => h > 0.5, 1, 1.4);
    addBirds(ctx, { x: 20, z: -40, y: 26, n: 6, r: 40 });
  },

  '13'(ctx) {
    raft(ctx);
    // 喀斯特峰林
    const peakG = new THREE.LatheGeometry(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return new THREE.Vector2(Math.max(0.02, Math.pow(1 - t, 0.55) * (1 + Math.sin(t * 9) * 0.04)), t * 2.2); }), 14);
    displace(peakG, 0.06, 3, 1);
    const pg = colorize(peakG, 0x5a7a50);
    const c = pg.attributes.color, p = pg.attributes.position;
    for (let i = 0; i < c.count; i++) { const y = p.getY(i); const k = 0.75 + Math.sin(p.getX(i) * 7 + y * 4) * 0.15 + y * 0.08; c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k * 0.95); }
    const peaks = [];
    for (let i = 0; i < 70; i++) {
      const z = 60 - ctx.rnd() * 560, side = ctx.rnd() > 0.5 ? 1 : -1;
      const x = Math.sin(z * 0.012) * 18 + side * (40 + ctx.rnd() * 200);
      const s = 18 + ctx.rnd() * 26;
      peaks.push({ x, y: -6, z, s, sy: 1.6 + ctx.rnd() * 1.2, r: ctx.rnd() * TAU });
    }
    scatter(ctx, pg, stdMat({ vertexColors: true, roughness: 0.95 }), peaks, { shadow: false });
    const bam = placeOnTerrain(ctx, 60 * F(), { x: 0, z: -100, w: 200, d: 300 }, (x, z, h) => h > 0.4, 0.8, 1.3);
    scatter(ctx, bambooGeo(), foliageMaterial(), bam);
    trees(ctx, 'karstTree', 90, { x: 0, z: -120, w: 220, d: 340 }, (x, z, h) => h > 0.5 && h < 14, 0.8, 1.4, undefined, false);
    plants(ctx, 'shrub', 160, { x: 0, z: -120, w: 200, d: 320 }, (x, z, h) => h > 0.3 && h < 10, 2.6, 4.6);
    plants(ctx, 'fern', 200, { x: 0, z: -120, w: 200, d: 320 }, (x, z, h) => h > 0.2 && h < 8, 2.4, 4);
    plants(ctx, 'mossRock', 40, { x: 0, z: -120, w: 200, d: 320 }, (x, z, h) => h > -0.8 && h < 0.8, 0.8, 2);
    addBirds(ctx, { x: 0, z: -80, y: 34, n: 8, r: 50 });
    addDucks(ctx, { x: 10, z: -40, n: 4, r: 6 });
    heronNear(ctx, 0, -60, 60);
    // 遠處另一艘竹筏
    const far = new THREE.Group();
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 5), stdMat({ color: 0x8a9050 })); far.add(fr);
    const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.8, 3, 6), stdMat({ color: 0x2a2a2a })); man.position.y = 0.7; far.add(man);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.25, 12), stdMat({ color: 0xc0a060 })); hat.position.y = 1.3; far.add(hat);
    far.position.set(-14, 0.1, -60); far.rotation.y = 0.3; ctx.root.add(far);
    ctx.animate((t) => { far.position.y = ctx.world.waveAt(-14, -60, t) + 0.1; });
  },

  '14'(ctx) {
    yacht(ctx);
    // 沉船
    const wg = new THREE.Group();
    const hull = boatHull(46, 10, 7, 0x3a3430, 0.3); hull.material = stdMat({ color: 0x3a3430, roughness: 1 }); wg.add(hull);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 8), stdMat({ color: 0x4a4038, roughness: 1 })); tower.position.set(0, 5, 10); wg.add(tower);
    for (const z of [-8, 4]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 14, 6), stdMat({ color: 0x3a3028 })); m.position.set(0, 9, z); m.rotation.z = 0.2; wg.add(m); }
    wg.position.set(4, -14, -26); wg.rotation.set(0.05, 0.7, 0.32); ctx.root.add(wg);
    // 聲納脈衝
    let last = 0;
    ctx.animate((t) => { if (t - last > 3.2) { last = t; ctx.world.ripples.spawn(ctx.vehicle.group.position.x, 0.05, ctx.vehicle.group.position.z, 60, 3, 0.25); } });
    for (let i = 0; i < 3; i++) { const isl = new THREE.Mesh(displace(new THREE.ConeGeometry(30 + i * 10, 20 + i * 6, 12, 3), 0.15, 0.1, i), stdMat({ color: 0x4a6a3a, roughness: 1 })); isl.position.set(-200 + i * 180, 0, -400 - i * 60); ctx.root.add(isl); }
  },

  '15'(ctx) {
    // 島底岩體
    const under = new THREE.ConeGeometry(24, 46, 24, 6, true); under.rotateX(Math.PI); under.translate(0, -23.2, 0);
    displace(under, 0.12, 0.25, 4);
    const um = new THREE.Mesh(colorize(under, 0x4a4450), stdMat({ vertexColors: true, roughness: 0.95, flatShading: true })); um.castShadow = true; ctx.root.add(um);
    grass(ctx, 900, { x: 0, z: 0, w: 46, d: 46 }, (x, z, h) => h > -1 && Math.hypot(x - 8, z - 4) > 3.5, 0x4d8a3e, 0.5);
    const flowers = placeOnTerrain(ctx, 140 * F(), { x: 0, z: 0, w: 40, d: 40 }, (x, z, h) => h > -1, 0.6, 1);
    scatter(ctx, colorize(new THREE.IcosahedronGeometry(0.08, 0).translate(0, 0.25, 0), 0xffd0f0), stdMat({ vertexColors: true, emissive: 0xff8ad8, emissiveIntensity: 0.8 }), flowers, { shadow: false });
    trees(ctx, 'blossom', 3, { x: -6, z: 6, w: 14, d: 10 }, (x, z, h) => h > -1, 0.9, 1.2);
    trees(ctx, 'oak', 4, { x: 0, z: 10, w: 36, d: 16 }, (x, z, h) => h > -1 && Math.hypot(x - 8, z - 4) > 5, 0.7, 1);
    plants(ctx, 'fern', 120, { x: 0, z: 0, w: 42, d: 42 }, (x, z, h) => h > -1 && Math.hypot(x - 8, z - 4) > 4 && !(Math.abs(x) < 5 && z < -2), 2, 3.2);
    plants(ctx, 'shrub', 40, { x: 0, z: 0, w: 42, d: 42 }, (x, z, h) => h > -1 && Math.hypot(x - 8, z - 4) > 4.5 && !(Math.abs(x) < 6 && z < 0), 2.2, 3.8);
    plants(ctx, 'mossRock', 14, { x: 0, z: 0, w: 42, d: 42 }, (x, z, h) => h > -1 && Math.hypot(x, z) > 14, 0.8, 1.8, { shadow: true });
    // 水晶池
    const py = ctx.heightAt(8, 4) + 0.15;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3, 32), physMat({ color: 0x5ad8ff, emissive: 0x2a9aff, emissiveIntensity: 1.2, roughness: 0.05, transmission: 0.4, transparent: true, opacity: 0.85 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(8, py, 4); ctx.root.add(pool);
    ctx.addCollider(8, 4, 3);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; crystal(ctx, { x: 8 + Math.cos(a) * 3.4, y: py + 0.5, z: 4 + Math.sin(a) * 3.4, color: i % 2 ? 0x8fd8ff : 0xc08aff, s: 0.6 + ctx.rnd() * 0.8 }); }
    ctx.addLight(new THREE.Vector3(8, py + 1.5, 4), 0x5ad8ff, 8, 12);
    // 雲瀑
    const edgeA = Math.atan2(4, 22);
    cascade(ctx, { x: Math.cos(edgeA) * 21.5, y: -19, z: Math.sin(edgeA) * 21.5, w: 4, h: 19, rot: -Math.PI / 2 - edgeA + Math.PI, color: 0xd8f0ff, opacity: 0.75, glow: 0.4 });
    const stream = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 12), physMat({ color: 0x8fe0ff, emissive: 0x3aaaff, emissiveIntensity: 0.8, transparent: true, opacity: 0.8 }));
    stream.rotation.x = -Math.PI / 2; stream.rotation.z = -edgeA + Math.PI / 2; stream.position.set(15.5, py - 0.05, 5.2); ctx.root.add(stream);
    // 浮空小島
    for (let i = 0; i < 6; i++) {
      const a = ctx.rnd() * TAU, r = 60 + ctx.rnd() * 120;
      const ig = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.5, 1, 10), stdMat({ color: 0x4d8a3e })); ig.add(top);
      const bot = new THREE.Mesh(displace(new THREE.ConeGeometry(4.5, 10, 10, 3).rotateX(Math.PI).translate(0, -5.5, 0), 0.12, 0.4, i), stdMat({ color: 0x4a4450, flatShading: true })); ig.add(bot);
      const s = 0.6 + ctx.rnd() * 1.5; ig.scale.setScalar(s);
      const y0 = -8 + ctx.rnd() * 30;
      ig.position.set(Math.cos(a) * r, y0, Math.sin(a) * r); ctx.root.add(ig);
      ctx.animate((t) => { ig.position.y = y0 + Math.sin(t * 0.3 + i) * 1.2; });
    }
    for (const [x, z] of [[-4, -12], [4, -14]]) lantern(ctx, { x, y: ctx.heightAt(x, z) + 0.6, z, color: 0xffd08a, intensity: 3, range: 6 });
    ctx.scene.add(createParticles({ count: 500, area: [80, 30, 80], center: [0, 5, 0], color: 0xbfd8ff, size: 0.08, mode: 0, speed: 0.3 }));
  },
};

function fabricMat() { return M('chairFab', () => stdMat({ color: 0x2a5a8a, roughness: 0.9 })); }
