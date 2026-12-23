// 釣友 NPC：每張地圖一位，3 段連續委託（數量 → 尺寸 → 稀有魚），完成給金幣、經驗、最後給專屬稱號。
// NPC 站在出生點附近（找得到能站的地面才放），走近按「說話」；也可以從「釣手手冊 → 釣友」查看與回報。
import * as THREE from 'three';
import { rowboat } from '../world/Landmarks.js';
import { Save } from '../core/SaveManager.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { fishOfMap, FISH_BY_ID } from '../data/fishDatabase.js';
import { NPCS } from '../data/story.js';
import { buildAvatar } from '../world/AvatarBuilder.js';
import { PLAYABLE_MAPS } from '../world/MapRegistry.js';
import { h, root, panel, fmt, fmtLen } from '../ui/dom.js';
import { Progress } from './Progress.js';

const STEP_COINS = [150, 350, 900], STEP_XP = [50, 90, 180];

// 依地圖魚種產生 3 段委託（固定，不隨機）
export function npcSteps(mapId) {
  const all = fishOfMap(mapId).filter((f) => !f.special);
  if (!all.length) return [];
  const byR = (rs) => all.filter((f) => rs.includes(f.rarity));
  const first = (arr, fb) => (arr.length ? arr[0] : fb);
  const a = first(byR([0]), all[0]);
  const bPool = byR([1]).filter((f) => f.id !== a.id);
  const b = first(bPool, first(byR([0, 2]).filter((f) => f.id !== a.id), a));
  const cPool = byR([2, 3]).filter((f) => !f.protected);
  const c = first(cPool.length ? cPool : byR([2, 3]), first(byR([1]).filter((f) => f.id !== b.id), b));
  const L = Math.round((b.len[0] + (b.len[1] - b.len[0]) * 0.6) * 10) / 10;
  return [
    { type: 'species', fish: a.id, need: 3 },
    { type: 'size', fish: b.id, len: L, need: 1 },
    { type: 'species', fish: c.id, need: 1 },
  ];
}
const mapIndex = (id) => Math.max(0, PLAYABLE_MAPS.findIndex((m) => m.id === id));
export const stepReward = (mapId, i) => ({ coins: Math.round(STEP_COINS[i] * (1 + mapIndex(mapId) * 0.25)), xp: STEP_XP[i] });

export function npcState(mapId) {
  const d = Save.data; d.npc ||= {};
  return (d.npc[mapId] ||= { step: 0, active: false, have: 0, done: false });
}
export function stepText(mapId, i) {
  const n = NPCS[mapId], s = npcSteps(mapId)[i]; if (!n || !s) return '';
  const f = FISH_BY_ID[s.fish];
  return n.ask[i].replaceAll('{fish}', f.name).replaceAll('{n}', s.need).replaceAll('{len}', fmtLen(s.len || 0));
}
export function stepGoal(mapId, i) {
  const s = npcSteps(mapId)[i]; if (!s) return '';
  const f = FISH_BY_ID[s.fish];
  return s.type === 'size' ? `釣到 ${fmtLen(s.len)} 以上的「${f.name}」` : `釣到 ${s.need} 條「${f.name}」`;
}

export const Npcs = {
  // 釣到魚時更新進度
  onCatch(game, mapId, fish, size) {
    const st = npcState(mapId), n = NPCS[mapId];
    if (!n || st.done || !st.active) return;
    const s = npcSteps(mapId)[st.step]; if (!s || s.fish !== fish.id) return;
    if (s.type === 'size' && size.len < s.len) return;
    if (st.have >= s.need) return;
    st.have++;
    Save.save();
    if (st.have >= s.need) setTimeout(() => game.toast(`${n.emoji} 委託達成！回去找「${n.name}」回報吧`, 'gold'), 1000);
    else game.toast(`${n.emoji} ${n.name} 的委託：${st.have}/${s.need}`, 'info');
  },
  // 狀態：'new' 可接、'doing' 進行中、'ready' 可回報、'done' 全完成
  status(mapId) {
    const st = npcState(mapId);
    if (st.done) return 'done';
    if (!st.active) return 'new';
    const s = npcSteps(mapId)[st.step];
    return s && st.have >= s.need ? 'ready' : 'doing';
  },
  accept(mapId) { if (this.status(mapId) !== 'new') return; const st = npcState(mapId); st.active = true; st.have = 0; Save.save(); },
  claim(game, mapId) {
    if (this.status(mapId) !== 'ready') return;   // 重複開啟對話框時不能重領
    const st = npcState(mapId), n = NPCS[mapId];
    const i = st.step, rw = stepReward(mapId, i);
    Save.addCoins(rw.coins); AudioEngine.coin();
    Progress.xp(game, rw.xp, '釣友委託');
    st.step++; st.active = false; st.have = 0;
    let msg = `${n.emoji} ${n.name}：「${n.thanks[i]}」🪙 +${fmt(rw.coins)}`;
    if (st.step >= 3) {
      st.done = true;
      const d = Save.data;
      if (n.title && !d.titles.includes(n.title)) d.titles.push(n.title);
      msg += `・獲得稱號「${n.title}」`;
      AudioEngine.fanfare?.(3);
    }
    Save.save();
    game.toast(msg, 'gold');
    Progress.check(game);
  },

  // 對話框（在地圖上和 NPC 說話，或從手冊打開）
  talk(game, mapId, onChange) {
    const n = NPCS[mapId]; if (!n) return;
    const st = npcState(mapId);
    const status = this.status(mapId);
    const { wrap, body } = panel({ title: `${n.emoji} ${n.name}`, onClose: () => wrap.remove() });
    wrap.querySelector('.panel').style.width = 'min(520px, 100%)';
    const line = status === 'done' ? n.thanks[2] : status === 'ready' ? `你真的辦到了？讓我看看……` : st.step === 0 && status === 'new' ? `${n.hi}\n\n${stepText(mapId, 0)}` : stepText(mapId, st.step);
    body.append(h('div', { class: 'muted', style: { fontSize: '12px', marginBottom: '6px' } }, n.role),
      h('div', { class: 'npc-say' }, line),
      h('div', { class: 'npc-steps' }, ...[0, 1, 2].map((i) => h('div', { class: 'npc-step' + (i < st.step || st.done ? ' ok' : i === st.step ? ' cur' : '') },
        h('span', {}, i < st.step || st.done ? '✓' : `${i + 1}`), h('span', {}, i <= st.step || st.done ? stepGoal(mapId, i) : '？？？'),
        i === st.step && st.active && !st.done ? h('b', {}, `${Math.min(st.have, npcSteps(mapId)[i].need)}/${npcSteps(mapId)[i].need}`) : null))));
    const close = () => { wrap.remove(); onChange?.(); };
    const acts = h('div', { class: 'acts', style: { display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '12px' } });
    if (status === 'new') {
      const rw = stepReward(mapId, st.step);
      acts.append(h('span', { class: 'muted', style: { marginRight: 'auto', fontSize: '12px', alignSelf: 'center' } }, `報酬 🪙 ${fmt(rw.coins)}・經驗 ${rw.xp}`),
        h('button', { class: 'btn', onclick: close }, '下次再說'),
        h('button', { class: 'btn primary', onclick: () => { this.accept(mapId); game.toast(`📜 接下委託：${stepGoal(mapId, st.step)}`, 'info'); close(); } }, '接受委託'));
    } else if (status === 'ready') {
      acts.append(h('button', { class: 'btn primary', onclick: () => { this.claim(game, mapId); close(); } }, '回報委託'));
    } else acts.append(h('button', { class: 'btn primary', onclick: close }, status === 'done' ? '再見' : '好，我去釣'));
    body.append(acts);
    root().append(wrap);
  },

  // 在地圖上放 NPC：出生點附近找一塊能站、不是水面的地方
  place(game) {
    const w = game.world, pl = game.player, map = w.map, n = NPCS[map.id];
    this.current = null;
    if (!n || !pl) return;
    const sp = pl.spawnPos;
    // 背對水面的方向：在四周取樣，哪邊是水就往反方向站，不擋住玩家拋竿
    const wv = new THREE.Vector2();
    const fr = pl.frame; fr?.updateMatrixWorld();
    const tmp = new THREE.Vector3();
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      for (const r of [6, 10, 16]) {
        tmp.set(sp.x + Math.sin(a) * r, sp.y, sp.z + Math.cos(a) * r); if (fr) tmp.applyMatrix4(fr.matrixWorld);   // 取樣點在載具座標，換成世界座標
        if (game.fishing._isWater(tmp.x, tmp.z)) { wv.x += Math.sin(a); wv.y += Math.cos(a); }
      }
    }
    // 四面都是水（竹筏、小船）：站在玩家背後
    const back = wv.length() > 3 ? wv.normalize().negate() : new THREE.Vector2(Math.sin(pl.yaw), Math.cos(pl.yaw));
    const cands = [];
    for (const r of [2.6, 3.4, 4.4, 5.6]) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const x = sp.x + Math.sin(a) * r, z = sp.z + Math.cos(a) * r;
      const pref = new THREE.Vector2(Math.sin(a), Math.cos(a)).dot(back);
      cands.push({ x, z, score: pref * 2 - r * 0.25 });
    }
    cands.sort((p, q) => q.score - p.score);
    const frame = pl.frame;
    let spot = null;
    for (const c of cands) {
      const g = pl._blocked(c.x, c.z, sp.y);
      if (g === null || Math.abs(g - sp.y) > 0.6) continue;
      // 世界座標判斷是不是水面
      const wp = new THREE.Vector3(c.x, g, c.z); if (frame) { frame.updateMatrixWorld(); wp.applyMatrix4(frame.matrixWorld); }
      // 站在橋面、棧道上（比水面高）就不算水面
      if (!frame && g < w.waterLevel + 0.35 && game.fishing._isWater(wp.x, wp.z)) continue;
      if (w.colliders.some((cl) => (cl.parent || null) === frame && cl.r > 0 && Math.hypot(cl.x - c.x, cl.z - c.z) < cl.r + 0.7)) continue;
      if ((w.interacts || []).some((it) => Math.hypot(it.x - c.x, it.z - c.z) < 1.6)) continue;
      // 和出生點之間不能卡著東西：中點也要站得住
      const mx = (c.x + sp.x) / 2, mz = (c.z + sp.z) / 2, gm = pl._blocked(mx, mz, sp.y);
      if (gm === null) continue;
      spot = { x: c.x, z: c.z, y: g }; break;
    }
    // 船太小站不下（獨木舟）：釣友划自己的小船停在旁邊
    let boat = null;
    if (!spot && frame) {
      boat = new THREE.Group();
      rowboat({ heightAt: () => -99, waterLevel: 0.1, root: boat, addCollider() {} }, { x: 0, z: 0, rot: Math.PI / 2, tilt: 0 });
      boat.position.set(sp.x + 2.1, w.waterLevel - frame.position.y - 0.12, sp.z + 1.3); frame.add(boat);
      spot = { x: boat.position.x, z: boat.position.z, y: boat.position.y + 0.16 };
    }
    if (!spot) return;
    const av = buildAvatar({ face: 0, pants: 1, glasses: false, ...n.avatar });
    av.group.position.set(spot.x, spot.y, spot.z);
    const fx = sp.x - spot.x, fz = sp.z - spot.z;
    av.group.rotation.y = Math.atan2(-fx, -fz) + Math.PI;
    (frame || w.scene).add(av.group);
    // 頭上的「！」「？」
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    mark.scale.setScalar(0.42); mark.userData.noReflect = true;
    av.group.add(mark); mark.position.set(0, 2.15, 0);
    let lastSt = '';
    const drawMark = (s) => {
      const g = cv.getContext('2d'); g.clearRect(0, 0, 128, 128);
      if (s === 'done' || s === 'doing') { mark.visible = s === 'doing'; }
      if (s === 'done') return;
      mark.visible = true;
      g.fillStyle = s === 'ready' ? '#ffcf4a' : s === 'new' ? '#ffcf4a' : 'rgba(200,210,220,.85)';
      g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill();
      g.fillStyle = '#2a1408'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(s === 'ready' ? '？' : s === 'new' ? '！' : '…', 64, 70);
      tex.needsUpdate = true;
    };
    w.animators.push((t, dt) => {
      av.update(dt, t);
      mark.position.y = 2.15 + Math.sin(t * 2.5) * 0.06;
      const s = this.status(map.id);
      if (s !== lastSt) { lastSt = s; drawMark(s); }
    });
    w.colliders.push({ x: spot.x, z: spot.z, r: 0.35, parent: frame || undefined });
    w.interacts.push({ x: spot.x, z: spot.z, r: boat ? 3.4 : 2.1, label: () => `和${n.name}說話`, use: (g) => { g.input?.unlockPointer?.(); this.talk(g, map.id); } });
    this.current = { map: map.id, group: av.group };
  },
};
