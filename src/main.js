// 遊戲主循環與狀態機：Lobby / Play / Catch / Photo
import { License } from './core/License.js';
import { Reward, FUNS, FUN_INFO, FIND_COINS, ALL_FOUND_COINS } from './gameplay/Rewards.js';
import * as THREE from 'three';
import './ui/ui.css';
import { Quality, isTouch } from './core/Quality.js';
import { Save, TEST_MODE, ALL_MODE } from './core/SaveManager.js';
import { Renderer } from './core/Renderer.js';
import { Input } from './core/Input.js';
import { Haptics } from './core/Haptics.js';
import { AudioEngine } from './core/AudioEngine.js';
import { PlayerController } from './core/PlayerController.js';
import { World } from './world/World.js';
import { MAP_BY_ID, PLAYABLE_MAPS } from './world/MapRegistry.js';
import { buildAvatar, buildRod } from './world/AvatarBuilder.js';
import { loadAvatarAssets } from './world/HumanAvatar.js';
import { loadNature } from './world/Nature.js';
import { loadSkins } from './world/FishSkins.js';
import { createFish } from './world/FishEntity.js';
import { FishingSystem } from './gameplay/FishingSystem.js';
import { Perks } from './gameplay/Perks.js';
import { Quests } from './gameplay/Quests.js';
import { HUD } from './ui/HUD.js';
import { LobbyUI } from './ui/LobbyUI.js';
import { openMapSelect } from './ui/MapSelectUI.js';
import { openDex, dexProgress } from './ui/EncyclopediaUI.js';
import { openShop } from './ui/ShopUI.js';
import { PhotoModeUI } from './ui/PhotoModeUI.js';
import { h, root, panel, fmt, fmtLen, fmtWeight, icon } from './ui/dom.js';
import { RARITY, SIZE_NAMES, salePrice, fishOfMap, FISH, TIME_NAMES, WEATHER_NAMES, ZONE_NAMES } from './data/fishDatabase.js';
import { gear, RODS, REELS, LINES, BOBBERS, BAITS, COOK_ITEMS } from './data/shopItems.js';
import { Progress, catchXp } from './gameplay/Progress.js';
import { rollVariant, VARIANTS, isSeasonFish, season, SEASON_PRICE, SEASONS, SEASON_ICON, seasonFish } from './gameplay/Seasons.js';
import { Npcs } from './gameplay/Npcs.js';
import { CrabHunt } from './gameplay/CrabHunt.js';
import { Tourney } from './gameplay/Tourney.js';
import { EventSystem } from './gameplay/Events.js';
import { Traps } from './gameplay/Traps.js';
import { LETTERS } from './data/story.js';

const TIMES = [6.5, 12, 18.2, 23];

class Game {
  constructor() {
    this.save = Save.load();
    if (TEST_MODE) this._seedTestAccount();
    Quality.set(this.save.settings.quality || Quality.auto());
    this.canvas = document.getElementById('game');
    this.renderer = new Renderer(this.canvas);
    this.input = Input;
    Input.init(this.canvas);
    Input.sensitivity = this.save.settings.sensitivity;
    AudioEngine.volume = this.save.settings.volume;
    AudioEngine.musicVolume = this.save.settings.music;
    this.world = new World(this.renderer);
    this.hud = new HUD(this);
    this.lobby = new LobbyUI(this);
    this.photo = new PhotoModeUI(this);
    this.fishing = new FishingSystem(this);
    this.events = new EventSystem(this);
    this.player = null;
    this.mode = 'lobby';
    this._last = performance.now();
    this.t = 0;
    this._bindInput();
    // 首次互動解鎖音訊
    const unlock = () => { AudioEngine.unlock(); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
    window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyG' && !e.repeat && this.nearAct && this.mode === 'play') this.useAct(); });
    this.renderer.onResize = () => this._checkOrientation();
  }

  async start() {
    License.start().then((m) => { if (m) this.toast(m); if (this.mode === 'lobby' && !document.querySelector('.home')) this.lobby?.mount?.(); });
    if (ALL_MODE) { const { seedAll, mountTestPanel } = await import('./ui/TestPanel.js'); seedAll(this.save); mountTestPanel(this); }
    await Promise.all([loadAvatarAssets(), loadNature()]);
    await this.enterLobby();
    this._loop();
  }

  // ---------- 載入畫面 ----------
  async _loading(on, text) {
    const el = document.getElementById('loading');
    if (text) el.querySelector('.loading-text').textContent = text;
    el.classList.toggle('show', on);
    if (on) await new Promise((r) => setTimeout(r, 60));
  }
  _frames(n = 2) { return new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }); }

  // ---------- 大廳 ----------
  async enterLobby() {
    await this._loading(true, '正在點亮湖畔木屋…');
    this._leavePlay();
    this.mode = 'lobby';
    Input.enabled = false; Input.unlockPointer();
    this.world.load(MAP_BY_ID.lobby);
    this.rebuildLobbyAvatar();
    this.lobbyFocus = new THREE.Vector3(0, 1.3, -8.6);
    this.lobbyZoom = 0;
    this.lobby.mount();
    AudioEngine.startMusic();
    this.renderer.renderer.compile(this.world.scene, this.world.camera);
    await this._frames(2);
    await this._loading(false);
    if (Save.hasProfile()) {
      Tourney.announce(this);
      const ready = Traps.list().reduce((n, t) => n + Traps.ready(t), 0);
      if (ready) setTimeout(() => this.toast(`🦐 捕蝦籠裡有 ${ready} 樣東西等你收成（釣手手冊 → 捕蝦籠）`, 'info'), 2200);
      Progress.check(this);
    }
  }

  rebuildLobbyAvatar() {
    if (this.lobbyAvatar) this.lobbyAvatar.group.parent?.remove(this.lobbyAvatar.group);
    const a = buildAvatar(this.save.avatar);
    a.attachRod(buildRod(gear(this.save.gear.rod).tier));
    a.group.position.set(0, 0.6, -8.6);
    a.group.rotation.y = 0.35;
    this.world.scene.add(a.group);
    this.lobbyAvatar = a;
  }
  lobbyCam(on) { this.lobbyZoom = on ? 1 : 0; }

  openMapSelect() { openMapSelect(this); }
  async openHome() {
    const { openHome } = await import('./ui/HomeUI.js');
    if (document.querySelector('.home')) return;
    this.lobby?.unmount?.();
    openHome(this);
  }

  async openCooking() { Input.unlockPointer?.(); const { openCooking } = await import('./ui/CookingUI.js'); openCooking(this); }
  async openDex(id) { await loadSkins([]); openDex(this, id); }
  openShop(tab) { return openShop(this, tab); }
  async openJournal(tab) { Input.unlockPointer?.(); const { openJournal } = await import('./ui/JournalUI.js'); openJournal(this, tab); }

  // ---------- 釣場 ----------
  // 全螢幕＋鎖定橫向（需在使用者點擊時呼叫；iPhone Safari 不支援，改提示加入主畫面）
  enterFullscreen() {
    const el = document.documentElement;
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) {
      try {
        const p = req.call(el, { navigationUI: 'hide' });
        if (p && p.then) p.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
      } catch (e) { /* 忽略 */ }
    } else if (isTouch && !window.navigator.standalone && !this._fsHinted) {
      this._fsHinted = true;
      setTimeout(() => this.toast('iPhone 請按「分享 → 加入主畫面」，從主畫面開啟即可全螢幕遊玩', 'info'), 1500);
    }
  }
  toggleFullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else this.enterFullscreen();
  }

  async startMap(id) {
    if (!License.canPlay(id)) { const { openUnlock } = await import('./ui/UnlockUI.js'); openUnlock(this, '這座水境是完整版內容。'); return; }
    this.streak = 0;
    this.enterFullscreen();
    const map = MAP_BY_ID[id];
    await this._loading(true, `前往「${map.name}」…`);
    await loadSkins(fishOfMap(id).map((f) => f.id));
    this.lobby.unmount(); document.querySelectorAll(".panel-wrap").forEach((e) => e.remove());
    AudioEngine.stopMusic();
    this._leavePlay();
    this.world.load(map);
    this.player = new PlayerController(this.world, this.world.camera);
    this.player.view = this.save.settings.view || 'fp';
    this.player.spawn(map, this.save.avatar, gear(this.save.gear.rod).tier);
    this.hud.mount(map);
    this.fishing.setup();
    this._buildScenic(map);
    Npcs.place(this);
    CrabHunt.place(this);
    Traps.placeBuoy(this);
    this.events.reset();
    this.mode = 'play';
    Input.enabled = true;
    this.world.camera.fov = isTouch && innerHeight > innerWidth ? 78 : 65;
    this.baseFov = this.world.camera.fov; this.fovZoom = 0; this.fovKick = 0; this._slowT = 0;
    this.world.camera.updateProjectionMatrix();
    this.player.update(0.016);
    this.world.update(0.016, this.t, this.player.worldPos());
    this.renderer.renderer.compile(this.world.scene, this.world.camera);
    await this._frames(3);
    await this._loading(false);
    this.hud.toast(map.name, 'info');
    { const sf = seasonFish(map.id), s = season(); if (sf) setTimeout(() => this.hud.toast(`${SEASON_ICON[s]} ${SEASONS[s]}季的當季魚：${this.save.dex[sf.id] ? sf.name : `？？？（${RARITY[sf.rarity].name}）`}・出現率提高、收購價 +30%`, 'info'), 2600); }
    Tourney.announce(this);
    if (!isTouch) setTimeout(() => this.hud.toast('點擊畫面鎖定滑鼠視角・WASD 走動', 'info'), 1500);
    this._checkOrientation();
  }

  _leavePlay() {
    this._lz = 0; this.world.camera?.clearViewOffset();   // 衣櫥的畫面偏移不能帶進地圖
    CrabHunt._cancel?.();
    if (this.photo.el) this.photo.close();
    if (this.catchUI) this._closeCatch(false);
    document.body.classList.remove('catching');
    this.fishing.dispose();
    this.hud.unmount();
    this.player?.dispose();
    this.player = null;
    this.scenic = [];
    this.pauseWrap?.remove();
  }

  _buildScenic(map) {
    this.scenic = [];
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,207,122,0.9)'; g.beginPath(); g.arc(64, 64, 50, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1408'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('📷', 64, 68);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    for (const s of map.scenic || []) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 }));
      const frame = this.player.frame;
      const gy = frame ? (this.world.platformAt(s.x, s.z, frame)?.y ?? 1.5) : (this.world.groundAt(s.x, s.z) ?? this.world.terrainHeight(s.x, s.z));
      sp.position.set(s.x, gy + 2.3, s.z); sp.scale.setScalar(0.55);
      sp.userData.noReflect = true;
      (frame || this.world.scene).add(sp);
      const done = this.save.scenic.includes(`${map.id}:${s.name}`);
      if (done) sp.material.opacity = 0.3;
      this.scenic.push({ spot: s, sprite: sp, y: gy });
    }
  }

  // ---------- 輸入 ----------
  _bindInput() {
    Input.on('primaryDown', () => this.onPrimaryDown());
    Input.on('primaryUp', () => this.onPrimaryUp());
    Input.on('secondaryDown', () => this.onSecondaryDown());
    Input.on('reelIn', () => this.reelIn());
    Input.on('dir', (d) => this.mode === 'play' && this.fishing.direction(d));
    Input.on('swipe', (d) => this.mode === 'play' && this.fishing.direction(d));
    Input.on('toggleView', () => this.toggleView());
    Input.on('photo', () => (this.mode === 'photo' ? this.photo.close() : this.openPhoto()));
    Input.on('menu', () => (this.mode === 'photo' ? this.photo.close() : this.openPause()));
    Input.on('time', () => this.cycleTime());
    Input.on('weather', () => this.cycleWeather());
    Input.on('wheel', (s) => { if (this.mode === 'play' && this.player) this.player.setView(s > 0 ? 'tp' : 'fp'); });
  }
  // 有面板開著（選單、商店、對話…）：釣魚、事件、走動全部暫停
  _panelOpen() { return !!document.querySelector('#ui > .panel-wrap, #ui > .cook-game'); }
  get paused() { return this.mode === 'play' && this._panelOpen(); }
  onPrimaryDown() { if (this.mode === 'play' && !CrabHunt._busy && !this._panelOpen()) this.fishing.primaryDown(); }
  onPrimaryUp() { if (this.mode === 'play') this.fishing.primaryUp(); }
  // 拋出去後反悔：直接收竿回到可以重拋
  reelIn() { if (this.mode === 'play' && !this._panelOpen()) this.fishing.cancel(); }
  onSecondaryDown() { if (this.mode === 'play' && !this._panelOpen()) this.fishing.secondaryDown(); }

  toggleView() {
    if (this.mode !== 'play' || !this.player) return;
    this.player.setView(this.player.view === 'fp' ? 'tp' : 'fp');
    this.save.settings.view = this.player.view; Save.save();
  }
  cycleTime() {
    if (!this.world.map || this.mode === 'lobby') return;
    const i = TIMES.findIndex((t) => t > this.world.time + 0.2);
    this.world.setTime(TIMES[i < 0 ? 0 : i]);
    this.hud.update();
    this.hud.toast(['🌅 清晨', '☀️ 正午', '🌇 黃昏', '🌙 深夜'][i < 0 ? 0 : i], 'info');
  }
  cycleWeather() {
    if (this.mode === 'lobby') return;
    const ws = this.world.map.weathers;
    const i = (ws.indexOf(this.world.weather) + 1) % ws.length;
    this.world.setWeather(ws[i]);
    this.hud.update();
  }
  openPhoto(atSpot = false) {
    if (this.mode !== 'play') return;
    Input.unlockPointer();
    this.photo.open(atSpot ? this.nearSpot : null);
  }
  useAct() {
    const a = this.nearAct; if (!a || this._panelOpen()) return;
    try { a.use(this); } catch (e) { console.error(e); }
    if (a.fun) Reward.found(this, `${this.world.map?.id}:${a.fun}`);
    this._actLbl = null; // 狀態可能改變，下一幀重畫按鈕文字
  }

  toast(msg, type) {
    if (this.hud.el) this.hud.toast(msg, type);
    else {
      let box = document.querySelector('.lobby-toasts');
      if (!box) { box = h('div', { class: 'toasts lobby-toasts' }); root().append(box); }
      const t = h('div', { class: `toast ${type || 'info'}` }, msg); box.append(t); setTimeout(() => t.remove(), 3200);
    }
  }

  openPause() {
    if (this.mode !== 'play') return;
    if (this.pauseWrap?.isConnected) { this.pauseWrap.remove(); return; }
    // 已經開著別的面板：Esc 先關掉最上面那個
    if (this._panelOpen()) { [...document.querySelectorAll('#ui > .panel-wrap')].at(-1)?.querySelector('.panel-head .btn.round')?.click(); return; }
    Input.unlockPointer();
    const { wrap, body } = panel({ title: '暫停選單', onClose: () => wrap.remove() });
    wrap.querySelector('.panel').style.width = 'min(440px, 100%)';
    const b = (ic, label, fn, cls = '') => h('button', { class: 'menu-item ' + cls, style: { width: '100%' }, onclick: fn }, h('span', { html: icon(ic) }), h('span', {}, label));
    body.append(
      b('play', '繼續釣魚', () => wrap.remove(), 'main'),
      b('box', `漁獲箱（${this.save.cooler.length}）・就地出售`, () => { wrap.remove(); this.openShop('sell'); }),
      b('book', '漁獲圖鑑', () => { wrap.remove(); this.openDex(); }),
      b('star', `釣手手冊・Lv.${this.save.level || 1}（成就、釣友、大賽、蝦籠）`, () => { wrap.remove(); this.openJournal(); }),
      b('fire', '營火烤魚', () => { wrap.remove(); this.openCooking(); }),
      b('eye', `小趣味收集冊（${(this.save.found || []).filter((k) => FUNS.includes(k)).length} / ${FUNS.length}）`, () => { wrap.remove(); this.openFuns(); }),
      b('shop', '更換釣具與魚餌', () => { wrap.remove(); this.openShop('rod'); }),
      b('gear', '設定', () => { wrap.remove(); this.lobby.openSettings(true); }),
      b('back', '返回大廳', () => { wrap.remove(); this.enterLobby(); }));
    root().append(wrap);
    this.pauseWrap = wrap;
  }

  // 小趣味收集冊：每張圖找到了哪些互動，沒找到的給提示
  openFuns() {
    Input.unlockPointer();
    const found = new Set(this.save.found || []);
    const { wrap, body } = panel({ title: `小趣味收集冊 ${FUNS.filter((k) => found.has(k)).length} / ${FUNS.length}`, onClose: () => wrap.remove() });
    wrap.querySelector('.panel').style.width = 'min(560px, 100%)';
    body.append(h('p', { class: 'muted', style: { margin: '0 0 10px' } }, `走近東西時畫面下方會出現按鈕。每找到一個 +${FIND_COINS} 金幣，全部找到再 +${ALL_FOUND_COINS} 金幣與稱號「好奇的旅人」。`));
    const byMap = new Map();
    for (const k of FUNS) { const mid = k.slice(0, 2); if (!byMap.has(mid)) byMap.set(mid, []); byMap.get(mid).push(k); }
    for (const [mid, keys] of byMap) {
      const m = MAP_BY_ID[mid];
      body.append(h('div', { class: 'fun-map' }, h('h3', {}, `${mid} ${m ? m.name : ''}`),
        ...keys.map((k) => { const [nm, hint] = FUN_INFO[k]; const ok = found.has(k);
          return h('div', { class: 'fun-row' + (ok ? ' ok' : '') }, h('span', { class: 'fun-mark' }, ok ? '✓' : '？'), h('span', {}, ok ? nm : `提示：${hint}`)); })));
    }
    root().append(wrap);
  }

  onGearChanged() {
    if (this.mode === 'lobby') this.rebuildLobbyAvatar();
    if (this.player && this.mode === 'play') {
      // 重建手上的釣竿
      const tier = gear(this.save.gear.rod).tier;
      this.world.camera.remove(this.player.fpRod);
      this.player.fpRod = buildRod(tier); this.world.camera.add(this.player.fpRod);
      this.player.fpRod.position.set(0.4, -0.5, -0.55); this.player.fpRod.rotation.set(-0.95, 0.22, -0.16); this.player.fpRod.scale.setScalar(0.85);
      this.player.tpRod = buildRod(tier); this.player.avatar.attachRod(this.player.tpRod);
      this.player.setView(this.player.view);
      this.fishing.rebuildBobber();
      if (this.fishing.state === 'idle') { const st = this.fishing.state; this.fishing.dispose(); this.world.scene.remove(this.fishing.bobber, this.fishing.line, this.fishing.arc, this.fishing.marker); this.fishing.hotspots.forEach((h2) => this.world.scene.remove(h2.mesh)); this.fishing.setup(); void st; }
    }
  }

  // 測試帳號：所有地圖全開、大量金幣、全部裝備與魚餌（每次進入都補齊）
  _seedTestAccount() {
    const d = this.save;
    const tag = document.createElement('div');
    tag.textContent = ALL_MODE ? '體驗帳號・全部開放' : '測試帳號・全地圖解鎖';
    Object.assign(tag.style, { position: 'fixed', left: '50%', top: 'calc(4px + env(safe-area-inset-top))', transform: 'translateX(-50%)', zIndex: 9999, font: '600 10px system-ui', color: '#ffcf7a', background: 'rgba(0,0,0,.45)', padding: '2px 8px', borderRadius: '6px', pointerEvents: 'none', opacity: 0.8 });
    document.body.append(tag);
    if (!d.playerName) d.playerName = '測試員';
    d.maps = PLAYABLE_MAPS.map((m) => m.id);
    d.coins = Math.max(d.coins, 999999);
    for (const it of [...RODS, ...REELS, ...LINES, ...BOBBERS]) if (!d.owned.includes(it.id)) d.owned.push(it.id);
    d.cook ||= {}; for (const c of COOK_ITEMS) { if (c.permanent) { if (!d.owned.includes(c.id)) d.owned.push(c.id); } else if (!c.infinite) d.cook[c.id] = Math.max(d.cook[c.id] || 0, 20); }
    for (const b of BAITS) { if (b.infinite) { if (!d.owned.includes(b.id)) d.owned.push(b.id); } else d.baits[b.id] = Math.max(d.baits[b.id] || 0, 99); }
    Save.save();
  }

  // 切換畫質：大廳只即時套用渲染設定（解析度、陰影、Bloom），不重建場景；
  // 遊戲中則關閉面板、顯示載入畫面後重建地圖（植被密度等要重建才會生效）。連點會被忽略。
  async applyQuality(level) {
    if (this._applyingQ || Quality.level === level) return;
    this._applyingQ = true;
    try {
      Quality.set(level);
      this.renderer.applyQuality();
      if (this.mode !== 'lobby' && this.world.map) {
        document.querySelectorAll('.panel-wrap').forEach((w) => w.remove());
        await this.startMap(this.world.map.id);
      } else this.toast(`畫質已切換為「${Quality.label(level)}」，進入地圖後完整生效`, 'info');
    } finally { this._applyingQ = false; }
  }

  _checkOrientation() {
    const hint = document.querySelector('.rotate-hint');
    const need = isTouch && this.mode === 'play' && innerHeight > innerWidth * 1.15 && !this._rotDismissed;
    if (need && !hint) {
      root().append(h('div', { class: 'rotate-hint' }, h('div', { style: { fontSize: '48px' } }, '📱↻'), h('div', {}, '橫向持握手機可以看到更寬廣的水境'), h('button', { class: 'btn', onclick: (e) => { this._rotDismissed = true; e.target.closest('.rotate-hint').remove(); } }, '直接以直向遊玩')));
    } else if (!need && hint) hint.remove();
  }

  // ---------- 釣獲 ----------
  slowmo(scale, dur) { this._slowS = scale; this._slowT = dur; }
  punch(k) { this.fovKick = Math.max(this.fovKick || 0, k); }

  // 撈到雜物／寶物
  onItem(item, done) {
    this.mode = 'catch';
    this.player.frozen = true;
    Save.addCoins(item.coins); AudioEngine.coin();
    const d = this.save; d.items ||= {};
    const firstItem = !d.items[item.id];
    d.items[item.id] = (d.items[item.id] || 0) + 1;
    let msg = item.desc;
    if (item.tips) {
      // 漂流瓶：還沒收齊的話 65% 是瓶中信
      const n = d.letters || 0;
      if (n < LETTERS.length && Math.random() < 0.65) {
        d.letters = n + 1;
        msg = `📜 瓶中信（第 ${n + 1} / ${LETTERS.length} 封）\n${LETTERS[n]}`;
        if (d.letters === LETTERS.length) { Save.addCoins(2000); if (!d.titles.includes('瓶中信的收件人')) d.titles.push('瓶中信的收件人'); setTimeout(() => this.toast('📜 瓶中信全部收齊！🪙 +2000・稱號「瓶中信的收件人」', 'gold'), 1200); }
      } else msg = `紙條上寫著：「${item.tips[Math.floor(Math.random() * item.tips.length)]}」`;
    }
    if (firstItem) setTimeout(() => this.toast(`📦 寶物圖鑑新增「${item.name}」`, 'gold'), 700);
    Save.save();
    Progress.xp(this, 5, '寶物');
    Progress.check(this);
    const ui = h('div', { class: 'catch glass' },
      h('div', { class: 'rarity', style: { color: '#ffd27a' } }, '◆ 意外收穫'),
      h('div', { style: { fontSize: '54px', textAlign: 'center', margin: '4px 0' } }, item.icon),
      h('h2', {}, item.name),
      h('p', { class: 'keep', style: { whiteSpace: 'pre-line', lineHeight: 1.7 } }, msg),
      h('div', { class: 'stat-grid' }, h('div', { class: 'stat' }, '獲得', h('b', { class: 'coin' }, `🪙 ${fmt(item.coins)}`))),
      h('div', { class: 'acts' }, h('button', { class: 'btn primary', onclick: () => { this._closeCatch(true); done(); } }, '收下')));
    root().append(ui);
    this.catchUI = ui;
    document.body.classList.add('catching');
    Input.unlockPointer();
    this.hud.update();
  }

  onCatch(fish, size, done, info = {}) {
    const d = this.save;
    const now = Date.now();
    const rec = d.dex[fish.id];
    const first = !rec;
    const newRecord = !first && (size.len > rec.maxLen || size.weight > rec.maxWeight);
    let price = salePrice(fish, size);
    if (newRecord) price = Math.round(price * 1.25);
    // 變種、當季魚、彩虹事件
    const variant = info.variant || rollVariant(fish, this.events.mods().variant || 1);
    const seasonal = isSeasonFish(fish, this.world.map.id);
    if (variant) price = Math.round(price * VARIANTS[variant].mult);
    if (seasonal) price = Math.round(price * SEASON_PRICE);
    if (this.events.mods().price) price = Math.round(price * this.events.mods().price);
    // 搏魚評價加成
    const GRADE = { S: 1.3, A: 1.15, B: 1, C: 1 };
    if (info.grade) price = Math.round(price * GRADE[info.grade]);
    if (Perks.has('coin')) price = Math.round(price * 1.1);
    // 連續釣獲加成
    this.streak = (this.streak || 0) + 1;
    if (this.streak >= 2) price = Math.round(price * (1 + Math.min(0.5, (this.streak - 1) * 0.1)));
    this.hud.streak(this.streak);
    // 每日委託
    for (const q of Quests.onCatch(this.world.map, fish, size, { spotTag: info.spotTag, hour: this.world.time })) {
      setTimeout(() => { this.hud.toast(`📜 委託完成：${q.text}　🪙+${q.reward}`, 'gold'); AudioEngine.coin(); }, 600);
      Progress.xp(this, 30, '每日委託');
    }
    d.dex[fish.id] = { ...(rec || {}), count: (rec?.count || 0) + 1, maxLen: Math.max(rec?.maxLen || 0, size.len), maxWeight: Math.max(rec?.maxWeight || 0, size.weight), firstDate: rec?.firstDate || now, firstMap: rec?.firstMap || this.world.map.id };
    const newVariant = variant && !rec?.vars?.[variant];
    if (variant) { d.dex[fish.id].vars = { ...(rec?.vars || {}) }; d.dex[fish.id].vars[variant] = (d.dex[fish.id].vars[variant] || 0) + 1; }
    d.stats.catches++;
    if (this.world.time >= 20 || this.world.time < 5) d.stats.nightCatches = (d.stats.nightCatches || 0) + 1;
    if (this.world.weather === 'storm') d.stats.stormCatches = (d.stats.stormCatches || 0) + 1;
    if (seasonal) { d.stats.seasonal = (d.stats.seasonal || 0) + 1; d.seasonsFished ||= []; if (!d.seasonsFished.includes(season())) d.seasonsFished.push(season()); }
    Npcs.onCatch(this, this.world.map.id, fish, size);
    Tourney.onCatch(this, this.world.map.id, fish, size);
    Progress.xp(this, catchXp(fish, size, { first, variant, seasonal }), '釣獲');
    if (size.sizeClass === 'CROWN') d.stats.crowns = (d.stats.crowns || 0) + 1;
    if (newRecord) d.stats.records = (d.stats.records || 0) + 1;
    Save.save();
    this.mode = 'catch';
    this.player.frozen = true;
    // 第一人稱展示漁獲
    const disp = new THREE.Group();
    const f = createFish(fish, { preview: true, variant });
    const lenM = size.len / 100;
    // 一般魚最多放大到 1.5 m；超過 3 m 的巨物（虎鯨、大王魷魚、鱷魚…）放大到 2.3 並撐滿整個畫面，再加鏡頭震動
    const giant = lenM > 3;
    // 螃蟹、小蝦實際只有幾公分：展示時放大到看得清楚
    const s = giant ? 2.3 : Math.min(Math.max(lenM, fish.look?.shape === 'crab' ? 0.62 : 0.35), 1.5);
    f.group.scale.setScalar(s);
    f.setSwim(16, 0.1);
    disp.add(f.group);
    const fill = new THREE.PointLight(0xfff0dd, 0.8, 3, 2); fill.position.set(-0.4, 0.4, 0.6); disp.add(fill);
    disp.position.set(0, (innerHeight < 560 ? 0.21 : 0.17) + s * 0.06, -0.72 - s * (giant ? 0.72 : 0.6));
    // 巨物：鏡頭稍微抬頭，船欄杆、甲板退到畫面下方，不會擋住整隻
    let pitch0 = null;
    if (giant) { this.player.shake = Math.max(this.player.shake || 0, 0.3); pitch0 = this.player.pitch; this.player.pitch = Math.max(this.player.pitch, 0.16); }
    disp.rotation.set(0.08, 0, 0);
    this.world.camera.add(disp);
    this.player.fpRod.visible = false;
    this.catchDisp = { disp, f, t: 0, y0: disp.position.y, pitch0 };
    // 介面
    const r = RARITY[fish.rarity];
    const tags = [];
    if (variant) tags.push(h('span', { style: { background: VARIANTS[variant].color, color: '#111' } }, `${VARIANTS[variant].icon} ${VARIANTS[variant].name}變種 ×${VARIANTS[variant].mult}${newVariant ? '・新收錄' : ''}`));
    if (info.stolen) tags.push(h('span', { style: { background: '#ff8a4a', color: '#2a0e00' } }, '🦈 大魚吃小魚'));
    if (seasonal) tags.push(h('span', { style: { background: '#ffb36a', color: '#2a1408' } }, `${SEASON_ICON[season()]} 當季魚 +30%`));
    if (first) tags.push(h('span', { style: { background: '#7ad8ff', color: '#06182a' } }, '🆕 首次釣獲'));
    if (newRecord) tags.push(h('span', { style: { background: '#ff5a8a', color: '#fff' } }, 'NEW RECORD'));
    else if (!first && rec.maxLen - size.len < Math.max(2, rec.maxLen * 0.06)) tags.push(h('span', { style: { background: 'rgba(255,90,138,.25)', color: '#ffb0c8' } }, `差 ${fmtLen(Math.max(0.1, Math.round((rec.maxLen - size.len) * 10) / 10))} 破紀錄`));
    tags.push(h('span', { style: { background: 'rgba(255,255,255,.15)' } }, SIZE_NAMES[size.sizeClass]));
    if (fish.protected) tags.push(h('span', { style: { background: '#6fe39a', color: '#111' } }, '保育類・須放流'));
    const keep = () => { d.cooler.push({ id: fish.id, len: size.len, weight: size.weight, size: size.sizeClass, price, date: now, map: this.world.map.id, v: variant || undefined }); Save.save(); this.toast(`已放入漁獲箱（${d.cooler.length}）`, 'ok'); finish(); };
    // 漁獲箱滿了：不能再放，改成當場賣掉
    const cap = Perks.tool('tool_cooler') ? 80 : 40, full = d.cooler.length >= cap;
    const sellNow = () => { Save.addCoins(price); AudioEngine.coin(); this.toast(`直接賣掉了 🪙 +${fmt(price)}`, 'ok'); finish(); };
    const release = () => {
      const reward = fish.protected ? Math.round(price * 0.35) : Math.round(price * 0.08);
      Save.addCoins(reward); AudioEngine.coin();
      this.world.splashes.burst(this.player.worldPos().x, this.world.waterLevel, this.player.worldPos().z, 20, 2);
      this.toast(fish.protected ? `感謝守護生態！保育獎勵 🪙 ${reward}` : `放生成功 🪙 +${reward}`, 'ok');
      // 特殊生物的回禮（例如美人魚）：每次放流都給，第一次另外給稱號
      if (fish.gift) { const gf = fish.gift; setTimeout(() => { Reward.coins(this, gf.coins, `${gf.msg} +${gf.coins} 金幣`); if (gf.title && Reward.title(this, gf.title)) this.toast(`獲得稱號「${gf.title}」`, 'gold'); }, 1600); }
      finish();
    };
    const finish = () => {
      this._closeCatch(true); this._checkMilestones(fish); Progress.check(this); done();
      // 連續釣獲每滿 3 條：狂咬時刻
      if (info.grade && this.streak >= 3 && this.streak % 3 === 0 && !this.events.cur) { this.events.start('frenzy'); AudioEngine.fanfare(2); this.hud.hit('狂咬時刻！', true); }
    };
    this._catchDone = done;
    // 稀有度光芒＋評價章
    const burst = h('div', { class: `catch-burst r${fish.rarity}`, style: { '--rc': r.color } });
    root().append(burst);
    setTimeout(() => burst.remove(), fish.rarity >= 2 ? 4200 : 2200);
    const ui = h('div', { class: 'catch glass' },
      info.grade && h('div', { class: `grade-stamp g${info.grade}`, title: '搏魚評價' }, info.grade, h('small', {}, info.grade === 'S' ? '+30%' : info.grade === 'A' ? '+15%' : '評價')),
      h('div', { class: 'catch-head' },
        h('div', { class: 'rarity', style: { color: r.color } }, `◆ ${r.name}`),
        h('h2', {}, variant ? `${VARIANTS[variant].name}${fish.name}` : fish.name, h('span', { class: 'en' }, fish.en)),
        h('div', { class: 'tags' }, ...tags)),
      h('div', { class: 'stat-grid' },
        h('div', { class: 'stat' }, '體長', h('b', { class: 'count-up', 'data-to': size.len }, fmtLen(0)), newRecord ? h('small', { class: 'old-rec' }, `舊紀錄 ${fmtLen(rec.maxLen)}`) : null),
        h('div', { class: 'stat' }, '重量', h('b', {}, fmtWeight(size.weight))),
        h('div', { class: 'stat' }, '收購價', h('b', { class: 'coin' }, `🪙 ${fmt(price)}`)),
        h('div', { class: 'stat' }, '累積釣獲', h('b', {}, `${d.dex[fish.id].count} 條`))),
      h('p', {}, fish.desc),
      h('div', { class: 'acts' },
        h('button', { class: 'btn', onclick: () => this._shareCard(fish, size, { first, newRecord, grade: info.grade }) }, '📤 漁獲卡'),
        (newRecord || first || variant || size.sizeClass === 'CROWN' || fish.rarity >= 3) ? h('button', { class: 'btn', onclick: (e) => {
          d.prints ||= []; if (d.prints.length >= 40) { this.toast('魚拓牆滿了（40 張），到「我的家 → 魚拓牆」拿掉幾張吧', 'warn'); return; }
          d.prints.push({ id: fish.id, len: size.len, weight: size.weight, date: now, map: this.world.map.id, v: variant || undefined, crown: size.sizeClass === 'CROWN' });
          Save.save(); e.currentTarget.disabled = true; e.currentTarget.textContent = '✓ 已做成魚拓'; this.toast('🖼 魚拓做好了，掛在「我的家 → 魚拓牆」', 'ok'); Progress.check(this);
        } }, '🖼 魚拓') : null,
        fish.protected ? null : h('button', { class: 'btn primary', onclick: full ? sellNow : keep }, full ? `箱子滿了（${cap}）・直接賣` : '放入漁獲箱'),
        h('button', { class: fish.protected ? 'btn primary' : 'btn', onclick: release }, fish.protected ? '拍照後放流' : '放生')));
    if (d.cooler.length >= cap - 2 && !full && !fish.protected) ui.querySelector('.acts').prepend(h('div', { class: 'muted', style: { fontSize: '12px', width: '100%' } }, '漁獲箱快滿了，記得去收購站出售'));
    root().append(ui);
    this.catchUI = ui;
    // 體長從 0 跳到實際數字（大魚、破紀錄時跳慢一點，製造揭曉感）
    { const el = ui.querySelector('.count-up'), to = size.len, dur = newRecord || size.sizeClass === 'CROWN' ? 1400 : 700, t0 = performance.now();
      const step = () => { const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmtLen(Math.round(to * e * 10) / 10); if (k < 1) requestAnimationFrame(step); else if (newRecord) { el.classList.add('pop'); AudioEngine.coin(); } };
      requestAnimationFrame(step); setTimeout(() => { if (el.isConnected && el.textContent !== fmtLen(to)) { el.textContent = fmtLen(to); if (newRecord) el.classList.add('pop'); } }, dur + 300); }
    document.body.classList.add('catching');
    this.hud.setStatus('');
    Input.unlockPointer();
  }

  // 漁獲卡：當下畫面（魚在鏡頭前）＋魚名、尺寸、地圖、日期，直式 1080×1350，可分享到 LINE／社群或下載
  async _shareCard(fish, size, { first, newRecord, grade } = {}) {
    const shot = this.renderer.capture(1440, 'image/jpeg', 0.92);
    const img = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = shot; });
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#0b1622'; g.fillRect(0, 0, W, H);
    const ih = 1000, sc = Math.max(W / img.width, ih / img.height), dw = img.width * sc, dh = img.height * sc;
    g.drawImage(img, (W - dw) / 2, (ih - dh) / 2, dw, dh);
    const gr = g.createLinearGradient(0, ih - 260, 0, ih + 40); gr.addColorStop(0, 'rgba(11,22,34,0)'); gr.addColorStop(1, 'rgba(11,22,34,1)');
    g.fillStyle = gr; g.fillRect(0, ih - 260, W, 300); g.fillStyle = '#0b1622'; g.fillRect(0, ih + 40, W, H - ih);
    const r = RARITY[fish.rarity], m = this.world.map;
    g.textBaseline = 'alphabetic'; g.font = '700 34px "Noto Sans TC", sans-serif'; g.fillStyle = r.color; g.fillText(`◆ ${r.name}${size.sizeClass === 'CROWN' ? '　👑 皇冠巨物' : ''}`, 64, ih - 70);
    g.font = '900 92px "Noto Sans TC", sans-serif'; g.fillStyle = '#fff'; g.fillText(fish.name, 64, ih + 30);
    g.font = '500 30px "Noto Sans TC", sans-serif'; g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText(fish.en || '', 64, ih + 80);
    const stat = (x, lab, val) => { g.font = '500 28px "Noto Sans TC", sans-serif'; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText(lab, x, ih + 150); g.font = '800 54px "Noto Sans TC", sans-serif'; g.fillStyle = '#fff'; g.fillText(val, x, ih + 212); };
    stat(64, '體長', fmtLen(size.len)); stat(400, '重量', fmtWeight(size.weight)); if (grade) stat(760, '搏魚評價', grade);
    g.font = '500 28px "Noto Sans TC", sans-serif'; g.fillStyle = 'rgba(255,255,255,.7)';
    g.fillText(`${m.id} ${m.name}・${new Date().toLocaleDateString('zh-TW')}`, 64, H - 56);
    g.textAlign = 'right'; g.fillStyle = '#ffcf7a'; g.font = '800 30px "Noto Sans TC", sans-serif'; g.fillText('光影垂釣 AFTERLIGHT ANGLER', W - 64, H - 56);
    if (first || newRecord) { g.textAlign = 'center'; g.fillStyle = newRecord ? '#ff5a8a' : '#7ad8ff'; g.beginPath(); g.roundRect(W - 330, 50, 270, 72, 36); g.fill(); g.fillStyle = '#fff'; g.font = '900 34px "Noto Sans TC", sans-serif'; g.fillText(newRecord ? 'NEW RECORD' : '首次釣獲', W - 195, 98); }
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));
    const file = new File([blob], `afterlight-${fish.id}-${Date.now()}.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `我釣到了${fish.name}！`, text: `在「${m.name}」釣到 ${fmtLen(size.len)} 的${fish.name}` }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob);
    const ov = h('div', { class: 'share-card', onclick: (e) => { if (e.target === ov) { ov.remove(); URL.revokeObjectURL(url); } } },
      h('img', { src: url, alt: '漁獲卡' }),
      h('div', { class: 'acts' }, h('a', { class: 'btn primary', href: url, download: file.name }, '下載漁獲卡'), h('button', { class: 'btn', onclick: () => { ov.remove(); URL.revokeObjectURL(url); } }, '關閉')));
    root().append(ov);
  }

  _closeCatch(resume) {
    if (this.catchDisp) { if (this.catchDisp.pitch0 != null && this.player) this.player.pitch = this.catchDisp.pitch0; this.world.camera.remove(this.catchDisp.disp); this.catchDisp.f.dispose(); this.catchDisp = null; }
    this.catchUI?.remove(); this.catchUI = null;
    document.body.classList.remove('catching');
    if (this.player) { this.player.setView(this.player.view); this.player.frozen = false; }
    if (resume) this.mode = 'play';
    this.hud.update();
  }

  _checkMilestones(fish) {
    const d = this.save;
    const mapId = fish.map;
    const key = `map:${mapId}`;
    const list = fishOfMap(mapId);
    if (!d.milestones.includes(key) && list.every((f) => d.dex[f.id])) {
      d.milestones.push(key);
      const m = MAP_BY_ID[mapId];
      const title = `${m.name}・釣聖`;
      d.titles.push(title);
      d.baits.bait_king = (d.baits.bait_king || 0) + 2;
      const bonus = 500 + PLAYABLE_MAPS.indexOf(m) * 400;
      Save.addCoins(bonus);
      setTimeout(() => this.toast(`🏆 圖鑑完成「${m.name}」！稱號「${title}」＋魚王秘製餌×2＋🪙${fmt(bonus)}`, 'gold'), 600);
    }
    // 地圖圖鑑只差 1～3 種：提示還缺哪些、在什麼條件出現
    if (!d.milestones.includes(key)) {
      const miss = list.filter((f) => !d.dex[f.id]);
      if (miss.length && miss.length <= 3) {
        const cond = (f) => [f.time ? f.time.map((t) => TIME_NAMES[t]).join('/') : null, f.weather ? f.weather.map((w) => WEATHER_NAMES[w]).join('/') : null, f.zone !== 'any' ? ZONE_NAMES[f.zone] : null].filter(Boolean).join('・') || '任何時候';
        setTimeout(() => this.toast(`📖 ${MAP_BY_ID[mapId].name} 圖鑑還差 ${miss.length} 種：${miss.map((f) => `${RARITY[f.rarity].name}（${cond(f)}）`).join('、')}`, 'info'), 900);
      }
    }
    const all = dexProgress();
    if (all.got === all.total && !d.milestones.includes('all')) { d.milestones.push('all'); d.titles.push('無盡水境之主'); Save.addCoins(50000); setTimeout(() => this.toast('👑 全圖鑑制霸！稱號「無盡水境之主」', 'gold'), 1800); }
    Save.save();
  }

  // ---------- 主循環 ----------
  _loop() {
    requestAnimationFrame(() => this._loop());
    const now = performance.now(); const raw = Math.min(0.05, (now - this._last) / 1000); this._last = now;
    // 子彈時間（刺魚、跳躍、起魚的慢動作）
    let dt = raw;
    if (this._slowT > 0) { this._slowT -= raw; dt = raw * this._slowS; }
    this.t += dt;
    // 鏡頭 FOV：搏魚時拉近、事件時衝擊
    if (this.baseFov && this.world.camera && this.mode !== 'lobby' && this.mode !== 'photo') {
      const cam = this.world.camera;
      this.fovKick = (this.fovKick || 0) * Math.exp(-raw * 5);
      const target = this.baseFov - (this.fovZoom || 0) - this.fovKick;
      if (Math.abs(cam.fov - target) > 0.01) { cam.fov += (target - cam.fov) * Math.min(1, raw * 6); cam.updateProjectionMatrix(); }
    }
    const w = this.world;
    if (!w.scene || this.pause3D) return;
    if (this.mode === 'lobby') {
      const z = this.lobbyZoom || 0;
      this._lz = (this._lz || 0) + (z - (this._lz || 0)) * Math.min(1, dt * 3);
      const a = Math.sin(this.t * 0.07) * 0.55 + 0.25 - this._lz * 0.25;
      const R = 6.2 - this._lz * 3.4;
      const f = this.lobbyFocus.clone().add(new THREE.Vector3(this._lz * 0.55, -this._lz * 0.25, 0));
      w.camera.position.set(f.x + Math.sin(a) * R, f.y + 0.9 - this._lz * 0.6, f.z + Math.cos(a) * R);
      w.camera.lookAt(f.x - this._lz * 0.0, f.y - 0.2 + this._lz * 0.15, f.z - 2 * (1 - this._lz));
      // 衣櫥開在右邊：把畫面往右移，角色站到左邊空位，不會被面板擋住
      if (this._lz > 0.01) w.camera.setViewOffset(innerWidth, innerHeight, innerWidth * 0.23 * this._lz, 0, innerWidth, innerHeight);
      else if (w.camera.view?.enabled) w.camera.clearViewOffset();
      this.lobbyAvatar?.update(dt, this.t);
      w.update(dt, this.t, this.lobbyFocus);
    } else if (this.player) {
      const paused = this.paused;
      if (paused && !this._wasPaused) { Haptics.stop(); AudioEngine.setReel(0); AudioEngine.setTensionHum(0); if (Input.primary) { Input.primary = false; this.onPrimaryUp(); } }
      this._wasPaused = paused;
      if (paused) Input.consumeLook();
      else if (this.mode === 'play' || this.mode === 'photo') this.player.update(dt);
      if (paused) { /* 面板開著：暫停 */ }
      else if (this.mode === 'play') this.fishing.update(dt, Input);
      else if (this.fishing.state !== 'idle' && this.mode !== 'catch') this.fishing.update(dt, { primary: false });
      w.update(dt, this.t, this.player.worldPos());
      if (!paused) this.events.update(dt);
      // 打卡點
      let near = null;
      for (const s of this.scenic) {
        s.sprite.position.y = s.y + 2.3 + Math.sin(this.t * 2 + s.spot.x) * 0.12;
        const dd = Math.hypot(this.player.pos.x - s.spot.x, this.player.pos.z - s.spot.z);
        const done = this.save.scenic.includes(`${w.map.id}:${s.spot.name}`);
        // 走近時淡出，避免浮空圖示擋住視線
        s.sprite.material.opacity = (done ? 0.3 : 0.9) * THREE.MathUtils.smoothstep(dd, 2.5, 7);
        if (this.mode === 'play' && dd < 3.2 && !done) near = s.spot;
      }
      const idle = this.fishing.state === 'idle';
      if (near !== this.nearSpot || idle !== this._idleSpot) { this.nearSpot = near; this._idleSpot = idle; this.hud.scenic(near); }
      // 互動點（進屋、點燈、拿手電筒…）
      let act = null, best = 1e9;
      if (this.mode === 'play' && idle) for (const it of (w.interacts || [])) {
        if (it.when && !it.when(this)) continue;
        const dd = Math.hypot(this.player.pos.x - it.x, this.player.pos.z - it.z);
        // 兩個互動點重疊時，優先選玩家正看著的那個
        const face = dd > 0.3 ? -((it.x - this.player.pos.x) * Math.sin(this.player.yaw) + (it.z - this.player.pos.z) * Math.cos(this.player.yaw)) / dd : 0;
        const score = dd - face * 1.6;
        if (dd < it.r && score < best) { best = score; act = it; }
      }
      const lbl = act ? (typeof act.label === 'function' ? act.label(this) : act.label) : '';
      if (act !== this.nearAct || lbl !== this._actLbl) { this.nearAct = act; this._actLbl = lbl; this.hud.interact(act, lbl); }
      if (this.catchDisp) {
        const c = this.catchDisp; c.t += dt;
        c.disp.rotation.y = Math.sin(c.t * 1.3) * 0.3;
        c.disp.position.y = c.y0 + Math.sin(c.t * 2) * 0.01;
        c.f.inner.rotation.x = Math.sin(c.t * 9) * 0.06;
      }
      if ((this._hudT = (this._hudT || 0) + dt) > 1) { this._hudT = 0; this.hud.update(); }
    }
    this.renderer.render();
    if (this.hud?.pipOn && this.hud.pipMode === 'under') {
      const u = this.mode === 'play' && this.fishing.underCam((this._uwCam ||= new THREE.PerspectiveCamera(46, 1, 0.02, 26)));
      this.hud.pipEl.style.visibility = u ? '' : 'hidden';   // 水太淺拍不到就先收起圓窗
      if (u) this.renderer.renderPip(this._uwCam, this.hud.pipRect(), u);
    } else if (this.hud?.pipOn && this.fishing?.bobber && this.fishing.bobPos && this.mode === 'play') {
      const f = this.fishing, cam = (this._pipCam ||= new THREE.PerspectiveCamera(24, 1, 0.02, 400));
      const p = this.player.worldPos(new THREE.Vector3()), b = f.bobPos, wy = f.waterY ?? this.world.waterLevel;
      const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 1;
      cam.position.set(b.x + dx / d * 1.05, wy + 0.2, b.z + dz / d * 1.05);
      cam.lookAt(b.x, wy + 0.07, b.z);
      this.renderer.renderPip(cam, this.hud.pipRect());
    }
  }
}

const game = new Game();
window.__game = game;
game.start().catch((e) => { console.error(e); document.querySelector('.loading-text').textContent = '載入失敗：' + e.message; });
