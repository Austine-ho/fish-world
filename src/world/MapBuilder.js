import { AudioEngine } from '../core/AudioEngine.js';
import { Reward } from '../gameplay/Rewards.js';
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
import { paintTex } from './Paint.js';
import { prismaticSpring, mudPots, sinterTerraces, fumarole, boardwalk, warnSign } from './Volcano.js';
import { placeTrees, isTreeKind } from './RealTrees.js';
import { placeNature, natureReady } from './Nature.js';
import { tentA, campfireReal, logSeat, questBoard, fallenLog, rowboat } from './Landmarks.js';
import { addDeer, addHeron, addDucks, addBirds, addDragonflies } from './Wildlife.js';
import { placePalms } from './RealPalm.js';
import { spiritTree, skyLanterns, skyManta, ruinArch, sportfishGear, yachtCabin, wreckMast, diveBuoy, whale, flyingFish, waterBuffalo, archBridge, pavilion, villaHut, plungePool, tikiTorches, deckLounger, kayak, dolphins, petals, glassIgloo, iceShanty, reindeer, snowmobile, stringLights, lavaCracks, sulfurVent, geyser, lavaBombs, basaltColumns, concreteRubble, survivorCamp, signGantry, hangingVines, lilyField, propRoots, floatLanterns, crateTex, trawlerExtras, distantShip, caravan, ksar, stoneWell, potteryJars, dateClusters, sandPlumes, laserShow, foodStall, vendingMachine, drones, mooredBoat, cables, puddles, bats, drips, explorerCamp, seaTurtle, stingray, beachBits, outrigger, sailboat, reefSurf, wildflowers, chalet, marmot, ibex, eagle, cairn, prayerFlags, findCliff, stream, rayToWater, bungalow, hammock, bedouinTent, camel, brassLantern, glowworms, glowShrooms, stiltHouse, chineseHouse, cormorant, hkShopfront, neonImage, fireflyTrees, nightEyes, waterMist, auroraGlow } from './Extras.js';
import { buildShrimpPond, buildTidalFlat } from './ThemeMaps.js';
import { tower, tvTower, hillsWithLights, blinker, photoMat, hullTex, bambooTex, weaveTex } from './CityKit.js';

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
  const hull = boatHull(15, 5, 3, 0x7a2a22); hull.material = stdMat({ map: hullTex('#7a2a22', '#1e2226', { rust: 1.2 }), roughness: 0.6, metalness: 0.25 }); hull.position.y = -0.3; hull.castShadow = true; g.add(hull);
  const stripe = boatHull(15.1, 5.05, 0.4, 0xe8e0d0); stripe.material = stdMat({ map: hullTex('#e8e0d0', '#e8e0d0', { rust: 0.8 }), roughness: 0.5 }); stripe.position.y = 1.0; g.add(stripe);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 12.5), photoMat('deck_steel', 2.2, 6, { color: 0xa8b0a8, metalness: 0.4 })); deck.position.set(0, 1.2, -0.8); deck.receiveShadow = true; g.add(deck);
  const cabinM = stdMat({ map: hullTex('#e0ddd5', '#d0ccc4', { rust: 0.7 }), roughness: 0.6 });
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 3.2), cabinM); cab.position.set(0, 2.4, 4.4); cab.castShadow = true; g.add(cab);
  // 互動：拉響汽笛（船上的座標是船身本地座標）
  ctx.addInteract({ fun: 'horn', x: 0, z: 2.2, r: 1.8, label: '拉響汽笛', use: (game) => { AudioEngine.horn?.(); game.player.shake = Math.max(game.player.shake || 0, 0.04); game.toast?.('嗚——！汽笛聲穿過暴風雨，遠方的船也回了一聲。'); setTimeout(() => AudioEngine.horn?.(), 2600); } });
  const win = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.7, 2.6), stdMat({ color: 0x223, emissive: 0xffc070, emissiveIntensity: 1.2 })); win.position.set(0, 3.0, 4.4); g.add(win);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4, 0.15, 3.6), stdMat({ map: paintTex('#8a2a22', { seams: null, rust: 0.8, grime: 0.3, size: 256, seed: 41 }), roughness: 0.6 })); roof.position.set(0, 3.7, 4.4); g.add(roof);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 8, 8), stdMat({ color: 0x555, metalness: 0.7, roughness: 0.4 })); mast.position.set(0, 5, 1.5); mast.castShadow = true; g.add(mast);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6, 6), mast.material); boom.rotation.x = 1.1; boom.position.set(0, 6, -0.8); g.add(boom);
  // 甲板雜物：漁網堆、繩捲、救生圈、魚箱、浮球
  const nt = weaveTex().clone(); nt.repeat.set(7, 5); nt.needsUpdate = true;
  const netM = stdMat({ map: nt, color: 0xd8703a, roughness: 1 });
  for (let i = 0; i < 2; i++) { const net = new THREE.Mesh(displace(new THREE.SphereGeometry(0.9, 20, 12, 0, TAU, 0, Math.PI / 2), 0.4, 3.5, i), netM); net.scale.set(0.9, 0.42, 1.2); net.position.set(i ? -1.2 : 1.2, 1.26, -4.5); net.castShadow = true; g.add(net); }
  const ropeM = stdMat({ color: 0xc8b078, roughness: 1 });
  for (const [rx, rz] of [[-1.6, 0.8], [1.7, -6.2]]) { for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.32 - k * 0.04, 0.04, 6, 20), ropeM); r.rotation.x = Math.PI / 2; r.position.set(rx, 1.3 + k * 0.07, rz); g.add(r); } }
  const ringM = stdMat({ color: 0xff5a1a, roughness: 0.6 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.09, 8, 20), ringM); ring.position.set(1.83, 2.3, 4.4); ring.rotation.y = Math.PI / 2; g.add(ring);
  const crateM = stdMat({ map: crateTex(), roughness: 0.55 });
  for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.32, 0.5), crateM); c.position.set(-1.5 + (i % 2) * 0.8, 1.42 + Math.floor(i / 2) * 0.33, -1.8); c.castShadow = true; g.add(c); }
  const buoyM = stdMat({ color: 0xff7a2a, roughness: 0.5 });
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.35, 4, 10), buoyM); b.position.set(i % 2 ? 2.62 : -2.62, 0.75, 0.5 - (i >> 1) * 2.4); g.add(b); }
  rail(g, [[-2.2, 2.6], [-2.2, -5.5], [0, -7.4], [2.2, -5.5], [2.2, 2.6]], 2.2, stdMat({ color: 0xcfcfcf, metalness: 0.6, roughness: 0.35 }));
  // 探照燈
  const spot = new THREE.SpotLight(0xfff2d8, 120, 90, 0.22, 0.5, 1.2);
  spot.position.set(0, 4, 3.0); g.add(spot); g.add(spot.target);
  const beam = createLightShaft({ radiusTop: 0.15, radiusBottom: 7, height: 60, color: 0xfff2d8, intensity: 0.16, noise: true });
  beam.position.copy(spot.position); g.add(beam);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.5, 10), stdMat({ color: 0x222, emissive: 0xfff0d0, emissiveIntensity: 1.2 })); lamp.position.copy(spot.position); g.add(lamp);
  ctx.animate((t) => {
    const a = Math.sin(t * 0.35) * 1.1;
    const dir = new THREE.Vector3(Math.sin(a), -0.28, -Math.cos(a)).normalize();
    spot.target.position.copy(spot.position).addScaledVector(dir, 40);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  });
  // 甲板工作燈：桅杆與駕駛艙前方兩盞，暴風雨夜也看得到甲板
  for (const [lx, ly, lz] of [[0, 6.2, 1.2], [0, 4.2, 1.6]]) {
    // 光源放在燈具前方 1.6 m，艙壁不會被打成一片白；燈具本身貼在艙壁上
    ctx.addLight(new THREE.Vector3(lx, ly, lz - 1.8), 0xfff0d8, 8, 16, g);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.3), new THREE.MeshBasicMaterial({ color: 0xc8bca8 })); bulb.position.set(lx, ly, 2.62); g.add(bulb);
  }
  trawlerExtras(ctx, g);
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
  { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.6, 5), woodMat('#9a7a58')); pole.position.set(0, 0.9, -1.9); pole.rotation.x = 0.5; g.add(pole); }
  lantern(ctx, { x: 0, y: 1.45, z: -2.35, parent: g, color: 0xffb060, intensity: 6, range: 12, scale: 0.6 });
  registerVehicle(ctx, g, { length: 4.8, beam: 1.1, draft: -0.12, pitchK: 0.4, rollK: 0.3, drift: true, rects: [{ x: 0, z: 0, y: 0.06, w: 0.6, d: 3.4 }] });
}

function raft(ctx) {
  const g = new THREE.Group();
  const geos = [];
  for (let i = 0; i < 9; i++) {
    const c = new THREE.CylinderGeometry(0.13, 0.13, 6.4, 12, 8); c.rotateX(Math.PI / 2); c.translate(-1.05 + i * 0.265, 0, 0);
    const p = c.attributes.position, uv = c.attributes.uv;
    for (let k = 0; k < p.count; k++) { const z = p.getZ(k); if (z < -2.6) p.setY(k, p.getY(k) + (-(z + 2.6)) * 0.35); uv.setY(k, uv.getY(k) * 4 + i * 0.37); }
    geos.push(c);
  }
  const bam = new THREE.Mesh(mergeGeometries(geos), stdMat({ map: bambooTex(), roughness: 0.55 })); bam.geometry.computeVertexNormals(); bam.castShadow = true; bam.receiveShadow = true; g.add(bam);
  // 麻繩綁紮
  const ropeM = stdMat({ color: 0x8a7048, roughness: 1 });
  for (const z of [-2, 0, 2]) for (let k = 0; k < 3; k++) { const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 6), ropeM); tie.rotation.z = Math.PI / 2; tie.position.set(0, 0.13, z + (k - 1) * 0.06); g.add(tie); }
  // 竹篷（編織竹蓆）
  const wt = weaveTex().clone(); wt.repeat.set(9, 6); wt.needsUpdate = true;
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.6, 20, 1, true, 0, Math.PI), stdMat({ map: wt, roughness: 1, side: THREE.DoubleSide }));
  canopy.rotation.x = Math.PI / 2; canopy.rotation.y = Math.PI / 2; canopy.rotation.z = Math.PI / 2; canopy.position.set(0, 0.6, 2.0); canopy.castShadow = true; g.add(canopy);
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), photoMat('planks', 0.3, 0.3, { color: 0x8a6a48 })); stool.position.set(0.6, 0.3, 0.2); g.add(stool);
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.35, 14, 1, true), stdMat({ map: weaveTex(), side: THREE.DoubleSide, roughness: 1 })); basket.position.set(-0.7, 0.32, 0.6); g.add(basket);
  const jar = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.16, 0.02], [0.2, 0.15], [0.17, 0.3], [0.1, 0.36], [0.11, 0.4]].map(([a2, b2]) => new THREE.Vector2(a2, b2)), 14), stdMat({ color: 0x6a4a30, roughness: 0.5 })); jar.position.set(-0.8, 0.13, -0.4); g.add(jar);
  // 竹竿吊紅紙燈籠
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.6, 6), stdMat({ map: bambooTex(), roughness: 0.6 })); pole.position.set(0.9, 0.9, -2.6); pole.rotation.z = -0.15; g.add(pole);
  const lan = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0xc8301a, emissive: 0xff5a2a, emissiveIntensity: 1.2, roughness: 0.8 })); paper.scale.y = 0.85; lan.add(paper);
  const capM = stdMat({ color: 0x1a1210 });
  for (const yy of [0.17, -0.17]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), capM); cap.position.y = yy; lan.add(cap); }
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.04, 0.2, 6), new THREE.MeshStandardMaterial({ color: 0xd8a020 })); tassel.position.y = -0.3; lan.add(tassel);
  lan.position.set(1.05, 1.45, -2.6); g.add(lan);
  ctx.addLight(new THREE.Vector3(1.05, 1.45, -2.6), 0xff7a3a, 4, 7, g);
  ctx.animate((t) => { lan.rotation.z = Math.sin(t * 1.3) * 0.08; });
  // 小凳上擱著一支竹笛（走到旁邊才會出現「吹竹笛」）
  { const fl = new THREE.Group(); const fm = stdMat({ map: bambooTex(), color: 0xd8c890, roughness: 0.5 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 10), fm); tube.rotation.z = Math.PI / 2; fl.add(tube);
    const holeM = stdMat({ color: 0x1a1008 }); for (let k = 0; k < 6; k++) { const hh = new THREE.Mesh(new THREE.CircleGeometry(0.006, 6), holeM); hh.position.set(-0.12 + k * 0.045, 0.0185, 0); hh.rotation.x = -Math.PI / 2; fl.add(hh); }
    for (const x of [-0.26, 0.26]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.03, 10), stdMat({ color: 0x8a1a12, roughness: 0.6 })); band.rotation.z = Math.PI / 2; band.position.x = x; fl.add(band); }
    const tas = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.02, 0.14, 6), stdMat({ color: 0xc83020 })); tas.position.set(0.3, -0.07, 0); fl.add(tas);
    fl.position.set(0.6, 0.47, 0.2); fl.rotation.y = 0.5; g.add(fl); }
  // 船頭站著兩隻鸕鶿
  cormorant(g, -0.75, 0.13, -2.9, 0.3); cormorant(g, -0.25, 0.13, -3.1, -0.4);
  registerVehicle(ctx, g, { length: 6.4, beam: 2.4, draft: -0.04, pitchK: 0.5, rollK: 0.4, drift: true, rects: [{ x: 0, z: -0.6, y: 0.14, w: 2.2, d: 4.6 }] });
}

function yacht(ctx) {
  const g = new THREE.Group();
  const white = physMat({ map: paintTex('#f6f6f4', { seams: null, rust: 0.05, grime: 0.35, scratches: 0.4, size: 512, seed: 51 }), roughness: 0.25, clearcoat: 1 });
  const hull = boatHull(17, 5.2, 2.6, 0xf4f4f2, 0.4); hull.material = white; hull.position.y = 0.1; hull.castShadow = true; g.add(hull);
  const navy = boatHull(17.05, 5.25, 0.5, 0x1a2a4a, 0.4); navy.position.y = -0.85; g.add(navy);
  // 甲板一路鋪到船尾（柚木）
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 15.2), photoMat('teak_floor', 1.6, 5, { color: 0xe8c090 })); deck.position.set(0, 1.45, -0.1); deck.receiveShadow = true; g.add(deck);
  // 船身側窗、船尾游泳平台、船尾沙發
  const sideWin = physMat({ color: 0x0a1018, roughness: 0.05, metalness: 0.7, clearcoat: 1 });
  for (const sx of [-1, 1]) { const sw = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 4.5), sideWin); sw.position.set(sx * 2.42, 0.85, 2.5); sw.rotation.y = sx * 0.06; g.add(sw); }
  const swim = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 1.1), photoMat('teak_floor', 1.4, 0.4, { color: 0xe8c090 })); swim.position.set(0, 0.55, 8.9); g.add(swim);
  const cushM = photoMat('linen', 1.5, 0.4, { color: 0xf4ece0 });
  const sofa = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 0.55), cushM); sofa.position.set(0, 1.7, 7.15); sofa.castShadow = true; g.add(sofa);
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 0.16), cushM); back.position.set(0, 2.05, 7.45); g.add(back);
  for (const sx of [-1.2, 0, 1.2]) { const pil = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.1), stdMat({ color: 0x1a4a7a, roughness: 0.9 })); pil.position.set(sx, 2.0, 7.3); pil.rotation.x = -0.25; g.add(pil); }
  for (const x of [-1.2, 0, 1.2]) ctx.addCollider(x, 7.15, 0.45, g);
  // 船艙：中空、走得進去（兩側走道通到船尾，從後門進艙到駕駛台）
  yachtCabin(ctx, g, white);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.2), stdMat({ color: 0x333 })); radar.position.set(0, 4.6, 4); g.add(radar);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 6, 16, Math.PI), white); arch.position.set(0, 3.4, 4.6); g.add(arch);
  ctx.animate((t) => (radar.rotation.y = t * 2));
  rail(g, [[-2.3, 7.5], [-2.3, -5.5], [0, -8.2], [2.3, -5.5], [2.3, 7.5]], 2.35, stdMat({ color: 0xd8d8d8, metalness: 0.9, roughness: 0.15 }));
  sportfishGear(ctx, g);
  // 可走範圍：前甲板、左右側走道、船尾甲板、艙內（牆和家具用碰撞擋住）
  registerVehicle(ctx, g, { length: 17, beam: 5.2, draft: -0.2, pitchK: 0.6, rollK: 0.5, rects: [
    { x: 0, z: -2.8, y: 1.51, w: 4.2, d: 8.4 }, { x: -1.775, z: 3.5, y: 1.51, w: 0.65, d: 4.6 }, { x: 1.775, z: 3.5, y: 1.51, w: 0.65, d: 4.6 },
    { x: 0, z: 6.5, y: 1.51, w: 4.0, d: 2.0 }, { x: 0, z: 3.4, y: 1.51, w: 2.7, d: 4.3 }] });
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
    // 山屋（17, 6）周圍 9 m 內不種松樹，免得樹枝插進屋子
    const nearHut = (x, z, r) => Math.hypot(x - 17, z - 6) < r;
    trees(ctx, 'pineSnow', 220, { x: 0, z: -70, w: 300, d: 300 }, (x, z, h) => L(x, z) > 66 && h > 0.6 && h < 40 && !(Math.abs(x) < 8 && z > -8 && z < 10) && !nearHut(x, z, 9), 0.9, 1.7);
    rocks(ctx, 50, { x: 0, z: -70, w: 150, d: 150 }, (x, z, h) => L(x, z) > 56 && L(x, z) < 72, 0x76747a, 0.4, 1.8);
    const inHut = (x, z) => Math.hypot(x - 17, z - 6) < 5.2;
    grass(ctx, 420, { x: 0, z: 5, w: 90, d: 30 }, (x, z, h) => h > 0.3 && h < 4 && Math.abs(x) > 1.5 && !inHut(x, z), 0x9aa858, 0.45);
    // 高山野花：藍色龍膽、白色雪絨花、紫色風鈴、粉色高山玫瑰（成片分布）
    const meadow = (x, z, h) => h > 0.35 && h < 6 && Math.abs(x) > 1.6 && L(x, z) > 58 && !inHut(x, z);
    for (const [col, kind, n] of [[0x2a4ad8, 'cup', 260], [0xf4f2e8, 'star', 200], [0x9a5ad8, 'cup', 200], [0xe87aa8, 'star', 160], [0xf0c83a, 'star', 140]]) {
      const c = [ctx.rnd() * 60 - 30, ctx.rnd() * 20 - 4];
      const fp = placeOnTerrain(ctx, n * F(), { x: c[0], z: c[1], w: 44, d: 26 }, meadow, 1.3, 2.3);
      wildflowers(ctx, fp, scatter, col, kind);
    }
    // 阿爾卑斯山屋（陽台花箱、煙囪炊煙）、石堆、經幡
    chalet(ctx, { x: 17, z: 6, rot: -0.35 });
    cairn(ctx, { x: 4.5, z: 3.5, interact: true }); cairn(ctx, { x: -16, z: -4, n: 5 });
    prayerFlags(ctx, { x: -3, z: 12 }, { x: 9, z: 14 });
    // 遠岸岩壁瀑布：一片岩壁從湖邊升起，水流從缺口落進湖面，底部水霧與漣漪
    {
      const wx = -26, wz = -124, rot = Math.atan2(0 - wx, -2 - wz);
      const cliffG = new THREE.Group();
      const rg = (sx, sy, sz, seed) => { const g2 = new THREE.IcosahedronGeometry(1, 3); displace(g2, 0.22, 1.6, seed); g2.scale(sx, sy, sz); return colorize(g2, 0x6a6a68); };
      const parts = [[-9, 7, 0, 8, 10, 5], [9, 8, -1, 8, 11, 5], [-4, 14, -3, 7, 6, 5], [4, 15, -3, 7, 6, 5], [-16, 4, 2, 6, 6, 5], [16, 5, 1, 6, 7, 5], [0, 19, -5, 9, 5, 5]];
      parts.forEach(([px, py, pz, sx, sy, sz], i) => { const m = new THREE.Mesh(rg(sx, sy, sz, i + 3), rockMat()); m.position.set(px, py - 3, pz); m.castShadow = true; m.receiveShadow = true; cliffG.add(m); });
      cliffG.position.set(wx, 0, wz); cliffG.rotation.y = rot; ctx.root.add(cliffG);
      const off = new THREE.Vector3(0, 0, 3.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      cascade(ctx, { x: wx + off.x, y: -0.4, z: wz + off.z, w: 5.5, h: 19, rot });
      const off2 = new THREE.Vector3(0, 0, 1.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      cascade(ctx, { x: wx + off2.x, y: 14, z: wz + off2.z, w: 3.5, h: 9, rot });
      const bx = wx + off.x * 1.6, bz = wz + off.z * 1.6;
      ctx.scene.add(createParticles({ count: 90, area: [10, 4, 6], center: [bx, 1.5, bz], color: 0xffffff, size: 2.2, mode: 2, speed: 0.7, additive: false, opacity: 0.22, soft: 1 }));
      let lastR = 0; ctx.animate((t) => { if (t - lastR > 0.7) { lastR = t; ctx.world.ripples?.spawn(bx + (Math.random() - 0.5) * 4, 0.05, bz + (Math.random() - 0.5) * 3, 6, 2, 0.3); } });
    }
    // 野生動物：土撥鼠、羱羊、老鷹
    marmot(ctx, { x: 6, z: 2.2, rot: 2.6 }); marmot(ctx, { x: -5.5, z: 1.5, rot: -2.4 }); marmot(ctx, { x: 11, z: -1, rot: 2 });
    for (const [k, ry] of [[0.55, 0.4], [-0.75, -0.6]]) { const c = findCliff(ctx, 0, -70, -Math.PI / 2 + k, 60, 200, 8); if (c) ibex(ctx, { x: c.x2, z: c.z2, y: c.top, rot: ry }); }
    eagle(ctx, { x: 0, z: -80, y: 65, r: 80 });
    // 湖面晨霧、草地上的蝴蝶
    ctx.scene.add(createParticles({ count: 90, area: [110, 2.5, 80], center: [0, 1.2, -75], color: 0xf4f8ff, size: 9, mode: 2, speed: 0.15, additive: false, opacity: 0.07, soft: 1 }));
    ctx.scene.add(createParticles({ count: 40, area: [40, 1.5, 20], center: [0, 1.2, 6], color: 0xfff0a0, size: 0.09, mode: 3, speed: 0.8 }));
    // 第一關同一套：青苔岩石、灌木、蕨類、小松樹、營地與野鳥
    const open2 = (x, z) => !(Math.abs(x) < 6 && z > -10 && z < 12) && !nearHut(x, z, 6.5);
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
    const corals = placeOnTerrain(ctx, 200 * F(), { x: 0, z: 0, w: 120, d: 120 }, (x, z, h) => h < -1.25 && h > -3, 0.5, 1.0);
    corals.forEach((p) => { p.y -= 0.15; p.s = Math.min(p.s, (-p.y - 0.35) / 1.2); });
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
    // 度假水上屋：沿島外圍水深處擺三棟，木棧道接回沙灘
    for (const a of [Math.PI * 0.15, Math.PI * 0.62, Math.PI * 1.05]) {
      const w = rayToWater(ctx, 0, 0, a, 1.6);
      if (!w) continue;
      const bx = w.x + Math.cos(a) * 4, bz = w.z + Math.sin(a) * 4;
      // 前門（-z）朝島、後露台（+z）朝外海，棧道才不會從屋子中間穿過去
      bungalow(ctx, { x: bx, z: bz, rot: Math.atan2(Math.cos(a), Math.sin(a)), walkTo: w.shore });
    }
    // 椰樹間的吊床、沙灘躺椅
    const pa = pts.find((p) => p.x === -7), pb = pts.find((p) => p.x === -11);
    if (pa && pb) hammock(ctx, pa, pb, 1.1);
    const lm = stdMat({ color: 0xf4f0e8, roughness: 0.9 });
    for (const [lx, lz, lr, tw] of [[-1.8, 3.2, 0.3 + Math.PI, 0x2a8ab0], [-4.2, 3.4, 0.2 + Math.PI, 0xe8604a]]) deckLounger(ctx, { x: lx, y: ctx.heightAt(lx, lz) - 0.02, z: lz, rot: lr, towel: tw });
    brassLantern(ctx, ctx.root, -2.2, ctx.heightAt(-2.2, 1.2) + 0.2, 1.2, true, 'lantern');
    // 潟湖裡的海龜、魟魚；沙灘海星貝殼；邊架艇；礁緣碎浪；遠方帆船；軍艦鳥
    seaTurtle(ctx, { x: 4, z: -26, r: 7 }); seaTurtle(ctx, { x: -22, z: -8, r: 5, speed: 0.06 }); seaTurtle(ctx, { x: 18, z: 20, r: 6, y: -1.3 });
    stingray(ctx, { x: -8, z: -30, r: 9 }); stingray(ctx, { x: 26, z: -4, r: 6, y: -1.5 });
    const bits = []; for (let i = 0; i < 40; i++) { const a = ctx.rnd() * TAU, r = 12.5 + ctx.rnd() * 3; bits.push({ x: Math.cos(a) * r, z: Math.sin(a) * r }); }
    beachBits(ctx, bits.filter((p) => ctx.heightAt(p.x, p.z) > 0.05));
    outrigger(ctx, { x: 6.5, z: -10.5, rot: 0.9 });
    reefSurf(ctx, { r: 58.5, w: 4 });
    sailboat(ctx, { x: -100, z: -260, dir: 1, speed: 0.7 }); sailboat(ctx, { x: 150, z: -330, dir: -1, speed: 0.5 });
    addBirds(ctx, { x: 20, z: -60, y: 26, n: 4, r: 40 });
  },

  '04'(ctx) {
    // 洞頂穹窿（天窗開口）
    const dome = new THREE.SphereGeometry(37, 56, 28, 0, TAU, 0.11, Math.PI / 2 - 0.11);
    displace(dome, 0.06, 0.25, 2);
    const domeM = photoMat('cave_wet_rock', 9, 4, { color: 0x9aa4a0, side: THREE.DoubleSide, normalScale: new THREE.Vector2(1.6, 1.6), emissive: 0x1e4a46, emissiveIntensity: 1.5 });
    domeM.emissiveMap = domeM.map;
    const dm = new THREE.Mesh(dome, domeM); dm.position.set(0, -1, -8); dm.scale.set(1, 0.78, 1); dm.castShadow = true; dm.receiveShadow = true; ctx.root.add(dm);
    const ceil = (x, z) => { const r = Math.hypot(x, z + 8); return -1 + 0.78 * Math.sqrt(Math.max(0, 37 * 37 - r * r)); };
    // 天窗光柱
    const shaft = createLightShaft({ radiusTop: 4, radiusBottom: 7.5, height: 30, color: 0xfff4dc, intensity: 0.45, noise: true });
    shaft.position.set(0, 28, -8); ctx.root.add(shaft);
    // 天窗聚光：只照亮正下方的水潭與岸邊（洞壁不會被太陽直射）
    const spot = new THREE.SpotLight(0xfff0d8, 0, 60, 0.32, 0.7, 1.2); spot.position.set(0, 30, -8); spot.target.position.set(0, 0, -8);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); ctx.scene.add(spot); ctx.scene.add(spot.target);
    ctx.onLighting((st) => {
      const d = st.sunDir.y > 0.05 ? st.sunDir : st.lightDir;
      shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().setY(Math.max(d.y, 0.6)).normalize());
      shaft.material.uniforms.uInt.value = (st.sunDir.y > 0 ? 0.17 : 0.06);
      spot.intensity = (st.sunDir.y > 0 ? 900 : 160); spot.color.copy(st.lightColor);
      shaft.material.uniforms.uColor.value.copy(st.lightColor).lerp(new THREE.Color(0x9af0e0), 0.45);   // 光穿過潮濕洞氣，帶一點青綠
    });
    // 鐘乳石／石筍
    const stal = new THREE.ConeGeometry(0.45, 3, 10, 8); displace(stal, 0.12, 2.5, 4); stal.rotateX(Math.PI); stal.translate(0, -1.5, 0);
    const sp = [];
    for (let i = 0; i < 90; i++) { const a = ctx.rnd() * TAU, r = 6 + ctx.rnd() * 26; const x = Math.cos(a) * r, z = -8 + Math.sin(a) * r; sp.push({ x, y: ceil(x, z) + 0.3, z, s: 0.5 + ctx.rnd() * 1.4, r: 0 }); }
    scatter(ctx, stal, photoMat('cave_flowstone', 1, 2, { color: 0x6e6a64, emissive: 0x0a2420, emissiveIntensity: 1 }), sp);
    const sgm = placeOnTerrain(ctx, 40, { x: 0, z: -8, w: 60, d: 60 }, (x, z, h) => h > 0.6 && h < 6 && Math.hypot(x, z - 4) > 4, 0.4, 1.2);
    { const sg = new THREE.ConeGeometry(0.55, 2.4, 12, 10); displace(sg, 0.22, 2.6, 9); const sg2 = new THREE.ConeGeometry(0.3, 1.4, 8, 5); displace(sg2, 0.12, 3, 2); sg2.translate(0.45, -0.4, 0.2);
      scatter(ctx, merge([sg.translate(0, 1.1, 0), sg2]), photoMat('cave_flowstone', 1, 2, { color: 0x6e6a64 }), sgm); }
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
    // 洞頂螢光蟲（像一片星空）＋地面螢光菇
    const gw = [];
    for (let i = 0; i < 1400 * F(); i++) { const a = ctx.rnd() * TAU, r = Math.sqrt(ctx.rnd()) * 30; const x = Math.cos(a) * r, z = -8 + Math.sin(a) * r; gw.push({ x, y: ceil(x, z) - 0.2, z }); }
    glowworms(ctx, gw);
    const shroom = placeOnTerrain(ctx, 220 * F(), { x: 0, z: -8, w: 64, d: 64 }, (x, z, h) => h > 0.2 && h < 6 && Math.hypot(x, z - 4) > 5 && Math.hypot(x - 5, z - 7.5) > 2.5, 0.6, 1.6);
    glowShrooms(ctx, shroom, scatter);
    // 天窗邊的地下瀑布落進深潭、鐘乳石滴水、蝙蝠、探險營地、潭面水霧
    cascade(ctx, { x: 7, y: -0.3, z: -22, w: 2.2, h: 22, rot: -0.35, color: 0xd8fff4, glow: 0.2 });
    ctx.scene.add(createParticles({ count: 60, area: [5, 2.5, 4], center: [7, 1, -21], color: 0xe8fff8, size: 1.4, mode: 2, speed: 0.6, additive: false, opacity: 0.2, soft: 1 }));
    { let lr = 0; ctx.animate((t) => { if (t - lr > 0.5) { lr = t; ctx.world.ripples?.spawn(7 + (Math.random() - 0.5) * 2, 0.04, -21 + Math.random() * 1.5, 3, 1.6, 0.3); } }); }
    const dsp = [];
    for (let i = 0; i < 14; i++) { const a = ctx.rnd() * TAU, r = 3 + ctx.rnd() * 13; const x = Math.cos(a) * r, z = -14 + Math.sin(a) * r; const bh = ctx.heightAt(x, z); dsp.push({ x, z, top: ceil(x, z) - 1.5, bottom: Math.max(bh, 0), water: bh < 0 }); }
    drips(ctx, dsp);
    bats(ctx, { x: 0, y: 20, z: -8, n: 12, r: 9 });
    explorerCamp(ctx, { x: 5, z: 7.5, rot: -0.5 });
    ctx.scene.add(createParticles({ count: 50, area: [26, 1.5, 26], center: [0, 0.8, -14], color: 0xbff8f0, size: 5, mode: 2, speed: 0.1, additive: false, opacity: 0.05, soft: 1 }));
    ctx.scene.add(createParticles({ count: 260, area: [50, 20, 50], center: [0, 6, -8], color: 0x6affe0, size: 0.07, mode: 0, speed: 0.25 }));
    ctx.scene.add(createParticles({ count: 200, area: [10, 26, 10], center: [0, 12, -8], color: 0xfff4dc, size: 0.05, mode: 0, speed: 0.2 }));
  },

  '05'(ctx) {
    // 前景補光（優先佔用光源名額，手機也保得住）：冷白＋鈉燈暖色，地面與貨櫃看得清楚，不再整片洋紅
    [[-7, 5, 3, 0x9ad0ff], [7, 5, 3, 0xffc890], [0, 6, 12, 0xffb070]].forEach(([x, y, z, c]) => ctx.addLight(new THREE.Vector3(x, y, z), c, 18, 18));
    ctx.world.wetRough = 0.32;
    const cols = [0xb5432f, 0x2f6ab5, 0x2f9a6a, 0xd8a02a, 0x6a3ab0, 0xc0c0c0, 0x1f4a7a, 0x8a3a2a];
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (10 + ((i / 2) | 0) % 5 * 6.3), z = 8 + Math.floor(i / 10) * 3;
      const stack = 1 + (ctx.rnd() * 3 | 0);
      for (let k = 0; k < stack; k++) container(ctx, { x, y: 1.4 + k * 2.6, z, rot: (ctx.rnd() - 0.5) * 0.03, color: cols[(ctx.rnd() * cols.length) | 0] });
      ctx.addCollider(x - 2, z, 1.6); ctx.addCollider(x + 2, z, 1.6);
    }
    for (let i = 0; i < 6; i++) container(ctx, { x: -30 + i * 12, y: 1.4, z: 20, color: cols[i % cols.length] });
    // 碼頭地面：黃色警戒線、繫船柱、油桶火爐、木棧板與魚箱
    const yl = new THREE.Mesh(new THREE.PlaneGeometry(78, 0.25), new THREE.MeshStandardMaterial({ color: 0xd8b02a, roughness: 0.6 })); yl.rotation.x = -Math.PI / 2; yl.position.set(0, 1.405, -1.0); ctx.root.add(yl);
    const yl2 = yl.clone(); yl2.position.z = 4.6; ctx.root.add(yl2);
    for (let x = -36; x <= 36; x += 6) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.6, 10), stdMat({ color: 0x2a2a2a, metalness: 0.6, roughness: 0.5 })); b.position.set(x, 1.7, -1.4); ctx.root.add(b); }
    const drumM = stdMat({ map: hullTex('#5a3a28', '#3a2418', { rust: 1.4 }), roughness: 0.8, metalness: 0.4 });
    const drum = (x, z, fire) => {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 16, 1, fire), drumM); d.position.set(x, 1.95, z); d.castShadow = true; ctx.root.add(d); ctx.addCollider(x, z, 0.5);
      if (fire) campfireReal(ctx, { x, z, y: 2.3, bare: true, power: 0.55, range: 10 });
    };
    drum(-6.5, 5.2, true); drum(-7.4, 5.8, false); drum(5.5, 5.8, false); drum(6.3, 5.2, false);
    const crateM = stdMat({ map: crateTex(), roughness: 0.55 });
    for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 0.55), crateM); c.position.set(2.5 + (i % 3) * 0.85, 1.58 + Math.floor(i / 3) * 0.36, 4.4); c.castShadow = true; ctx.root.add(c); }
    const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 1.0), woodMat('#8a6a48')); pallet.position.set(-5.6, 1.47, 3.2); ctx.root.add(pallet);
    // 起重機
    const craneM = stdMat({ color: 0xd8a02a, metalness: 0.45, roughness: 0.55 }, { surface: { flat: 'deck_steel', steep: 'corrugated_metal', scale: 0.8, photo: 0.55 } });
    for (const cx of [-26, 26]) {
      const cg = new THREE.Group();
      for (const [lx, lz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 18, 0.5), craneM); leg.position.set(lx, 9, lz); cg.add(leg); }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 34), craneM); beam.position.set(0, 18, -8); cg.add(beam);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2, 1.6, 2), stdMat({ color: 0x333, emissive: 0xffd0a0, emissiveIntensity: 0.5 })); cab.position.set(0, 16.6, -14); cg.add(cab);
      cg.position.set(cx, 1.4, 6); cg.traverse((o) => (o.castShadow = true)); ctx.root.add(cg);
      blinker(ctx, cx, 21, -10, 3);
      ctx.addCollider(cx - 3, 3, 0.6); ctx.addCollider(cx + 3, 3, 0.6); ctx.addCollider(cx - 3, 9, 0.6); ctx.addCollider(cx + 3, 9, 0.6);
    }
    // 對岸天際線：每棟造型、立面、窗光都不同，部分頂樓有 LED 燈飾與燈光秀，後面是山＋山腰燈火，再加一座電視塔地標
    const kinds = ['setback', 'cyl', 'taper', 'slant', 'twin', 'box', 'setback', 'box'];
    const styles = ['curtain', 'grid', 'ribbon', 'fins', 'curtain', 'grid'];
    const tones = ['#ffd8a0', '#fff2dc', '#cfe2ff'];
    const leds = [0x3affff, 0xff3df0, 0xffe83a, 0x7a5aff, 0x3aff8a, 0xff8a3a];
    const neon = [['漁港', '#ff3df0', 'NIGHT MARKET'], ['拉麵', '#3affff', 'RAMEN 24H'], ['電魚', '#ffe83a', 'VOLT FISH'], ['港', '#ff5a3a', 'HARBOR 7'], ['夜釣', '#7a5aff', 'AFTERLIGHT'], ['酒', '#3aff8a', 'BAR']];
    let x0 = -150; const laserO = [];
    for (let i = 0; x0 < 150; i++) {
      const w = 12 + ctx.rnd() * 14, d = 12 + ctx.rnd() * 10;
      const mid = 1 - Math.min(1, Math.abs(x0) / 150);
      const h = 24 + ctx.rnd() * 50 + mid * ctx.rnd() * 90;
      const z = -100 - ctx.rnd() * 28 - (i % 3) * 14;
      const kind = kinds[(ctx.rnd() * kinds.length) | 0], style = styles[(ctx.rnd() * styles.length) | 0];
      tower(ctx, { x: x0 + w / 2, z, y: 1.4, w, d, h, kind, style, lit: [0.15, 0.25, 0.35][i % 3], tone: tones[i % 3], tint: [0xffffff, 0xd8d8e0, 0xe8e0d0, 0xc0c8d8][i % 4], led: ctx.rnd() < 0.55 ? leds[i % leds.length] : null, show: i % 5 === 2, spire: h > 95, seed: i + 1 });
      if (h > 45 && laserO.length < 6 && i % 3 === 0) laserO.push({ x: x0 + w / 2, y: 1.4 + h, z });
      if (i % 2 === 0 && h > 30) { const n = neon[(i / 2 | 0) % neon.length]; neonSign(ctx, { x: x0 + w / 2, y: 8 + ctx.rnd() * Math.min(20, h - 16), z: z + d / 2 + 0.3, text: n[0], sub: n[2], color: n[1], w: 6 + ctx.rnd() * 3 }); }
      x0 += w + 2 + ctx.rnd() * 6;
    }
    tvTower(ctx, { x: 62, z: -170, y: 1.4, h: 150 });
    // 港灣燈光秀（雷射）、空中無人機、港內漁船
    laserShow(ctx, laserO);
    drones(ctx, { x: 0, z: -80, y: 30, n: 6, r: 70 });
    mooredBoat(ctx, { x: -12, z: -6, rot: 1.5, color: '#2a5a8a' }); mooredBoat(ctx, { x: 14, z: -7.5, rot: 1.7, color: '#8a2a2a' }); mooredBoat(ctx, { x: 30, z: -5.5, rot: 1.45, color: '#2a6a4a' });
    // 碼頭邊大排檔、販賣機、積水倒影、架空電線
    foodStall(ctx, { x: 8.5, z: 4.4, y: 1.4, rot: Math.PI });
    vendingMachine(ctx, { x: -2.6, z: 5.6, y: 1.4, rot: Math.PI, color: 0xd8302a }); vendingMachine(ctx, { x: -1.5, z: 5.6, y: 1.4, rot: Math.PI, color: 0x2a6ad8 });
    puddles(ctx, [[-4, 1.4, 1.5, 1.6], [3, 1.4, 2.6, 2.2], [11, 1.4, 1.0, 1.4], [-14, 1.4, 2.4, 2], [18, 1.4, 3, 1.8], [-24, 1.4, 1.2, 2.4]]);
    cables(ctx, [[[-18, 8.6, 1.5], [5, 8.6, 1.5]], [[5, 8.6, 1.5], [22, 8.6, 1.5]], [[-18, 8.3, 1.5], [-26, 19, 6]], [[22, 8.3, 1.5], [26, 19, 6]]]);
    ctx.scene.add(createParticles({ count: 160, area: [40, 0.3, 14], center: [0, 1.5, 3], color: 0xdfe8ff, size: 0.05, mode: 2, speed: 2, additive: true, opacity: 0.6 }));
    hillsWithLights(ctx, { z: -300, span: 900, n: 11 });
    neonSign(ctx, { x: -11, y: 6.2, z: 9.2, text: '釣具', sub: 'TACKLE', color: '#3affff', w: 3.5, rot: 0 });
    neonSign(ctx, { x: 17, y: 3.6, z: 6.7, text: '鮮魚', sub: 'FRESH', color: '#ff3df0', w: 3.2, rot: 0 });
    for (const x of [-18, 5, 22]) {
      streetLight(ctx, { x, y: 1.4, z: 1.5, color: 0xffd0a0 });
      const cone = createLightShaft({ radiusTop: 0.2, radiusBottom: 3, height: 5.5, color: 0xffd0a0, intensity: 0.1 });
      cone.position.set(x + 1.2, 7.3, 1.5); ctx.root.add(cone);
    }
    // 身後的港式街屋：一樓店面、霓虹圖案招牌、樓上窗戶亮暗不同（轉身就看得到城市的生活感）
    { const neons = ['fish', 'noodles', 'cocktail', 'dragon', 'crab', 'teacup', 'lotus', 'arrow']; let k = 0;
      for (const sx of [-6, 0, 6]) hkShopfront(ctx, { x: sx, z: 14.5, y: 1.4, w: 5.6, floors: 4, rot: Math.PI, neon: neons[k++ % 8], tile: k % 2 ? 'grimy_tiles' : 'brick_grime', seed: k });
      for (let sx = -36; sx <= 36; sx += 6.4) { if (Math.abs(sx) < 10) continue; hkShopfront(ctx, { x: sx, z: 26, y: 1.4, w: 6, floors: 5 + (k % 3), rot: Math.PI, neon: neons[k++ % 8], tile: ['grimy_tiles', 'brick_grime', 'posters_wall'][k % 3], seed: k }); }
      // 紙箱堆與塑膠凳
      const cb = photoMat('cardboard', 1, 1, { color: 0xd8c0a0 });
      for (const [bx, bz, n] of [[-3.2, 11.2, 4], [3.6, 11.5, 3]]) for (let i = 0; i < n; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.5), cb); c.position.set(bx + (i % 2) * 0.62, 1.63 + Math.floor(i / 2) * 0.46, bz + (ctx.rnd() - 0.5) * 0.1); c.rotation.y = (ctx.rnd() - 0.5) * 0.3; c.castShadow = true; ctx.root.add(c); }
      for (const [sx, sz, c] of [[7.2, 6.4, 0xd83a2a], [9.6, 6.2, 0x2a6ad8], [8.4, 7.2, 0xd83a2a]]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.45, 12), stdMat({ color: c, roughness: 0.4 })); st.position.set(sx, 1.63, sz); ctx.root.add(st); }
    }
    // 港內來回的渡輪（燈火通明）
    const ferry = new THREE.Group();
    const fh = new THREE.Mesh(new THREE.BoxGeometry(22, 3, 7), stdMat({ map: hullTex('#e8e4dc', '#2a5a3a', { rust: 0.3, stripe: '#c83a2a' }), roughness: 0.6 })); ferry.add(fh);
    const fd = new THREE.Mesh(new THREE.BoxGeometry(17, 2.6, 6), stdMat({ color: 0xe8e4dc, emissive: 0xffd8a0, emissiveIntensity: 0.6, emissiveMap: null })); fd.position.y = 2.8; ferry.add(fd);
    const fw = new THREE.Mesh(new THREE.BoxGeometry(17.1, 0.8, 6.1), new THREE.MeshBasicMaterial({ color: 0xffe0b0, toneMapped: false })); fw.position.y = 2.9; ferry.add(fw);
    ctx.root.add(ferry);
    ctx.animate((t) => { const k = (t * 0.012) % 2, s = k < 1 ? k : 2 - k; ferry.position.set(-140 + s * 280, 0.6 + Math.sin(t) * 0.1, -62); ferry.rotation.y = k < 1 ? 0 : Math.PI; });
    ctx.scene.add(createParticles({ count: 120, area: [80, 16, 60], center: [0, 6, -20], color: 0xbfd8ff, size: 0.05, mode: 0, speed: 0.2 }));
  },

  '06'(ctx) {
    const D = (x, z) => Math.hypot(x, z + 24);
    // 貝都因帳篷營地（地毯、坐墊、銅燈籠）與駱駝
    bedouinTent(ctx, { x: -10, z: -2, rot: 0.9 });
    camel(ctx, { x: 13, z: -5, rot: -1.2, sit: true });
    camel(ctx, { x: 16.5, z: -8, rot: -2.2 });
    camel(ctx, { x: -14.5, z: 4, rot: 2.4 });
    const palms = placeOnTerrain(ctx, 26, { x: 0, z: -24, w: 70, d: 70 }, (x, z, h) => D(x, z) > 21 && D(x, z) < 34 && h > 0.2 && !(Math.abs(x) < 5 && z > -6), 0.8, 1.3);
    placePalms(ctx, palms, scatter);
    dateClusters(ctx, palms);
    // 遠方沙丘：駝隊剪影走過稜線、土磚古堡、稜線風沙；營地旁水井與陶罐
    caravan(ctx, { z: -60, x0: -50, x1: 50, n: 6, speed: 1.0 });
    ksar(ctx, { x: -62, z: -92, rot: 0.55, s: 1.1 });
    ksar(ctx, { x: 85, z: -120, rot: -0.5, s: 0.8 });
    { const cr = []; for (let k = 0; k < 400 && cr.length < 7; k++) { const a = -Math.PI / 2 + (ctx.rnd() - 0.5) * 2.6, r = 70 + ctx.rnd() * 70; const x = Math.cos(a) * r, z = -24 + Math.sin(a) * r; const h = ctx.heightAt(x, z); if (h > ctx.heightAt(x, z + 4) + 0.8 && h > ctx.heightAt(x, z - 4) + 0.3) cr.push({ x, y: h, z }); } sandPlumes(ctx, cr); }
    stoneWell(ctx, { x: -4, z: 3 });
    potteryJars(ctx, [[-6.2, 0.6, 1.2], [-6.8, 1.2, 0.9], [-5.8, 1.5, 0.7, 1.4], [-12.5, 0.5, 1.1], [-13, 1.2, 0.8]]);
    // 水邊草叢＋沙地乾灌木（取代一根根直線的蘆葦）
    grass(ctx, 220, { x: 0, z: -24, w: 64, d: 64 }, (x, z, h) => h > 0.15 && h < 0.9 && D(x, z) < 30 && !(Math.abs(x) < 4 && z > -6) && Math.hypot(x + 10, z + 2) > 4.8 && Math.hypot(x + 4, z - 3) > 1.8, 0x8a8a4a, 0.7);
    trees(ctx, 'dryBush', 50, { x: 0, z: -24, w: 110, d: 110 }, (x, z, h) => D(x, z) > 22 && h > 0.4 && !(Math.abs(x) < 6 && z > -8), 0.8, 1.5);
    addBirds(ctx, { x: 0, z: -40, y: 30, n: 6, r: 40 });
    heronNear(ctx, 0, -24, 40);
    rocks(ctx, 20, { x: 0, z: -24, w: 100, d: 100 }, (x, z, h) => D(x, z) > 22 && h > 0, 0xb08a5a, 0.5, 2.5);
    // 帳篷與燈籠
    // 營火旁改由貝都因帳篷營地代替原本的三角帳篷
    campfireReal(ctx, { x: 5.5, z: 5 });
    logSeat(ctx, { x: 5.6, z: 7, rot: -0.2 });
    const tg = new THREE.Group();
    // 營火旁的遮陽棚：帆布頂（真布紋、中間微微下垂）＋帶樹皮的木柱
    const sg = new THREE.PlaneGeometry(5, 4, 10, 8); { const q = sg.attributes.position; for (let k = 0; k < q.count; k++) { const u = q.getX(k) / 2.5, v = q.getY(k) / 2; q.setZ(k, -(1 - u * u) * (1 - v * v) * 0.22); } sg.computeVertexNormals(); }
    const roof = new THREE.Mesh(sg, photoMat('canvas_tent', 2, 2, { color: 0xc88a5a, side: THREE.DoubleSide }));
    roof.rotation.x = -Math.PI / 2 + 0.1; roof.position.y = 2.4; tg.add(roof);
    for (const [x, z] of [[-2.3, -1.8], [2.3, -1.8], [-2.3, 1.8], [2.3, 1.8]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 2.5, 7), photoMat('mangrove_bark', 0.2, 1, { color: 0x8a6a4a })); p.position.set(x, 1.2, z); tg.add(p); }
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), stdMat({ map: fabricTex('#7a2a2a', '#c09030') })); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.03; tg.add(rug);
    tg.position.set(-9, ctx.heightAt(-9, 6), 6); tg.traverse((o) => (o.castShadow = true)); ctx.root.add(tg);
    lantern(ctx, { x: -9, y: ctx.heightAt(-9, 6) + 2.1, z: 6, color: 0xffa040 });
    ctx.scene.add(createParticles({ count: 300, area: [80, 8, 80], center: [0, 2, -10], color: 0xffc080, size: 0.04, mode: 0, speed: 0.6, follow: true }));
  },

  '07'(ctx) {
    trawler(ctx);
    distantShip(ctx, { x: -160, z: -220, speed: 1.2 }); distantShip(ctx, { x: 200, z: -340, speed: -0.8, big: true });
    addBirds(ctx, { x: 0, z: 4, y: 9, n: 5, r: 10 });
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
    // 漁村高腳屋：找淺水處擺兩棟
    let built = 0;
    for (let k = 0; k < 400 && built < 2; k++) {
      const a = ctx.rnd() * TAU, r = 14 + ctx.rnd() * 14, hx = Math.cos(a) * r, hz = Math.sin(a) * r - 6;
      const hh = ctx.heightAt(hx, hz);
      if (hh > -1.4 && hh < -0.3) { stiltHouse(ctx, { x: hx, z: hz, rot: Math.atan2(-hx, -hz) }); built++; }
    }
    ctx.scene.add(createParticles({ count: 420, area: [70, 5, 70], center: [0, 1.6, 0], color: 0xd8ff6a, size: 0.12, mode: 3, speed: 0.6 }));
    ctx.scene.add(createParticles({ count: 90, area: [70, 1.5, 70], center: [0, 0.5, 0], color: 0xc8d0c8, size: 4, mode: 0, speed: 0.1, additive: false, opacity: 0.04, follow: true, soft: 1 }));
    // 睡蓮荷花田、近處氣根、漂流水燈、更多螢火蟲
    const lp = []; for (let i = 0; i < 260 * F(); i++) { const a = ctx.rnd() * TAU, r = 3.5 + ctx.rnd() * 26; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (ctx.heightAt(x, z) < -0.25) lp.push({ x, z, s: 0.6 + ctx.rnd() * 0.8 }); }
    lilyField(ctx, lp);
    const rp = placeOnTerrain(ctx, 60 * F(), { x: 0, z: 0, w: 70, d: 70 }, (x, z, h) => Math.hypot(x, z) > 7 && h > -1.8 && h < -0.2, 0.8, 1.6);
    propRoots(ctx, rp);
    floatLanterns(ctx, { n: 26, r: 28 });
    // 同步閃爍的螢火蟲樹、水邊反光的動物眼睛、水面低霧
    fireflyTrees(ctx, mangPts.filter((p) => { const d = Math.hypot(p.x, p.z); return d > 12 && d < 34; }).slice(0, 7).map((p) => ({ ...p, y: -0.5 })));
    // 動物眼睛：鱷魚貼著水面（紅）、樹上的貓頭鷹與猴子（黃），都在紅樹林樹下或樹枝間
    { const eyes = []; const cand = mangPts.filter((p) => { const d = Math.hypot(p.x, p.z); return d > 9 && d < 42; });
      cand.slice(0, 14).forEach((p, i) => { const a = ctx.rnd() * TAU, croc = i % 3 === 0; const ox = Math.cos(a) * (croc ? 1.8 : 0.6), oz = Math.sin(a) * (croc ? 1.8 : 0.6); eyes.push([p.x + ox, croc ? 0.1 : 1.6 + ctx.rnd() * 2, p.z + oz, croc ? 0.26 : 0.15, croc ? 1 : 0]); });
      nightEyes(ctx, eyes); }
    waterMist(ctx, { r: 55, y: 0.25, n: 3, opacity: 0.22 });
    ctx.scene.add(createParticles({ count: 160, area: [24, 3, 24], center: [0, 1.2, 0], color: 0xe8ff6a, size: 0.16, mode: 3, speed: 0.5, follow: true }));
  },

  '09'(ctx) {
    // 高架橋：柏油路面＋混凝土側面（照片材質），斷口不規則
    const conc = stdMat({ color: 0x9a968e, roughness: 0.9 }, Quality.level === 'low' ? {} : { surface: { flat: 'asphalt', steep: 'concrete', scale: 0.35, photo: 0.75 } });
    const pillarM = stdMat({ color: 0xa8a49c, roughness: 0.9 }, Quality.level === 'low' ? {} : { surface: { flat: 'concrete', steep: 'concrete', scale: 0.4, photo: 0.8 } });
    const deckG = new THREE.BoxGeometry(82, 1, 10, 30, 1, 2);
    const p = deckG.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (Math.abs(x) > 39) p.setX(i, x + (ctx.rnd() - 0.5) * 3); }
    deckG.computeVertexNormals();
    const deck = new THREE.Mesh(deckG, conc); deck.position.set(0, 5, 0); deck.castShadow = true; deck.receiveShadow = true; ctx.root.add(deck);
    for (const x of [-30, -10, 10, 30]) { const pil = new THREE.Mesh(new THREE.BoxGeometry(2, 9, 3), pillarM); pil.position.set(x, 0.5, 0); pil.castShadow = true; ctx.root.add(pil); }
    // 車道標線（褪色）
    const lineM = new THREE.MeshStandardMaterial({ color: 0xd8d0b0, roughness: 0.8, transparent: true, opacity: 0.55 });
    for (let x = -38; x < 38; x += 6) { const l = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.15), lineM); l.rotation.x = -Math.PI / 2; l.position.set(x, 5.505, 0); ctx.root.add(l); }
    const gm = new THREE.MeshStandardMaterial({ map: graffitiTex(2), roughness: 0.9 });
    const gm2 = new THREE.MeshStandardMaterial({ map: graffitiTex(3), roughness: 0.9 });
    for (const [z, m] of [[-4.85, gm], [4.85, gm2]]) for (let x = -36; x < 36; x += 8) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 0.3), m); wall.position.set(x + 4, 5.75, z); wall.castShadow = true; ctx.root.add(wall);
    }
    ctx.addPlatform({ x: 0, z: 0, y: 5.5, w: 78, d: 9.2, rot: 0, anchor: 'center' });
    // 橋面：雜草、碎石、棄置的車與紐澤西護欄
    const tufts = []; for (let i = 0; i < 140 * F(); i++) tufts.push({ x: (ctx.rnd() - 0.5) * 76, y: 5.5, z: (ctx.rnd() > 0.5 ? 1 : -1) * (2.8 + ctx.rnd() * 1.8), s: 0.5 + ctx.rnd() * 0.7 });
    scatter(ctx, grassGeo(0x5a7a34, 0.5), grassMaterial(), tufts, { shadow: false });
    const rub = []; for (let i = 0; i < 40; i++) rub.push({ x: (ctx.rnd() - 0.5) * 74, y: 5.55, z: (ctx.rnd() - 0.5) * 8, s: 0.15 + ctx.rnd() * 0.35, r: ctx.rnd() * TAU });
    concreteRubble(ctx, rub.map((r) => ({ ...r, s: r.s * 1.6 })), scatter);
    const bushPts = []; for (let i = 0; i < 10; i++) bushPts.push({ x: (ctx.rnd() - 0.5) * 70, y: 5.5, z: (ctx.rnd() > 0.5 ? 1 : -1) * (3.6 + ctx.rnd() * 0.6), s: 0.6 + ctx.rnd() * 0.5, r: ctx.rnd() * TAU });
    if (Quality.level !== 'low') placeTrees(ctx, 'bush', bushPts, scatter, { shadow: true });
    const barM = stdMat({ color: 0xb8b4aa, roughness: 0.9 }, Quality.level === 'low' ? {} : { surface: { flat: 'concrete', steep: 'concrete', scale: 0.5, photo: 0.8 } });
    for (const [x, z, r] of [[-14, -2.6, 0.2], [-11, -2.9, -0.1], [18, 2.4, 0.4], [24, -1.5, 1.2]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.4, 0.8, 4, 1), barM); b.rotation.y = Math.PI / 4; b.scale.set(1, 1, 5); const g2 = new THREE.Group(); g2.add(b); g2.position.set(x, 5.9, z); g2.rotation.y = r; ctx.root.add(g2); ctx.addCollider(x, z, 0.9);
    }
    const rustCar = (x, y, z, rot, col, tilt = 0) => {
      const g2 = new THREE.Group();
      const bodyM = stdMat({ map: hullTex(col, '#3a2a20', { rust: 2 }), roughness: 0.7, metalness: 0.3 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(4, 0.8, 1.8), bodyM); body.position.y = 0.6; g2.add(body);
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 1.6), bodyM); top.position.set(-0.2, 1.3, 0); g2.add(top);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.4, 1.62), stdMat({ color: 0x1a2228, roughness: 0.2, metalness: 0.5 })); glass.position.set(-0.2, 1.35, 0); g2.add(glass);
      for (const [wx, wz] of [[-1.3, 0.85], [1.3, 0.85], [-1.3, -0.85], [1.3, -0.85]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 12), stdMat({ color: 0x1a1a1a, roughness: 0.9 })); w.rotation.x = Math.PI / 2; w.position.set(wx, 0.34, wz); g2.add(w); }
      g2.position.set(x, y, z); g2.rotation.set(0, rot, tilt); g2.traverse((o) => (o.castShadow = true)); ctx.root.add(g2); return g2;
    };
    rustCar(-22, 5.5, 1.6, 0.25, '#4a6a8a'); ctx.addCollider(-22, 1.6, 1.8);
    rustCar(30, 5.5, -2.2, -0.6, '#8a3a2a'); ctx.addCollider(30, -2.2, 1.8);
    // 倖存者營地（帆布棚、油桶火、晾衣繩、太陽能板）、傾斜的路牌門架、橋邊垂藤
    survivorCamp(ctx, { x: 9, y: 5.5, z: 2.6 });
    campfireReal(ctx, { x: 12.2, z: 0.6, y: 5.5, bare: true, power: 0.5, range: 9 });
    { const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.8, 14, 1, true), stdMat({ map: hullTex('#3a3a3a', '#3a3a3a', { rust: 2.5 }), roughness: 0.7, metalness: 0.4, side: THREE.DoubleSide })); drum.position.set(12.2, 5.9, 0.6); ctx.root.add(drum); ctx.addCollider(12.2, 0.6, 0.5); }
    signGantry(ctx, { x: -6, y: 5.5, z: 0, tilt: 0.1 });
    { const vl = []; for (let i = 0; i < 40; i++) { const side = i % 2 ? 5.05 : -5.05; vl.push([(ctx.rnd() - 0.5) * 76, 5.4, side, 1.5 + ctx.rnd() * 3.5, 0]); } hangingVines(ctx, vl); }
    // 水下道路與車
    const rt = roadTex(); rt.repeat.set(1, 12);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(18, 400), stdMat({ map: rt, roughness: 0.9 })); road.rotation.x = -Math.PI / 2; road.rotation.z = Math.PI / 2; road.position.set(0, -2.55, -20); road.receiveShadow = true; ctx.root.add(road);
    const road2 = new THREE.Mesh(new THREE.PlaneGeometry(18, 400), stdMat({ map: rt, roughness: 0.9 })); road2.rotation.x = -Math.PI / 2; road2.position.set(12, -2.54, 0); road2.receiveShadow = true; ctx.root.add(road2);
    bus(ctx, { x: -15, y: -2.6, z: -14, rot: 0.3, tilt: 0.12 });
    for (const [x, z, t] of [[-8, -11, 0.3], [6, -11, -0.25], [20, -29, 0.4], [-24, -29, 0]]) streetLight(ctx, { x, y: -2.6, z, tilt: t, on: false });
    const carCols = ['#8a2a2a', '#2a4a8a', '#c8c8c8', '#2a6a4a'];
    for (let i = 0; i < 6; i++) rustCar(-30 + i * 11 + ctx.rnd() * 3, -2.6, -22 + (ctx.rnd() - 0.5) * 6, ctx.rnd() * 0.6, carCols[i % 4], (ctx.rnd() - 0.5) * 0.2);
    // 半淹大樓：造型、立面、顏色各不同，頂樓斷裂、長滿藤蔓，頂上長出樹
    const kinds = ['box', 'setback', 'slant', 'box', 'twin', 'cyl'];
    const styles = ['grid', 'brick', 'ribbon', 'grid', 'fins', 'curtain'];
    const tints = [0xe8e4dc, 0xd8c8a8, 0xffffff, 0xc8ccd0, 0xe0d0c0, 0xb8c0c0];
    const roofTrees = [], roofShrub = [];
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      const x = -80 + i * 11 + ctx.rnd() * 3, w = 9 + ctx.rnd() * 6, d = 9 + ctx.rnd() * 3, h = 12 + ctx.rnd() * 32;
      const z = side > 0 ? -45 - ctx.rnd() * 20 : 30 + ctx.rnd() * 15;
      const k = kinds[i % kinds.length], bk = 3 + ctx.rnd() * 4;
      const { top } = tower(ctx, { x, z, y: -2.6, w, d, h, kind: k, style: styles[(i * 7) % styles.length], tint: tints[i % tints.length], ruin: true, broken: bk, seed: i + 30 });
      if (k === 'box' || k === 'slant' || k === 'setback') {
        const n = 1 + (ctx.rnd() * 3 | 0);
        const ww = k === 'setback' ? w * 0.4 : w * 0.35;
        for (let j = 0; j < n; j++) roofTrees.push({ x: x + (ctx.rnd() - 0.5) * ww, y: top - bk * 0.55, z: z + (ctx.rnd() - 0.5) * ww, s: 0.45 + ctx.rnd() * 0.35, r: ctx.rnd() * TAU });
        for (let j = 0; j < 4; j++) roofShrub.push({ x: x + (ctx.rnd() - 0.5) * ww * 1.6, y: top - bk * 0.6, z: z + (ctx.rnd() - 0.5) * ww * 1.6, s: 2 + ctx.rnd() * 2, r: ctx.rnd() * TAU });
      }
    }
    if (Quality.level !== 'low') placeTrees(ctx, 'oak', roofTrees, scatter, { shadow: false });
    placeNature(ctx, 'shrub', roofShrub, scatter, {});
    // 漂浮雜物、海鷗
    const debrisM = woodMat('#6a5440');
    for (let i = 0; i < 14; i++) {
      const dx = (ctx.rnd() - 0.5) * 90, dz = -8 - ctx.rnd() * 50;
      const db = new THREE.Mesh(new THREE.BoxGeometry(0.6 + ctx.rnd() * 1.8, 0.12, 0.25 + ctx.rnd() * 0.4), debrisM); db.rotation.y = ctx.rnd() * TAU; ctx.root.add(db);
      ctx.animate((t) => { db.position.set(dx + Math.sin(t * 0.05 + i) * 2, ctx.world.waveAt(dx, dz, t) + 0.02, dz); });
    }
    addBirds(ctx, { x: 0, z: -30, y: 30, n: 10, r: 40 });
    ctx.scene.add(createParticles({ count: 120, area: [60, 10, 60], center: [0, 6, -10], color: 0xffffff, size: 0.04, mode: 0, speed: 0.3, follow: true }));
  },

  '10'(ctx) {
    // 岸邊營地：營火照亮腳邊，帳篷、木頭座椅
    campfireReal(ctx, { x: -3.5, z: 3.2, power: 1.5, range: 18 });
    logSeat(ctx, { x: -3.3, z: 5.0, rot: 0.1 }); logSeat(ctx, { x: -5.4, z: 2.6, rot: 1.5 });
    tentA(ctx, { x: -8, z: 6.5, rot: 0.6, color: '#7a4a2a' });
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
    // 岸邊岩縫熔岩紋、藍色硫磺火焰與硫磺結晶、間歇泉、玄武岩柱、火山口噴火山彈
    lavaCracks(ctx, [[3, 7, 7], [-9, 9, 8], [9, 3, 6], [-14, -2, 7], [14, -10, 8], [-2, 23, 7], [-20, 6, 9], [20, 2, 8]]);
    sulfurVent(ctx, { x: 7.5, z: -1.5, s: 1.1 }); sulfurVent(ctx, { x: -11, z: -4, s: 1.3 }); sulfurVent(ctx, { x: 22, z: -20, s: 1.6 }); sulfurVent(ctx, { x: -24, z: -18, s: 1.5 });
    geyser(ctx, { x: 14, z: 4, every: 8, h: 10 });
    basaltColumns(ctx, { x: -16, z: 8, n: 22, r: 3.2 }); basaltColumns(ctx, { x: 18, z: 12, n: 16, r: 2.6 });
    lavaBombs(ctx, { x: 70, y: peakY + 4, z: -190 });
    // 地熱景觀（參考黃石與冰島 Hverir）：彩虹溫泉＋木棧道、冒泡泥漿池、白色石灰華梯田、硫磺噴氣孔
    const pc = [8, 14], pr = 3.2;
    const poolY = prismaticSpring(ctx, { x: pc[0], z: pc[1], r: pr });
    const bw0 = [1.5, 5.5], bdir = [(pc[0] - bw0[0]) / Math.hypot(pc[0] - bw0[0], pc[1] - bw0[1]), (pc[1] - bw0[1]) / Math.hypot(pc[0] - bw0[0], pc[1] - bw0[1])];
    const bw1 = [pc[0] - bdir[0] * (pr + 1.2), pc[1] - bdir[1] * (pr + 1.2)];
    boardwalk(ctx, [bw0, bw1], { minY: (x, z) => poolY + 0.08 - Math.max(0, Math.hypot(x - pc[0], z - pc[1]) - (pr + 0.8)) * 0.3 });
    warnSign(ctx, { x: bw0[0] - 1.1, z: bw0[1] + 0.2, rot: Math.PI + 0.4 });
    mudPots(ctx, { x: -11, z: 16 });
    sinterTerraces(ctx, { x: -30, z: -6, toward: [0, -30], n: 5 });
    for (const [fx, fz, fs] of [[30, 8, 1], [-34, 12, 1.1], [32, -36, 1.2], [-36, -30, 1.2], [-4, 26, 0.9], [62, 30, 2.4], [-72, -8, 2.6], [-50, -78, 2.2], [48, -96, 2.4]]) fumarole(ctx, { x: fx, z: fz, s: fs });
    for (const [fx, fz] of [[7.5, -1.5], [-11, -4], [22, -20], [-24, -18]]) fumarole(ctx, { x: fx, z: fz, s: 0.8, smoke: false });
    ctx.scene.add(createParticles({ count: 110, area: [56, 6, 50], center: [0, 2, -36], color: 0xeae4e0, size: 5, mode: 2, speed: 0.4, additive: false, opacity: 0.06, soft: 1 }));
    ctx.scene.add(createParticles({ count: 200, area: [80, 30, 80], center: [40, 15, -120], color: 0xff7a2a, size: 0.25, mode: 2, speed: 0.8 }));
    ctx.scene.add(createParticles({ count: 80, area: [4, 3, 4], center: [10, 0.5, -38], color: 0xfff0a0, size: 0.1, mode: 2, speed: 1.5, additive: false, opacity: 0.7 }));
  },

  '11'(ctx) {
    tentA(ctx, { x: 7, z: 3, rot: -0.6, color: '#5a6a7a' });
    campfireReal(ctx, { x: -3.5, z: 2.5, power: 0.4, range: 7 });   // 冰面很亮會反光，火光壓低
    logSeat(ctx, { x: -3.4, z: 4.3, rot: 0.1 });
    // 掃開積雪的一大片黑冰，映出流動的極光；極光把整片雪地染成淡綠
    // 邊緣用不規則的雪堆淡出（不是一條硬邊）
    const iceEdge = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, r = 100 + Math.sin(a * 5) * 8 + Math.sin(a * 13 + 1) * 5 + (ctx.rnd() - 0.5) * 6; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill();
      const t = new THREE.CanvasTexture(c); const blur = document.createElement('canvas'); blur.width = blur.height = 256; const bg = blur.getContext('2d'); bg.filter = 'blur(10px)'; bg.drawImage(c, 0, 0); return new THREE.CanvasTexture(blur); };
    { const bi = new THREE.Mesh(new THREE.CircleGeometry(24, 64), photoMat('clear_ice', 6, 6, { color: 0x1a2a3a, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.92, depthWrite: false })); bi.material.alphaMap = iceEdge(); bi.rotation.x = -Math.PI / 2; bi.scale.set(1, 0.6, 1); bi.position.set(0, 0.6, -22); bi.receiveShadow = true; ctx.root.add(bi); }
    auroraGlow(ctx, { x: 0, z: -22, r: 24, y: 0.62 });
    // 冰洞邊緣：鑿開的碎冰塊一圈（不規則、霧面，不發光）
    const iceChunk = displace(new THREE.IcosahedronGeometry(0.5, 1), 0.25, 2.5, 3);
    const chunks = [];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + ctx.rnd() * 0.15, r = 1.45 + ctx.rnd() * 0.35; chunks.push({ x: Math.cos(a) * r, y: 0.3, z: -5 + Math.sin(a) * r, s: 0.35 + ctx.rnd() * 0.3, sy: 0.45, r: ctx.rnd() * TAU }); }
    for (let i = 0; i < 9; i++) { const a = ctx.rnd() * TAU, r = 2.2 + ctx.rnd() * 1.4; chunks.push({ x: Math.cos(a) * r, y: 0.32, z: -5 + Math.sin(a) * r, s: 0.2 + ctx.rnd() * 0.25, sy: 0.6, r: ctx.rnd() * TAU }); }
    scatter(ctx, colorize(iceChunk, 0xd6e6f0), stdMat({ vertexColors: true, roughness: 0.55, metalness: 0 }), chunks, { receive: true });
    // 冰洞周圍一大片清透黑冰：看得到冰裡的裂紋與氣泡（被掃掉雪的地方）
    { const ice = new THREE.Mesh(new THREE.RingGeometry(1.42, 7, 48, 2), photoMat('clear_ice', 0.43, 0.43, { color: 0xc8e0f8, roughness: 0.28, metalness: 0.02, transparent: true, opacity: 0.95, emissive: 0x4a7aa0, emissiveIntensity: 0.5 }));
      ice.material.emissiveMap = ice.material.map;
      ice.rotation.x = -Math.PI / 2; ice.position.set(0, ctx.heightAt(3, -5) + 0.03, -5); ice.renderOrder = 1; ice.receiveShadow = true; ctx.root.add(ice); }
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
    lantern(ctx, { x: 2.6, y: 0.55, z: -2.4, color: 0xffc070, intensity: 0.6, range: 4, scale: 0.8 });
    snowField(ctx);
    // 極光玻璃屋、遠處冰釣小屋聚落（亮窗與煙囪煙）、馴鹿、雪地摩托、營地串燈、其他冰洞的小旗
    glassIgloo(ctx, { x: -14, z: -14, r: 2.8 });
    iceShanty(ctx, { x: 18, z: -22, color: '#c83a2a', rot: -0.5, enter: true }); iceShanty(ctx, { x: 27, z: -14, color: '#e0b030', rot: -1.1 }); iceShanty(ctx, { x: 10, z: -34, color: '#2a6ab0', rot: -0.2 });
    reindeer(ctx, { x: -20, z: 8, rot: 1.2 }); reindeer(ctx, { x: -23, z: 11, rot: 2.2 }); reindeer(ctx, { x: -17.5, z: 12, rot: 0.4 });
    snowmobile(ctx, { x: 9, z: 6.5, rot: 2.4 });
    stringLights(ctx, [[7, 2.1, 3], [3, 2.4, 6], [-1.5, 2.3, 6.5], [-6, 2.2, 4.5]]);
    { const pm = stdMat({ color: 0x5a4a3a }); for (const [px, pz] of [[3, 6], [-1.5, 6.5], [-6, 4.5]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 5), pm); p.position.set(px, ctx.heightAt(px, pz) + 1.1, pz); ctx.root.add(p); } }
    for (const [hx, hz] of [[16, -18], [22, -26], [5, -28]]) { const hole = new THREE.Mesh(new THREE.CircleGeometry(0.4, 14), stdMat({ color: 0x0a1a2a, roughness: 0.05 })); hole.rotation.x = -Math.PI / 2; hole.position.set(hx, ctx.heightAt(hx, hz) + 0.02, hz); ctx.root.add(hole); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 4), stdMat({ color: 0x222 })); st.position.set(hx + 0.5, ctx.heightAt(hx, hz) + 0.45, hz); ctx.root.add(st); const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.18), stdMat({ color: 0xff3a1a, side: THREE.DoubleSide })); fl.position.set(hx + 0.62, ctx.heightAt(hx, hz) + 0.82, hz); ctx.root.add(fl); ctx.animate((t) => { fl.rotation.y = Math.sin(t * 3 + hx) * 0.5; }); }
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
    // 茅草屋（木板牆、茅草屋頂、百葉窗）
    villaHut(ctx, { x: 0, y: Y, z: 6, rot: Math.PI }); villaHut(ctx, { x: 15, y: Y, z: 8, rot: Math.PI });
    // 露台：插入式泳池、躺椅毛巾、提基火把、彩色串燈、獨木舟、下水梯、海豚、海面花瓣
    plungePool(ctx, { x: 14, y: Y, z: 3.6, w: 4, d: 2.2 });
    deckLounger(ctx, { x: -3.2, y: Y, z: 0.4, rot: 0.15, towel: 0x2a8ab0 }); deckLounger(ctx, { x: -1.8, y: Y, z: 0.4, rot: -0.1, towel: 0xe85a6a }); deckLounger(ctx, { x: 17.5, y: Y, z: 3.4, rot: -1.5, towel: 0xf0b020 });
    tikiTorches(ctx, [[-5.2, Y, 0.5], [5.2, Y, 0.5], [9.8, Y, 9.6], [18.2, Y, 9.6]]);
    stringLights(ctx, [[-5, Y + 1.5, -1.6], [0, Y + 1.7, -1.75], [5, Y + 1.5, -1.6], [10, Y + 1.5, 2.2], [18.2, Y + 1.5, 2.2]], [0xffd890, 0xffb070, 0xfff0c0]);
    kayak(ctx, { x: 7, z: -3.5, rot: 0.6, color: 0xffb020 }); kayak(ctx, { x: 9, z: -2.5, rot: 0.9, color: 0x2ab0a0 });
    { const lm = woodMat('#5a3a24'); for (const sx of [-0.35, 0.35]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.6, 0.06), lm); r.position.set(2.4 + sx, Y - 1, -2.05); r.rotation.x = -0.15; ctx.root.add(r); } for (let k = 0; k < 5; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.08), lm); st.position.set(2.4, Y - 0.1 - k * 0.5, -2.05 - k * 0.07); ctx.root.add(st); } }
    dolphins(ctx, { x: -6, z: -32, n: 3, every: 8 });
    petals(ctx, { n: 90, r: 12, cx: 2, cz: -6 });
    for (const [x, z] of [[-5, -1.6], [5, -1.6], [-5, 7.5], [10, 2.2], [18.2, 2.2]]) {
      const pst = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 5), woodMat('#4d3624')); pst.position.set(x, Y + 0.65, z); ctx.root.add(pst);
      lantern(ctx, { x, y: Y + 1.45, z, color: 0xffb35c, intensity: 2, range: 7 });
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
    // 互動：站在竹筏上吹一段竹笛（五聲音階的小曲，每次不同）
    { const P = [392, 440, 523, 587, 659, 784, 880]; let n = 0;
      ctx.addInteract({ fun: 'flute', x: 0.6, z: 0.2, r: 0.8, label: '拿起竹笛吹一段', use: (game) => {
        Reward.buff(game, 'treat_flute');
        const notes = []; let w = 0, i = 2 + (n++ % 3);
        for (let k = 0; k < 9; k++) { i = Math.max(0, Math.min(P.length - 1, i + [-2, -1, 1, 2, 0][(Math.random() * 5) | 0])); const d = k === 8 ? 1.2 : [0.3, 0.45, 0.6][(Math.random() * 3) | 0]; notes.push([P[i], d, w]); w += d * 0.92; }
        AudioEngine.flute?.(notes); game.toast?.(['笛聲在山谷之間迴盪。', '水牛抬起頭聽了一會兒，又低頭吃草。', '一隻鸕鶿從竹筏邊飛起來。'][(n - 1) % 3]);
      } }); }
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
    // 靠近河道的幾座高峰：近、中、遠三層剪影，霧中層層疊疊
    for (let i = 0; i < 16; i++) { const z = -30 - i * 22 - ctx.rnd() * 10, side = i % 2 ? 1 : -1; const x = Math.sin(z * 0.012) * 18 + side * (34 + ctx.rnd() * 16); peaks.push({ x, y: -5, z, s: 12 + ctx.rnd() * 10, sy: 2.4 + ctx.rnd() * 1.4, r: ctx.rnd() * TAU }); }
    scatter(ctx, pg, stdMat({ vertexColors: true, roughness: 0.95 }, Quality.level === 'low' ? {} : { surface: { flat: 'moss', steep: 'cliff', scale: 0.08, photo: 0.35 } }), peaks, { shadow: false });
    const bam = placeOnTerrain(ctx, 60 * F(), { x: 0, z: -100, w: 200, d: 300 }, (x, z, h) => h > 0.4, 0.8, 1.3);
    scatter(ctx, bambooGeo(), foliageMaterial(), bam);
    trees(ctx, 'karstTree', 90, { x: 0, z: -120, w: 220, d: 340 }, (x, z, h) => h > 0.5 && h < 14, 0.8, 1.4, undefined, false);
    plants(ctx, 'shrub', 160, { x: 0, z: -120, w: 200, d: 320 }, (x, z, h) => h > 0.3 && h < 10, 2.6, 4.6);
    plants(ctx, 'fern', 200, { x: 0, z: -120, w: 200, d: 320 }, (x, z, h) => h > 0.2 && h < 8, 2.4, 4);
    plants(ctx, 'mossRock', 40, { x: 0, z: -120, w: 200, d: 320 }, (x, z, h) => h > -0.8 && h < 0.8, 0.8, 2);
    addBirds(ctx, { x: 0, z: -80, y: 34, n: 8, r: 50 });
    addDucks(ctx, { x: 10, z: -40, n: 4, r: 6 });
    heronNear(ctx, 0, -60, 60);
    // 岸邊白牆黛瓦民居：沿河兩岸找平緩處
    let hc = 0;
    for (let k = 0; k < 600 && hc < 9; k++) {
      const hz = -20 - ctx.rnd() * 200, side = ctx.rnd() > 0.5 ? 1 : -1;
      const hx = Math.sin(hz * 0.012) * 18 + side * (16 + ctx.rnd() * 40);
      const hh = ctx.heightAt(hx, hz), hh2 = ctx.heightAt(hx + 3, hz + 3);
      if (hh > 0.5 && hh < 5 && Math.abs(hh - hh2) < 0.8) { chineseHouse(ctx, { x: hx, z: hz, rot: side > 0 ? -Math.PI / 2 : Math.PI / 2, w: 4 + ctx.rnd() * 3, lit: ctx.rnd() > 0.3 }); hc++; }
    }
    // 江中水牛、遠方石拱橋、岸邊涼亭
    for (const [bx, bz, br] of [[-9, -17, 0.8], [-12, -20, 2.2], [-7.5, -22, -0.4]]) { const xx = bx + Math.sin(bz * 0.012) * 18; waterBuffalo(ctx, { x: xx, z: bz, rot: br }); }
    archBridge(ctx, { x: Math.sin(-150 * 0.012) * 18, z: -150, span: 30, rot: 0.05, rise: 10 });
    { for (let k = 0; k < 300; k++) { const pz = -50 - ctx.rnd() * 60, px = Math.sin(pz * 0.012) * 18 + 32 + ctx.rnd() * 8; const h = ctx.heightAt(px, pz); if (h > 0.6 && h < 3 && Math.abs(h - ctx.heightAt(px + 3, pz)) < 0.6) { pavilion(ctx, { x: px, z: pz, rot: 0.3 }); break; } } }
    // 遠處另一艘竹筏
    const far = new THREE.Group();
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5, 10), stdMat({ map: bambooTex(), roughness: 0.6 })); b.rotation.x = Math.PI / 2; b.position.x = -0.65 + i * 0.26; far.add(b); }
    const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.8, 3, 6), stdMat({ color: 0x2a2a2a })); man.position.y = 0.7; far.add(man);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.25, 12), stdMat({ color: 0xc0a060 })); hat.position.y = 1.3; far.add(hat);
    cormorant(far, 0.4, 0.1, 1.6, 0.4); cormorant(far, -0.4, 0.1, -1.5, 2.6); cormorant(far, 0.3, 0.1, -0.9, -0.5);
    const flan = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffa050, toneMapped: false })); flan.position.set(0, 1.4, 2.3); far.add(flan);
    far.position.set(-14, 0.1, -60); far.rotation.y = 0.3; ctx.root.add(far);
    ctx.animate((t) => { far.position.y = ctx.world.waveAt(-14, -60, t) + 0.1; });
  },

  '14'(ctx) {
    yacht(ctx);
    ctx.vehicle.hull = [[-8.6, 0.1], [-8, 0.4], [-7, 1], [-6, 1.4], [-5, 1.9], [-4, 2.3], [-2, 2.6], [8, 2.7], [8.7, 2.7]];
    // 沉船
    const wg = new THREE.Group();
    const hull = boatHull(46, 10, 7, 0x3a3430, 0.3); hull.material = stdMat({ map: hullTex('#4a3a30', '#2a2420', { rust: 2 }), roughness: 1 }); wg.add(hull);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 8), stdMat({ map: paintTex('#5a4a40', { seams: 'grid', rust: 1, grime: 0.8, size: 512, seed: 61 }), roughness: 1 })); tower.position.set(0, 5, 10); wg.add(tower);
    for (const z of [-8, 4]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 14, 6), stdMat({ color: 0x3a3028 })); m.position.set(0, 9, z); m.rotation.z = 0.2; wg.add(m); }
    wg.position.set(4, -14, -26); wg.rotation.set(0.05, 0.7, 0.32); ctx.root.add(wg);
    // 沉船桅杆露出水面、潛水旗浮標、鯨魚噴氣躍身、飛魚、軍艦鳥
    wreckMast(ctx, { x: 16, z: -34 });
    diveBuoy(ctx, { x: 9, z: -20 }); diveBuoy(ctx, { x: -4, z: -31 });
    whale(ctx, { x: -60, z: -120, every: 16 });
    flyingFish(ctx, { x: 0, z: -40, n: 7, every: 7 });
    addBirds(ctx, { x: 16, z: -34, y: 20, n: 5, r: 16 });
    // 聲納脈衝
    let last = 0;
    ctx.animate((t) => { if (t - last > 3.2) { last = t; ctx.world.ripples.spawn(ctx.vehicle.group.position.x, 0.05, ctx.vehicle.group.position.z, 60, 3, 0.25); } });
    for (let i = 0; i < 3; i++) { const isl = new THREE.Mesh(displace(new THREE.ConeGeometry(30 + i * 10, 20 + i * 6, 16, 4), 0.15, 0.1, i), stdMat({ color: 0x5a7a4a, roughness: 1 }, { surface: { flat: 'forest', steep: 'cliff', scale: 0.1, photo: 0.5 } })); isl.position.set(-200 + i * 180, 0, -400 - i * 60); ctx.root.add(isl); }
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
    // 浮空小島：岩底被月光與水晶微微照亮、島頂草叢與發光小樹、邊緣垂下一縷發光細瀑
    const rockM = photoMat('cliff', 3, 2, { color: 0xb8b0d0, roughness: 0.9, emissive: 0x2a2450, emissiveIntensity: 0.55 });
    const grassM = stdMat({ color: 0x5a9a4a, roughness: 0.9, emissive: 0x1a3a20, emissiveIntensity: 0.5 });
    const treeM = new THREE.MeshStandardMaterial({ color: 0x9a7ae8, emissive: 0x7a5aff, emissiveIntensity: 0.7 });
    const fallM = new THREE.MeshBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + ctx.rnd() * 0.4, r = 45 + ctx.rnd() * 110;
      const ig = new THREE.Group();
      const top = new THREE.Mesh(displace(new THREE.CylinderGeometry(4, 4.6, 1.2, 12, 1), 0.15, 0.6, i), grassM); ig.add(top);
      const bot = new THREE.Mesh(displace(new THREE.ConeGeometry(4.6, 11, 9, 4).rotateX(Math.PI).translate(0, -6, 0), 0.22, 0.5, i), rockM); ig.add(bot);
      for (let k = 0; k < 3; k++) { const h = new THREE.Mesh(displace(new THREE.ConeGeometry(1.4, 4, 6, 2).rotateX(Math.PI), 0.2, 1, k + i), rockM); const aa = k * 2.1; h.position.set(Math.cos(aa) * 2.6, -2.5, Math.sin(aa) * 2.6); ig.add(h); }
      const tipC = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x8ad8ff : 0xc08aff, toneMapped: false })); tipC.scale.set(0.6, 1.8, 0.6); tipC.position.y = -12.5; ig.add(tipC);
      const tr = new THREE.Mesh(displace(new THREE.IcosahedronGeometry(1.5, 1), 0.3, 1.5, i), i % 3 ? grassM : treeM); tr.position.set(1.2, 2, -0.6); ig.add(tr);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 1.6, 6), stdMat({ color: 0x4a3a3a })); trunk.position.set(1.2, 1, -0.6); ig.add(trunk);
      if (i % 2 === 0) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 18), fallM); f.position.set(-4.3, -8.5, 0); f.rotation.y = Math.PI / 2; ig.add(f); }
      const s = 0.6 + ctx.rnd() * 1.4; ig.scale.setScalar(s);
      const y0 = -10 + ctx.rnd() * 34;
      ig.position.set(Math.cos(a) * r, y0, Math.sin(a) * r); ig.rotation.y = ctx.rnd() * TAU; ctx.root.add(ig);
      ctx.animate((t) => { ig.position.y = y0 + Math.sin(t * 0.3 + i) * 1.2; });
    }
    for (const [x, z] of [[-4, -12], [4, -14]]) lantern(ctx, { x, y: ctx.heightAt(x, z) + 0.6, z, color: 0xffd08a, intensity: 3, range: 6 });
    ctx.scene.add(createParticles({ count: 500, area: [80, 30, 80], center: [0, 5, 0], color: 0xbfd8ff, size: 0.08, mode: 0, speed: 0.3 }));
    // 發光靈樹、石拱遺跡、升空天燈、雲海巨魟、螢光蘑菇
    spiritTree(ctx, { x: -9, z: 7, s: 1.1 });
    ruinArch(ctx, { x: 2, z: -16, rot: 0.2 });
    skyLanterns(ctx, { n: 36, r: 70 });
    skyManta(ctx, { y: -12, r: 60, speed: 0.04, s: 7 }); skyManta(ctx, { y: -6, r: 95, speed: -0.03, s: 5 });
    glowShrooms(ctx, placeOnTerrain(ctx, 60, { x: 0, z: 0, w: 40, d: 40 }, (x, z, h) => h > -1 && Math.hypot(x - 8, z - 4) > 4 && Math.hypot(x, z + 6) > 5, 1.2, 2.2), scatter);
  },

  '16'(ctx) {
    buildShrimpPond(ctx);
    // 棚外：田邊的檳榔樹、樹叢、草、路燈
    const outside = (x, z) => Math.max(Math.abs(x - 5) - 23, -26 - z, z - 10) > 0;
    palms(ctx, 26, { x: 5, z: -8, w: 110, d: 90 }, (x, z, h) => outside(x, z) && h > 0.8, 0.9, 1.3);
    trees(ctx, 'oak', 40, { x: 5, z: -8, w: 160, d: 140 }, (x, z, h) => outside(x, z) && Math.hypot(x - 5, z + 8) > 40, 0.8, 1.4, foliageMaterial(), false);
    grass(ctx, 400, { x: 5, z: -8, w: 90, d: 80 }, (x, z, h) => outside(x, z) && h > 0.8, 0x3a5a2a, 0.6);
    for (const [x, z] of [[-20, 9], [30, 9]]) streetLight(ctx, { x, y: ctx.heightAt(x, z), z, color: 0xffc070 });
    ctx.scene.add(createParticles({ count: 60, area: [70, 4, 50], center: [5, 1.5, -8], color: 0xd8ff8a, size: 0.08, mode: 3, speed: 0.5 }));
  },

  '17'(ctx) {
    buildTidalFlat(ctx, { trees, rocks, grass });
    heronNear(ctx, 6, -22, 20); heronNear(ctx, -14, -24, 16);
    addBirds(ctx, { x: 0, z: -40, y: 18, n: 10, r: 40 });
  },
};

function fabricMat() { return M('chairFab', () => stdMat({ color: 0x2a5a8a, roughness: 0.9 })); }
