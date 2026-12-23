// 出發釣魚：世界地圖（點釣點看資訊再出發）＋卡片清單
import { License } from '../core/License.js';
import { openUnlock } from './UnlockUI.js';
import { h, panel, root, fmt, confirmBox, icon } from './dom.js';
import { skinIcon, loadSkins } from '../world/FishSkins.js';
import { Save } from '../core/SaveManager.js';
import { PLAYABLE_MAPS, MAP_BY_ID } from '../world/MapRegistry.js';
// 前一張地圖：主題地圖（after）接在指定地圖後面，其他照順序
const prevOf = (m) => (m.after ? MAP_BY_ID[m.after] : PLAYABLE_MAPS[PLAYABLE_MAPS.indexOf(m) - 1]);
import { fishOfMap, WEATHER_NAMES } from '../data/fishDatabase.js';
import { AudioEngine } from '../core/AudioEngine.js';

const GRAD = {
  '01': 'linear-gradient(160deg,#f2c98a 0%,#7aa08a 45%,#1d3a2e 100%)',
  '02': 'linear-gradient(170deg,#9cc8f0 0%,#e8f0f8 40%,#3a6a8a 100%)',
  '03': 'linear-gradient(170deg,#5ab0ff 0%,#5ae0d0 45%,#f2e6c8 100%)',
  '04': 'linear-gradient(170deg,#0a1418 0%,#0f4a4a 50%,#3affd8 100%)',
  '05': 'linear-gradient(160deg,#1a0a2a 0%,#ff3df0 55%,#3affff 100%)',
  '06': 'linear-gradient(170deg,#ff6a2a 0%,#ffb46b 45%,#8a4a2a 100%)',
  '07': 'linear-gradient(170deg,#1a222a 0%,#3a4a5a 50%,#0a141a 100%)',
  '08': 'linear-gradient(170deg,#3a4a3a 0%,#6a7a5a 45%,#d8ff6a 100%)',
  '09': 'linear-gradient(170deg,#a8c0c8 0%,#6a7a74 50%,#3a4a48 100%)',
  '10': 'linear-gradient(170deg,#0a0a14 0%,#5a1a10 55%,#ff5a1a 100%)',
  '11': 'linear-gradient(170deg,#0a1428 0%,#2affa0 50%,#0a1a2a 100%)',
  '12': 'linear-gradient(170deg,#5a4ab0 0%,#f08ac0 50%,#40c8d0 100%)',
  '13': 'linear-gradient(170deg,#c8d4cc 0%,#7a9a80 50%,#3a5a48 100%)',
  '14': 'linear-gradient(170deg,#3a8aff 0%,#1a4ad8 50%,#0a1a4a 100%)',
  '15': 'linear-gradient(170deg,#0a0a30 0%,#5a4ab0 50%,#d8e0ff 100%)',
  '16': 'linear-gradient(170deg,#0e1622 0%,#2a6a5a 50%,#e8f4ff 100%)',
  '17': 'linear-gradient(170deg,#ff8a3a 0%,#c8784a 45%,#4a3a30 100%)',
};

const BASE = import.meta.env.BASE_URL;
// 釣點在世界地圖上的位置（圖片寬、高的百分比），對照 public/world/world_map.webp 實際畫的位置
const PIN = { '01': [32, 49], '02': [20, 26], '03': [12, 82], '04': [40, 31], '05': [19, 64], '06': [77, 56], '07': [90, 76], '08': [37, 70], '09': [57, 73], '10': [70, 36], '11': [57, 21], '12': [74, 84], '13': [52, 50], '14': [41, 88], '15': [85, 19], '16': [64, 47], '17': [29, 80] };
const timeName = (t) => (t < 9 ? 'dawn' : t < 16.5 ? 'day' : t < 20 ? 'dusk' : 'night');
const TIME_ZH = { dawn: '清晨', day: '白天', dusk: '黃昏', night: '深夜' };

// 世界地圖：點釣點看基本資訊，再決定要不要出發
export function openMapSelect(game) {
  const d = Save.data;
  const wrap = h('div', { class: 'wmap' });
  const close = () => { wrap.remove(); };
  const stage = h('div', { class: 'wmap-stage' });
  const img = h('img', { class: 'wmap-img', src: `${BASE}world/world_map.webp`, alt: '世界地圖', draggable: 'false' });
  stage.append(img);
  const info = h('div', { class: 'wmap-info glass' }); info.style.display = 'none';
  const head = h('div', { class: 'wmap-head' },
    h('div', { class: 'wmap-title glass' }, h('b', {}, '世界地圖'), h('span', { class: 'muted' }, `已解鎖 ${d.maps.length}/${PLAYABLE_MAPS.length} 個釣點`), h('span', { class: 'coin' }, `🪙 ${fmt(d.coins)}`)),
    h('div', { style: { display: 'flex', gap: '8px' } },
      h('button', { class: 'btn small glass wmap-list', onclick: () => { close(); openMapList(game); } }, '清單'),
      h('button', { class: 'btn round', 'aria-label': '關閉', html: icon('x'), onclick: close })));
  wrap.append(stage, head, info);
  let cur = null;
  const pins = {};
  const nextId = PLAYABLE_MAPS.find((m) => !d.maps.includes(m.id) && (!prevOf(m) || d.maps.includes(prevOf(m).id)))?.id;
  PLAYABLE_MAPS.forEach((m) => {
    const [x, y] = PIN[m.id] || [50, 50];
    const unlocked = d.maps.includes(m.id);
    const fish = fishOfMap(m.id); const got = fish.filter((f) => d.dex[f.id]).length;
    const pro = License.needsFull(m.id);
    const pin = h('button', { class: 'wpin' + (unlocked ? '' : ' locked') + (pro ? ' pro' : '') + (m.id === nextId ? ' next' : '') + (got === fish.length ? ' done' : ''), style: { left: x + '%', top: y + '%' }, 'aria-label': m.name, onclick: (e) => { e.stopPropagation(); AudioEngine.click(); show(m); } },
      h('img', { src: `${BASE}world/emblem_${m.id}.webp`, alt: '' }), h('span', { class: 'wpin-n' }, m.id), unlocked ? null : h('span', { class: 'wpin-lock' }, h('img', { src: `${BASE}ui/icon_lock.webp`, alt: '' })));
    pins[m.id] = pin; stage.append(pin);
  });
  stage.addEventListener('click', () => { if (cur) { cur = null; info.style.display = 'none'; Object.values(pins).forEach((p) => p.classList.remove('sel')); } });
  const show = (m) => {
    cur = m; Object.entries(pins).forEach(([id, p]) => p.classList.toggle('sel', id === m.id));
    const unlocked = d.maps.includes(m.id);
    const fish = fishOfMap(m.id); const got = fish.filter((f) => d.dex[f.id]).length;
    const prev = prevOf(m);
    const can = !prev || d.maps.includes(prev.id);
    const tn = timeName(m.time);
    info.style.display = ''; info.innerHTML = '';
    info.append(
      h('div', { class: 'wi-top' }, h('img', { class: 'wi-emb', src: `${BASE}world/emblem_${m.id}.webp`, alt: '' }),
        h('div', {}, h('div', { class: 'wi-num' }, `釣點 ${m.id}・${m.vehicle ? '⛵ ' : ''}${m.type}`), h('h3', {}, m.name))),
      h('p', { class: 'wi-desc' }, m.desc),
      h('div', { class: 'wi-tags' },
        h('span', { class: 'wi-tag' }, h('img', { src: `${BASE}ui/icon_${tn}.webp`, alt: '' }), TIME_ZH[tn]),
        ...m.weathers.map((w) => h('span', { class: 'wi-tag' }, h('img', { src: `${BASE}ui/icon_${w}.webp`, alt: '' }), WEATHER_NAMES[w]))),
      h('div', { class: 'wi-fish' }, h('div', { class: 'wi-fl' }, h('span', {}, `魚種收集 ${got}/${fish.length}`), h('div', { class: 'progress' }, h('i', { style: { width: `${(got / fish.length) * 100}%` } }))),
        h('div', { class: 'wi-fishes' }, ...fish.slice(0, 8).map((f) => { const src = skinIcon(f.id); return src ? h('img', { class: d.dex[f.id] ? '' : 'unk', src, alt: '', title: d.dex[f.id] ? f.name : '？？？' }) : null; }))),
      h('div', { class: 'wi-btns' },
        License.needsFull(m.id) ? h('button', { class: 'btn primary', onclick: () => { AudioEngine.click(); openUnlock(game, `「${m.name}」是完整版水境。`); } }, '完整版限定・了解') :
      unlocked ? h('button', { class: 'btn primary', onclick: () => { AudioEngine.click(); close(); game.startMap(m.id); } }, h('img', { class: 'bi', src: `${BASE}ui/icon_play.webp`, alt: '' }), '出發釣魚')
          : can ? h('button', { class: 'btn primary', onclick: () => buy(m) }, `購買通行證 🪙 ${fmt(m.price)}`)
            : h('span', { class: 'muted', style: { fontSize: '12px' } }, `先解鎖「${prev.name}」`),
        h('button', { class: 'btn', onclick: () => { cur = null; info.style.display = 'none'; pins[m.id].classList.remove('sel'); } }, '再看看')));
  };
  const buy = (m) => {
    if (License.needsFull(m.id)) { openUnlock(game, `「${m.name}」是完整版水境。`); return; }
    if (d.coins < m.price) { game.toast(`金幣不足，還差 ${fmt(m.price - d.coins)}`); return; }
    confirmBox(`花費 🪙 ${fmt(m.price)} 購買「${m.name}」通行證？`, () => { Save.addCoins(-m.price); d.maps.push(m.id); Save.save(); AudioEngine.coin(); game.toast(`解鎖新水境：${m.name}！`); game.lobby?.refreshProfile(); close(); openMapSelect(game); }, '購買');
  };
  root().append(wrap);
  loadSkins([]).then(() => { if (cur && wrap.isConnected) show(cur); }).catch(() => {});
  // 預設選目前最新解鎖、還沒收集完的釣點
  const start = [...PLAYABLE_MAPS].reverse().find((m) => d.maps.includes(m.id));
  if (start) pins[start.id].classList.add('here');
  return { close };
}

// 舊的卡片清單（世界地圖右上「清單」）
export function openMapList(game) {
  const d = Save.data;
  const { wrap, body } = panel({ title: '出發釣魚・選擇水境', onClose: () => wrap.remove(), wide: true });
  const draw = () => {
    body.innerHTML = '';
    body.append(h('div', { class: 'muted', style: { marginBottom: '12px', fontSize: '13px' } }, `🪙 ${fmt(d.coins)}・用金幣購買通行證解鎖更多秘境`));
    const grid = h('div', { class: 'map-grid' });
    PLAYABLE_MAPS.forEach((m) => {
      const unlocked = d.maps.includes(m.id);
      const fish = fishOfMap(m.id);
      const got = fish.filter((f) => d.dex[f.id]).length;
      const card = h('button', { class: 'map-card', style: { background: `linear-gradient(180deg, rgba(6,12,20,.15), rgba(6,12,20,.72) 70%), ${GRAD[m.id]}` }, onclick: () => { if (unlocked) { AudioEngine.click(); wrap.remove(); game.startMap(m.id); } } },
        h('div', { class: 'num' }, m.id),
        h('div', { class: 'type' }, `${m.vehicle ? '⛵ ' : ''}${m.type}`),
        h('h3', {}, m.name),
        h('div', { class: 'type', style: { marginBottom: '8px', lineHeight: 1.4 } }, m.desc),
        h('div', { class: 'meta' }, h('div', { class: 'progress' }, h('i', { style: { width: `${(got / fish.length) * 100}%` } })), h('span', {}, `🐟 ${got}/${fish.length}`), h('span', { style: { marginLeft: '8px' } }, m.weathers.map((w) => WEATHER_NAMES[w]).join('・'))));
      if (!unlocked) {
        const prev = prevOf(m);
        const can = !prev || d.maps.includes(prev.id);
        card.append(h('div', { class: 'lock' }, h('div', { style: { fontSize: '26px' } }, '🔒'),
          can ? h('span', { class: 'btn small primary', onclick: (e) => { e.stopPropagation(); buy(m); } }, `通行證 🪙 ${fmt(m.price)}`) : h('span', { class: 'muted', style: { fontSize: '12px' } }, '請先解鎖前一張地圖')));
      }
      grid.append(card);
    });
    body.append(grid);
  };
  const buy = (m) => {
    if (License.needsFull(m.id)) { openUnlock(game, `「${m.name}」是完整版水境。`); return; }
    if (d.coins < m.price) { game.toast(`金幣不足，還差 ${fmt(m.price - d.coins)}`); return; }
    confirmBox(`花費 🪙 ${fmt(m.price)} 購買「${m.name}」通行證？`, () => { Save.addCoins(-m.price); d.maps.push(m.id); Save.save(); AudioEngine.coin(); game.toast(`解鎖新水境：${m.name}！`); game.lobby?.refreshProfile(); draw(); }, '購買');
  };
  draw();
  root().append(wrap);
}
