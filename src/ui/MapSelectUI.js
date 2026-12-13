// 15 大場景卡片選擇器（含天氣預覽、圖鑑完成度、通行證解鎖）
import { h, panel, root, fmt, confirmBox } from './dom.js';
import { Save } from '../core/SaveManager.js';
import { PLAYABLE_MAPS } from '../world/MapRegistry.js';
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
};

export function openMapSelect(game) {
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
      const card = h('button', { class: 'map-card', style: { background: GRAD[m.id] }, onclick: () => { if (unlocked) { AudioEngine.click(); wrap.remove(); game.startMap(m.id); } } },
        h('div', { class: 'num' }, m.id),
        h('div', { class: 'type' }, `${m.vehicle ? '⛵ ' : ''}${m.type}`),
        h('h3', {}, m.name),
        h('div', { class: 'type', style: { marginBottom: '8px', lineHeight: 1.4 } }, m.desc),
        h('div', { class: 'meta' }, h('div', { class: 'progress' }, h('i', { style: { width: `${(got / fish.length) * 100}%` } })), h('span', {}, `🐟 ${got}/${fish.length}`), h('span', { style: { marginLeft: '8px' } }, m.weathers.map((w) => WEATHER_NAMES[w]).join('・'))));
      if (!unlocked) {
        const prev = PLAYABLE_MAPS[PLAYABLE_MAPS.indexOf(m) - 1];
        const can = !prev || d.maps.includes(prev.id);
        card.append(h('div', { class: 'lock' }, h('div', { style: { fontSize: '26px' } }, '🔒'),
          can ? h('span', { class: 'btn small primary', onclick: (e) => { e.stopPropagation(); buy(m); } }, `通行證 🪙 ${fmt(m.price)}`) : h('span', { class: 'muted', style: { fontSize: '12px' } }, '請先解鎖前一張地圖')));
      }
      grid.append(card);
    });
    body.append(grid);
  };
  const buy = (m) => {
    if (d.coins < m.price) { game.toast(`金幣不足，還差 ${fmt(m.price - d.coins)}`); return; }
    confirmBox(`花費 🪙 ${fmt(m.price)} 購買「${m.name}」通行證？`, () => { Save.addCoins(-m.price); d.maps.push(m.id); Save.save(); AudioEngine.coin(); game.toast(`解鎖新水境：${m.name}！`); game.lobby?.refreshProfile(); draw(); }, '購買');
  };
  draw();
  root().append(wrap);
}
