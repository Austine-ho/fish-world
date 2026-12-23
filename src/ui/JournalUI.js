// 釣手手冊：等級、成就、釣友委託、每週大賽、當季魚、捕蝦籠、瓶中信、寶物圖鑑
import { h, panel, root, fmt, fmtLen, confirmBox } from './dom.js';
import { Save } from '../core/SaveManager.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { FISH_BY_ID, RARITY } from '../data/fishDatabase.js';
import { MAP_BY_ID, PLAYABLE_MAPS } from '../world/MapRegistry.js';
import { NPCS, LETTERS, TREASURES } from '../data/story.js';
import { Progress, ACHIEVEMENTS, achProgress, xpNeed, LEVEL_REWARDS, levelCoins, MAX_LEVEL, trapSlots } from '../gameplay/Progress.js';
import { Npcs, npcState, stepGoal, npcSteps } from '../gameplay/Npcs.js';
import { Tourney, standings, weekProgress, daysLeft, PRIZES } from '../gameplay/Tourney.js';
import { Traps, TRAP_MAX, TRAP_EVERY } from '../gameplay/Traps.js';
import { season, SEASONS, SEASON_ICON, seasonFish, VARIANTS, VARIANT_KEYS } from '../gameplay/Seasons.js';
import { skinIcon, loadSkins } from '../world/FishSkins.js';

const TABS = [['lv', '等級'], ['ach', '成就'], ['npc', '釣友'], ['tour', '每週大賽'], ['season', '當季魚'], ['trap', '捕蝦籠'], ['letter', '瓶中信'], ['item', '寶物']];

export async function openJournal(game, tab = 'lv') {
  await loadSkins([]);
  const d = Save.data;
  let cur = tab, trapSel = null;
  const { wrap, body } = panel({ title: '釣手手冊', onClose: () => { clearInterval(tick); wrap.remove(); game.lobby?.refreshProfile?.(); }, tabs: TABS, activeTab: tab, onTab: (k) => { cur = k; draw(); }, wide: true });
  const tick = setInterval(() => { if (!wrap.isConnected) clearInterval(tick); else if (cur === 'trap') draw(); }, 15000);
  const fishImg = (id, v, unk) => { const src = skinIcon(id); return src ? h('img', { class: 'jr-fish', src, alt: '', style: unk ? { filter: 'brightness(0) opacity(.6)' } : v ? { filter: VARIANTS[v].filter } : {} }) : h('span', { class: 'jr-fish' }, '🐟'); };

  const draw = () => {
    body.innerHTML = '';
    ({ lv: drawLevel, ach: drawAch, npc: drawNpc, tour: drawTour, season: drawSeason, trap: drawTrap, letter: drawLetter, item: drawItem })[cur]();
  };

  function drawLevel() {
    const lv = d.level || 1, xp = d.xp || 0, need = xpNeed(lv);
    body.append(h('div', { class: 'jr-level' },
      h('div', { class: 'jr-lv' }, h('small', {}, '釣手等級'), h('b', {}, `Lv.${lv}`)),
      h('div', { class: 'grow' }, h('div', { class: 'jr-bar' }, h('i', { style: { width: `${lv >= MAX_LEVEL ? 100 : Math.round(xp / need * 100)}%` } })),
        h('div', { class: 'muted', style: { fontSize: '12px', marginTop: '4px' } }, lv >= MAX_LEVEL ? '已達最高等級' : `經驗 ${xp} / ${need}・釣魚、烤魚、完成委託都能得到經驗`))));
    body.append(h('h3', { class: 'jr-h' }, '升級獎勵'));
    const grid = h('div', { class: 'jr-rewards' });
    for (let L = 2; L <= MAX_LEVEL; L++) {
      const r = LEVEL_REWARDS[L];
      if (!r && L % 5 && L > lv + 3) continue;
      grid.append(h('div', { class: 'jr-reward' + (L <= lv ? ' ok' : '') }, h('b', {}, `Lv.${L}`),
        h('span', {}, [`🪙 ${fmt(levelCoins(L))}`, r?.text, r?.title ? `稱號「${r.title}」` : null].filter(Boolean).join('・'))));
    }
    body.append(grid);
  }

  function drawAch() {
    d.ach ||= {};
    const done = ACHIEVEMENTS.filter((a) => d.ach[a[0]]).length;
    body.append(h('div', { class: 'muted', style: { marginBottom: '8px' } }, `已達成 ${done} / ${ACHIEVEMENTS.length}`));
    const list = h('div', { class: 'jr-achs' });
    const sorted = [...ACHIEVEMENTS].sort((a, b) => (!!d.ach[a[0]] - !!d.ach[b[0]]) || (achProgress(b).cur / achProgress(b).need - achProgress(a).cur / achProgress(a).need));
    for (const a of sorted) {
      const p = achProgress(a), ok = !!d.ach[a[0]];
      list.append(h('div', { class: 'jr-ach' + (ok ? ' ok' : '') },
        h('span', { class: 'jr-medal' }, ok ? '🏅' : '🔒'),
        h('div', { class: 'grow' }, h('b', {}, a[1]), h('small', {}, a[2]),
          ok ? null : h('div', { class: 'jr-bar thin' }, h('i', { style: { width: `${Math.round(p.cur / p.need * 100)}%` } }))),
        h('span', { class: 'jr-ach-r' }, ok ? '已達成' : `${fmt(p.cur)}/${fmt(p.need)}`, h('small', {}, `🪙 ${fmt(a[4])}${a[5] ? '・稱號' : ''}`))));
    }
    body.append(list);
  }

  function drawNpc() {
    body.append(h('p', { class: 'muted', style: { margin: '0 0 8px', fontSize: '13px' } }, '每張水境都有一位釣友，頭上有「！」就是有委託。在地圖上走過去說話，或在這裡接委託、回報。'));
    const list = h('div', { class: 'jr-npcs' });
    for (const m of PLAYABLE_MAPS) {
      const n = NPCS[m.id]; if (!n) continue;
      const unlocked = d.maps.includes(m.id);
      const st = npcState(m.id), s = Npcs.status(m.id);
      const goal = st.done ? '全部委託完成' : `${st.step + 1}/3：${stepGoal(m.id, st.step)}${st.active ? `（${Math.min(st.have, npcSteps(m.id)[st.step].need)}/${npcSteps(m.id)[st.step].need}）` : '（還沒接）'}`;
      list.append(h('div', { class: 'jr-npc' + (st.done ? ' ok' : '') + (unlocked ? '' : ' lock') },
        h('span', { class: 'jr-npc-ic' }, unlocked ? n.emoji : '🔒'),
        h('div', { class: 'grow' }, h('b', {}, unlocked ? `${n.name}` : '？？？', h('small', { class: 'muted' }, `　${m.id} ${m.name}`)), h('small', {}, unlocked ? (st.done ? `🏅 稱號「${n.title}」` : goal) : '解鎖這張水境後出現')),
        unlocked && !st.done ? h('button', { class: 'btn small' + (s === 'ready' || s === 'new' ? ' primary' : ''), onclick: () => Npcs.talk(game, m.id, draw) }, s === 'ready' ? '回報' : s === 'new' ? '接委託' : '查看') : null));
    }
    body.append(list);
  }

  function drawTour() {
    const t = Tourney.current();
    const f = FISH_BY_ID[t.fish], m = MAP_BY_ID[t.map];
    const list = standings(t, t.best, weekProgress());
    body.append(h('div', { class: 'jr-tour-head' }, fishImg(f.id),
      h('div', { class: 'grow' }, h('small', { class: 'muted' }, `本週題目・剩 ${daysLeft()} 天`), h('h2', { style: { margin: '2px 0' } }, `${f.name}　最長體長`), h('div', { class: 'muted', style: { fontSize: '13px' } }, `比賽地點：${m.id} ${m.name}・只算在這張地圖釣到的`)),
      h('div', { class: 'jr-tour-me' }, h('small', {}, '我的最佳'), h('b', {}, t.best > 0 ? fmtLen(t.best) : '—'))));
    const tb = h('div', { class: 'jr-rank' });
    list.forEach((x, i) => tb.append(h('div', { class: 'jr-rank-row' + (x.me ? ' me' : '') }, h('b', {}, i < 3 ? ['🥇', '🥈', '🥉'][i] : `${i + 1}`), h('span', { class: 'grow' }, x.name), h('span', {}, fmtLen(x.len)), h('small', { class: 'muted' }, `🪙 ${fmt(PRIZES[i] || 100)}`))));
    if (!(t.best > 0)) tb.append(h('div', { class: 'muted', style: { fontSize: '12px', padding: '6px' } }, '你還沒有成績：去比賽地點釣到這種魚就會上榜。'));
    body.append(tb, h('p', { class: 'muted', style: { fontSize: '12px' } }, '對手的成績會隨著這週慢慢變好。下週一結算名次，下次打開遊戲時發獎金。'));
    const r = d.tourneyResult;
    if (r) body.append(h('p', { style: { fontSize: '13px' } }, `上次大賽：${FISH_BY_ID[r.fish]?.name} ${fmtLen(r.len)}・第 ${r.rank} 名・🪙 ${fmt(r.prize)}`));
  }

  function drawSeason() {
    const s = season();
    body.append(h('div', { class: 'jr-season' }, h('span', { style: { fontSize: '34px' } }, SEASON_ICON[s]),
      h('div', {}, h('b', {}, `現在是${SEASONS[s]}季`), h('div', { class: 'muted', style: { fontSize: '13px' } }, '每張水境每一季都有一種當季魚：出現機率提高、體型偏大、收購價 +30%。季節依照現實月份變化。'))));
    const grid = h('div', { class: 'jr-npcs' });
    for (const m of PLAYABLE_MAPS) {
      const f = seasonFish(m.id, s); if (!f) continue;
      const unlocked = d.maps.includes(m.id), got = d.dex[f.id];
      grid.append(h('div', { class: 'jr-npc' + (unlocked ? '' : ' lock') }, unlocked ? fishImg(f.id, null, !got) : h('span', { class: 'jr-npc-ic' }, '🔒'),
        h('div', { class: 'grow' }, h('b', {}, unlocked ? (got ? f.name : `？？？（${RARITY[f.rarity].name}）`) : '？？？', h('small', { class: 'muted' }, `　${m.id} ${m.name}`)))));
    }
    body.append(grid);
    // 變種魚收集
    body.append(h('h3', { class: 'jr-h' }, '變種魚'), h('p', { class: 'muted', style: { fontSize: '13px', margin: '0 0 6px' } }, '每條魚上鉤時都有小機率是變種：售價加倍，圖鑑另外記錄。流星雨期間變種機率 ×2。'));
    const vg = h('div', { class: 'jr-vars' });
    for (const k of VARIANT_KEYS) {
      const v = VARIANTS[k];
      const n = Object.values(d.dex).reduce((a, r) => a + (r.vars?.[k] || 0), 0);
      vg.append(h('div', { class: 'jr-var' + (n ? ' ok' : '') }, h('span', { style: { color: v.color, fontSize: '22px' } }, v.icon), h('b', {}, v.name), h('small', {}, `售價 ×${v.mult}・已釣 ${n}`)));
    }
    body.append(vg);
  }

  function drawTrap() {
    const slots = trapSlots(), list = Traps.list();
    if (!slots) { body.append(h('p', {}, '🔒 捕蝦籠在釣手等級 Lv.5 解鎖。'), h('p', { class: 'muted' }, `目前 Lv.${d.level || 1}，多釣魚、烤魚、完成委託就能升級。`)); return; }
    body.append(h('p', { class: 'muted', style: { margin: '0 0 8px', fontSize: '13px' } }, `把蝦籠放在一張水境，現實時間每 ${TRAP_EVERY / 60000} 分鐘會進帳一條（最多 ${TRAP_MAX} 條），隨時回來收成。可用 ${slots} 個（Lv.10、Lv.20 各多一個）。`));
    for (const t of list) {
      const n = Traps.ready(t), m = MAP_BY_ID[t.map];
      const mins = Math.ceil(Traps.nextIn(t) / 60000);
      body.append(h('div', { class: 'jr-trap' }, h('span', { class: 'jr-npc-ic' }, '🦐'),
        h('div', { class: 'grow' }, h('b', {}, `${m.id} ${m.name}`), h('div', { class: 'jr-bar thin' }, h('i', { style: { width: `${n / TRAP_MAX * 100}%` } })), h('small', { class: 'muted' }, n >= TRAP_MAX ? '滿了！快來收成' : `${n}/${TRAP_MAX} 條・下一條約 ${mins} 分鐘`)),
        h('button', { class: 'btn small primary', disabled: !n, onclick: () => {
          const got = Traps.harvest(game, t); AudioEngine.coin();
          game.toast(`🦐 收成 ${got.length} 樣：${got.map((x) => x.name + (x.len ? ` ${fmtLen(x.len)}` : '')).join('、')}（魚已放進漁獲箱）`, 'ok'); draw();
        } }, '收成'),
        h('button', { class: 'btn small', onclick: () => { const go = () => { Traps.remove(t); draw(); }; if (Traps.ready(t)) confirmBox('籠子裡還有東西，直接收回就拿不到了。確定嗎？', go, '收回'); else go(); } }, '收回')));
    }
    if (list.length < slots) {
      const avail = PLAYABLE_MAPS.filter((m) => d.maps.includes(m.id) && !list.some((t) => t.map === m.id));
      const sel = h('select', { class: 'jr-select' }, ...avail.map((m) => h('option', { value: m.id }, `${m.id} ${m.name}`)));
      if (avail.some((m) => m.id === trapSel)) sel.value = trapSel;   // 定時重畫時保留選到一半的地圖
      sel.addEventListener('change', () => { trapSel = sel.value; });
      body.append(h('div', { class: 'jr-trap new' }, h('span', { class: 'jr-npc-ic' }, '➕'), h('div', { class: 'grow' }, h('b', {}, '放一個新的蝦籠'), sel),
        h('button', { class: 'btn small primary', disabled: !avail.length, onclick: () => { if (Traps.place(sel.value)) { AudioEngine.splash?.(0.3); game.toast(`🦐 蝦籠放在「${MAP_BY_ID[sel.value].name}」了`, 'ok'); draw(); } } }, '放下')));
    }
  }

  function drawLetter() {
    const n = d.letters || 0;
    body.append(h('p', { class: 'muted', style: { margin: '0 0 8px', fontSize: '13px' } }, `釣到「漂流瓶」時，有機會撈到燈塔學徒寫給爸爸的信。已收集 ${n} / ${LETTERS.length} 封，全部收齊有獎勵。`));
    LETTERS.forEach((txt, i) => body.append(h('div', { class: 'jr-letter' + (i < n ? '' : ' lock') }, h('b', {}, `第 ${i + 1} 封`), h('p', {}, i < n ? txt : '（還沒撈到這封信）'))));
  }

  function drawItem() {
    d.items ||= {};
    const got = TREASURES.filter((t) => d.items[t.id]).length;
    body.append(h('p', { class: 'muted', style: { margin: '0 0 8px', fontSize: '13px' } }, `寶物圖鑑 ${got} / ${TREASURES.length}・有些寶物只在特定水境撈得到。`));
    const grid = h('div', { class: 'jr-items' });
    for (const t of TREASURES) {
      const c = d.items[t.id] || 0;
      const where = t.maps ? t.maps.map((id) => MAP_BY_ID[id]?.name).join('、') : '各水境';
      grid.append(h('div', { class: 'jr-item' + (c ? '' : ' lock') }, h('span', { class: 'jr-item-ic' }, c ? t.icon : '❔'),
        h('b', {}, c ? t.name : '？？？'), h('small', {}, c ? t.desc : `出沒：${where}`), c ? h('small', { class: 'muted' }, `已撈到 ${c} 次・🪙 ${t.coins}`) : null));
    }
    body.append(grid);
  }

  draw();
  root().append(wrap);
  Progress.check(game);
}
