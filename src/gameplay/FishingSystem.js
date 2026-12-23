// 四階段釣魚：蓄力拋竿（拋物線＋落點＋氣泡圈 Perfect Cast）→ 誘魚（收線／抽竿、水下魚影）→ 揚竿判定 → 張力搏魚
import * as THREE from 'three';
import { AudioEngine } from '../core/AudioEngine.js';
import { Save } from '../core/SaveManager.js';
import { createFish } from '../world/FishEntity.js';
import { createHotspotMesh } from '../world/Effects.js';
import { pickFish, rollSize, RARITY, fishOfMap, timeClass } from '../data/fishDatabase.js';
import { Quests } from './Quests.js';
import { Perks } from './Perks.js';
import { BAITS } from '../data/shopItems.js';
import { buildBobber, BOB_H, MARK_SINK } from '../world/Bobbers.js';
import { Haptics } from '../core/Haptics.js';

// 撈到的雜物／寶物（取代魚，張力戰很輕鬆）
// 寶物清單在 data/story.js（寶物圖鑑）；漂流瓶裡可能是釣魚小提示，也可能是瓶中信
const BOTTLE_TIPS = ['櫻花鉤吻鮭只在起霧的清晨出現，而且會躲在深潭附近。', '下雨的深夜，鰻魚會離開石縫四處遊蕩。', '瀑布下的白色水花區，香魚和爬岩鰍最多。', '看到魚跳出水面時，趕快往那裡拋竿！', '黃昏時深潭的鯰魚會開始覓食。'];
const ITEMS = TREASURES.map((t) => (t.id === 'item_bottle' ? { ...t, tips: BOTTLE_TIPS } : t));
function pickItem(mapId) { const pool = ITEMS.filter((it) => !it.maps || it.maps.includes(mapId)); const t = pool.reduce((a, b) => a + b.w, 0); let r = Math.random() * t; for (const it of pool) { r -= it.w; if (r <= 0) return it; } return pool[0]; }
function itemAsFish(it) { return { id: it.id, item: it, name: it.name, en: '', rarity: 0, len: [20, 30], wt: [0.3, 1], power: 1.2, surge: 0.05, jump: 0, wary: 0, price: it.coins, look: null }; }
import { gear } from '../data/shopItems.js';
import { TREASURES } from '../data/story.js';
import { seasonFish } from './Seasons.js';
import { TensionGame, FIGHT_STYLES, FAIL_TIPS } from './TensionGame.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export class FishingSystem {
  constructor(game) {
    this.game = game;
    this.state = 'idle';
    this.power = 0;
    this.t = 0;
    this.hotspots = [];
  }

  // 換浮標時只換模型，不中斷目前的釣魚狀態
  rebuildBobber() {
    if (!this.bobber) return;
    const old = this.bobber, nb = buildBobber(gear(Save.data.gear.bobber));
    nb.position.copy(old.position); nb.visible = old.visible;
    old.parent?.add(nb); old.parent?.remove(old);
    old.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    this.bobber = nb;
  }

  get world() { return this.game.world; }
  get player() { return this.game.player; }
  get hud() { return this.game.hud; }

  setup() {
    const scene = this.world.scene;
    const bob = gear(Save.data.gear.bobber);
    // 浮標（每種浮標外型不同，見 world/Bobbers.js）
    const g = buildBobber(bob);
    g.visible = false;
    scene.add(g);
    this.bobber = g;
    this.sink = 0;
    // 釣線
    const N = 28;
    this.lineGeo = new THREE.BufferGeometry();
    this.lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.line = new THREE.Line(this.lineGeo, new THREE.LineBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.75 }));
    this.line.frustumCulled = false; this.line.visible = false; this.line.renderOrder = 26;
    scene.add(this.line);
    // 拋物線預覽與落點
    this.arcGeo = new THREE.BufferGeometry();
    this.arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(32 * 3), 3));
    this.arc = new THREE.Line(this.arcGeo, new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.3, gapSize: 0.2, transparent: true, opacity: 0.8, depthTest: false }));
    this.arc.frustumCulled = false; this.arc.visible = false; this.arc.renderOrder = 40;
    scene.add(this.arc);
    const mg = new THREE.RingGeometry(0.5, 0.65, 32); mg.rotateX(-Math.PI / 2);
    this.marker = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: 0x8aff9a, transparent: true, opacity: 0.85, depthTest: false }));
    this.marker.renderOrder = 41; this.marker.visible = false;
    scene.add(this.marker);
    // 氣泡圈
    this.hotspots = [];
    const n = this.world.map.water.castSnap ? 1 : 3;
    for (let i = 0; i < n; i++) { const h = createHotspotMesh(); scene.add(h); this.hotspots.push({ mesh: h, x: 0, z: 0, t: 0 }); this._moveHotspot(this.hotspots[i]); }
    this.shadowFish = null;
    this.jumps = []; this.jumpTimer = 12 + Math.random() * 10;
    this.state = 'idle';
    this.hud.setStatus(this.game.input.isTouch ? '按住「拋竿」蓄力，放開拋出' : '按住 左鍵／空白鍵 蓄力拋竿');
    this.hud.setActions('cast');
  }

  dispose() {
    this._clearSteal();
    this._removeShadow();
    (this.jumps || []).forEach((j) => { j.f.group.parent?.remove(j.f.group); j.f.dispose(); });
    this.jumps = [];
    this.hud.zone(null);
    this.hud.tension(null); this.hud.power(null); this.hud.bite(false); this.hud.qte(null); this.hud.sonar(null); this.hud.pip(false); this.act = null; this.sink = 0;
  }

  // ---------- 工具 ----------
  rod() { return gear(Save.data.gear.rod); }
  reel() { return gear(Save.data.gear.reel); }
  lineGear() { return gear(Save.data.gear.line); }
  bobberGear() { return gear(Save.data.gear.bobber); }
  bait() { return gear(Save.data.gear.bait); }

  // 新手第一條魚：教學模式（咬得快、不會先輕咬、浮標沉久一點、搏魚很寬容）
  get tutorial() { return (Save.data.stats.catches || 0) === 0; }
  // 自動難度：最近的搏魚成功率低就放寬（0～0.4），新手教學固定 0.5
  assist() {
    if (this.tutorial) return 0.5;
    const log = Save.data.fightLog || [];
    if (log.length < 4) return 0.15;
    const rate = log.reduce((a, b) => a + b, 0) / log.length;
    return THREE.MathUtils.clamp((0.6 - rate) * 1.0, 0, 0.4);
  }
  _logFight(ok) { const l = (Save.data.fightLog ||= []); l.push(ok ? 1 : 0); while (l.length > 12) l.shift(); }
  // 稀有保底：連續 6 條以上沒釣到稀有魚，稀有以上的出現率逐步提高（最多 4 倍）
  _withPity(eff) {
    const n = Save.data.pity || 0;
    // 自然事件（流星雨、滿月）也在這裡加成
    const em = this.game.events?.mods() || {};
    if (em.rare || em.legend) eff = { ...eff, rare: (eff.rare || 1) * (em.rare || 1), legend: (eff.legend || 1) * (em.legend || 1) };
    if (n < 6) return eff;
    const k = Math.min(4, 1 + (n - 5) * 0.3);
    return { ...eff, rare: (eff.rare || 1) * k };
  }
  // 當季魚出現率 ×3
  _boost() { const f = seasonFish(this.world.map.id); return f ? { [f.id]: 3 } : null; }

  _isWater(x, z) {
    const map = this.world.map;
    if (map.water.cloud) return this.world.terrainHeight(x, z) < map.water.level - 1;
    return this.world.waterDepth(x, z) > 0.6;
  }

  // 冰洞這類固定釣點：取離玩家最近的一個（主冰洞＋小屋裡的冰洞…）
  _snap(p) {
    const list = [this.world.map.water.castSnap, ...(this.world.castSnaps || [])].filter(Boolean);
    if (!list.length) return null;
    return list.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));
  }

  _moveHotspot(h) {
    const p = this.player.worldPos(new THREE.Vector3());
    const fwd = this.player.forward(new THREE.Vector3());
    const snap = this._snap(p);
    for (let k = 0; k < 60; k++) {
      let x, z;
      if (snap) { x = snap.x; z = snap.z; }
      else {
        const a = Math.atan2(fwd.x, fwd.z) + (Math.random() - 0.5) * 2.4;
        const r = 7 + Math.random() * Math.max(6, this.rod().cast - 6);
        x = p.x + Math.sin(a) * r; z = p.z + Math.cos(a) * r;
      }
      if (this._isWater(x, z) && !this.world.overDeck?.(x, z)) { h.x = x; h.z = z; break; }
    }
    h.t = 35 + Math.random() * 30;
    h.mesh.position.set(h.x, this.world.waterLevel + 0.04, h.z);
    h.mesh.scale.setScalar(snap ? 0.5 : 1);
  }

  // 落點水域說明：水域名稱＋此時此地可能出現的魚（沒釣過的顯示問號）
  _zoneInfo(x, z) {
    const w = this.world;
    const tag = this._spotTag(x, z);
    const depth = w.waterDepth(x, z);
    const spot = (w.map.spots || []).find((s) => s.tag === tag && Math.hypot(x - s.x, z - s.z) < s.r);
    const name = spot?.name || (depth < 3.5 ? '淺灘' : '深水區');
    const tc = timeClass(w.time);
    const fish = fishOfMap(w.map.id).filter((f) => {
      if (f.time && !f.time.includes(tc)) return false;
      if (f.weather && !f.weather.includes(w.weather)) return false;
      if (f.zone === 'any') return true;
      if (f.zone === 'shallow') return depth < 3.5;
      if (f.zone === 'deep') return depth > 4.5;
      return f.zone === tag;
    }).sort((a, b) => a.rarity - b.rarity);
    const dex = this.game.save.dex;
    const names = fish.slice(0, 5).map((f) => (dex[f.id] ? f.name : '？？')).join('、');
    const jump = this._jumpAt(x, z) ? '　<b style="color:#7ad8ff">🎯 跳魚點</b>' : '';
    return `📍 ${name}${jump}<small>${names}</small>`;
  }

  _jumpAt(x, z) { return (this.jumps || []).find((j) => j.life > 0 && Math.hypot(j.x - x, j.z - z) < 4.5); }

  // 魚跳出水面：提示附近有大魚，在 4.5 公尺內拋竿可提高稀有度與尺寸
  _spawnJump() {
    const w = this.world;
    if (w.map.water.castSnap || w.map.water.cloud) return;
    const p = this.player.worldPos(new THREE.Vector3());
    const fwd = this.player.forward(new THREE.Vector3());
    for (let k = 0; k < 40; k++) {
      const a = Math.atan2(fwd.x, fwd.z) + (Math.random() - 0.5) * (k < 25 ? 2.2 : 6.28);
      const r = 8 + Math.random() * Math.max(6, this.rod().cast - 6);
      const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      if (!this._isWater(x, z) || w.waterDepth(x, z) < 1.2) continue;
      const pool = fishOfMap(w.map.id).filter((f) => !f.protected && !f.special && f.look && f.look.shape !== 'crab' && f.look.shape !== 'ray');
      const better = pool.filter((f) => f.rarity >= 1);
      const fishData = better.length ? better[Math.floor(Math.random() * better.length)] : pool[0];
      if (!fishData) return;
      const f = createFish(fishData, {});
      f.group.scale.setScalar(Math.min(0.9, (fishData.len[0] + fishData.len[1]) / 200));
      f.setSwim(18, 0.12);
      w.scene.add(f.group);
      this.jumps.push({ f, x, z, yaw: Math.random() * Math.PI * 2, t: 0, life: 18, h: 0.6 + Math.random() * 0.6 });
      w.splashes.burst(x, w.waterLevel, z, 16, 2.2);
      AudioEngine.splash(0.5);
      return;
    }
  }

  _spotTag(x, z) {
    for (const s of this.world.map.spots || []) if (Math.hypot(x - s.x, z - s.z) < s.r) return s.tag;
    return this.world.map.defaultZone || null;
  }

  // ---------- 輸入 ----------
  // 等待中：主鍵「點一下」抽竿誘魚、「按住」收線；副鍵（揚竿）自己判斷時機刺魚
  primaryDown() {
    if (this.state === 'idle' && this.player.noCast) { this.hud.toast(this.player.noCast, 'warn'); return; }
    if (this.state === 'idle') { this.state = 'charging'; this.power = 0; this.player.frozen = true; AudioEngine.click(); }
    else if (this.state === 'waiting') this._pressAt = this.waitT;
  }
  primaryUp() {
    if (this.state === 'charging') this.cast();
    else if (this.state === 'waiting' && this._pressAt != null && this.waitT - this._pressAt < 0.22) this.twitch();
    this._pressAt = null;
  }
  secondaryDown() {
    if (this.state === 'waiting') this.strike();
  }
  direction(dir) { if (this.state === 'fighting' && this.tg) this.tg.press(dir); }
  // 反悔收竿：蓄力中、飛行中、等魚咬時都可以收回來重拋（上鉤後就要搏魚了）
  cancel() {
    if (!['waiting', 'flying', 'charging'].includes(this.state)) return;
    AudioEngine.click();
    this._reset(this.state === 'charging' ? null : '收竿了，換個地方再拋吧');
  }

  // ---------- 拋竿 ----------
  _computeLanding() {
    const p = this.player.worldPos(_a);
    const fwd = this.player.forward(_b);
    const rod = this.rod();
    const snap = this._snap(p);
    const dist = 2.5 + this.power * (rod.cast - 2.5);
    let x = p.x + fwd.x * dist, z = p.z + fwd.z * dist;
    let valid = this._isWater(x, z) && !this.world.overDeck?.(x, z);
    if (snap) { const d = Math.hypot(snap.x - p.x, snap.z - p.z); valid = d < 9; x = snap.x + (Math.random() - 0.5) * 0.4; z = snap.z + (Math.random() - 0.5) * 0.4; }
    return { x, z, dist, valid };
  }

  _arcPoints(from, to, height, n = 32) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      pts.push(new THREE.Vector3(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t + Math.sin(Math.PI * t) * height, from.z + (to.z - from.z) * t));
    }
    return pts;
  }

  cast() {
    const land = this._computeLanding();
    this.arc.visible = false; this.marker.visible = false; this.hud.power(null); this.hud.zone(null);
    if (!land.valid) {
      this.state = 'idle'; this.player.frozen = false;
      this.hud.toast('那裡不是水面，換個方向試試', 'warn');
      return;
    }
    const tip = this.player.rodTipWorld(new THREE.Vector3());
    const to = new THREE.Vector3(land.x, this.world.waterLevel, land.z);
    this.flight = { from: tip.clone(), to, t: 0, dur: 0.45 + land.dist / 38, h: Math.max(1.5, land.dist * 0.28), dist: land.dist };
    this.state = 'flying'; this.hud.canReel(true);
    this.bobber.visible = true; this.line.visible = true;
    AudioEngine.cast(this.power);
    Save.data.stats.casts++;
    this.player.shake = 0.03;
  }

  _landed() {
    const { to } = this.flight;
    const w = this.world;
    w.splashes.burst(to.x, to.y, to.z, 18, 2.2);
    w.ripples.spawn(to.x, to.y, to.z, 3, 1.4, 0.8);
    AudioEngine.splash(0.6);
    // Perfect Cast
    this.perfect = this.hotspots.some((h) => Math.hypot(h.x - to.x, h.z - to.z) < 2.4 * h.mesh.scale.x * (Perks.has('bubble') ? 1.5 : 1));
    if (this.perfect) { this.hud.toast('✨ Perfect Cast！稀有魚上鉤率提升', 'gold'); Save.data.stats.perfectCasts++; }
    if (this.perfect) for (const q of Quests.onPerfect(w.map)) this.hud.toast(`📜 委託完成：${q.text}　🪙+${q.reward}`, 'gold');
    const jump = this._jumpAt(to.x, to.z);
    this.jumpBonus = !!jump;
    if (jump) { jump.life = 0; this.hud.toast('🎯 正中跳魚點！大魚上鉤率提升', 'gold'); }
    this.bobPos = to.clone();
    const depth = w.map.water.cloud ? 20 : w.waterDepth(to.x, to.z);
    const baitG = this.bait();
    const buff = Perks.buffs();
    const ended = Perks.consume();
    if (ended.length) setTimeout(() => this.hud.toast(`${ended.join('、')} 的效果結束了`, 'warn'), 1500);
    const eff = this._withPity({ ...baitG.effect });
    if (buff.rare) eff.rare = (eff.rare || 1) * buff.rare;
    if (Perks.tool('tool_umbrella') && w.weather !== 'clear') eff.rare = (eff.rare || 1) * 1.25;
    this.lastSpot = this._spotTag(to.x, to.z);
    this.fish = pickFish({ mapId: w.map.id, hour: w.time, weather: w.weather, depth, spotTag: this.lastSpot, perfect: this.perfect || this.jumpBonus, bait: this.jumpBonus ? { ...eff, rare: (eff.rare || 1) * 1.8, uncommon: (eff.uncommon || 1) * 1.4 } : eff, line: this.lineGear(), boost: this._boost() });
    const itemP = (0.07 + (eff.treasure || 0) + (buff.treasure || 0)) * (Perks.has('luck') ? 2 : 1);
    this.buffNow = buff;
    if (!this.jumpBonus && !this.perfect && !this.tutorial && Math.random() < itemP) this.fish = itemAsFish(pickItem(w.map.id));
    this._applyForce();
    const wait = (baitG.effect.wait ?? 1) * (buff.wait ?? 1) * (this.game.events?.mods().wait ?? 1);
    this.biteAt = (3.5 + Math.random() * 6) * wait * (this.perfect ? 0.6 : 1);
    this.waitT = 0; this.lastTwitch = -9; this.nibbles = 1 + Math.floor(Math.random() * (1 + this.fish.wary * 4));
    if (this.tutorial) { this.biteAt = 2.5 + Math.random() * 1.5; this.nibbles = 0; setTimeout(() => this.state === 'waiting' && this.hud.toast('🎓 教學：盯著右上角的浮標特寫，浮標沉過黃線時按「揚竿」', 'gold'), 600); }
    else if ((Save.data.pity || 0) >= 10 && Math.random() < 0.5) setTimeout(() => this.state === 'waiting' && this.hud.toast('水面下好像有個大傢伙在徘徊…', 'info'), 1500);
    this.state = 'waiting'; this.act = null; this.sink = 0;
    this._finder();
    this.hud.pip(true);
    // 等魚時可以走動：慢慢走會拖動浮標誘魚，用跑的腳步聲會嚇跑魚
    this.player.frozen = false;
    const pp = this.player.worldPos(_a);
    this.lineLen = Math.max(2.6, Math.hypot(pp.x - to.x, pp.z - to.z)) + 0.4;
    this.scare = 0; this.dragT = 0; this._scareMsgAt = -99; this._wasDeep = false; this._sinkPulse = 0;
    this.hud.setStatus(this.game.input.isTouch ? '盯著浮標特寫：沉過黃線就按「揚竿」！可以慢慢走動拖餌誘魚（別用跑的）' : '盯著浮標特寫：沉過黃線就按 右鍵／F 揚竿！左鍵抽竿、按住收線、R 收竿；慢慢走可拖餌，Shift 跑步會嚇跑魚');
    this.hud.setActions('wait');
    this._spawnShadow();
  }

  _spawnShadow() {
    this._removeShadow();
    if (this.fish?.item) return;
    const f = createFish(this.fish, { dark: false });
    const len = (this.fish.len[0] + this.fish.len[1]) / 200;
    f.group.scale.setScalar(Math.min(len, len > 3 ? 6 : 3.5));
    f.setSwim(5, 0.07);
    this.world.scene.add(f.group);
    const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 3;
    this.shadow = { f, start: new THREE.Vector3(this.bobPos.x + Math.cos(a) * r, this.world.waterLevel - 1.2, this.bobPos.z + Math.sin(a) * r), visible: false };
    f.group.position.copy(this.shadow.start);
    f.group.visible = false;
    this.shadowFish = f;
  }
  _removeShadow() {
    if (this.shadowFish) { this.shadowFish.group.parent?.remove(this.shadowFish.group); this.shadowFish.dispose(); this.shadowFish = null; }
  }

  twitch() {
    const now = this.waitT;
    const gap = now - this.lastTwitch;
    this.lastTwitch = now;
    const p = this.player.worldPos(_a);
    const dir = _b.copy(p).sub(this.bobPos).setY(0).normalize();
    this.bobPos.addScaledVector(dir, 0.35);
    this.world.ripples.spawn(this.bobPos.x, this.world.waterLevel, this.bobPos.z, 1.4, 0.8, 0.5);
    AudioEngine.plop();
    this.twitchKick = 0.25;
    if (gap < 0.45) {
      if (Math.random() < 0.3) { this.biteAt = this.waitT + 4 + Math.random() * 3; this.hud.toast('動作太急，魚被嚇跑了…', 'warn'); this._spawnShadow(); }
    } else if (gap > 0.7) {
      this.biteAt = Math.max(this.waitT + 0.8, this.biteAt - 0.9);
    }
  }

  // 等魚時走動：線長固定，走遠了會把浮標拖過來（像拖釣誘魚）；跑步嚇魚
  // 回傳 true 表示已經收線結束
  _walkWhileWaiting(dt) {
    const pl = this.player, w = this.world;
    const spd = pl.speedNow || 0;
    const running = spd > 3.0;
    const p = pl.worldPos(_a);
    const dx = this.bobPos.x - p.x, dz = this.bobPos.z - p.z;
    const d = Math.hypot(dx, dz);
    let dragging = false;
    if (d > this.lineLen) {
      // 線拉直了：浮標被拖著走
      const k = (d - this.lineLen) / d;
      const nx = this.bobPos.x - dx * k, nz = this.bobPos.z - dz * k;
      if (!this._isWater(nx, nz) || this.world.overDeck?.(nx, nz)) { this._reset('浮標被拖上岸了，收線'); return true; }
      this.bobPos.x = nx; this.bobPos.z = nz;
      dragging = true;
      if (Math.random() < dt * 4) w.ripples.spawn(nx, w.waterLevel, nz, 0.9, 0.7, 0.4);
    }
    if (running) {
      // 跑步：腳步震動嚇魚（離浮標越近越容易嚇到）
      this.scare += dt * (d < 8 ? 1.4 : 0.8);
      if (this.scare > 1.0) {
        this.scare = 0;
        if (this.act) { this.act = null; this.nibbles = Math.max(this.nibbles, 1); }
        this.biteAt = Math.max(this.biteAt, this.waitT) + 3 + Math.random() * 3;
        if (Math.random() < 0.35) this._refish(true);
        if (this.waitT - this._scareMsgAt > 6) { this._scareMsgAt = this.waitT; this.hud.toast('腳步太重，把魚嚇跑了…慢慢走就好', 'warn'); }
        this._spawnShadow();
      }
    } else {
      this.scare = Math.max(0, this.scare - dt * 0.5);
      if (dragging && spd > 0.3) {
        // 慢慢拖餌：餌在動，魚比較快過來；但正在咬的時候拖動會讓魚起疑
        this.dragT += dt;
        if (this.act?.type === 'nibble' && Math.random() < dt * 1.2) { this.act = null; this.biteAt = this.waitT + 1 + Math.random() * 1.5; }
        else if (!this.act) this.biteAt -= dt * 0.35;
        if (this.dragT > 1.5 && !this._dragTip) { this._dragTip = true; this.hud.toast('🎣 慢慢拖動餌，魚會被吸引過來', 'info'); }
      }
    }
    return false;
  }

  // 浮標一沉就震：沉越深震越強越密；沉過黃線時給一下明顯的「咬到了」震動
  _sinkHaptics(dt) {
    const s = this.sink;
    const deep = s >= MARK_SINK;
    if (deep && !this._wasDeep) { Haptics.bite(); this._sinkPulse = 0.32; }
    this._wasDeep = deep;
    this._sinkPulse -= dt;
    if (s > 0.06 && this._sinkPulse <= 0) {
      Haptics.sink(s);
      this._sinkPulse = Math.max(0.09, 0.3 - s * 0.2);
    }
  }

  // 揚竿：成功率取決於按下當下浮標沉入水中的深度（沉過黃色標示線才有機會，越深越容易）
  strike() {
    const a = this.act, sk = this.sink;
    this.player.rod.userData.bend(0.5, 0);
    AudioEngine.plop();
    if (!a || sk < MARK_SINK * 0.7) {
      this.hud.toast(a ? '太早了！浮標還沒沉到黃線，魚被嚇到了…' : '揚竿落空，什麼都沒有', 'warn');
      if (a) { this.act = null; this.nibbles = Math.max(this.nibbles, 1); }
      this.biteAt = Math.max(this.biteAt, this.waitT) + 2 + Math.random() * 3;
      this._spawnShadow();
      return;
    }
    const bob = this.bobberGear();
    const k = THREE.MathUtils.clamp((sk - MARK_SINK * 0.7) / (1 - MARK_SINK * 0.7), 0, 1);
    const p = Math.min(0.98, (a.type === 'bite' ? 0.22 + 0.78 * Math.pow(k, 1.1) : 0.08) + bob.window * 1.2);
    if (Math.random() < p) { this.hook(a.type === 'bite' && sk >= 0.85); return; }
    this.hud.toast('揚竿落空！魚吐鉤了…', 'warn');
    AudioEngine.escape();
    this.act = null;
    this._refish(Math.random() < 0.55);
  }

  // 體驗面板指定的下一條魚（只有 ?test=all 會設定 force）
  _applyForce() {
    const f = this.force; if (!f) return;
    if (f.item) this.fish = itemAsFish(f.item === true ? pickItem(this.world.map.id) : ITEMS.find((t) => t.id === f.item));
    else if (f.fish) this.fish = f.fish;
    else if (this.fish.item) this.fish = fishOfMap(this.world.map.id)[0];
  }

  // 魚放掉餌之後：leave=true 換一條魚，否則同一條魚過一會兒回來
  _refish(leave) {
    const w = this.world;
    if (leave) {
      this.fish = pickFish({ mapId: w.map.id, hour: w.time, weather: w.weather, depth: w.waterDepth(this.bobPos.x, this.bobPos.z), spotTag: this._spotTag(this.bobPos.x, this.bobPos.z), perfect: false, bait: this._withPity(this.bait().effect), line: this.lineGear(), boost: this._boost() });
      this._applyForce();
      this._finder();
    }
    this.biteAt = this.waitT + (leave ? 3 + Math.random() * 4 : 1.5 + Math.random() * 2);
    this.nibbles = Math.floor(Math.random() * 3);
    if (leave) this._spawnShadow();
  }

  _finder() {
    if (Perks.tool('tool_finder')) this.hud.toast(this.fish.item ? '📡 探測器：附近有東西，好像不是魚…' : `📡 探測器：附近有 ${this.fish.name}（${RARITY[this.fish.rarity].name}）`, this.fish.rarity >= 2 ? 'gold' : 'ok');
  }

  hook(perfectHook = false) {
    this.act = null;
    if (this.force && !this.force.variant && this.fish !== this.force.fish && !(this.force.item && this.fish.item)) { this._applyForce(); this._spawnShadow(); }   // 等魚途中才指定
    AudioEngine.hookSet(perfectHook);
    Haptics.hook(perfectHook);
    this.hud.toast(this.fish.item ? '咦？感覺不太像魚…' : perfectHook ? '⚡ 完美刺魚！魚體力 -15%' : '刺魚成功！', perfectHook ? 'gold' : 'ok');
    this.size = rollSize(this.fish, (this.perfect ? 0.15 : 0) + (this.jumpBonus ? 0.25 : 0) + (Perks.has('size') ? 0.12 : 0) + (this.bait().effect.size || 0) + (seasonFish(this.world.map.id)?.id === this.fish.id ? 0.15 : 0));
    // 冰洞離玩家只有 3 公尺，魚是往冰層底下鑽：用釣線長度當距離，不然一秒就拉上來了
    this.holePos = this.world.map.water.castSnap && this._isHole(this.bobPos) ? this.bobPos.clone() : null;
    const dist = this.holePos ? 14 + this.fish.rarity * 2 : this.player.worldPos(_a).distanceTo(this.bobPos);
    this.tg = new TensionGame({ fish: this.fish, size: this.size, rod: this.rod(), reel: this.reel(), line: this.lineGear(), distance: dist, perfectHook, mods: { assist: this.assist(), calm: Perks.has('calm') || !!this.buffNow?.calm, jump: Perks.has('jump'), escape: Perks.has('escape'), reel: this.buffNow?.reel || 1, net: Perks.tool('tool_net') } });
    // 刺魚瞬間：慢動作＋鏡頭衝擊＋水花＋大字
    this.game.slowmo(0.3, 0.45);
    this.game.punch(perfectHook ? 12 : 8);
    this.world.splashes.burst(this.bobPos.x, this.world.waterLevel, this.bobPos.z, perfectHook ? 46 : 30, perfectHook ? 4 : 3);
    this.hud.hit(this.fish.item ? 'HIT?' : perfectHook ? 'PERFECT HIT!' : 'HIT!', perfectHook);
    this.player.shake = Math.max(this.player.shake, 0.06);
    this.fstat = { sweet: 0, total: 0, perfectHook, jumpOk: 0, jumpFail: 0 };
    this.state = 'fighting';
    this.player.frozen = true;
    this.player.lookLocked = false;
    if (this.player.avatar) this.player.avatar.pose = 'fight';
    const sty = FIGHT_STYLES[this.tg.style];
    const steerTip = this.game.input.isTouch ? '搖桿' : 'A／D 鍵';
    this.hud.setStatus(this.fish.item ? (this.game.input.isTouch ? '按住「收線」拉近，張力過高時放開！' : '按住左鍵／空白鍵收線，張力變紅就放開！')
      : `【${sty.name}】${sty.tip.replace('搖桿', steerTip)}`);
    if (this.tutorial) setTimeout(() => this.state === 'fighting' && this.hud.toast('🎓 按住「收線」把魚拉近；指針跑進紅色就放開，等它降下來再按', 'gold'), 900);
    this.hud.setActions('fight'); this.hud.canReel(false);
    // 以咬鉤點為起點的掙扎方向
    this.fightDir = _b.copy(this.bobPos).sub(this.player.worldPos(_a)).setY(0).normalize().clone();
    if (this.shadowFish) { this.shadowFish.group.visible = true; this.shadowFish.setSwim(14, 0.12); }
    this.diveY = 0.35; this._ucam = 0;
    this._ucols = this._nearColliders(); this.stolen = false; this.steal = null;
    this.hud.pip(!!this.shadowFish && !this.world.map.water.cloud, 'under');
    // 大魚搶餌：小魚上鉤後有機會引來大魚（新手教學、寶物、固定冰洞不會發生）
    this.stealAt = !this.fish.item && !this.tutorial && (Save.data.stats.catches || 0) >= 3 && this.fish.rarity <= 1 && !this.world.map.water.castSnap && Math.random() < 0.16 ? 2 + Math.random() * 2.5 : null;
    if (this.force?.steal) this.stealAt = 2;
    this.forceVariant = this.force?.variant; this.force = null;
  }

  // ---------- 大魚搶餌 ----------
  // 上鉤的是小魚時，附近的大魚衝過來：按住收線＝搶回小魚；放開＝讓牠吞下去，改成跟大魚搏鬥
  _predator() {
    const w = this.world, tc = timeClass(w.time), prey = this.fish.len[1];
    const pool = fishOfMap(w.map.id).filter((f) => f.rarity >= 2 && f.rarity <= 3 && !f.protected && !f.special && f.look && !['crab', 'ray'].includes(f.look.shape) && f.zone !== 'flat'
      && f.len[1] > prey * 1.3 && (!f.time || f.time.includes(tc)) && (!f.weather || f.weather.includes(w.weather)));
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  }
  _startSteal() {
    const p = this._predator(); if (!p || !this.shadowFish) return;
    const f = createFish(p, {});
    f.group.scale.setScalar(Math.min((p.len[0] + p.len[1]) / 200, 3)); f.setSwim(12, 0.1);
    this.world.scene.add(f.group);
    const a = Math.random() * Math.PI * 2;
    this.steal = { fish: p, f, t: 0, dur: 2.4, off: new THREE.Vector3(Math.cos(a) * 6, -1, Math.sin(a) * 6), end: null };
    f.group.position.copy(this.shadowFish.group.position).add(this.steal.off);
    this.tg.nextEvent = Math.max(this.tg.nextEvent, 4);
    AudioEngine.surgeWarn(); Haptics.surgeWarn(); this.game.punch(4);
  }
  _updateSteal(dt, holding) {
    const s = this.steal, g = s.f.group;
    s.t += dt;
    const k = Math.min(1, s.t / s.dur), prey = this.shadowFish.group.position;
    const to = prey.clone().addScaledVector(s.off, s.end === 'gone' ? (s.t - s.dur) * 0.9 : 1 - THREE.MathUtils.smoothstep(k, 0.1, 1));
    to.y = Math.min(to.y, this.world.waterLevel - 0.35);
    const mv = to.clone().sub(g.position);
    if (mv.lengthSq() > 1e-6) g.rotation.y = Math.atan2(-mv.z, mv.x);
    g.position.copy(to);
    if (s.end === 'gone') { if (s.t > s.dur + 1.2) this._clearSteal(); return; }
    this.hud.steal(1 - k, holding);
    if (k < 1) return;
    this.hud.steal(null);
    if (holding) {
      s.end = 'gone';
      this.tg.stamina = Math.max(0, this.tg.stamina - 0.25); this.tg.distance = Math.max(1.6, this.tg.distance - 1.5);
      this.hud.toast('搶回來了！小魚嚇到沒力氣了', 'ok'); AudioEngine.splash(0.9);
      this.world.splashes.burst(prey.x, this.world.waterLevel, prey.z, 24, 2.6);
      return;
    }
    // 換成大魚：重開一場搏魚，距離拉遠一點
    const old = this.shadowFish; old.group.parent?.remove(old.group); old.dispose();
    this.shadowFish = s.f; this.steal = null; s.f.setSwim(14, 0.12);
    this.fish = s.fish; this.size = rollSize(this.fish, 0.12); this.stolen = true;
    this.tg = new TensionGame({ fish: this.fish, size: this.size, rod: this.rod(), reel: this.reel(), line: this.lineGear(), distance: this.tg.distance + 3, perfectHook: true, mods: { ...this.tg.mods, assist: Math.min(0.5, (this.tg.mods.assist || 0) + 0.12) } });
    this.tg.tension = 0.4;
    this.fstat = { sweet: 0, total: 0, perfectHook: false, jumpOk: 0, jumpFail: 0 };
    this.game.slowmo(0.3, 0.6); this.game.punch(14); this.player.shake = Math.max(this.player.shake, 0.09);
    this.hud.hit('大魚吞餌！', true); Haptics.hook(true); AudioEngine.splash(1.4);
    this.world.splashes.burst(prey.x, this.world.waterLevel, prey.z, 60, 4.5);
    const sty = FIGHT_STYLES[this.tg.style];
    this.hud.toast(`${RARITY[this.fish.rarity].name}級的大魚上鉤了！【${sty.name}】${sty.tip}`, 'gold');
  }
  _clearSteal() {
    this.hud.steal(null);
    if (this.steal) { const f = this.steal.f; f.group.parent?.remove(f.group); f.dispose(); this.steal = null; }
  }

  _isHole(p) { return [this.world.map.water.castSnap, ...(this.world.castSnaps || [])].some((c) => c && Math.hypot(c.x - p.x, c.z - p.z) < 1.2); }
  // 搏魚範圍內的障礙物（石頭、柱子…），換成世界座標給水下鏡頭避開
  _nearColliders() {
    const p = this.player.worldPos(new THREE.Vector3()), R = this.bobPos.distanceTo(p) + 12, v = new THREE.Vector3(), out = [];
    for (const c of this.world.colliders) {
      if (c.r <= 0) continue;
      v.set(c.x, 0, c.z); if (c.parent) { c.parent.updateWorldMatrix(true, false); c.parent.localToWorld(v); }
      if (Math.hypot(v.x - p.x, v.z - p.z) < R) out.push({ x: v.x, z: v.z, r: c.r });
    }
    return out;
  }

  // 船身輪廓（載具座標的 [z, 半寬] 折線）：甲板平台沒蓋到的船頭與船舷也算船身
  _inHull(x, z) {
    const v = this.world.vehicle, hull = v?.hull;
    if (!hull) return false;
    const q = v.group.worldToLocal((this._hv ||= new THREE.Vector3()).set(x, this.world.waterLevel, z));
    for (let i = 1; i < hull.length; i++) {
      const [z0, w0] = hull[i - 1], [z1, w1] = hull[i];
      if (q.z >= z0 && q.z <= z1) return Math.abs(q.x) < w0 + (w1 - w0) * (q.z - z0) / (z1 - z0) + 0.15;
    }
    return false;
  }

  // 水下跟拍鏡頭：從玩家這一側往外看，魚左右衝時剛好拍到側面；回傳水色設定，沒有魚就回傳 null
  underCam(cam) {
    if (this.state !== 'fighting' || !this.shadowFish || !this.fightDir) return null;
    const w = this.world, g = this.shadowFish.group, s = Math.max(0.25, g.scale.x);
    const d0 = s * 1.25 + 0.3 + (this.steal && !this.steal.end ? 0.9 : 0);
    const look = g.position, top = w.waterLevel - 0.08, back = Math.atan2(-this.fightDir.x, -this.fightDir.z);
    // 淺灘上鏡頭那一側可能是沙地：依序試後方、左右、前方，再縮短距離，找到不會鑽進地形的角度
    const spots = [[0, 1], [0.9, 1], [-0.9, 1], [1.6, 1], [-1.6, 1], [3.1, 1], [0, 0.6], [1.6, 0.6], [-1.6, 0.6], [3.1, 0.6], [2.4, 0.8], [-2.4, 0.8], [2.4, 0.5], [-2.4, 0.5]];
    const at = ([off, k]) => { const a = back + off + Math.sin(this.t * 0.35) * 0.4; return [look.x + Math.sin(a) * d0 * k, look.z + Math.cos(a) * d0 * k]; };
    const floorAt = (x, z) => (this.holePos ? -1e3 : w.map.terrain ? w.terrainHeight(x, z) + 0.15 : -1e3);
    // 石頭、船身：鏡頭到魚的連線上不能有東西擋著
    const cols = this._ucols || [];
    const clear = (x, z) => {
      for (let i = 1; i <= 3; i++) {
        const k = i / 3, px = look.x + (x - look.x) * k, pz = look.z + (z - look.z) * k;
        if (i > 1 && w.vehicle && (w.overDeck?.(px, pz, 0.2) || this._inHull(px, pz))) return false;
        for (const c of cols) if ((c.x - px) ** 2 + (c.z - pz) ** 2 < (c.r + 0.15) ** 2) return false;
      }
      return true;
    };
    const ok = (sp) => { const [x, z] = at(sp); return floorAt(x, z) < top - 0.1 && (this.holePos || clear(x, z)); };
    if (!spots[this._ucam || 0] || !ok(spots[this._ucam || 0])) { const n = spots.findIndex(ok); if (n < 0) return null; this._ucam = n; }
    const [cx, cz] = at(spots[this._ucam || 0]);
    cam.position.set(cx, Math.min(top, Math.max(floorAt(cx, cz), look.y - s * 0.12)), cz);
    cam.lookAt(look.x, look.y, look.z);
    // 水色：地圖散射色正規化成看得清楚的亮度
    const sc = w.waterU.uScatter.value, m = Math.max(sc.r, sc.g, sc.b, 0.001);
    const lum = 0.1 + 0.16 * (1 - (w.skyState?.night || 0));
    (this._uwc ||= new THREE.Color()).setRGB(sc.r / m, sc.g / m, sc.b / m).multiplyScalar(lum);
    return { color: this._uwc, hemi: w.hemi, sun: w.sun };
  }

  _reset(msg) {
    this._clearSteal();
    this.state = 'idle'; this.hud.zone(null); Haptics.stop(); this.game.fovZoom = 0;
    this.bobber.visible = false; this.line.visible = false; this.arc.visible = false; this.marker.visible = false;
    this.player.frozen = false; this.player.lookLocked = false;
    if (this.player.avatar) this.player.avatar.pose = 'idle';
    this.player.rod.userData.bend(0, 0);
    this._removeShadow();
    this.tg = null;
    this.hud.tension(null); this.hud.power(null); this.hud.bite(false); this.hud.qte(null); this.hud.sonar(null); this.hud.pip(false); this.act = null; this.sink = 0;
    AudioEngine.setReel(0); AudioEngine.setTensionHum(0);
    this.hud.setActions('cast'); this.hud.canReel(false);
    this.hud.setStatus(msg || (this.game.input.isTouch ? '按住「拋竿」蓄力，放開拋出' : '按住 左鍵／空白鍵 蓄力拋竿'));
  }

  // ---------- 每影格 ----------
  // 傳說魚出沒預兆：這張地圖的傳說魚出沒條件（時段＋天氣）剛好成立時，提示一次（同一天同一時段只提示一次）
  _legendOmen() {
    const w = this.world, d = Save.data;
    const tc = timeClass(w.time);
    for (const f of fishOfMap(w.map.id)) {
      if (f.rarity !== 4 || f.special) continue;
      if (f.time && !f.time.includes(tc)) continue;
      if (f.weather && !f.weather.includes(w.weather)) continue;
      if (!f.time && !f.weather) continue;
      const key = `${f.id}:${new Date().toDateString()}:${tc}:${w.weather}`;
      if ((d.legendSeen ||= {})[f.id] === key) continue;
      d.legendSeen[f.id] = key; Save.save();
      const caught = !!d.dex[f.id];
      const zone = f.zone !== 'any' ? `，牠喜歡待在${({ deep: '深水區', pool: '深潭', reef: '礁緣', wreck: '沉船旁', rapids: '瀑布水花區', shallow: '淺灘', hole: '冰洞', vent: '熱泉口', roots: '盤根區', cloud: '雲海' })[f.zone] || '特別的水域'}` : '';
      this.hud.toast(`🌟 傳說預兆：${caught ? f.name : '傳說中的魚王'}現在可能出沒${zone}！`, 'gold');
      AudioEngine.fanfare?.(2);
      for (let k = 0; k < 4; k++) setTimeout(() => { const h = this.hotspots[k % this.hotspots.length]; if (h) w.ripples?.spawn(h.x, w.waterLevel, h.z, 4, 2.4, 0.9); }, k * 500);
      return;
    }
  }

  update(dt, input) {
    this.t += dt;
    const w = this.world;
    this._omenT = (this._omenT ?? 4) - dt;
    if (this._omenT <= 0) { this._omenT = 5; if (this.state === 'idle' || this.state === 'waiting') this._legendOmen(); }
    // 氣泡圈移動
    for (const h of this.hotspots) { h.t -= dt; if (h.t <= 0) this._moveHotspot(h); }
    // 跳魚事件
    this.jumpTimer -= dt;
    if (this.jumpTimer <= 0) { this.jumpTimer = 22 + Math.random() * 25; this._spawnJump(); }
    for (let i = this.jumps.length - 1; i >= 0; i--) {
      const j = this.jumps[i];
      j.t += dt; j.life -= dt;
      const k = j.t / 0.95;
      const g = j.f.group;
      if (k < 1) {
        g.visible = true;
        g.position.set(j.x + Math.cos(j.yaw) * (k - 0.5) * 1.4, w.waterLevel - 0.25 + Math.sin(Math.PI * k) * j.h, j.z - Math.sin(j.yaw) * (k - 0.5) * 1.4);
        g.rotation.set(0, j.yaw, (0.5 - k) * 1.8);
        if (k + dt / 0.95 >= 1) { w.splashes.burst(g.position.x, w.waterLevel, g.position.z, 22, 2.5); AudioEngine.splash(0.7); }
      } else g.visible = false;
      if (j.life > 0 && Math.random() < dt * 0.9) w.ripples.spawn(j.x + (Math.random() - 0.5), w.waterLevel, j.z + (Math.random() - 0.5), 1.6, 0.9, 0.5);
      if (j.life <= 0 && k >= 1) { g.parent?.remove(g); j.f.dispose(); this.jumps.splice(i, 1); }
    }
    const tip = this.player.rodTipWorld(new THREE.Vector3());

    switch (this.state) {
      case 'charging': {
        this.power = Math.min(1, this.power + dt * 0.85);
        const pw = this.power >= 1 ? 0.92 + Math.sin(this.t * 10) * 0.08 : this.power;
        this.power = Math.min(1, Math.max(this.power, pw));
        this.hud.power(this.power);
        const land = this._computeLanding();
        const to = new THREE.Vector3(land.x, w.waterLevel, land.z);
        const pts = this._arcPoints(tip, to, Math.max(1.5, land.dist * 0.28));
        this.arcGeo.setFromPoints(pts); this.arc.computeLineDistances(); this.arc.visible = true;
        const inHot = this.hotspots.some((h) => Math.hypot(h.x - land.x, h.z - land.z) < 2.4 * h.mesh.scale.x * (Perks.has('bubble') ? 1.5 : 1));
        this.marker.material.color.setHex(!land.valid ? 0xff5a5a : inHot ? 0xffd04a : 0x8aff9a);
        this.marker.position.set(land.x, w.waterLevel + 0.06, land.z);
        this.marker.scale.setScalar(1 + Math.sin(this.t * 8) * 0.08);
        this.marker.visible = true;
        if (land.valid) { this._zt = (this._zt || 0) - dt; if (this._zt <= 0) { this._zt = 0.2; this.hud.zone(this._zoneInfo(land.x, land.z)); } } else this.hud.zone('🚫 這裡不是水面');
        this.player.rod.userData.bend(-this.power * 0.5, 0);
        break;
      }
      case 'flying': {
        const f = this.flight;
        f.t += dt / f.dur;
        const t = Math.min(1, f.t);
        const p = new THREE.Vector3().lerpVectors(f.from, f.to, t); p.y += Math.sin(Math.PI * t) * f.h;
        this.bobber.position.copy(p);
        this._drawLine(tip, p, 0.05);
        this.player.rod.userData.bend(Math.max(0, 0.4 - t), 0);
        if (f.t >= 1) this._landed();
        break;
      }
      case 'waiting': {
        this.waitT += dt;
        // 收線拖動
        const reeling = input.primary && this._pressAt != null && this.waitT - this._pressAt >= 0.22;
        if (reeling) {
          const p = this.player.worldPos(_a);
          const dir = _b.copy(p).sub(this.bobPos).setY(0);
          const d = dir.length();
          dir.normalize();
          const sp = 1.3 * this.reel().speed;
          const nx = this.bobPos.x + dir.x * sp * dt, nz = this.bobPos.z + dir.z * sp * dt;
          if (d < 2.2 || !this._isWater(nx, nz)) { this._reset('收線完成'); return; }
          this.bobPos.x = nx; this.bobPos.z = nz;
          this.lineLen = Math.min(this.lineLen, Math.max(2.6, d - sp * dt) + 0.4);
          this.biteAt -= dt * 0.25;
          AudioEngine.setReel(0.6);
          if (Math.random() < dt * 3) w.ripples.spawn(this.bobPos.x, w.waterLevel, this.bobPos.z, 0.8, 0.6, 0.35);
        } else AudioEngine.setReel(0);
        if (this._walkWhileWaiting(dt)) return;
        let dip = 0;
        this.twitchKick = Math.max(0, (this.twitchKick || 0) - dt);
        dip -= this.twitchKick * 0.3;
        // 魚影接近
        if (this.shadow && this.shadowFish) {
          const prog = THREE.MathUtils.clamp((this.waitT - this.biteAt * 0.3) / (this.biteAt * 0.6), 0, 1);
          const sf = this.shadowFish.group;
          sf.visible = prog > 0;
          const target = new THREE.Vector3(this.bobPos.x, w.waterLevel - 0.6, this.bobPos.z);
          const pos = new THREE.Vector3().lerpVectors(this.shadow.start, target, THREE.MathUtils.smoothstep(prog, 0, 1));
          pos.x += Math.sin(this.waitT * 0.8) * (1 - prog) * 1.5;
          const prev = sf.position.clone();
          sf.position.copy(pos);
          const mv = pos.clone().sub(prev);
          if (mv.lengthSq() > 1e-6) sf.rotation.y = Math.atan2(-mv.z, mv.x);
          if (this.bobberGear().sonar && prog > 0) this.hud.sonar({ dist: pos.distanceTo(target), rarity: this.fish.rarity });
        }
        // 魚的動作：輕咬（浮標小沉）→ 真正吃餌（浮標沉過黃線並停留一下）→ 放掉
        if (!this.act && this.waitT >= this.biteAt) {
          const bob = this.bobberGear();
          if (this.nibbles > 0) { this.nibbles--; this.act = { type: 'nibble', t: 0, dur: 0.3 + Math.random() * 0.35, depth: 0.12 + Math.random() * 0.22 }; AudioEngine.nibble(); }
          else {
            const strong = THREE.MathUtils.clamp(this.fish.power / 10, 0, 1);
            this.act = { type: 'bite', t: 0, depth: 0.62 + Math.random() * 0.25 + strong * 0.15, hold: (1.0 + Math.random() * 0.9 + bob.window * 2.5) * (1 - (this.fish.wary || 0) * 0.3) * (this.tutorial ? 2.2 : 1 + this.assist() * 0.6), tug: Math.random() * 6 };
            if (this.tutorial) this.hud.toast('🎓 就是現在！按「揚竿」', 'gold');
            w.ripples.spawn(this.bobPos.x, w.waterLevel, this.bobPos.z, 1.0, 0.7, 0.45);
            if (Perks.tool('tool_bell')) setTimeout(() => AudioEngine.bell?.(), 150);
          }
        }
        let target = 0;
        const a = this.act;
        if (a) {
          a.t += dt;
          if (a.type === 'nibble') {
            target = Math.max(0, Math.sin(a.t * Math.PI / a.dur)) * a.depth;
            if (a.t >= a.dur) { this.act = null; this.biteAt = this.waitT + 0.5 + Math.random() * 1.4; }
          } else {
            const rel = a.t - a.hold;
            const tug = Math.max(0, Math.sin((a.t + a.tug) * 7.5)) * 0.12;
            target = rel < 0 ? Math.min(1.15, a.depth * Math.min(1, a.t / 0.18) + tug) : Math.max(0, a.depth * (1 - rel / 0.35));
            if (a.t < dt * 1.5) w.splashes.burst(this.bobPos.x, w.waterLevel, this.bobPos.z, 5, 0.8);
            if (rel >= 0.35) { this.act = null; this._refish(Math.random() < 0.45); }
          }
        }
        this.sink += (target - this.sink) * Math.min(1, dt * (target > this.sink ? 22 : 9));
        this._sinkHaptics(dt);
        const wy = w.waterLevel + w.waveAt(this.bobPos.x, this.bobPos.z, this.t) + Math.sin(this.t * 2.1) * 0.006 + dip * 0.4 - this.sink * BOB_H;
        this.waterY = w.waterLevel + w.waveAt(this.bobPos.x, this.bobPos.z, this.t);
        this.bobber.position.set(this.bobPos.x, wy, this.bobPos.z);
        this.bobber.rotation.z = Math.sin(this.t * 1.7) * 0.1;
        this._drawLine(tip, this.bobber.position, 0.35);
        this.player.rod.userData.bend(0.04 + this.sink * 0.12, 0);
        for (const o of this.bobber.userData.spin) o.rotation.y += dt * 1.5;
        break;
      }
      case 'fighting': {
        const tg = this.tg;
        const mv = input.readMove ? input.readMove() : { x: 0 };
        const kb = input.keys ? (input.keys.has('ArrowRight') ? 1 : 0) - (input.keys.has('ArrowLeft') ? 1 : 0) : 0;
        // 大魚搶餌：等目前沒有其他招式時才開始；抉擇期間暫停張力判定，專心決定
        if (this.stealAt != null && tg.t > this.stealAt && !tg.surge && !tg.surgeWarn && !tg.jump && !tg.side && !tg.dive) { this.stealAt = null; if (tg.distance > 4) this._startSteal(); }
        if (this.steal) { this._updateSteal(dt, !!input.primary); if (this.tg !== tg) break; }
        if (!this.steal || this.steal.end) tg.update(dt, input.primary, THREE.MathUtils.clamp(mv.x + kb, -1, 1));
        for (const e of tg.events) this._onFightEvent(e);
        tg.events.length = 0;
        AudioEngine.setReel(input.primary ? 0.5 + this.reel().speed * 0.3 : 0);
        AudioEngine.setTensionHum(tg.tension);
        // 評價統計：張力停在綠色甜蜜區（45%～85%）的時間比例
        this.fstat.total += dt; if (tg.tension >= 0.45 && tg.tension <= 0.85) this.fstat.sweet += dt;
        this.game.fovZoom = 3 + Math.min(1, tg.tension) * 5 + (tg.surge > 0 ? 3 : 0);
        this.hud.tension({ tension: tg.tension, stamina: tg.stamina, distance: tg.distance, surge: tg.surge > 0, warn: tg.surgeWarn > 0, max: tg.maxDistance, side: tg.side?.dir || 0, dive: !!tg.dive, touch: this.game.input.isTouch });
        // 魚的位置
        const p = this.player.worldPos(_a);
        const side = new THREE.Vector3(-this.fightDir.z, 0, this.fightDir.x);
        const fp = p.clone().addScaledVector(this.fightDir, Math.max(1.2, tg.distance)).addScaledVector(side, tg.lateral * Math.min(1, tg.distance / 6));
        const hole = this.holePos;
        if (hole) fp.copy(hole).addScaledVector(side, tg.lateral * 0.5);
        else if (!this._isWater(fp.x, fp.z) && !w.map.water.castSnap) fp.copy(this.bobPos);
        // 拉近時魚浮上水面翻滾拍水
        const sp = hole || fp;   // 冰釣時水花、釣線都在洞口
        const near = THREE.MathUtils.clamp(1 - (tg.distance - 2) / 5, 0, 1);
        // 魚在水裡的深度：離得遠游得深，下鑽時更深，拉近才浮上來（水下鏡頭看得到差別）
        const room = hole ? 6 : w.map.terrain ? Math.max(0.3, w.waterDepth(fp.x, fp.z) - 0.35) : 6;
        this.diveY += (Math.min(room, hole ? 0.4 + Math.max(0, tg.distance - 1.5) * 0.3 + (tg.dive ? 0.8 : 0) : tg.dive ? 1.9 : 0.35 + (1 - near) * 0.55) - this.diveY) * Math.min(1, dt * 2.5);
        let fy = w.waterLevel - this.diveY + near * 0.27;
        this.hud.pipState(tg.surge > 0 ? '暴衝！' : tg.dive ? '往下鑽！' : tg.side ? '橫衝！' : tg.stamina < 0.25 ? '魚累了，快收！' : '水下視角', tg.surge > 0 || !!tg.dive || !!tg.side);
        if (this.shadowFish && near > 0) {
          this.shadowFish.group.rotation.z = Math.sin(this.t * (9 + tg.pull * 6)) * 0.45 * near;
          if (Math.random() < dt * (3 + tg.pull * 6) * near) w.splashes.burst(sp.x, w.waterLevel, sp.z, 6 + Math.round(near * 8), 1.4 + near);
        }
        if (this.jumpAnim > 0) { this.jumpAnim -= dt; const k = 1 - this.jumpAnim / 1.0; fy = w.waterLevel + Math.sin(Math.PI * k) * (1.2 + this.fish.rarity * 0.3); if (this.shadowFish) this.shadowFish.group.rotation.z = Math.sin(this.t * 14) * 0.5; if (this.jumpAnim <= 0) { w.splashes.burst(sp.x, w.waterLevel, sp.z, 30, 3); AudioEngine.splash(1.2); } }
        this.bobPos.copy(sp);
        if (this.shadowFish) {
          const sf = this.shadowFish.group;
          const prev = sf.position.clone();
          sf.position.set(this.jumpAnim > 0 ? sp.x : fp.x, fy, this.jumpAnim > 0 ? sp.z : fp.z);
          const mv = sf.position.clone().sub(prev);
          if (mv.x * mv.x + mv.z * mv.z > 1e-5) { const d = Math.atan2(-mv.z, mv.x) - sf.rotation.y; sf.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 9); }
        }
        this.bobber.position.set(sp.x, w.waterLevel + 0.02, sp.z);
        this.bobber.visible = tg.distance > 1.5;
        if (Math.random() < dt * (2 + tg.pull * 4)) w.ripples.spawn(sp.x, w.waterLevel, sp.z, 1.2 + tg.pull, 0.7, 0.6);
        if (tg.surge > 0 && Math.random() < dt * 10) w.splashes.burst(sp.x, w.waterLevel, sp.z, 4, 2);
        this._drawLine(tip, new THREE.Vector3(sp.x, Math.max(fy, w.waterLevel - 0.2), sp.z), 0.02 * (1 - tg.tension));
        this.line.material.color.setHSL(0.33 - Math.min(1, tg.tension) * 0.33, 0.6, 0.85);
        // 實體拉魚感：持續震動＋竿尖隨魚的拉扯抖動
        Haptics.fight(dt, { tension: tg.tension, pull: tg.pull, surge: tg.surge > 0, reeling: input.primary });
        const shud = (Math.sin(this.t * 31) * 0.6 + Math.sin(this.t * 47) * 0.4) * (0.02 + tg.tension * 0.05 + (tg.surge > 0 ? 0.08 : 0));
        this.player.rod.userData.bend(0.25 + tg.tension * 0.9 + shud, THREE.MathUtils.clamp(tg.lateral * 0.15 + shud * 0.6, -0.6, 0.6));
        this.player.shake = Math.max(this.player.shake, tg.tension > 0.85 ? 0.025 : tg.surge > 0 ? 0.015 : 0);
        if (tg.result) this._fightEnd(tg.result);
        break;
      }
    }
  }

  _onFightEvent(e) {
    const h = this.hud;
    switch (e.type) {
      case 'surgeWarn': h.toast('⚠ 大魚要暴衝了！準備放線！', 'danger'); AudioEngine.surgeWarn(); Haptics.surgeWarn(); break;
      case 'surge': Haptics.surge(); this.game.punch(5); this.player.shake = Math.max(this.player.shake, 0.05); break;
      case 'jump': h.qte(e.dir); this.jumpAnim = 1.0; AudioEngine.jump(); Haptics.jump(); this.game.slowmo(0.45, 0.9); this.game.punch(7); if (this.shadowFish) { const g = this.shadowFish.group.position; this.world.splashes.burst(g.x, this.world.waterLevel, g.z, 40, 3.5); } break;
      case 'jumpOk': h.qte(null); h.toast('漂亮！壓竿成功', 'ok'); this.fstat.jumpOk++; break;
      case 'jumpFail': this.fstat.jumpFail++; h.qte(null); h.toast(e.escape ? '洗鰓甩鉤…' : '壓竿失敗！魚恢復了體力', 'warn'); break;
      case 'side': AudioEngine.surgeWarn(); Haptics.surgeWarn(); this.player.shake = Math.max(this.player.shake, 0.03); break;
      case 'sideOk': h.toast('擋住了！魚的體力下降', 'ok'); this.fstat.jumpOk++; Haptics.hook(false); break;
      case 'sideFail': this.fstat.jumpFail++; if (!e.escape) h.toast('被魚拉走一大段…往反方向拉竿才擋得住', 'warn'); break;
      case 'dive': h.toast('⬇ 魚往底下鑽！按住收線撐住！', 'danger'); Haptics.surge(); this.player.shake = Math.max(this.player.shake, 0.03); break;
      case 'diveOk': h.toast('把牠拉離障礙物了！', 'ok'); this.fstat.jumpOk++; break;
    }
  }

  _fightEnd(result) {
    AudioEngine.setReel(0); AudioEngine.setTensionHum(0);
    this.hud.tension(null); this.hud.qte(null); this.hud.pip(false); this._clearSteal();
    if (!this.fish.item) this._logFight(result === 'caught');
    if (result === 'caught') {
      const fish = this.fish, size = this.size;
      if (!fish.item) Save.data.pity = fish.rarity >= 2 ? 0 : (Save.data.pity || 0) + 1;
      this.bobber.visible = false; this.line.visible = false;
      this._removeShadow();
      this.state = 'catch';
      this.player.rod.userData.bend(0, 0);
      // 消耗魚餌
      const b = this.bait();
      if (!b.infinite) {
        Save.data.baits[b.id] = (Save.data.baits[b.id] || 0) - 1;
        if (Save.data.baits[b.id] <= 0) { delete Save.data.baits[b.id]; Save.data.gear.bait = 'bait_worm'; this.hud.toast(`${b.name} 用完了，換回蚯蚓`, 'warn'); }
      }
      Haptics.stop(); Haptics.catch(fish.rarity);
      if (Perks.tool('tool_tacklebox') && Math.random() < 0.15) { const pool = BAITS.filter((x) => !x.infinite && x.id !== 'bait_king'); const nb = pool[Math.floor(Math.random() * pool.length)]; Save.data.baits[nb.id] = (Save.data.baits[nb.id] || 0) + 3; setTimeout(() => this.hud.toast(`🧰 釣具箱裡多了 3 份「${nb.name}」`, 'ok'), 2600); }
      if (fish.item) { this.game.onItem(fish.item, () => this._reset()); return; }
      // 起魚：慢動作＋大水花
      const lp = this.player.worldPos(_a);
      this.world.splashes.burst(this.bobPos.x, this.world.waterLevel, this.bobPos.z, 50, 4);
      this.game.slowmo(0.35, 0.5); this.game.punch(10); this.game.fovZoom = 0;
      const st = this.fstat || { sweet: 0, total: 1 };
      const ratio = st.sweet / Math.max(0.1, st.total) + (st.perfectHook ? 0.08 : 0) + st.jumpOk * 0.05 - st.jumpFail * 0.12;
      const grade = ratio >= 0.72 ? 'S' : ratio >= 0.52 ? 'A' : ratio >= 0.32 ? 'B' : 'C';
      this.game.onCatch(fish, size, () => this._reset(), { spotTag: this.lastSpot, grade, stolen: this.stolen, variant: this.forceVariant });
      AudioEngine.fanfare(fish.rarity);
      AudioEngine.splash(1.4);
    } else {
      Haptics.stop(); if (result !== 'snap') Haptics.escape(); this.game.fovZoom = 0;
      if (result === 'snap') { AudioEngine.snap(); this.hud.toast('啪！釣線斷了…張力太高', 'danger'); Haptics.snap(); }
      else { AudioEngine.escape(); this.hud.toast({ slack: '線太鬆，魚脫鉤了…', snag: '魚鑽進障礙物，線磨斷了…', side: '魚橫衝掙脫了…', jump: '洗鰓甩鉤，魚跑了…', runaway: '魚游太遠，拉不回來了…' }[this.tg.reason] || '魚跑掉了…', 'warn'); }
      const tip = FAIL_TIPS[this.tg.reason];
      if (tip && !this.fish.item) setTimeout(() => this.hud.toast('💡 ' + tip, 'info'), 2600);
      Save.save();
      const r = RARITY[this.fish.rarity];
      if (this.game.streak >= 2) setTimeout(() => this.hud.toast('連續釣獲中斷了…', 'warn'), 2400);
      this.game.streak = 0; this.hud.streak(0);
      if (!this.fish.item) setTimeout(() => this.hud.toast(`剛才的是 ${r.name} 級的魚…`, 'info'), 1200);
      this._reset();
    }
  }

  _drawLine(a, b, sag) {
    const pos = this.lineGeo.attributes.position;
    const n = pos.count;
    const d = a.distanceTo(b);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      pos.setXYZ(i, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * sag * d * 0.15, a.z + (b.z - a.z) * t);
    }
    pos.needsUpdate = true;
  }
}
