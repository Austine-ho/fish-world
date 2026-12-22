// 捕蝦籠：Lv.5 解鎖（Lv.10、Lv.20 各多一個）。選一張已解鎖的地圖放下，現實時間每 25 分鐘進帳 1 條，最多 6 條。
// 收成的魚直接進漁獲箱（也會記進圖鑑），偶爾還會撈到寶物。
import * as THREE from 'three';
import { Save } from '../core/SaveManager.js';
import { fishOfMap, rollSize, salePrice } from '../data/fishDatabase.js';
import { TREASURES } from '../data/story.js';
import { trapSlots, Progress } from './Progress.js';
import { rollVariant, VARIANTS } from './Seasons.js';

export const TRAP_EVERY = 25 * 60 * 1000, TRAP_MAX = 6;

export const Traps = {
  list() { const d = Save.data; d.traps ||= []; return d.traps; },
  slots() { return trapSlots(); },
  ready(t) { return Math.min(TRAP_MAX, Math.floor((Date.now() - t.placed) / TRAP_EVERY)); },
  nextIn(t) { const n = this.ready(t); if (n >= TRAP_MAX) return 0; return TRAP_EVERY - ((Date.now() - t.placed) % TRAP_EVERY); },
  place(mapId) {
    const l = this.list();
    if (l.length >= this.slots() || l.some((t) => t.map === mapId)) return false;
    l.push({ map: mapId, placed: Date.now() }); Save.save(); return true;
  },
  remove(t) { const l = this.list(); l.splice(l.indexOf(t), 1); Save.save(); },
  // 收成：回傳 [{ name, len, price, item? }]
  harvest(game, t) {
    const d = Save.data;
    const n = this.ready(t); if (!n) return [];
    const pool = fishOfMap(t.map).filter((f) => !f.special && !f.protected && f.rarity <= 1);
    const got = [];
    for (let i = 0; i < n; i++) {
      if (Math.random() < 0.1) {
        const items = TREASURES.filter((it) => !it.maps || it.maps.includes(t.map));
        const it = items[Math.floor(Math.random() * items.length)];
        d.items ||= {}; d.items[it.id] = (d.items[it.id] || 0) + 1;
        Save.addCoins(it.coins);
        got.push({ name: `${it.icon} ${it.name}`, price: it.coins, item: true });
        continue;
      }
      if (!pool.length) continue;
      const f = pool[Math.floor(Math.random() * pool.length)];
      const size = rollSize(f, 0);
      const v = rollVariant(f);
      const price = Math.round(salePrice(f, size) * (v ? VARIANTS[v].mult : 1));
      d.cooler.push({ id: f.id, len: size.len, weight: size.weight, size: size.sizeClass, price, date: Date.now(), map: t.map, v: v || undefined, trap: true });
      const rec = d.dex[f.id];
      d.dex[f.id] = { ...(rec || {}), count: (rec?.count || 0) + 1, maxLen: Math.max(rec?.maxLen || 0, size.len), maxWeight: Math.max(rec?.maxWeight || 0, size.weight), firstDate: rec?.firstDate || Date.now(), firstMap: rec?.firstMap || t.map };
      if (v) { d.dex[f.id].vars = { ...(d.dex[f.id].vars || {}) }; d.dex[f.id].vars[v] = (d.dex[f.id].vars[v] || 0) + 1; }
      got.push({ name: `${v ? VARIANTS[v].name : ''}${f.name}`, len: size.len, price });
    }
    t.placed += n * TRAP_EVERY;
    if (n >= TRAP_MAX) t.placed = Date.now();
    d.stats.trapHarvests = (d.stats.trapHarvests || 0) + 1;
    Save.save();
    Progress.xp(game, 6 * got.length, '捕蝦籠');
    Progress.check(game);
    return got;
  },
  // 地圖上的浮標：有放蝦籠的地圖，在出生點前方的水面放一個紅白浮標
  placeBuoy(game) {
    const w = game.world, pl = game.player, map = w.map;
    if (!pl || pl.frame || !this.list().some((t) => t.map === map.id)) return;
    const yaw = map.spawn?.yaw || 0, sp = pl.worldPos();
    let pos = null;
    for (const r of [7, 9, 12, 15]) for (const da of [0.5, -0.5, 0.9, -0.9, 0.2]) {
      const a = yaw + da, x = sp.x - Math.sin(a) * r, z = sp.z - Math.cos(a) * r;
      if (game.fishing._isWater(x, z) && !w.overDeck?.(x, z)) { pos = { x, z }; break; }
      if (pos) break;
    }
    if (!pos) return;
    const g = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 10), new THREE.MeshStandardMaterial({ color: 0xe0402a, roughness: 0.5 }));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.07, 16), new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.5 }));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0x3a3a3a }));
    pole.position.y = 0.32;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshStandardMaterial({ color: 0xffcf3a, side: THREE.DoubleSide }));
    flag.position.set(0.08, 0.5, 0);
    g.add(ball, band, pole, flag);
    g.position.set(pos.x, w.waterLevel, pos.z);
    w.scene.add(g);
    w.animators.push((t) => { g.position.y = w.waterLevel + w.waveAt(pos.x, pos.z, t) + Math.sin(t * 1.6) * 0.03 - 0.06; g.rotation.z = Math.sin(t * 1.3) * 0.12; flag.rotation.y = Math.sin(t * 2.4) * 0.3; });
  },
};
