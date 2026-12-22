// 釣手等級＋成就
// 經驗值來源：釣魚（稀有度、皇冠、首次、變種、當季）、烤魚、完成委託、釣友委託、大賽、蝦籠收成。
// 升級給金幣，部分等級另外給調味料、魚餌、稱號，並解鎖捕蝦籠格數。
import { Save } from '../core/SaveManager.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { FISH, RARITY } from '../data/fishDatabase.js';
import { VARIANT_KEYS } from './Seasons.js';

export const MAX_LEVEL = 50;
export const xpNeed = (lv) => 80 + lv * 40;   // 從 lv 升到 lv+1 需要的經驗
export const LEVEL_REWARDS = {
  2: { cook: ['cook_lemon', 3], text: '檸檬 ×3' },
  3: { title: '上手釣手' },
  4: { cook: ['cook_soy', 3], text: '醬油 ×3' },
  5: { text: '解鎖捕蝦籠（1 個）', title: '溪畔新秀' },
  6: { bait: ['bait_mealworm', 10], text: '麵包蟲 ×10' },
  8: { cook: ['cook_herb', 3], text: '迷迭香 ×3' },
  10: { text: '捕蝦籠 +1（共 2 個）', title: '溪畔老手', bait: ['bait_cricket', 5] },
  12: { bait: ['bait_firefly', 3], text: '螢火蟲燈餌 ×3' },
  15: { title: '水境獵人', cook: ['cook_bbq', 3], text: '秘製燒烤醬 ×3' },
  18: { bait: ['bait_king', 1], text: '魚王秘製餌 ×1' },
  20: { text: '捕蝦籠 +1（共 3 個）', title: '傳奇釣手', bait: ['bait_king', 1] },
  25: { title: '浪尖之上', bait: ['bait_king', 2], text: '魚王秘製餌 ×2' },
  30: { title: '無盡垂釣者', bait: ['bait_king', 2], text: '魚王秘製餌 ×2' },
  40: { title: '水境宗師', bait: ['bait_king', 3], text: '魚王秘製餌 ×3' },
  50: { title: '光影釣神', bait: ['bait_king', 5], text: '魚王秘製餌 ×5' },
};
export const trapSlots = (lv = Save.data.level || 1) => (lv >= 20 ? 3 : lv >= 10 ? 2 : lv >= 5 ? 1 : 0);
export const levelCoins = (lv) => 60 * lv;

// 一條魚給多少經驗
export function catchXp(fish, size, { first, variant, seasonal } = {}) {
  if (fish.item) return 5;
  return Math.round(8 + fish.rarity * fish.rarity * 12 + (size?.sizeClass === 'CROWN' ? 25 : 0) + (first ? 30 : 0) + (variant ? 40 : 0) + (seasonal ? 10 : 0));
}

// ---------- 成就 ----------
const dexCount = (d, pred) => FISH.filter((f) => d.dex[f.id] && pred(f)).length;
const varCount = (d) => Object.values(d.dex).reduce((a, r) => a + Object.values(r.vars || {}).reduce((x, y) => x + y, 0), 0);
const varKinds = (d) => VARIANT_KEYS.filter((k) => Object.values(d.dex).some((r) => r.vars?.[k])).length;
const st = (d, k) => d.stats[k] || 0;
const len = (x) => (Array.isArray(x) ? x.length : Object.keys(x || {}).length);
// [id, 名稱, 說明, (d)=>[目前, 目標], 金幣, 稱號?]
export const ACHIEVEMENTS = [
  ['c1', '第一條魚', '釣到第一條魚', (d) => [st(d, 'catches'), 1], 100],
  ['c50', '小有收穫', '累積釣到 50 條魚', (d) => [st(d, 'catches'), 50], 500],
  ['c200', '漁獲滿艙', '累積釣到 200 條魚', (d) => [st(d, 'catches'), 200], 1500],
  ['c1000', '千魚釣手', '累積釣到 1000 條魚', (d) => [st(d, 'catches'), 1000], 8000, '千魚釣手'],
  ['crown1', '皇冠巨物', '釣到第一條 👑 皇冠巨物', (d) => [st(d, 'crowns'), 1], 300],
  ['crown10', '巨物收藏家', '釣到 10 條皇冠巨物', (d) => [st(d, 'crowns'), 10], 2000],
  ['crown50', '巨物之王', '釣到 50 條皇冠巨物', (d) => [st(d, 'crowns'), 50], 8000, '巨物之王'],
  ['rec10', '紀錄刷新者', '打破自己的紀錄 10 次', (d) => [st(d, 'records'), 10], 800],
  ['pc10', '神準拋竿', '完成 10 次 Perfect Cast', (d) => [st(d, 'perfectCasts'), 10], 300],
  ['pc100', '百發百中', '完成 100 次 Perfect Cast', (d) => [st(d, 'perfectCasts'), 100], 2500, '神射釣手'],
  ['sp10', '初識水境', '圖鑑收集 10 種魚', (d) => [len(d.dex), 10], 500],
  ['sp30', '博物學家', '圖鑑收集 30 種魚', (d) => [len(d.dex), 30], 2000],
  ['sp60', '水境百科', '圖鑑收集 60 種魚', (d) => [len(d.dex), 60], 6000, '水境百科'],
  ['leg1', '魚王現身', '釣到第一條傳說魚王', (d) => [dexCount(d, (f) => f.rarity === 4), 1], 3000],
  ['leg5', '魚王獵人', '收集 5 種傳說魚王', (d) => [dexCount(d, (f) => f.rarity === 4), 5], 12000, '魚王獵人'],
  ['epic5', '史詩之旅', '收集 5 種史詩魚', (d) => [dexCount(d, (f) => f.rarity === 3), 5], 3000],
  ['var1', '與眾不同', '釣到第一條變種魚', (d) => [varCount(d), 1], 500],
  ['var4', '四色齊全', '金色、白化、墨黑、碧藍變種都釣過', (d) => [varKinds(d), 4], 5000, '色彩獵人'],
  ['var20', '變種收藏家', '累積釣到 20 條變種魚', (d) => [varCount(d), 20], 6000],
  ['sea1', '當季鮮味', '釣到一條當季魚', (d) => [st(d, 'seasonal'), 1], 200],
  ['sea4', '四季釣遊', '在春夏秋冬四季都釣過當季魚', (d) => [len(d.seasonsFished || []), 4], 6000, '四季釣人'],
  ['cook1', '第一道料理', '烤好第一條魚', (d) => [st(d, 'dishes'), 1], 150],
  ['cook30', '營火大廚', '烤 30 條魚', (d) => [st(d, 'dishes'), 30], 2500, '營火大廚'],
  ['cookP10', '金黃完美', '烤出 10 次完美金黃烤魚', (d) => [st(d, 'perfectDishes'), 10], 2000],
  ['trap10', '蝦籠達人', '捕蝦籠收成 10 次', (d) => [st(d, 'trapHarvests'), 10], 1500],
  ['tour1', '初次參賽', '在每週大賽登上排行榜', (d) => [st(d, 'tourneyEntries'), 1], 300],
  ['tourW', '大賽冠軍', '拿下一次每週大賽冠軍', (d) => [st(d, 'tourneyWins'), 1], 3000, '大賽冠軍'],
  ['tourW5', '常勝釣手', '拿下 5 次每週大賽冠軍', (d) => [st(d, 'tourneyWins'), 5], 10000, '常勝釣手'],
  ['ev3', '天象觀察家', '遇過 3 種不同的自然事件', (d) => [len(d.eventsSeen || []), 3], 1200],
  ['ev4', '風雲際會', '4 種自然事件全部遇過', (d) => [len(d.eventsSeen || []), 4], 3000, '天象觀察家'],
  ['npc1', '新朋友', '完成一位釣友的全部委託', (d) => [npcDone(d), 1], 800],
  ['npc5', '人脈廣闊', '完成 5 位釣友的全部委託', (d) => [npcDone(d), 5], 4000],
  ['npc15', '水境之友', '完成 15 位釣友的全部委託', (d) => [npcDone(d), 15], 15000, '水境之友'],
  ['letter', '瓶中信', '收集全部 12 封瓶中信', (d) => [d.letters || 0, 12], 2000],
  ['item8', '尋寶人', '寶物圖鑑收集 8 種', (d) => [len(d.items), 8], 1200],
  ['print1', '第一張魚拓', '做出第一張魚拓', (d) => [len(d.prints || []), 1], 300],
  ['print10', '魚拓牆', '收藏 10 張魚拓', (d) => [len(d.prints || []), 10], 2500],
  ['night100', '夜貓子', '在深夜釣到 100 條魚', (d) => [st(d, 'nightCatches'), 100], 2000],
  ['storm10', '風雨無阻', '在暴風雨中釣到 10 條魚', (d) => [st(d, 'stormCatches'), 10], 1500],
  ['rich', '富甲一方', '累積賺到 100,000 金幣', (d) => [st(d, 'coinsEarned'), 100000], 5000, '富甲一方'],
];
function npcDone(d) { return Object.values(d.npc || {}).filter((n) => n.done).length; }
export const achProgress = (a, d = Save.data) => { const [cur, need] = a[3](d); return { cur: Math.min(cur, need), need, done: cur >= need }; };

export const Progress = {
  level() { return Save.data.level || 1; },
  // 加經驗；回傳升了幾級
  xp(game, n, why = '') {
    const d = Save.data;
    d.level ||= 1; d.xp ||= 0;
    if (d.level >= MAX_LEVEL || n <= 0) return 0;
    d.xp += n;
    let ups = 0;
    while (d.level < MAX_LEVEL && d.xp >= xpNeed(d.level)) { d.xp -= xpNeed(d.level); d.level++; ups++; this._levelUp(game, d.level); }
    Save.save();
    game?.hud?.xp?.(n, why);
    return ups;
  },
  _levelUp(game, lv) {
    const d = Save.data;
    const r = LEVEL_REWARDS[lv] || {};
    const coins = levelCoins(lv);
    Save.addCoins(coins);
    if (r.cook) { d.cook ||= {}; d.cook[r.cook[0]] = (d.cook[r.cook[0]] || 0) + r.cook[1]; }
    if (r.bait) { d.baits[r.bait[0]] = (d.baits[r.bait[0]] || 0) + r.bait[1]; if (!d.owned.includes(r.bait[0])) d.owned.push(r.bait[0]); }
    if (r.title && !d.titles.includes(r.title)) d.titles.push(r.title);
    const extra = [r.text, r.title ? `稱號「${r.title}」` : null].filter(Boolean).join('、');
    setTimeout(() => { AudioEngine.fanfare?.(2); game?.toast?.(`⬆️ 升到 Lv.${lv}！🪙 +${coins}${extra ? `・${extra}` : ''}`, 'gold'); }, 400);
  },
  // 檢查成就（每次重要動作後呼叫）；新完成的給獎勵並提示
  check(game) {
    const d = Save.data;
    d.ach ||= {};
    const fresh = [];
    for (const a of ACHIEVEMENTS) {
      if (d.ach[a[0]]) continue;
      if (achProgress(a, d).done) { d.ach[a[0]] = Date.now(); fresh.push(a); }
    }
    fresh.forEach((a, i) => {
      Save.addCoins(a[4]);
      if (a[5] && !d.titles.includes(a[5])) d.titles.push(a[5]);
      setTimeout(() => game?.toast?.(`🏅 成就達成「${a[1]}」🪙 +${a[4]}${a[5] ? `・稱號「${a[5]}」` : ''}`, 'gold'), 1200 + i * 1600);
    });
    if (fresh.length) Save.save();
    return fresh;
  },
};
