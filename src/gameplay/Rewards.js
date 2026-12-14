// 地圖小互動的獎勵：
// - 第一次發現某個小互動：+50 金幣（每個只給一次）；全部發現：+1000 金幣與稱號「好奇的旅人」
// - 每日一次的小加持（喝茶、添柴、放燈、吹笛…）：持續 3 次拋竿，不會疊加
// - 沙灘撿貝殼：每個 +5，撿齊一張圖 +500 與稱號「海灘拾貝人」
import { Save } from '../core/SaveManager.js';
import { AudioEngine } from '../core/AudioEngine.js';

export const FIND_COINS = 50, ALL_FOUND_COINS = 1000, BUFF_CASTS = 3;
// 全部可發現的小互動（地圖:代號）
export const FUNS = [
  '01:campfire', '02:campfire', '04:headlamp', '05:vending', '06:campfire', '06:tea', '06:well', '06:camelride', '06:camelpat',
  '07:horn', '08:waterlantern', '09:radio', '10:campfire', '11:campfire', '11:reindeer', '12:door', '12:lamp',
  '12:fan', '12:chest', '13:flute', '14:chair', '15:skylantern',
];
export const TREATS = {
  treat_tea: '薄荷茶提神（咬鉤更快）', treat_fire: '營火暖身（收線更有力）', treat_wish: '許願加持（稀有魚機率↑）',
  treat_flute: '笛聲引魚（咬鉤更快）', treat_drink: '冰飲提神（收線更有力）',
};
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const refresh = (game) => { try { game.hud?.update?.(); } catch (e) {} };

export const Reward = {
  // 第一次使用某個互動
  found(game, key) {
    const d = Save.data; d.found ||= [];
    if (!key || d.found.includes(key)) return false;
    d.found.push(key); Save.addCoins(FIND_COINS); AudioEngine.coin(); refresh(game);
    setTimeout(() => game.toast?.(`發現小趣味！+${FIND_COINS} 金幣（${d.found.filter((k) => FUNS.includes(k)).length} / ${FUNS.length}）`, 'gold'), 1200);
    if (FUNS.every((k) => d.found.includes(k)) && !d.titles.includes('好奇的旅人')) {
      d.titles.push('好奇的旅人'); Save.addCoins(ALL_FOUND_COINS); refresh(game);
      setTimeout(() => game.toast?.(`所有小趣味都找到了！+${ALL_FOUND_COINS} 金幣，獲得稱號「好奇的旅人」`, 'gold'), 3000);
    }
    return true;
  },
  // 每天一次；回傳今天是否還沒領過
  daily(key) {
    const d = Save.data; d.daily ||= {};
    if (d.daily[key] === today()) return false;
    d.daily[key] = today(); Save.save(); return true;
  },
  // 給一個小加持（不疊加：補滿到 3 次拋竿）
  buff(game, id, dailyKey = id) {
    if (!this.daily(dailyKey)) return false;
    const d = Save.data; d.buffs ||= {};
    d.buffs[id] = Math.max(d.buffs[id] || 0, BUFF_CASTS); Save.save();
    setTimeout(() => game.toast?.(`獲得「${TREATS[id]}」，持續 ${BUFF_CASTS} 次拋竿`, 'ok'), 2200);
    return true;
  },
  coins(game, n, msg) { Save.addCoins(n); AudioEngine.coin(); refresh(game); if (msg) game.toast?.(msg, 'gold'); },
  pay(game, n) { if (Save.data.coins < n) { game.toast?.(`金幣不夠（需要 ${n}）`); return false; } Save.data.coins -= n; Save.save(); refresh(game); return true; },
  title(game, t) { const d = Save.data; if (d.titles.includes(t)) return false; d.titles.push(t); Save.save(); return true; },
};
