// 17 夕陽潮間帶：徒手抓螃蟹
// 泥灘上有一個個蟹洞，螃蟹會出洞在附近走動。玩家跑步或走太近牠們就會縮回洞裡（警戒值）；
// 慢慢走、停下來等，警戒會消退。走到旁邊按「抓」→ 時機小遊戲（指針掃過綠色區時按下），成功就算釣獲。
// 礁石區可以「翻石頭」，有機會找到寄居蟹或沙蟹。
import * as THREE from 'three';
import { FISH, RARITY, rollSize, timeClass } from '../data/fishDatabase.js';
import { createFish } from '../world/FishEntity.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { Haptics } from '../core/Haptics.js';
import { h, root } from '../ui/dom.js';

const N_CRABS = 16;
const SCALE = 0.36;          // 螃蟹放大，手機上才看得清楚
const AREA = { x0: -30, x1: 30, z0: -17, z1: 11 };

function pickCrab(game, near = null) {
  const tc = timeClass(game.world.time);
  const pool = FISH.filter((f) => f.map === '17' && f.zone === 'flat' && (!f.time || f.time.includes(tc)) && (near || f.id !== 'hermit'));
  const boost = game.fishing?._boost?.() || {};
  const mods = game.events?.mods?.() || {};
  const ws = pool.map((f) => RARITY[f.rarity].weight * (boost[f.id] || 1) * (f.rarity >= 3 ? (mods.rare || 1) : 1) * (near && f.id === 'hermit' ? 4 : 1));
  let r = Math.random() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) return pool[i]; }
  return pool[0];
}

export const CrabHunt = {
  place(game) {
    const w = game.world;
    if (w.map.id !== '17') return;
    const holeM = new THREE.MeshBasicMaterial({ color: 0x1a140c });
    const ringM = new THREE.MeshStandardMaterial({ color: 0x6a5a44, roughness: 0.9 });
    const sp = game.player.pos;
    const crabs = [];
    let tries = 0;
    while (crabs.length < N_CRABS && tries++ < 600) {
      const x = AREA.x0 + Math.random() * (AREA.x1 - AREA.x0), z = AREA.z0 + Math.random() * (AREA.z1 - AREA.z0);
      const y = w.terrainHeight(x, z);
      if (y < 0.04 || y > 0.6 || Math.hypot(x - sp.x, z - sp.z) < 3) continue;
      if (Math.abs(x + 7) < 1.5 && z > -2) continue; // 棧道下面
      if (crabs.some((c) => Math.hypot(c.hx - x, c.hz - z) < 2.6)) continue;
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), holeM); hole.rotation.x = -Math.PI / 2; hole.position.set(x, y + 0.012, z); w.root.add(hole);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.13, 12), ringM); ring.rotation.x = -Math.PI / 2; ring.position.set(x, y + 0.008, z); w.root.add(ring);
      // 洞口的泥球（招潮蟹吃完吐出來的小泥丸）
      for (let k = 0; k < 6; k++) { const a = Math.random() * 6.28, r = 0.18 + Math.random() * 0.25; const b = new THREE.Mesh(new THREE.SphereGeometry(0.012, 4, 3), ringM); b.position.set(x + Math.cos(a) * r, y + 0.01, z + Math.sin(a) * r); w.root.add(b); }
      const c = { hx: x, hz: z, x, z, y, state: 'hidden', t: 1 + Math.random() * 6, alarm: 0, sp: null, f: null, heading: Math.random() * 6.28, target: null, it: null };
      c.it = { x, z, r: 1.35, label: () => `抓${c.sp?.rarity >= 3 ? '這隻閃閃發亮的螃蟹' : c.sp?.name || '螃蟹'}`, when: () => c.state === 'out' && !CrabHunt._busy, use: (g) => CrabHunt._grab(g, c) };
      w.interacts.push(c.it);
      crabs.push(c);
    }
    // 礁石區翻石頭
    for (let i = 0; i < 6; i++) {
      const x = 20 + Math.random() * 14, z = -12 + Math.random() * 12, y = w.terrainHeight(x, z);
      if (y < 0) continue;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: 0x6a6458, roughness: 0.85 }));
      rock.scale.set(1.3, 0.5, 1); rock.position.set(x, y + 0.08, z); rock.rotation.y = Math.random() * 6; rock.castShadow = true; w.root.add(rock);
      let cool = 0;
      w.animators.push((t, dt) => { cool = Math.max(0, cool - dt); });
      w.interacts.push({ x, z, r: 1.3, label: () => (cool > 0 ? '石頭底下空空的…' : '翻開石頭看看'), use: (g) => {
        if (cool > 0 || CrabHunt._busy) return;
        cool = 40; rock.rotation.z = Math.PI; rock.position.y = y + 0.12; setTimeout(() => { rock.rotation.z = 0; rock.position.y = y + 0.08; }, 4000);
        AudioEngine.click?.();
        if (Math.random() < 0.55) { const sp = pickCrab(g, true); g.toast(`石頭底下躲著一隻${sp.name}！快抓！`, 'ok'); CrabHunt._game(g, sp, () => {}); }
        else g.toast(['只有幾隻小螺和海蟑螂，一下就跑光了。', '石頭底下濕濕的，什麼都沒有。', '翻到一團海藻，沒有螃蟹。'][(Math.random() * 3) | 0]);
      } });
    }
    let hint = false;
    w.animators.push((t, dt) => {
      const pl = game.player; if (!pl) return;
      const p = pl.pos, spd = pl.speedNow || 0;
      for (const c of crabs) {
        if (c.state === 'hidden') {
          c.t -= dt;
          if (c.t <= 0 && Math.hypot(p.x - c.hx, p.z - c.hz) > 2.4) CrabHunt._emerge(game, c);
          continue;
        }
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (c.state === 'out') {
          // 警戒：跑步遠遠就嚇跑；走路靠太近會慢慢累積；站著不動會消退
          const rare = 1 + (c.sp?.rarity || 0) * 0.35;
          if (spd > 3 && d < 7) c.alarm += dt * 3;
          else if (spd > 0.5 && d < 3.6) c.alarm += dt * (spd / 2.3) * (1.7 - d / 3.6) * rare * 0.9;
          else c.alarm = Math.max(0, c.alarm - dt * 0.7);
          if (c.alarm >= 1 && !CrabHunt._busy) {
            CrabHunt._flee(c);
            if (!hint && d < 6) { hint = true; game.toast(spd > 3 ? '跑太快了，螃蟹全躲回洞裡！慢慢走、停一下牠們就會出來' : '靠太近牠察覺到了…走慢一點，停下來等一下再靠近', 'warn'); }
            continue;
          }
          // 在洞口附近晃來晃去（螃蟹橫著走）
          if (!c.target || Math.hypot(c.target[0] - c.x, c.target[1] - c.z) < 0.05) { const a = Math.random() * 6.28, r = Math.random() * 1.1; c.target = [c.hx + Math.cos(a) * r, c.hz + Math.sin(a) * r]; c.pause = Math.random() * 2.5; }
          if (c.pause > 0) c.pause -= dt;
          else { const dx = c.target[0] - c.x, dz = c.target[1] - c.z, L = Math.hypot(dx, dz), s = Math.min(L, dt * 0.35); c.x += (dx / L) * s; c.z += (dz / L) * s; c.heading = Math.atan2(dx, dz) + Math.PI / 2; }
          // 被盯上時會停下、舉螯
          if (c.alarm > 0.45) c.f.group.rotation.z = Math.sin(t * 14) * 0.08;
        } else if (c.state === 'flee') {
          const dx = c.hx - c.x, dz = c.hz - c.z, L = Math.hypot(dx, dz);
          if (L < 0.05) { c.y -= dt * 0.6; if (c.y < c.y0 - 0.1) { c.state = 'hidden'; c.t = 6 + Math.random() * 10; c.f.group.visible = false; } }
          else { const s = Math.min(L, dt * 2.8); c.x += (dx / L) * s; c.z += (dz / L) * s; c.heading = Math.atan2(dx, dz) + Math.PI / 2; }
        }
        if (c.f) {
          c.f.group.position.set(c.x, c.y + 0.03, c.z);
          c.f.group.rotation.y = c.heading;
          c.f.update?.(dt, t);
        }
        c.it.x = c.x; c.it.z = c.z;
      }
    });
    this._crabs = crabs; game.crabHunt = this;
    setTimeout(() => game.world.map?.id === '17' && game.toast?.('🦀 退潮了！泥灘上的螃蟹怕腳步聲：慢慢走靠近，站著等牠出洞，再按「抓」', 'ok'), 2600);
  },

  _emerge(game, c) {
    const sp = pickCrab(game);
    if (c.f && c.sp !== sp) { c.f.group.removeFromParent(); c.f.dispose?.(); c.f = null; }
    c.sp = sp;
    if (!c.f) { c.f = createFish(sp, {}); c.f.group.scale.setScalar(SCALE * (sp.rarity >= 4 ? 1.5 : sp.id === 'soldier' ? 0.8 : 1)); game.world.root.add(c.f.group); }
    c.f.group.visible = true; c.f.group.rotation.z = 0;
    c.y0 = game.world.terrainHeight(c.hx, c.hz); c.y = c.y0;
    c.x = c.hx; c.z = c.hz; c.state = 'out'; c.alarm = 0; c.target = null;
  },

  _flee(c) { c.state = 'flee'; c.alarm = 0; },

  _grab(game, c) {
    if (CrabHunt._busy || c.state !== 'out') return;
    const sp = c.sp;
    c.state = 'held';
    CrabHunt._game(game, sp, (ok) => {
      if (ok) { c.state = 'hidden'; c.t = 8 + Math.random() * 8; c.f.group.visible = false; }
      else { c.state = 'out'; CrabHunt._flee(c); }
    });
  },

  // 時機小遊戲：指針左右掃，在綠區按「抓！」；稀有的綠區比較窄、要連抓兩次
  _game(game, sp, cb) {
    CrabHunt._busy = true;
    const pl = game.player; pl.frozen = true;
    const zone = Math.max(0.12, 0.34 - sp.rarity * 0.05);
    const speed = 1.1 + sp.rarity * 0.3;
    let need = sp.rarity >= 3 ? 2 : 1, pos = 0, dir = 1, start = 0.15 + Math.random() * (0.7 - zone), alive = true, misses = 0;
    const green = h('i', { class: 'crab-zone', style: { left: `${start * 100}%`, width: `${zone * 100}%` } });
    const needle = h('b', { class: 'crab-needle' });
    const info = h('div', { class: 'crab-info' }, `${sp.rarity >= 3 ? '✨ ' : ''}${sp.name}`, h('small', {}, need > 1 ? '要連抓 2 次' : '在綠色區按下'));
    const btn = h('button', { class: 'btn primary crab-btn' }, '抓！');
    const ui = h('div', { class: 'crab-game glass' }, info, h('div', { class: 'crab-bar' }, green, needle), btn);
    root().append(ui);
    const end = (ok, silent) => {
      if (!alive) return; alive = false; CrabHunt._cancel = null;
      ui.remove(); document.removeEventListener('keydown', key);
      CrabHunt._busy = false; pl.frozen = false;
      if (silent) return;   // 離開地圖：直接收掉，不算成功也不算失敗
      cb(ok);
      if (ok) { const size = rollSize(sp); game.onCatch(sp, size, () => {}, { spotTag: 'flat' }); }
      else game.toast(['牠用大螯夾了你一下，溜回洞裡了！', '差一點！牠鑽回洞裡了。', '手一滑，螃蟹跑掉了。'][(Math.random() * 3) | 0], 'warn');
    };
    const hit = () => {
      if (!alive) return;
      if (pos >= start && pos <= start + zone) {
        need--; Haptics.hook(false); AudioEngine.click?.();
        if (need <= 0) return end(true);
        start = 0.1 + Math.random() * (0.8 - zone); green.style.left = `${start * 100}%`; info.querySelector('small').textContent = '再一次！';
      } else { misses++; Haptics.escape(); if (misses >= 2 || sp.rarity < 2) end(false); else info.querySelector('small').textContent = '沒抓到，還有一次機會！'; }
    };
    const key = (e) => { if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!e.repeat && !game.paused) hit(); } };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(); });
    document.addEventListener('keydown', key);
    CrabHunt._cancel = () => end(false, true);
    let last = performance.now(), left = 9;
    const tick = (now) => {
      if (!alive) return;
      const dt = game.paused ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
      if ((left -= dt) <= 0) return end(false);
      pos += dir * dt * speed; if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; }
      needle.style.left = `${pos * 100}%`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  },
};
