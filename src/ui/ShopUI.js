// 釣具商店與漁獲收購站：出售／水族箱、釣竿、捲線器、釣線、浮標、魚餌、地圖通行證
import { fishLabel } from '../gameplay/Seasons.js';
import { h, panel, root, fmt, fmtLen, fmtWeight, confirmBox } from './dom.js';
import { Save } from '../core/SaveManager.js';
import { RODS, REELS, LINES, BOBBERS, BAITS, TOOLS, COOK_ITEMS, PERK_NAMES, HOME_ITEMS, TANK_CAP } from '../data/shopItems.js';

const icon = (id) => h('div', { class: 'shop-icon' }, h('img', { src: `${import.meta.env.BASE_URL}shop/${id}.webp`, alt: '', loading: 'lazy', onerror: (e) => { e.target.style.display = 'none'; } }));
import { FISH_BY_ID, RARITY, SIZE_NAMES } from '../data/fishDatabase.js';
import { AudioEngine } from '../core/AudioEngine.js';

export function openShop(game, tab = 'sell') {
  const d = Save.data;
  const tabs = [['sell', '漁獲收購站'], ['aqua', '水族箱'], ['rod', '釣竿'], ['reel', '捲線器'], ['line', '釣線'], ['bobber', '浮標'], ['bait', '魚餌'], ['tool', '道具'], ['cook', '料理']];
  let cur = tab;
  const { wrap, body, head } = panel({ title: '釣具商店', onClose: () => { wrap.remove(); game.lobby?.refreshProfile(); game.hud?.update(); }, tabs, activeTab: tab, onTab: (k) => { cur = k; draw(); }, wide: true });
  const coinTag = h('span', { class: 'coin', style: { fontSize: '18px', marginRight: '10px' } });
  head.insertBefore(coinTag, head.lastChild);
  const refresh = () => { coinTag.replaceChildren(h('span', {}, `🪙 ${fmt(d.coins)}`)); game.lobby?.refreshProfile(); game.hud?.update(); };

  const fishRow = (c, i, actions) => {
    const f = FISH_BY_ID[c.id]; const r = RARITY[f.rarity];
    return h('div', { class: 'catch-row' },
      h('span', { class: 'badge', style: { background: r.color, color: '#111' } }, r.name),
      h('div', { class: 'grow' }, h('b', {}, fishLabel(c)), ' ', h('span', { class: 'muted', style: { fontSize: '12px' } }, `${SIZE_NAMES[c.size]}・${fmtLen(c.len)}・${fmtWeight(c.weight)}`)),
      h('span', { class: 'coin' }, `🪙 ${fmt(c.price)}`), ...actions);
  };

  const gearSection = (list, slot, specs) => {
    const grid = h('div', { class: 'shop-grid' });
    list.forEach((it) => {
      const owned = d.owned.includes(it.id);
      const eq = d.gear[slot] === it.id;
      grid.append(h('div', { class: 'shop-item' + (eq ? ' equipped' : '') },
        icon(it.id), h('h4', {}, it.name), h('div', { class: 'specs' }, ...specs(it).map((s) => h('span', {}, s)), it.perk ? h('span', { class: 'perk' }, '★ ' + PERK_NAMES[it.perk]) : null), h('div', { class: 'desc' }, it.desc),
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
          h('button', { class: 'btn primary', onclick: () => confirmBox(`把 ${d.cooler.length} 條漁獲全部賣掉？可得 🪙 ${fmt(total)}`, () => { Save.addCoins(total); d.cooler = []; Save.save(); AudioEngine.coin(); game.toast(`全部售出，獲得 🪙 ${fmt(total)}`); draw(); }, '全部賣掉') }, '全部出售')));
        d.cooler.forEach((c, i) => body.append(fishRow(c, i, [
          h('button', { class: 'btn small', onclick: () => { const lv = d.home?.level || 1; if (d.aquarium.length >= TANK_CAP[lv]) { game.toast(lv < 3 ? '水族箱滿了！升級魚缸可以養更多' : '水族箱滿了'); return; } d.aquarium.push(c); d.cooler.splice(i, 1); Save.save(); draw(); } }, '放入水族箱'),
          h('button', { class: 'btn small primary', onclick: () => { Save.addCoins(c.price); d.cooler.splice(i, 1); Save.save(); AudioEngine.coin(); draw(); } }, '出售'),
        ])));
        break;
      }
      case 'aqua': {
        d.home ||= { level: 1, food: {}, decor: [], decorOn: [] };
        body.append(h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '0 0 10px', gap: '10px' } },
          h('span', { class: 'muted', style: { fontSize: '13px' } }, `家裡的水族箱 ${d.aquarium.length}/${TANK_CAP[d.home.level]} 條。餵飼料讓魚長大、越大越值錢。`),
          h('button', { class: 'btn small primary', onclick: () => { wrap.remove(); game.openHome(); } }, h('img', { class: 'bi', src: `${import.meta.env.BASE_URL}ui/icon_home.webp`, alt: '' }), '回家看魚')));
        const hg = h('div', { class: 'shop-grid' });
        HOME_ITEMS.forEach((it) => {
          const own = it.kind === 'decor' ? d.home.decor.includes(it.id) : it.kind === 'tank' ? d.home.level >= it.level : false;
          const locked = it.kind === 'tank' && d.home.level < it.level - 1;
          hg.append(h('div', { class: 'shop-item' + (own ? ' equipped' : '') },
            icon(it.id), h('h4', {}, it.name, ' ', it.kind === 'food' ? h('span', { class: 'muted', style: { fontSize: '12px' } }, `持有 ${d.home.food[it.id] || 0}`) : null),
            h('div', { class: 'specs' }, it.kind === 'food' ? h('span', { class: 'perk' }, `成長 +${Math.round(it.grow * 100)}%`) : it.kind === 'tank' ? h('span', { class: 'perk' }, `容量 ${it.cap} 條`) : h('span', {}, '永久裝飾')),
            h('div', { class: 'desc' }, it.desc),
            h('div', { class: 'row' }, h('span', { class: 'coin' }, `🪙 ${fmt(it.price)}${it.pack ? ` / ${it.pack} 份` : ''}`),
              own ? h('span', { class: 'badge', style: { background: '#6fe39a', color: '#111' } }, '已擁有')
                : locked ? h('span', { class: 'muted', style: { fontSize: '12px' } }, '先升級前一級')
                  : h('button', { class: 'btn small primary', onclick: () => buy(it, () => { if (it.kind === 'food') d.home.food[it.id] = (d.home.food[it.id] || 0) + it.pack; else if (it.kind === 'decor') { d.home.decor.push(it.id); d.home.decorOn = [...(d.home.decorOn || []), it.id]; } else d.home.level = it.level; }) }, '購買'))));
        });
        body.append(hg, h('div', { class: 'hs-sub', style: { margin: '14px 0 6px', fontWeight: 700 } }, '水族箱裡的魚'));
        if (!d.aquarium.length) body.append(h('p', { class: 'muted' }, '水族箱還沒有魚。到「漁獲收購站」把魚放進水族箱，或回家從漁獲箱放魚。'));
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
            icon(b.id), h('h4', {}, b.name, ' ', h('span', { class: 'muted', style: { fontSize: '12px' } }, `持有 ${count}`)),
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
      case 'cook': {
        d.cook ||= {};
        body.append(h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '0 0 10px', gap: '10px' } },
          h('span', { class: 'muted', style: { fontSize: '13px' } }, '烤魚小遊戲用的調味料與廚具。調味料讓料理更值錢；廚具永久有效。'),
          h('button', { class: 'btn small primary', onclick: () => { wrap.remove(); game.openCooking(); } }, h('img', { class: 'bi', src: `${import.meta.env.BASE_URL}ui/icon_cook.webp`, alt: '' }), '去烤魚')));
        const grid = h('div', { class: 'shop-grid' });
        COOK_ITEMS.forEach((c) => {
          const owned = c.permanent && d.owned.includes(c.id);
          const n = c.infinite ? '∞' : d.cook[c.id] || 0;
          grid.append(h('div', { class: 'shop-item' + (owned ? ' equipped' : '') },
            icon(c.id), h('h4', {}, c.name, ' ', c.permanent ? null : h('span', { class: 'muted', style: { fontSize: '12px' } }, `持有 ${n}`)),
            h('div', { class: 'specs' }, c.mult > 1 ? h('span', { class: 'perk' }, `料理價值 +${Math.round((c.mult - 1) * 100)}%`) : null, c.permanent ? h('span', {}, '永久') : null),
            h('div', { class: 'desc' }, c.desc),
            h('div', { class: 'row' }, h('span', { class: 'coin' }, c.price ? `🪙 ${fmt(c.price)}${c.pack ? ` / ${c.pack} 份` : ''}` : '免費'),
              owned ? h('span', { class: 'badge', style: { background: '#6fe39a', color: '#111' } }, '已擁有')
                : c.infinite ? null : h('button', { class: 'btn small primary', onclick: () => buy(c, () => { if (c.permanent) d.owned.push(c.id); else d.cook[c.id] = (d.cook[c.id] || 0) + c.pack; }) }, '購買'))));
        });
        body.append(grid);
        break;
      }
      case 'tool': {
        d.buffs ||= {};
        body.append(h('p', { class: 'muted', style: { fontSize: '13px', margin: '0 0 10px' } }, '消耗道具買了立刻生效，效果持續指定的拋竿次數（可以疊加）；永久道具買一次終身有效。'));
        const grid = h('div', { class: 'shop-grid' });
        TOOLS.forEach((t) => {
          const owned = t.permanent && d.owned.includes(t.id);
          const left = d.buffs[t.id] || 0;
          grid.append(h('div', { class: 'shop-item' + (owned || left ? ' equipped' : '') },
            icon(t.id), h('h4', {}, t.name),
            h('div', { class: 'specs' }, h('span', {}, t.permanent ? '永久' : `${t.casts} 次拋竿`), left ? h('span', { class: 'perk' }, `生效中・剩 ${left} 次`) : null),
            h('div', { class: 'desc' }, t.desc),
            h('div', { class: 'row' }, h('span', { class: 'coin' }, `🪙 ${fmt(t.price)}`),
              owned ? h('span', { class: 'badge', style: { background: '#6fe39a', color: '#111' } }, '已擁有')
                : h('button', { class: 'btn small primary', onclick: () => buy(t, () => { if (t.permanent) d.owned.push(t.id); else d.buffs[t.id] = (d.buffs[t.id] || 0) + t.casts; game.toast(t.permanent ? `獲得「${t.name}」` : `「${t.name}」生效！持續 ${d.buffs[t.id]} 次拋竿`, 'ok'); }) }, t.permanent ? '購買' : left ? '加購' : '購買並使用'))));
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
