// 體驗帳號（網址 ?test=all）：全部內容開放，另外有「🧪 體驗」小面板，可以直接叫出平常很難碰到的內容。
// 使用獨立存檔，不影響一般進度；一般玩家不會載入這個檔案。
import { h, panel, root, confirmBox } from './dom.js';
import { Save } from '../core/SaveManager.js';
import { FISH, fishOfMap, rollSize, salePrice, RARITY } from '../data/fishDatabase.js';
import { TOOLS, OUTFITS, HOME_ITEMS } from '../data/shopItems.js';
import { PLAYABLE_MAPS } from '../world/MapRegistry.js';
import { TREASURES } from '../data/story.js';
import { VARIANT_KEYS, VARIANTS } from '../gameplay/Seasons.js';
import { ACHIEVEMENTS, achProgress, Progress, xpNeed } from '../gameplay/Progress.js';
import { Npcs, npcState, npcSteps } from '../gameplay/Npcs.js';
import { EVENTS } from '../gameplay/Events.js';
import { Traps } from '../gameplay/Traps.js';

const HOUR = 3600e3;

// 每次進入都補齊消耗品；第一次進入才放漁獲、圖鑑、水族箱（之後保留玩家自己的進度）
export function seedAll(d) {
  const own = (id) => { if (!d.owned.includes(id)) d.owned.push(id); };
  TOOLS.filter((t) => t.permanent).forEach((t) => own(t.id));
  OUTFITS.forEach((o) => { if (!d.wardrobe.includes(o.id)) d.wardrobe.push(o.id); });
  d.home.level = 3;
  for (const it of HOME_ITEMS) {
    if (it.kind === 'food') d.home.food[it.id] = Math.max(d.home.food[it.id] || 0, 50);
    if (it.kind === 'decor' && !d.home.decor.includes(it.id)) { d.home.decor.push(it.id); d.home.decorOn = [...(d.home.decorOn || []), it.id]; }
  }
  if (!d.allSeeded) {
    d.allSeeded = true;
    const now = Date.now();
    const caught = (f, v) => { const s = rollSize(f, 0.2); return { id: f.id, len: s.len, weight: s.weight, size: s.sizeClass, price: Math.round(salePrice(f, s) * (v ? VARIANTS[v].mult : 1)), date: now, map: f.map, v: v || undefined }; };
    d.playerName = '體驗員'; d.level = 20; d.xp = 0; d.letters = 6;
    d.gear = { rod: 'rod_carbon', reel: 'reel_smooth', line: 'line_fluoro', bobber: 'bob_sonar', bait: 'bait_worm' };
    Object.assign(d.stats, { catches: 120, casts: 200, perfectCasts: 12, crowns: 3 });
    // 圖鑑：01 留空（可以體驗首次釣獲與集滿獎勵），其他地圖全部收錄
    FISH.filter((f) => f.map !== '01').forEach((f, i) => {
      const s = rollSize(f);
      d.dex[f.id] = { count: 1 + (i % 7), maxLen: s.len, maxWeight: s.weight, firstDate: now, firstMap: f.map, ...(i % 6 ? {} : { vars: { [VARIANT_KEYS[(i / 6) % VARIANT_KEYS.length]]: 1 } }) };
    });
    PLAYABLE_MAPS.filter((m) => m.id !== '01').forEach((m) => { d.milestones.push(`map:${m.id}`); d.titles.push(`${m.name}・釣聖`); });
    const show = FISH.filter((f) => !f.protected && !f.special && f.look);
    const at = (i) => show[Math.floor((i + 0.5) * show.length / 24)];
    for (let i = 0; i < 16; i++) d.cooler.push(caught(at(i), i % 4 === 3 ? VARIANT_KEYS[(i >> 2) % VARIANT_KEYS.length] : null));
    const small = show.filter((f) => f.len[1] < 60);
    for (let i = 0; i < 8; i++) d.aquarium.push(caught(small[Math.floor((i + 0.5) * small.length / 8)]));
    d.prints = [1, 6, 11, 16].map((i) => { const c = caught(at(i)); return { id: c.id, len: c.len, weight: c.weight, date: now, map: c.map }; });
    d.items = Object.fromEntries(TREASURES.map((t) => [t.id, 1]));
    d.traps = [{ map: '01', placed: now - 3 * HOUR }, { map: '03', placed: now - HOUR }];
    // 已經達成的成就直接標記，不要一進來跳一長串提示
    d.ach ||= {};
    ACHIEVEMENTS.forEach((a) => { if (achProgress(a, d).done) { d.ach[a[0]] = now; if (a[5] && !d.titles.includes(a[5])) d.titles.push(a[5]); } });
  }
  Save.save();
}

export function mountTestPanel(game) {
  root().append(h('button', { class: 'btn test-fab', onclick: () => openTest(game) }, '🧪 體驗'));
}

function openTest(game) {
  if (document.querySelector('#ui > .panel-wrap, #ui > .cook-game, #ui > .home, #ui > .wmap') || game.mode === 'catch' || game.mode === 'photo') return;
  game.input.unlockPointer?.();
  const d = Save.data, map = game.world.map, play = game.mode === 'play';
  const { wrap, body } = panel({ title: '🧪 體驗面板', onClose: () => wrap.remove() });
  const run = (fn) => () => { wrap.remove(); fn(); };
  const b = (label, fn) => h('button', { class: 'btn small', onclick: run(fn) }, label);
  const sec = (title, note, ...btns) => body.append(h('div', { class: 'tp-sec' }, h('b', {}, title), note ? h('small', { class: 'muted' }, note) : null, h('div', { class: 'tp-row' }, ...btns)));
  const force = (f, msg) => { game.fishing.force = f; game.toast(`🧪 ${msg}`, 'info'); };
  const pool = play ? fishOfMap(map.id).filter((f) => f.zone !== 'flat') : [];
  const best = (r) => pool.find((f) => f.rarity === r);

  if (play) {
    const small = pool.filter((f) => f.rarity <= 1 && !f.protected).sort((x, y) => x.len[1] - y.len[1])[0];
    sec('下一條魚', '先按一個，再拋竿（已經在等魚也可以）。釣起來之後就恢復正常。',
      ...[2, 3, 4].filter(best).map((r) => b(`${RARITY[r].name}・${best(r).name}`, () => force({ fish: best(r) }, `下一條會是「${best(r).name}」`))),
      small && !map.water.castSnap ? b('🦈 大魚搶餌', () => force({ fish: small, steal: true }, '下一條是小魚，搏魚 2 秒後大魚會來搶')) : null,
      ...VARIANT_KEYS.map((k) => b(`${VARIANTS[k].icon} ${VARIANTS[k].name}變種`, () => force({ variant: k }, `下一條會是${VARIANTS[k].name}變種`))),
      b('📜 漂流瓶', () => force({ item: 'item_bottle' }, '下一個會撈到漂流瓶')),
      b('📦 其他寶物', () => force({ item: true }, '下一個會撈到寶物')));
    sec('限時事件', '會自動切到適合的時間。', ...Object.entries(EVENTS).map(([id, e]) => b(`${e.icon} ${e.name}`, () => {
      const t = game.world.time;
      if (e.night && t > 6 && t < 19) game.world.setTime(22);
      if (e.day && (t < 8 || t > 16)) { game.world.setTime(12); game.world.setWeather(map.weathers.includes('clear') ? 'clear' : map.weathers[0]); }
      game.events.start(id); game.hud.update();
    })));
    const st = npcState(map.id);
    sec('釣友委託', null, st.done ? h('span', { class: 'muted' }, '這位釣友的委託都完成了') : b(st.active ? '直接達成目前的委託' : '接下並達成委託', () => {
      Npcs.accept(map.id); st.have = npcSteps(map.id)[st.step].need; Save.save(); Npcs.talk(game, map.id);
    }));
  }
  sec('等級與蝦籠', `目前 Lv.${d.level}`,
    b('⬆️ 升一級', () => Progress.xp(game, xpNeed(d.level) - (d.xp || 0), '體驗')),
    b('🦐 蝦籠全部裝滿', () => { Traps.list().forEach((t) => { t.placed = Date.now() - 3 * HOUR; }); Save.save(); game.openJournal('trap'); }));
  sec('快速前往', null, ...PLAYABLE_MAPS.map((m) => b(`${m.id} ${m.name}`, () => game.startMap(m.id))));
  sec('重來', '只清除體驗帳號，不影響你平常的進度。', b('重置體驗帳號', () => confirmBox('把體驗帳號恢復成剛開始的樣子？', () => { Save.reset(); location.reload(); }, '重置')));
  root().append(wrap);
}
