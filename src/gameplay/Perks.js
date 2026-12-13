// 裝備特性（perk）、道具增益（buff，持續 N 次拋竿）與永久道具的統一查詢
import { Save } from '../core/SaveManager.js';
import { gear } from '../data/shopItems.js';

export const Perks = {
  // 竿／捲線器／線／浮標身上的特性
  has(p) { const g = Save.data.gear; return ['rod', 'reel', 'line', 'bobber'].some((s) => gear(g[s])?.perk === p); },
  // 永久道具
  tool(id) { return Save.data.owned.includes(id); },
  // 目前生效中的增益，回傳 { wait, rare, calm, treasure, reel }
  buffs() {
    const out = {};
    for (const [id, n] of Object.entries(Save.data.buffs || {})) {
      if (!(n > 0)) continue;
      const b = gear(id)?.buff || {};
      for (const [k, v] of Object.entries(b)) out[k] = typeof v === 'number' && out[k] ? (k === 'treasure' ? out[k] + v : out[k] * v) : v;
    }
    return out;
  },
  // 每次拋竿消耗一次增益；回傳剛用完的道具名稱
  consume() {
    const b = Save.data.buffs || {}; const ended = [];
    for (const id of Object.keys(b)) { b[id]--; if (b[id] <= 0) { delete b[id]; ended.push(gear(id)?.name); } }
    Save.save();
    return ended.filter(Boolean);
  },
};
