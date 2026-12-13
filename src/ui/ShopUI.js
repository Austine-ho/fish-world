// 釣具商店與漁獲收購站：出售／水族箱、釣竿、捲線器、釣線、浮標、魚餌、地圖通行證
import { h, panel, root, fmt, fmtLen, fmtWeight, confirmBox } from './dom.js';
import { Save } from '../core/SaveManager.js';
import { RODS, REELS, LINES, BOBBERS, BAITS } from '../data/shopItems.js';
import { FISH_BY_ID, RARITY, SIZE_NAMES } from '../data/fishDatabase.js';
import { AudioEngine } from '../core/AudioEngine.js';

export function openShop(game, tab = 'sell') {
  const d = Save.data;
  const tabs = [['sell', '漁獲收購站'], ['aqua', '水族箱'], ['rod', '釣竿'], ['reel', '捲線器'], ['line', '釣線'], ['bobber', '浮標'], ['bait', '魚餌']];
  let cur = tab;
  const { wrap, body, head } = panel({ title: '釣具商店', onClose: () => { wrap.remove(); game.lobby?.refreshProfile(); game.hud?.update(); }, tabs, activeTab: tab, onTab: (k) => { cur = k; draw(); }, wide: true });
  const coinTag = h('span', { class: 'coin', style: { fontSize: '18px', marginRight: '10px' } });
  head.insertBefore(coinTag, head.lastChild);
  const refresh = () => { coinTag.textContent = `🪙 ${fmt(d.coins)}`; game.lobby?.refreshProfile(); game.hud?.update(); };

  const fishRow = (c, i, actions) => {
    const f = FISH_BY_ID[c.id]; const r = RARITY[f.rarity];
    return h('div', { class: 'catch-row' },
      h('span', { class: 'badge', style: { background: r.color, color: '#111' } }, r.name),
      h('div', { class: 'grow' }, h('b', {}, f.name), ' ', h('span', { class: 'muted', style: { fontSize: '12px' } }, `${SIZE_NAMES[c.size]}・${fmtLen(c.len)}・${fmtWeight(c.weight)}`)),
      h('span', { class: 'coin' }, `🪙 ${fmt(c.price)}`), ...actions);
  };

  const gearSection = (list, slot, specs) => {
    const grid = h('div', { class: 'shop-grid' });
    list.forEach((it) => {
      const owned = d.owned.includes(it.id);
      const eq = d.gear[slot] === it.id;
      grid.append(h('div', { class: 'shop-item' + (eq ? ' equipped' : '') },
        h('h4', {}, it.name), h('div', { class: 'specs' }, ...specs(it).map((s) => h('span', {}, s))), h('div', { class: 'desc' }, it.desc),
        h('div', { class: 'row' }, h('span', { class: 'coin' }, it.price ? `🪙 ${fmt(it.price)}` : '免費'),
          eq ? h('span', { class: 'badge', style: { background: '#6fe39a', color: '#111' } }, '使用中')
            : owned ? h('button', { class: 'btn small blue', onclick: () => { d.gear[slot] = it.id; Save.save(); AudioEngine.click(); game.onGearChanged?.(); draw(); } }, '裝備')
              : h('button', { class: 'btn small primary', onclick: () => buy(it, () => { d.owned.push(it.id); d.gear[slot] = it.id; game.onGearChanged?.(); }) }, '購買'))));
    });
    return grid;
  };
  const buy = (it, done) => {
    if (d.coins < it.price) { game.toast(`金幣不足，還差 ${fmt(it.price - d.coins)}`); return; }
    confirmBox(`花費 🪙 ${fmt(it.price)} 購買「${it.name}」？`, () => { Save.addCoins(-it.price); done(); Save.save(); AudioEngine.coin(); refresh(); draw(); }, '購買');
  };

  const draw = () => {
    refresh();
    body.innerHTML = '';
    switch (cur) {
      case 'sell': {
        if (!d.cooler.length) { body.append(h('p', { class: 'muted' }, '漁獲箱是空的。去釣點魚回來吧！')); break; }
        const total = d.cooler.reduce((a, c) => a + c.price, 0);
        body.append(h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' } },
          h('span', {}, `漁獲箱 ${d.cooler.length} 條・總值 `, h('span', { class: 'coin' }, `🪙 ${fmt(total)}`)),
          h('button', { class: 'btn primary', onclick: () => { Save.addCoins(total); d.cooler = []; Save.save(); AudioEngine.coin(); game.toast(`全部售出，獲得 🪙 ${fmt(total)}`); draw(); } }, '全部出售')));
        d.cooler.forEach((c, i) => body.append(fishRow(c, i, [
          h('button', { class: 'btn small', onclick: () => { d.aquarium.push(c); d.cooler.splice(i, 1); Save.save(); draw(); } }, '放入水族箱'),
          h('button', { class: 'btn small primary', onclick: () => { Save.addCoins(c.price); d.cooler.splice(i, 1); Save.save(); AudioEngine.coin(); draw(); } }, '出售'),
        ])));
        break;
      }
      case 'aqua': {
        body.append(h('p', { class: 'muted', style: { fontSize: '13px' } }, '水族箱展示你最得意的漁獲（最多 40 條）。隨時可以改為出售。'));
        if (!d.aquarium.length) body.append(h('p', { class: 'muted' }, '水族箱還沒有魚。'));
        d.aquarium.forEach((c, i) => body.append(fishRow(c, i, [
          h('button', { class: 'btn small primary', onclick: () => { Save.addCoins(c.price); d.aquarium.splice(i, 1); Save.save(); AudioEngine.coin(); draw(); } }, '出售'),
        ])));
        break;
      }
      case 'rod': body.append(gearSection(RODS, 'rod', (r) => [`承重 ×${r.strength}`, `拋投 ${r.cast} m`, `削減耐力 ×${r.dmg}`])); break;
      case 'reel': body.append(gearSection(REELS, 'reel', (r) => [`收線 ×${r.speed}`, `張力回落 ×${r.cool}`])); break;
      case 'line': body.append(gearSection(LINES, 'line', (r) => [`耐久 ×${r.durability}`, `隱蔽 ${Math.round(r.stealth * 100)}%`])); break;
      case 'bobber': body.append(gearSection(BOBBERS, 'bobber', (r) => [r.window ? `判定 +${r.window}s` : '基本判定', r.sonar ? '聲納' : ''].filter(Boolean))); break;
      case 'bait': {
        const grid = h('div', { class: 'shop-grid' });
        BAITS.forEach((b) => {
          const count = b.infinite ? (d.owned.includes(b.id) ? '∞' : 0) : (d.baits[b.id] || 0);
          const have = b.infinite ? d.owned.includes(b.id) : count > 0;
          const eq = d.gear.bait === b.id;
          grid.append(h('div', { class: 'shop-item' + (eq ? ' equipped' : '') },
            h('h4', {}, b.name, ' ', h('span', { class: 'muted', style: { fontSize: '12px' } }, `持有 ${count}`)),
            h('div', { class: 'desc' }, b.desc),
            h('div', { class: 'row' },
              h('span', { class: 'coin' }, b.price ? `🪙 ${fmt(b.price)}${b.pack ? ` / ${b.pack} 份` : ''}` : '免費'),
              h('div', { style: { display: 'flex', gap: '6px' } },
                have && !eq ? h('button', { class: 'btn small blue', onclick: () => { d.gear.bait = b.id; Save.save(); draw(); } }, '使用') : null,
                eq ? h('span', { class: 'badge', style: { background: '#6fe39a', color: '#111' } }, '使用中') : null,
                b.price && !(b.infinite && have) ? h('button', { class: 'btn small primary', onclick: () => buy(b, () => { if (b.infinite) d.owned.push(b.id); else d.baits[b.id] = (d.baits[b.id] || 0) + b.pack; }) }, '購買') : null))));
        });
        body.append(grid);
        break;
      }
    }
  };
  draw();
  root().append(wrap);
  return wrap;
}

export function quickSell(game) { return openShop(game, 'sell'); }
export { confirmBox };
