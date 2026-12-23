// 登入首頁大廳：訪客登入、主選單、玩家資訊、衣櫥外觀自訂、攝影相簿、設定
import { License } from '../core/License.js';
import { openUnlock } from './UnlockUI.js';
import { h, icon, root, panel, confirmBox, fmt } from './dom.js';
import { Save } from '../core/SaveManager.js';
import { AVATAR_OPTIONS } from '../world/AvatarBuilder.js';
import { OUTFITS } from '../data/shopItems.js';
import { Quality } from '../core/Quality.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { MAP_BY_ID, PLAYABLE_MAPS } from '../world/MapRegistry.js';
import { xpNeed, ACHIEVEMENTS } from '../gameplay/Progress.js';

export class LobbyUI {
  constructor(game) { this.game = game; this.el = null; this.sub = null; }

  mount() {
    this.unmount();
    const d = Save.data;
    const el = h('div', { class: 'lobby' });
    this.el = el;
    el.append(h('div', { class: 'lobby-title' }, h('h1', {}, '光影垂釣'), h('p', {}, 'AFTERLIGHT ANGLER · 無盡水境')));
    if (!Save.hasProfile()) { this._login(); root().append(el); return; }
    this.profile = h('div', { class: 'profile glass' });
    el.append(this.profile);
    this.refreshProfile();
    const item = (ic, label, sub, fn, main) => h('button', { class: 'menu-item' + (main ? ' main' : ''), onclick: () => { if (document.querySelector('#ui .panel-wrap, .home, .wmap, .cook-game') || this._busy) return; this._busy = true; setTimeout(() => (this._busy = false), 600); AudioEngine.unlock(); AudioEngine.click(); fn(); } }, h('span', { html: icon(ic) }), h('span', {}, label, h('small', {}, sub)));
    el.append(h('div', { class: 'lobby-menu glass' },
      item('map', '出發釣魚', `選擇 ${PLAYABLE_MAPS.length} 大光影水境`, () => this.game.openMapSelect(), true),
      item('book', '漁獲圖鑑', `已收集 ${Object.keys(d.dex).length} 種`, () => this.game.openDex()),
      item('star', '釣手手冊', `Lv.${d.level || 1}・成就 ${Object.keys(d.ach || {}).length}/${ACHIEVEMENTS.length}・釣友・大賽・蝦籠`, () => this.game.openJournal()),
      item('shop', '釣具商店', `漁獲箱 ${d.cooler.length} 條待售`, () => this.game.openShop()),
      item('home', '我的家', `水族箱 ${d.aquarium.length} 條・餵魚長大`, () => this.game.openHome()),
      item('fire', '營火烤魚', `把漁獲烤成美味料理`, () => this.game.openCooking()),
      item('shirt', '角色衣櫥', '外觀自訂', () => this.openWardrobe()),
      item('camera', '攝影相簿', `${d.photos.length} 張明信片`, () => this.openAlbum()),
      item('gear', '設定', '畫質／音量／存檔', () => this.openSettings())));
    root().append(el);
  }

  refreshProfile() {
    if (!this.profile) return;
    const d = Save.data;
    this.profile.innerHTML = '';
    this.profile.append(h('div', { class: 'avatar-dot' }, (d.playerName || '?').slice(0, 1)),
      h('div', {}, h('div', { class: 'name' }, d.playerName, h('span', { class: 'lv-tag' }, `Lv.${d.level || 1}`)), h('div', { class: 'title-tag' }, d.title || '見習釣手'), h('div', { class: 'xp-mini' }, h('i', { style: { width: `${Math.round((d.xp || 0) / xpNeed(d.level || 1) * 100)}%` } }))),
      h('div', { class: 'coin', style: { fontSize: '18px' } }, `🪙 ${fmt(d.coins)}`));
  }

  unmount() { this.el?.remove(); this.el = null; this.sub?.remove(); this.sub = null; }

  _login() {
    const input = h('input', { placeholder: '輸入你的釣手名稱', maxlength: 12, value: '' });
    const go = () => {
      const name = input.value.trim() || '旅人';
      AudioEngine.unlock();
      Save.data.playerName = name;
      Save.save();
      box.remove();
      this.mount();
    };
    input.addEventListener('keydown', (e) => e.key === 'Enter' && go());
    const box = h('div', { class: 'login glass' },
      h('h2', {}, '歡迎來到無盡水境'),
      h('div', { class: 'muted', style: { fontSize: '13px' } }, '訪客模式會把進度自動儲存在這台裝置'),
      input,
      h('button', { class: 'btn primary', onclick: go }, '以訪客身分開始'),
      h('button', { class: 'btn', onclick: async () => { try { await Save.auth.signIn('Google'); } catch (e) { this.game.toast(e.message); } } }, '使用 Google 帳號登入（即將推出）'));
    this.el.append(box);
    setTimeout(() => input.focus(), 300);
  }

  // ---------- 衣櫥 ----------
  openWardrobe() {
    this.sub?.remove();
    const d = Save.data;
    const side = h('div', { class: 'side-panel glass' });
    const head = h('div', { class: 'panel-head' }, h('h2', {}, '角色衣櫥'), h('button', { class: 'btn round', html: icon('x'), onclick: () => { side.remove(); this.sub = null; this.el?.classList.remove('ward-on'); this.game.lobbyCam(false); } }));
    const body = h('div', { class: 'panel-body ward' });
    side.append(head, body);
    this.sub = side;
    this.game.lobbyCam(true); this.el?.classList.add('ward-on');
    const owned = (id) => d.wardrobe.includes(id) || !OUTFITS.find((o) => o.id === id);
    const apply = (k, v) => { d.avatar[k] = v; Save.save(); this.game.rebuildLobbyAvatar(); draw(); };
    const buy = (o) => {
      if (d.coins < o.price) { this.game.toast('金幣不足'); return; }
      confirmBox(`花費 ${o.price} 金幣購買「${o.name}」？`, () => { Save.addCoins(-o.price); d.wardrobe.push(o.id); AudioEngine.coin(); this.refreshProfile(); draw(); });
    };
    const draw = () => {
      body.innerHTML = '';
      const row = (label, ...items) => body.append(h('div', { class: 'ward-row' }, h('div', { class: 'lab' }, label), ...items));
      const chips = (key, list) => list.map(([v, name]) => {
        const o = OUTFITS.find((x) => x.id === v);
        const locked = o && !owned(v);
        return h('button', { class: 'chip' + (d.avatar[key] === v ? ' on' : '') + (locked ? ' locked' : ''), onclick: () => (locked ? buy(o) : apply(key, v)) }, locked ? `🔒 ${name} ${o.price}` : name);
      });
      const swatches = (key, cols) => cols.map((c, i) => h('button', { class: 'swatch' + (d.avatar[key] === i ? ' on' : ''), style: { background: c }, onclick: () => apply(key, i) }));
      row('體型', ...chips('body', AVATAR_OPTIONS.body));
      row('身材', ...chips('build', AVATAR_OPTIONS.build));
      row('膚色', ...swatches('skin', AVATAR_OPTIONS.skin));
      row('髮型', ...chips('hair', AVATAR_OPTIONS.hair));
      row('髮色', ...swatches('hairColor', AVATAR_OPTIONS.hairColor));
      row('臉部', ...chips('face', AVATAR_OPTIONS.face));
      row('上衣', ...chips('top', AVATAR_OPTIONS.top));
      row('衣色', ...swatches('topColor', AVATAR_OPTIONS.topColor));
      row('帽子', ...chips('hat', AVATAR_OPTIONS.hat));
      const gl = OUTFITS.find((o) => o.id === 'glasses');
      row('配件', h('button', { class: 'chip' + (d.avatar.glasses ? ' on' : '') + (owned('glasses') ? '' : ' locked'), onclick: () => (owned('glasses') ? apply('glasses', !d.avatar.glasses) : buy(gl)) }, owned('glasses') ? '太陽眼鏡' : `🔒 太陽眼鏡 ${gl.price}`));
      row('褲子', ...swatches('pants', AVATAR_OPTIONS.pants));
      if (d.titles.length) row('稱號', ...['', ...d.titles].map((t) => h('button', { class: 'chip' + (d.title === t ? ' on' : ''), onclick: () => { d.title = t; Save.save(); this.refreshProfile(); draw(); } }, t || '見習釣手')));
    };
    draw();
    root().append(side);
  }

  // ---------- 相簿 ----------
  openAlbum() {
    const d = Save.data;
    const { wrap, body } = panel({ title: `攝影相簿・明信片（${d.photos.length}）`, onClose: () => wrap.remove() });
    const draw = () => {
      body.innerHTML = '';
      if (!d.photos.length) { body.append(h('p', { class: 'muted' }, '還沒有照片。在釣場按右上角相機進入攝影模式，或走到「絕美取景點」拍攝明信片！')); return; }
      const grid = h('div', { class: 'album' });
      [...d.photos].reverse().forEach((p) => {
        const m = MAP_BY_ID[p.map];
        grid.append(h('div', { class: 'photo', onclick: () => view(p) }, h('img', { src: p.img, alt: p.spot || m?.name }), h('div', { class: 'cap' }, `${p.spot ? '📮 ' + p.spot : m?.name || ''}・${new Date(p.date).toLocaleDateString('zh-TW')}`)));
      });
      body.append(grid);
    };
    const view = (p) => {
      const v = h('div', { class: 'viewer' }, h('img', { src: p.img }),
        h('div', { style: { display: 'flex', gap: '10px' } },
          h('a', { class: 'btn', href: p.img, download: `afterlight-${p.id}.jpg`, html: icon('download') + ' 下載' }),
          h('button', { class: 'btn', html: icon('trash') + ' 刪除', onclick: () => confirmBox('確定要刪除這張照片嗎？刪除後無法復原。', () => { d.photos = d.photos.filter((x) => x.id !== p.id); Save.save(); v.remove(); draw(); }, '刪除') }),
          h('button', { class: 'btn', onclick: () => v.remove() }, '關閉')));
      wrap.append(v);
    };
    draw();
    root().append(wrap);
  }

  // ---------- 設定 ----------
  openSettings(fromGame = false) {
    const d = Save.data;
    const { wrap, body } = panel({ title: '設定', onClose: () => wrap.remove() });
    wrap.querySelector('.panel').style.width = 'min(560px, 100%)';
    const q = h('div', { style: { display: 'flex', gap: '6px' } });
    const drawQ = () => { q.innerHTML = ''; Quality.levels.forEach((l) => q.append(h('button', { class: 'chip' + (Quality.level === l ? ' on' : ''), onclick: () => { d.settings.quality = l; Save.save(); this.game.applyQuality(l); drawQ(); } }, Quality.label(l)))); };
    drawQ();
    const range = (val, fn, min = 0, max = 1, step = 0.05) => { const r = h('input', { type: 'range', min, max, step, value: val }); r.addEventListener('input', () => fn(parseFloat(r.value))); return r; };
    body.append(
      h('div', { class: 'settings-row' }, h('span', {}, '完整版'), License.isFull() ? h('span', { class: 'muted' }, `已啟用 ${License.key()}`) : h('button', { class: 'btn small primary', onclick: () => { wrap.remove(); openUnlock(this.game); } }, '輸入序號／購買')),
      h('div', { class: 'settings-row' }, h('span', {}, '畫質'), q),
      h('div', { class: 'settings-row' }, h('span', {}, '音效音量'), range(d.settings.volume, (v) => { d.settings.volume = v; AudioEngine.setVolume(v); Save.save(); })),
      h('div', { class: 'settings-row' }, h('span', {}, '音樂音量'), range(d.settings.music, (v) => { d.settings.music = v; AudioEngine.setMusicVolume(v); Save.save(); })),
      h('div', { class: 'settings-row' }, h('span', {}, '視角靈敏度'), range(d.settings.sensitivity, (v) => { d.settings.sensitivity = v; this.game.input.sensitivity = v; Save.save(); }, 0.3, 2.5, 0.1)),
      h('div', { class: 'settings-row' }, h('span', { class: 'muted', style: { fontSize: '12px' } }, this.game.input.isTouch ? '操作：左下搖桿走路（推到底是跑）・右半邊滑動轉視角・按住「拋竿」蓄力、放開拋出・等魚時按「揚竿」刺魚・搏魚時按住「收線」' : '操作：WASD 移動・Shift 奔跑・滑鼠視角・左鍵／空白 拋竿與收線・右鍵／F 抽竿與揚竿・Q/E 壓竿・V 視角・P 攝影・T 時間・Y 天氣')),
      fromGame ? '' : h('div', { class: 'settings-row' }, h('span', {}, '重置存檔'), h('button', { class: 'btn small', onclick: () => confirmBox('確定要清除所有進度（金幣、圖鑑、照片、裝備）嗎？此動作無法復原。', () => { Save.reset(); location.reload(); }, '清除') }, '清除所有進度')));
    root().append(wrap);
  }
}
