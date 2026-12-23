// 我的家：客廳（Gemini 背景）＋ 3D 豪華水族箱。
// 沒賣掉的魚養在這裡：餵飼料會長大（體型、重量、售價一起漲），可以觀賞、出售或移回漁獲箱。
import * as THREE from 'three';
import { h, root, fmt, confirmBox } from './dom.js';
import { Save } from '../core/SaveManager.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { FISH_BY_ID, RARITY, SIZE_NAMES, growFish } from '../data/fishDatabase.js';
import { HOME_ITEMS, TANK_CAP } from '../data/shopItems.js';
import { createFish } from '../world/FishEntity.js';
import { loadSkins, skinIcon } from '../world/FishSkins.js';
import { fishLabel, variantFilter, VARIANTS } from '../gameplay/Seasons.js';
import { MAP_BY_ID } from '../world/MapRegistry.js';
import { WS } from '../shaders/common.glsl.js';

const BASE = import.meta.env.BASE_URL;
const FEED_CD = 90 * 1000;            // 餵完要等 90 秒才會再餓
const ITEM = Object.fromEntries(HOME_ITEMS.map((i) => [i.id, i]));
const TANK = { 1: [2.2, 1.15, 0.9], 2: [3.0, 1.35, 1.05], 3: [3.9, 1.6, 1.2] };

const hungry = (c) => !c.fed || Date.now() - c.fed > FEED_CD;
const fmtLen = (n) => (n >= 100 ? `${(n / 100).toFixed(2)} m` : `${n.toFixed(1)} cm`);

export function openHome(game) {
  const d = Save.data;
  d.home ||= { level: 1, food: { food_flakes: 5 }, decor: [], decorOn: [] };
  const H = d.home;
  // 離家這段時間魚也會慢慢長（每小時約 0.6%，最多算 12 小時）
  const now = Date.now();
  let grewAway = 0;
  d.aquarium.forEach((c) => { const hrs = Math.min(12, (now - (c.seen || now)) / 3.6e6); if (hrs > 0.2) grewAway += growFish(c, hrs * 0.006) > 0 ? 1 : 0; c.seen = now; });
  Save.save();

  const wrap = h('div', { class: 'home' });
  wrap.style.backgroundImage = `url(${BASE}home/home_room.webp), linear-gradient(180deg,#3a2c24,#18120e)`;
  const cv = h('canvas', { class: 'home-cv' });
  const ui = h('div', { class: 'home-ui' });
  wrap.append(cv, ui);
  root().append(wrap);
  game.pause3D = true;

  // ── three.js ──
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(1.75, devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;void main(){float y=normalize(v).y;gl_FragColor=vec4(mix(vec3(.25,.18,.12),vec3(1.3,1.2,1.05),smoothstep(-.3,.8,y)),1.);}' })));
  scene.environment = pm.fromScene(env, 0.04).texture;
  scene.add(new THREE.HemisphereLight(0xfff0dd, 0x3a2a1a, 0.9));
  const sun = new THREE.DirectionalLight(0xfff2dd, 1.6); sun.position.set(-2, 4, 3); scene.add(sun);
  const led = new THREE.PointLight(0x9ad8ff, 6, 6, 1.4); scene.add(led);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);

  const tank = new THREE.Group(); scene.add(tank);
  let dims, fishes = [], pellets = [], bubbles, plants = [], anim = [], selected = null, ledColorCycle = false;
  const tmp = new THREE.Vector3();

  function caustic(color) {
    return new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) } },
      vertexShader: 'varying vec3 w;varying vec3 n;void main(){w=(modelMatrix*vec4(position,1.)).xyz;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `uniform float uT;uniform vec3 uC;varying vec3 w;varying vec3 n;
        float c(vec2 p){p*=7.;float v=0.;for(int i=0;i<3;i++){p+=vec2(sin(p.y*1.3+uT*.9),cos(p.x*1.1-uT*.7));v+=abs(sin(p.x)*sin(p.y));}return pow(1.-v/3.,6.);}
        void main(){float l=.55+.45*max(n.y,0.);vec3 col=uC*l+vec3(.55,.85,1.)*c(w.xz)*1.4;gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        }`,
    });
  }
  const sandMat = caustic(0xb9a27a);

  function buildTank() {
    tank.clear(); plants = []; anim = [];
    pellets.forEach((p) => { if (p.userData.ent) p.userData.ent.food = null; }); pellets = [];
    const [W, Hh, D] = TANK[H.level] || TANK[1]; dims = { W, H: Hh, D };
    const gold = H.level >= 3;
    // 底櫃
    const cab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.9, D + 0.14), new THREE.MeshStandardMaterial({ color: gold ? 0x1a1410 : 0x4a2e1c, roughness: 0.45, metalness: gold ? 0.2 : 0 }));
    cab.position.y = -0.45; tank.add(cab);
    const shc = document.createElement('canvas'); shc.width = shc.height = 64; const sg2 = shc.getContext('2d'); const rg = sg2.createRadialGradient(32, 32, 4, 32, 32, 32); rg.addColorStop(0, 'rgba(0,0,0,.65)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); sg2.fillStyle = rg; sg2.fillRect(0, 0, 64, 64);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.2, D + 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shc), transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.899; tank.add(shadow);
    const trimM = new THREE.MeshStandardMaterial({ color: gold ? 0xd8a838 : 0x2a1a10, metalness: gold ? 1 : 0.1, roughness: gold ? 0.25 : 0.6 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(W + 0.22, 0.05, D + 0.2), trimM); top.position.y = 0.0; tank.add(top);
    for (const x of [-1, 1]) { const door = new THREE.Mesh(new THREE.BoxGeometry(W / 2 - 0.08, 0.7, 0.02), new THREE.MeshStandardMaterial({ color: gold ? 0x2a221a : 0x5a3a24, roughness: 0.5 })); door.position.set(x * W / 4, -0.47, D / 2 + 0.075); tank.add(door);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), trimM); knob.position.set(x * 0.08, -0.45, D / 2 + 0.1); tank.add(knob); }
    // 背景板（深藍漸層）
    const bgc = document.createElement('canvas'); bgc.width = 4; bgc.height = 128; const g2 = bgc.getContext('2d');
    const gr = g2.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#2aa8e0'); gr.addColorStop(0.6, '#0c4a78'); gr.addColorStop(1, '#072640'); g2.fillStyle = gr; g2.fillRect(0, 0, 4, 128);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bgc) })); back.material.map.colorSpace = THREE.SRGBColorSpace;
    back.position.set(0, 0.05 + Hh / 2, -D / 2 + 0.01); tank.add(back);
    // Gemini 水下背景（依魚缸等級），載入完成前先用漸層
    new THREE.TextureLoader().load(`${BASE}aqua/aqua_bg_${H.level}.webp`, (tx) => {
      tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
      const ia = tx.image.width / tx.image.height, pa = W / Hh;
      if (pa > ia) { tx.repeat.set(1, ia / pa); tx.offset.set(0, (1 - ia / pa) * 0.6); } else { tx.repeat.set(pa / ia, 1); tx.offset.set((1 - pa / ia) / 2, 0); }
      back.material.map = tx; back.material.color.set(0xdde8ee); back.material.needsUpdate = true;
    }, undefined, () => {});
    // 底砂
    const sg = new THREE.PlaneGeometry(W - 0.02, D - 0.02, 40, 16); sg.rotateX(-Math.PI / 2);
    const pa = sg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); pa.setY(i, 0.13 + Math.sin(x * 3.1) * 0.02 + Math.cos(z * 5 + x) * 0.015 - z * 0.08); }
    sg.computeVertexNormals();
    const sand = new THREE.Mesh(sg, sandMat); tank.add(sand);
    // 石頭
    const rockM = new THREE.MeshStandardMaterial({ color: 0x6a6660, roughness: 0.9 });
    const rnd = mul(H.level * 31);
    for (let i = 0; i < 5 + H.level * 2; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05 + rnd() * 0.09, 0), rockM); r.position.set((rnd() - 0.5) * (W - 0.3), 0.15, (rnd() - 0.6) * (D - 0.3)); r.scale.y = 0.6; r.rotation.set(rnd() * 3, rnd() * 3, 0); tank.add(r); }
    // 水草（會隨水流擺動）
    const greens = [0x2a9a4a, 0x4ac85a, 0x1a7a3a, 0x7ad84a, 0x3aa86a, 0xa8483a];
    for (let i = 0; i < 4 + H.level * 2; i++) {   // 背景圖已有水草，前景少量即可
      const grp = new THREE.Group(); const x = (rnd() - 0.5) * (W - 0.2), z = -D / 2 + 0.08 + rnd() * D * 0.45; grp.position.set(x, 0.13, z);
      const hgt = (0.25 + rnd() * 0.45) * Hh; const col = greens[(rnd() * greens.length) | 0];
      for (let b = 0; b < 4; b++) { const bl = new THREE.Mesh(blade(0.04 + rnd() * 0.03, hgt * (0.7 + rnd() * 0.3), (rnd() - 0.5) * 0.12), new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: 0.6 })); bl.rotation.y = b * 0.8; bl.rotation.z = (rnd() - 0.5) * 0.3; grp.add(bl); }
      grp.userData.ph = rnd() * 6; plants.push(grp); tank.add(grp);
    }
    // 裝飾
    (H.decorOn || []).forEach((id) => { const m = DECOR[id]?.(W, D, Hh); if (m) { tank.add(m); if (m.userData.tick) anim.push(m.userData.tick); } });
    ledColorCycle = (H.decorOn || []).includes('decor_lights');
    lastSig = sig();
    // 水體＋玻璃
    const water = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, Hh * 0.92, D - 0.02), new THREE.MeshPhysicalMaterial({ color: 0x5ac0e8, transparent: true, opacity: 0.12, roughness: 0.1, depthWrite: false }));
    water.position.y = 0.05 + Hh * 0.46; water.renderOrder = 2; water.name = 'water'; tank.add(water);
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, D - 0.02), new THREE.MeshPhysicalMaterial({ color: 0xaee8ff, transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false }));
    surf.rotation.x = -Math.PI / 2; surf.position.y = 0.05 + Hh * 0.92; surf.renderOrder = 3; tank.add(surf);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(W, Hh, D), new THREE.MeshPhysicalMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.08, roughness: 0.02, metalness: 0, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide }));
    glass.position.y = 0.05 + Hh / 2; glass.renderOrder = 4; tank.add(glass);
    // 框（金邊／黑框）
    const fr = (w, hh, dd, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, dd), trimM); m.position.set(x, y, z); tank.add(m); };
    const t = 0.035;
    for (const y of [0.05, 0.05 + Hh]) for (const z of [-D / 2, D / 2]) fr(W + t, t, t, 0, y, z);
    for (const y of [0.05, 0.05 + Hh]) for (const x of [-W / 2, W / 2]) fr(t, t, D + t, x, y, 0);
    for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) fr(t, Hh, t, x, 0.05 + Hh / 2, z);
    // 頂燈
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.05, 0.16), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xbfe8ff, emissiveIntensity: 1.4 }));
    lamp.position.set(0, 0.1 + Hh, -0.05); tank.add(lamp); lamp.name = 'lamp';
    led.position.set(0, Hh * 0.9, 0.2);
    // 氣泡
    const bn = 40; bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0, depthWrite: false }), bn);
    bubbles.userData.p = Array.from({ length: bn }, (_, i) => ({ x: W / 2 - 0.15 + (Math.random() - 0.5) * 0.05, y: 0.15 + Math.random() * Hh, z: -D / 2 + 0.15, s: 0.4 + Math.random() * 0.9 }));
    bubbles.renderOrder = 1; tank.add(bubbles);
    layout();
  }

  // ── 魚 ──
  function fishScale(c) { return THREE.MathUtils.clamp(0.16 + Math.sqrt(c.len / 100) * 0.45, 0.2, 0.9) * (dims.W / 3); }
  function addFish(c) {
    const f = FISH_BY_ID[c.id]; if (!f?.look) return;
    const e = createFish(f, { preview: true, variant: c.v }); e.setSwim(5, 0.06);
    const s = fishScale(c); e.group.scale.setScalar(s);
    const b = bounds(s);
    e.group.position.set(THREE.MathUtils.randFloat(b.x0, b.x1), THREE.MathUtils.randFloat(b.y0, b.y1), THREE.MathUtils.randFloat(b.z0, b.z1));
    e.group.traverse((o) => { o.userData.fishRec = c; });
    const ent = { c, e, vel: new THREE.Vector3((Math.random() - 0.5) * 0.2, 0, (Math.random() - 0.5) * 0.1), tgt: new THREE.Vector3(), t: 0, speed: 0.12 + Math.random() * 0.1, s, food: null };
    pickTarget(ent); fishes.push(ent); tank.add(e.group);
  }
  function bounds(s) { const m = 0.08 + s * 0.45; return { x0: -dims.W / 2 + m, x1: dims.W / 2 - m, y0: 0.22 + s * 0.15, y1: 0.05 + dims.H * 0.85 - s * 0.15, z0: -dims.D / 2 + 0.08 + s * 0.2, z1: dims.D / 2 - 0.08 - s * 0.2 }; }
  function pickTarget(ent) { const b = bounds(ent.s); ent.tgt.set(THREE.MathUtils.randFloat(b.x0, b.x1), THREE.MathUtils.randFloat(b.y0, b.y1), THREE.MathUtils.randFloat(b.z0, b.z1)); ent.t = 3 + Math.random() * 5; }
  function rebuildFish() {
    pellets.forEach((p) => tank.remove(p)); pellets = [];
    fishes.forEach((x) => { tank.remove(x.e.group); x.e.dispose(); }); fishes = [];
    const ids = [...new Set(d.aquarium.map((c) => c.id))].filter((id) => skinIcon(id));
    loadSkins(ids).then(() => { if (!wrap.isConnected) return; fishes.forEach((x) => { tank.remove(x.e.group); x.e.dispose(); }); fishes = []; d.aquarium.forEach(addFish); }).catch(() => {});
    d.aquarium.forEach(addFish);
    lastFish = [...d.aquarium];
  }

  // ── 鏡頭與版面 ──
  let orbit = 0, orbitT = 0, viewMode = false;
  function layout() {
    const w = innerWidth, hh = innerHeight; renderer.setSize(w, hh, false); camera.aspect = w / hh;
    // 魚缸＋底櫃擺在背景那面牆前：寬約佔畫面 46%（直式 88%），高不超過 62%
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const want = camera.aspect > 1.2 ? (hh < 520 ? 0.52 : 0.46) + (H.level - 1) * 0.06 : 0.88;
    const Ht = 0.9 + dims.H + 0.15;
    const dW = (dims.W / 2 + 0.1) / (want * tanV * camera.aspect), dH = Ht / (2 * (hh < 520 ? 0.82 : 0.62) * tanV);
    camera.userData.dist = Math.max(dW, dH) + dims.D * 0.5;
    camera.userData.cy = -0.9 + Ht / 2;
    camera.setViewOffset(w, hh, 0, -hh * 0.05, w, hh);
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', layout);

  // 拖曳轉視角、點魚選取
  let drag = null;
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, o: orbitT, moved: false }; });
  addEventListener('pointermove', onMove);
  function onMove(e) { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) drag.moved = true; orbitT = THREE.MathUtils.clamp(drag.o + dx * 0.004, -0.55, 0.55); }
  addEventListener('pointerup', onUp);
  function onUp(e) {
    if (!drag) return; const moved = drag.moved; drag = null; if (moved) return;
    const r = cv.getBoundingClientRect(); const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(fishes.map((x) => x.e.group), true)[0];
    if (hit) { select(hit.object.userData.fishRec); AudioEngine.click(); return; }
    // 點到魚缸水面 → 在那裡撒一顆飼料，最近的餓魚會游過去吃
    const wHit = ray.intersectObject(tank.getObjectByName('water'), false)[0];
    if (wHit) { const lp = tank.worldToLocal(wHit.point.clone()); const near = fishes.filter((x) => hungry(x.c) && !x.food).sort((a, b) => Math.abs(a.e.group.position.x - lp.x) - Math.abs(b.e.group.position.x - lp.x))[0];
      if (near) { dropFood(foodSel, [near], lp); return; } if (fishes.length) { game.toast('魚都吃飽了，等一下再餵'); return; } }
    if (selected) select(null);
  }

  // ── 餵食 ──
  const pelletGeo = new THREE.SphereGeometry(0.014, 6, 5);
  function dropFood(foodId, targets, at = null) {
    const it = ITEM[foodId]; const have = H.food[foodId] || 0;
    const list = targets.filter((x) => hungry(x.c) && !x.food);   // 已經有飼料在等牠的魚不再重複撒
    if (!list.length) { game.toast(targets.some((x) => x.food) ? '飼料還在往下沉，等牠們吃完' : targets.length === 1 ? '牠吃飽了，等一下再餵' : '大家都吃飽了，等一下再餵'); return; }
    if (have <= 0) { game.toast(`${it.name}用完了，到商店「水族箱」補貨`); return; }
    const n = Math.min(have, list.length);
    H.food[foodId] = have - n;
    const mat = new THREE.MeshStandardMaterial({ color: foodId === 'food_magic' ? 0xd8a0ff : foodId === 'food_premium' ? 0xc8302a : 0xe8a040, emissive: foodId === 'food_magic' ? 0xa050ff : 0x000000, emissiveIntensity: 1.5 });
    list.slice(0, n).forEach((ent, i) => {
      const p = new THREE.Mesh(pelletGeo, mat); p.position.set(THREE.MathUtils.clamp((at ? at.x : ent.e.group.position.x) + (Math.random() - 0.5) * 0.3, -dims.W / 2 + 0.15, dims.W / 2 - 0.15), 0.05 + dims.H * 0.92, THREE.MathUtils.clamp(at ? at.z : ent.e.group.position.z, -dims.D / 2 + 0.15, dims.D / 2 - 0.15));
      p.userData = { ent, it, delay: i * 0.12 }; tank.add(p); pellets.push(p); ent.food = p;
    });
    AudioEngine.click(); Save.save(); drawBar();
    if (!H.fedOnce) { H.fedOnce = true; Save.save(); tipEl.remove(); }
  }
  function eat(p) {
    const { ent, it } = p.userData; tank.remove(p); pellets = pellets.filter((x) => x !== p); ent.food = null;
    const c = ent.c; const before = c.price; const g = growFish(c, it.grow * (0.85 + Math.random() * 0.3), it.over); c.fed = Date.now();
    ent.s = fishScale(c); ent.targetScale = ent.s;
    floatText(ent.e.group.position, g > 0 ? `+${g >= 100 ? (g / 100).toFixed(2) + ' m' : g.toFixed(1) + ' cm'}${c.price > before ? `  🪙+${fmt(c.price - before)}` : ''}` : '吃飽了');
    Save.save(); if (selected === c) drawCard(); drawList?.();
  }
  function floatText(pos, txt) {
    tmp.copy(pos); tank.localToWorld(tmp); tmp.project(camera);
    const el = h('div', { class: 'home-float' }, txt);
    el.style.left = `${(tmp.x * 0.5 + 0.5) * innerWidth}px`; el.style.top = `${(-tmp.y * 0.5 + 0.5) * innerHeight}px`;
    wrap.append(el); setTimeout(() => el.remove(), 1600);
  }

  // ── DOM 介面 ──
  let foodSel = 'food_flakes', opening = false;
  const head = h('div', { class: 'home-head' });
  const card = h('div', { class: 'home-card glass' }); card.style.display = 'none';
  const bar = h('div', { class: 'home-bar glass' });
  let drawList = null;
  // 第一次進來的餵食教學
  const tipEl = h('div', { class: 'home-tip glass' }, h('b', {}, '怎麼餵魚？'), h('span', {}, '① 下面先選飼料　② 點魚缸的水面撒飼料（或按「全部餵」）　③ 點魚可以看牠長多大、值多少'));
  ui.append(head, card, bar);
  if (!H.fedOnce) ui.append(tipEl);
  const close = () => { cancelAnimationFrame(raf); removeEventListener('resize', layout); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); fishes.forEach((x) => x.e.dispose()); mo.disconnect(); renderer.dispose(); renderer.forceContextLoss(); wrap.remove(); game.pause3D = false; game.lobby?.mount?.(); };

  function drawHead() {
    head.innerHTML = '';
    const cap = TANK_CAP[H.level];
    head.append(h('div', { class: 'home-title glass' }, h('b', {}, '我的家'), h('span', {}, `${['', '小型魚缸', '中型水族箱', '豪華全景水族箱'][H.level]}・${d.aquarium.length}/${cap} 條`), h('span', { class: 'coin' }, `🪙 ${fmt(d.coins)}`)),
      h('button', { class: 'btn round', 'aria-label': '離開', html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>', onclick: close }));
  }
  function drawBar() {
    bar.innerHTML = '';
    const foods = HOME_ITEMS.filter((i) => i.kind === 'food');
    bar.append(h('div', { class: 'home-foods' }, ...foods.map((f) => h('button', { class: 'home-food' + (foodSel === f.id ? ' on' : ''), onclick: () => { foodSel = f.id; drawBar(); } }, h('img', { src: `${BASE}shop/${f.id}.webp`, alt: '', onerror: (e) => (e.target.style.display = 'none') }), h('span', {}, h('em', {}, `${f.name.replace('綜合', '')} `), `×${H.food[f.id] || 0}`)))),
      h('button', { class: 'btn small primary', onclick: () => dropFood(foodSel, fishes) }, h('img', { class: 'bi', src: `${BASE}shop/food_flakes.webp`, alt: '' }), '全部餵'),
      h('button', { class: 'btn small', onclick: openStock }, h('img', { class: 'bi', src: `${BASE}ui/icon_cooler.webp`, alt: '' }), '放魚／管理'),
      h('button', { class: 'btn small', onclick: openDecor }, h('img', { class: 'bi', src: `${BASE}shop/decor_coral.webp`, alt: '' }), '裝飾'),
      h('button', { class: 'btn small', onclick: openPrints }, '🖼 魚拓牆'),
      ...(H.level < 3 ? [h('button', { class: 'btn small', onclick: upgrade }, h('img', { class: 'bi', src: `${BASE}shop/aqua_lv3.webp`, alt: '' }), '升級魚缸')] : []),
      h('button', { class: 'btn small', onclick: (e) => { e.stopPropagation(); viewMode = true; ui.classList.add('hide'); game.toast('觀賞模式：點一下畫面回來'); } }, h('img', { class: 'bi', src: `${BASE}ui/icon_view.webp`, alt: '' }), '觀賞'),
      h('button', { class: 'btn small', onclick: async () => { if (opening || document.querySelector('.panel-wrap')) return; opening = true; try { const { openShop } = await import('./ShopUI.js'); if (wrap.isConnected && !document.querySelector('.panel-wrap')) openShop(game, 'aqua'); } finally { opening = false; } } }, h('img', { class: 'bi', src: `${BASE}ui/icon_shop.webp`, alt: '' }), '商店'));
  }
  wrap.addEventListener('click', () => { if (viewMode) { viewMode = false; ui.classList.remove('hide'); } });

  function select(c) { selected = c; drawCard(); }
  function drawCard() {
    const c = selected; if (!c || !d.aquarium.includes(c)) { card.style.display = 'none'; selected = null; return; }
    const f = FISH_BY_ID[c.id]; const r = RARITY[f.rarity];
    const growPct = c.len0 ? Math.round((c.len / c.len0 - 1) * 100) : 0;
    const left = hungry(c) ? 0 : Math.ceil((FEED_CD - (Date.now() - c.fed)) / 1000);
    card.style.display = '';
    card.innerHTML = '';
    card.append(h('div', { class: 'hc-top' }, skinIcon(c.id) ? h('img', { src: skinIcon(c.id), alt: '', style: { filter: variantFilter(c.v) } }) : null,
      h('div', {}, h('span', { class: 'badge', style: { background: r.color, color: '#111' } }, r.name), h('h3', {}, fishLabel(c)), h('div', { class: 'muted' }, `${SIZE_NAMES[c.size] || c.size}・${fmtLen(c.len)}・${c.weight} kg`))),
      h('div', { class: 'hc-stat' }, h('span', {}, '成長'), h('b', {}, c.len0 ? `${fmtLen(c.len0)} → ${fmtLen(c.len)}（+${growPct}%）` : '剛搬進來')),
      h('div', { class: 'hc-stat' }, h('span', {}, '目前價值'), h('b', { class: 'coin' }, `🪙 ${fmt(c.price)}`)),
      h('div', { class: 'hc-stat' }, h('span', {}, '狀態'), h('b', {}, left ? `吃飽了（${left} 秒後會餓）` : '肚子餓了，可以餵')),
      h('div', { class: 'hc-btns' },
        h('button', { class: 'btn small primary', onclick: () => { const ent = fishes.find((x) => x.c === c); if (ent) dropFood(foodSel, [ent]); } }, `餵${ITEM[foodSel].name.replace('綜合', '')}`),
        h('button', { class: 'btn small', onclick: () => !document.querySelector('.panel-wrap') && confirmBox(`以 🪙 ${fmt(c.price)} 賣掉${f.name}？`, () => { Save.addCoins(c.price); d.aquarium.splice(d.aquarium.indexOf(c), 1); Save.save(); AudioEngine.coin(); select(null); rebuildFish(); drawHead(); }, '出售') }, '出售'),
        h('button', { class: 'btn small', onclick: () => select(null) }, '關閉')));
  }

  function sheet(title, build) {
    const old = ui.querySelector('.home-sheet');
    if (old) { const same = old.dataset.title === title; old.remove(); drawList = null; if (same) return null; }
    const s = h('div', { class: 'home-sheet glass', 'data-title': title }, h('div', { class: 'hs-head' }, h('b', {}, title), h('button', { class: 'btn small', onclick: () => { s.remove(); drawList = null; } }, '完成')));
    const body = h('div', { class: 'hs-body' }); s.append(body); ui.append(s);
    const draw = () => { body.innerHTML = ''; build(body, draw); }; draw(); return draw;
  }
  const row = (c, btns) => { return h('div', { class: 'hs-row' }, skinIcon(c.id) ? h('img', { src: skinIcon(c.id), alt: '', style: { filter: variantFilter(c.v) } }) : h('span', {}, '🐟'), h('div', { class: 'grow' }, h('b', {}, fishLabel(c)), h('small', { class: 'muted' }, ` ${fmtLen(c.len)}${c.len0 ? `（原 ${fmtLen(c.len0)}）` : ''}`)), h('span', { class: 'coin' }, `🪙 ${fmt(c.price)}`), ...btns); };
  function openStock() {
    drawList = sheet('放魚進魚缸／管理', (b, draw) => {
      const cap = TANK_CAP[H.level];
      b.append(h('div', { class: 'hs-sub' }, `魚缸裡（${d.aquarium.length}/${cap}）`));
      if (!d.aquarium.length) b.append(h('p', { class: 'muted' }, '還沒有魚，從下面的漁獲箱放進來吧。'));
      d.aquarium.forEach((c) => b.append(row(c, [h('button', { class: 'btn small', onclick: () => { d.aquarium.splice(d.aquarium.indexOf(c), 1); d.cooler.push(c); Save.save(); rebuildFish(); drawHead(); draw(); } }, '移回漁獲箱')])));
      b.append(h('div', { class: 'hs-sub' }, `漁獲箱（${d.cooler.length}）`));
      if (!d.cooler.length) b.append(h('p', { class: 'muted' }, '漁獲箱是空的，去釣魚吧！釣到的魚不賣就能養在家裡。'));
      d.cooler.forEach((c) => b.append(row(c, [h('button', { class: 'btn small primary', onclick: () => {
        if (d.aquarium.length >= cap) { game.toast(H.level < 3 ? '魚缸滿了！升級魚缸可以養更多' : '魚缸滿了'); return; }
        d.cooler.splice(d.cooler.indexOf(c), 1); c.seen = Date.now(); d.aquarium.push(c); lastFish = [...d.aquarium]; Save.save(); addFish(c); AudioEngine.splash?.(0.3); drawHead(); draw();
      } }, '放進魚缸')])));
    });
  }
  // 魚拓牆：破紀錄、首次、變種、皇冠、史詩以上的魚可以在釣到時做成魚拓
  function openPrints() {
    sheet(`魚拓牆（${(d.prints || []).length}）`, (b, draw) => {
      const list = d.prints || [];
      if (!list.length) { b.append(h('p', { class: 'muted' }, '還沒有魚拓。釣到首次、破紀錄、皇冠巨物、變種或史詩以上的魚時，按「🖼 魚拓」就會掛在這裡。')); return; }
      const wall = h('div', { class: 'print-wall' });
      [...list].reverse().forEach((p) => {
        const f = FISH_BY_ID[p.id]; if (!f) return;
        const src = skinIcon(p.id);
        wall.append(h('div', { class: 'print' },
          src ? h('img', { src, alt: '' }) : h('div', { class: 'print-emo' }, '🐟'),
          h('div', { class: 'print-name' }, `${p.v && VARIANTS[p.v] ? VARIANTS[p.v].name : ''}${f.name}`),
          h('div', { class: 'print-meta' }, `${fmtLen(p.len)}・${p.weight} kg${p.crown ? '・👑' : ''}`),
          h('div', { class: 'print-meta' }, `${MAP_BY_ID[p.map]?.name || ''}・${new Date(p.date).toLocaleDateString('zh-TW')}`),
          h('div', { class: 'print-seal' }, (d.playerName || '釣').slice(0, 2)),
          h('button', { class: 'print-del', title: '拿下來', onclick: () => confirmBox(`把「${f.name}」的魚拓拿下來？拿下後就沒有了。`, () => { d.prints.splice(d.prints.indexOf(p), 1); Save.save(); draw(); }, '拿下來') }, '✕')));
      });
      b.append(wall);
    });
  }
  function openDecor() {
    sheet('水族箱裝飾', (b, draw) => {
      const decor = HOME_ITEMS.filter((i) => i.kind === 'decor');
      decor.forEach((it) => {
        const own = H.decor.includes(it.id), on = (H.decorOn || []).includes(it.id);
        b.append(h('div', { class: 'hs-row' }, h('img', { src: `${BASE}shop/${it.id}.webp`, alt: '', onerror: (e) => (e.target.style.visibility = 'hidden') }), h('div', { class: 'grow' }, h('b', {}, it.name), h('small', { class: 'muted' }, ' ' + it.desc)),
          own ? h('button', { class: 'btn small' + (on ? ' blue' : ''), onclick: () => { H.decorOn = on ? H.decorOn.filter((x) => x !== it.id) : [...(H.decorOn || []), it.id]; Save.save(); buildTank(); rebuildFish(); draw(); } }, on ? '擺放中' : '擺上去')
            : h('button', { class: 'btn small primary', onclick: () => buyItem(it, () => { H.decor.push(it.id); H.decorOn = [...(H.decorOn || []), it.id]; buildTank(); rebuildFish(); draw(); }) }, `🪙 ${fmt(it.price)}`)));
      });
    });
  }
  function buyItem(it, done) {
    if (document.querySelector('.panel-wrap')) return;
    if (d.coins < it.price) { game.toast(`金幣不足，還差 ${fmt(it.price - d.coins)}`); return; }
    confirmBox(`花費 🪙 ${fmt(it.price)} 購買「${it.name}」？`, () => { Save.addCoins(-it.price); done(); Save.save(); AudioEngine.coin(); drawHead(); }, '購買');
  }
  function upgrade() {
    const it = HOME_ITEMS.find((i) => i.kind === 'tank' && i.level === H.level + 1); if (!it) return;
    buyItem(it, () => { H.level = it.level; buildTank(); rebuildFish(); drawBar(); game.toast(`升級完成：${it.name}（容量 ${it.cap} 條）`); });
  }

  // ── 主迴圈 ──
  let raf = 0, last = performance.now(), t = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3();
  let cardTick = 0;
  function loop() {
    raf = requestAnimationFrame(loop);
    const nw = performance.now(), dt = Math.min(0.05, (nw - last) / 1000); last = nw; t += dt;
    WS.uTime.value = t; sandMat.uniforms.uT.value = t;
    if (viewMode) orbitT = Math.sin(t * 0.12) * 0.45;
    orbit += (orbitT - orbit) * Math.min(1, dt * 4);
    const dist = camera.userData.dist;
    const cy = camera.userData.cy;
    camera.position.set(Math.sin(orbit) * dist, cy + 0.35, Math.cos(orbit) * dist);
    camera.lookAt(0, cy, 0);
    plants.forEach((p) => { p.rotation.z = Math.sin(t * 0.9 + p.userData.ph) * 0.08; p.rotation.x = Math.cos(t * 0.7 + p.userData.ph) * 0.05; });
    anim.forEach((f) => f(t, dt));
    if (ledColorCycle) { const c = new THREE.Color().setHSL((t * 0.04) % 1, 0.7, 0.6); led.color.copy(c); const lamp = tank.getObjectByName('lamp'); lamp?.material.emissive.copy(c); } else led.color.set(0x9ad8ff);
    // 氣泡
    if (bubbles) { const ps = bubbles.userData.p; ps.forEach((b, i) => { b.y += dt * 0.35 * b.s; b.x += Math.sin(t * 3 + i) * dt * 0.02; if (b.y > 0.05 + dims.H * 0.9) b.y = 0.15; m4.makeScale(b.s, b.s, b.s).setPosition(b.x, b.y, b.z); bubbles.setMatrixAt(i, m4); }); bubbles.instanceMatrix.needsUpdate = true; }
    // 飼料下沉、魚去吃
    pellets.forEach((p) => { if ((p.userData.delay -= dt) > 0) return; p.position.y = Math.max(0.2, p.position.y - dt * 0.18); p.position.x += Math.sin(t * 2 + p.id) * dt * 0.02; });
    for (const ent of fishes) {
      const g = ent.e.group;
      if (ent.targetScale) { const s = g.scale.x + (ent.targetScale - g.scale.x) * Math.min(1, dt * 2); g.scale.setScalar(s); }
      let tgt = ent.tgt, sp = ent.speed;
      if (ent.food && ent.food.userData.delay <= 0) { tgt = ent.food.position; sp = ent.speed * 2.6; if (g.position.distanceTo(tgt) < 0.05 + ent.s * 0.35) { eat(ent.food); continue; } }
      else if ((ent.t -= dt) <= 0 || g.position.distanceTo(tgt) < 0.08) pickTarget(ent);
      v3.subVectors(tgt, g.position).normalize().multiplyScalar(sp);
      ent.vel.lerp(v3, Math.min(1, dt * 1.6));
      g.position.addScaledVector(ent.vel, dt);
      const b = bounds(ent.s); g.position.x = THREE.MathUtils.clamp(g.position.x, b.x0, b.x1); g.position.y = THREE.MathUtils.clamp(g.position.y, b.y0, b.y1); g.position.z = THREE.MathUtils.clamp(g.position.z, b.z0, b.z1);
      const yaw = Math.atan2(-ent.vel.z, ent.vel.x), pitch = Math.atan2(ent.vel.y, Math.hypot(ent.vel.x, ent.vel.z)) * 0.6;
      const cy = g.rotation.y; let dy = yaw - cy; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      g.rotation.set(0, cy + dy * Math.min(1, dt * 3), pitch, 'YXZ');
      ent.e.setSwim(4 + ent.vel.length() * 30, 0.05);
      if (selected === ent.c) { const k = 1 + Math.sin(t * 6) * 0.04; g.scale.setScalar((ent.targetScale || ent.s) * k); }
    }
    if (selected && (cardTick += dt) > 1) { cardTick = 0; drawCard(); }
    renderer.render(scene, camera);
  }

  // 商店等面板關掉後，刷新金幣與飼料數量
  // 商店裡也能買裝飾、升級魚缸、賣掉或放入魚 → 關掉商店後魚缸要跟著更新
  const sig = () => `${H.level}|${(H.decorOn || []).join(',')}`;
  let lastSig = sig(), lastFish = [...d.aquarium];
  const mo = new MutationObserver(() => {
    if (!wrap.isConnected) return;
    const s = sig(), fishChanged = lastFish.length !== d.aquarium.length || lastFish.some((c, i) => c !== d.aquarium[i]);
    if (s !== lastSig) { lastSig = s; buildTank(); rebuildFish(); }
    else if (fishChanged) rebuildFish();
    if (fishChanged) { lastFish = [...d.aquarium]; if (selected && !d.aquarium.includes(selected)) select(null); }
    drawHead(); drawBar(); drawList?.();
  });
  mo.observe(root(), { childList: true });
  buildTank(); rebuildFish(); drawHead(); drawBar(); loop();
  if (grewAway) setTimeout(() => game.toast(`你不在家的時候，有 ${grewAway} 條魚長大了！`), 400);
  if (!d.aquarium.length) setTimeout(() => openStock(), 300);
  return { close };
}

// 水草葉片：下寬上尖、略彎
function blade(w, hgt, bend) {
  const g = new THREE.PlaneGeometry(w, hgt, 1, 8).translate(0, hgt / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / hgt; p.setX(i, p.getX(i) * (1 - y * 0.85) + bend * y * y); p.setZ(i, Math.sin(y * 3) * 0.015); }
  g.computeVertexNormals(); return g;
}
function mul(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// 裝飾模型（程序化）
const DECOR = {
  decor_coral(W, D) {
    const g = new THREE.Group(); g.position.set(-W * 0.3, 0.13, -D * 0.15);
    const cols = [0xff7a9a, 0xff9a4a, 0xffd04a, 0xc85aff];
    const r = mul(5);
    for (let i = 0; i < 14; i++) { const h0 = 0.12 + r() * 0.25; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.02, h0, 6).translate(0, h0 / 2, 0), new THREE.MeshStandardMaterial({ color: cols[i % 4], roughness: 0.6, emissive: cols[i % 4], emissiveIntensity: 0.15 })); m.position.set((r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.15); m.rotation.set((r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9); g.add(m);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), m.material); tip.position.set(0, h0, 0); m.add(tip); }
    for (let i = 0; i < 3; i++) { const fan = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xff5a6a, side: THREE.DoubleSide, roughness: 0.8 })); fan.position.set(0.12 + i * 0.06, 0.02, -0.05); fan.rotation.y = i * 0.6; g.add(fan); }
    return g;
  },
  decor_castle(W, D) {
    const g = new THREE.Group(); g.position.set(W * 0.28, 0.13, -D * 0.22);
    const st = new THREE.MeshStandardMaterial({ color: 0x9a9286, roughness: 0.85 }), roof = new THREE.MeshStandardMaterial({ color: 0x4a6a5a, roughness: 0.7 });
    [[0, 0.34, 0.08], [-0.13, 0.24, 0.06], [0.13, 0.26, 0.06]].forEach(([x, hh, r]) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, hh, 10).translate(0, hh / 2, 0), st); t.position.x = x; g.add(t); const c = new THREE.Mesh(new THREE.ConeGeometry(r * 1.3, r * 2, 10), roof); c.position.set(x, hh + r, 0); g.add(c);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.6, r * 0.9), new THREE.MeshBasicMaterial({ color: 0x0a1a20 })); win.position.set(x, hh * 0.65, r + 0.001); g.add(win); });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.06).translate(0, 0.06, 0), st); g.add(wall);
    const door = new THREE.Mesh(new THREE.CircleGeometry(0.035, 12, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x0a1418 })); door.position.set(0, 0.0, 0.031); g.add(door);
    return g;
  },
  decor_chest(W, D) {
    const g = new THREE.Group(); g.position.set(W * 0.05, 0.14, D * 0.12); g.rotation.y = -0.4;
    const wood = new THREE.MeshStandardMaterial({ color: 0x6a3a1a, roughness: 0.7 }), goldM = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.25, emissive: 0x6a4a00, emissiveIntensity: 0.4 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.13).translate(0, 0.05, 0), wood); g.add(box);
    for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 12), goldM); c.position.set((Math.random() - 0.5) * 0.16, 0.1 + Math.random() * 0.02, (Math.random() - 0.5) * 0.09); c.rotation.set(Math.random(), 0, Math.random()); g.add(c); }
    const lidP = new THREE.Group(); lidP.position.set(0, 0.1, -0.065); g.add(lidP);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.2, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0, 0.065), wood); lidP.add(lid);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.012, 0.135).translate(0, 0.06, 0), goldM); g.add(band);
    g.userData.tick = (t) => { lidP.rotation.x = -0.2 - Math.max(0, Math.sin(t * 0.6)) * 0.9; };
    return g;
  },
  decor_driftwood(W, D) {
    const g = new THREE.Group(); g.position.set(-W * 0.05, 0.13, -D * 0.28);
    const pts = [new THREE.Vector3(-0.45, 0, 0.05), new THREE.Vector3(-0.2, 0.12, 0), new THREE.Vector3(0.05, 0.08, -0.02), new THREE.Vector3(0.25, 0.3, 0.02), new THREE.Vector3(0.38, 0.52, -0.04)];
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.03, 8), new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.9 })); g.add(m);
    const b2 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pts[2], new THREE.Vector3(-0.05, 0.3, 0.05), new THREE.Vector3(-0.15, 0.45, 0.02)]), 16, 0.018, 6), m.material); g.add(b2);
    const moss = new THREE.MeshStandardMaterial({ color: 0x5aa83a, roughness: 1 });
    for (let i = 0; i < 18; i++) { const p = new THREE.CatmullRomCurve3(pts).getPoint(Math.random()); const s = new THREE.Mesh(new THREE.SphereGeometry(0.025 + Math.random() * 0.02, 6, 5), moss); s.position.copy(p).add(new THREE.Vector3(0, 0.02, 0)); s.scale.y = 0.6; g.add(s); }
    return g;
  },
  decor_lights() { return null; },
};
