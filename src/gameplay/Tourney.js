// 每週釣魚大賽：每週一換題（從玩家已解鎖的地圖挑一張、一種魚），比本週釣到的最長體長。
// 對手是 5 位虛擬釣手，成績隨一週天數慢慢變好；下週第一次打開遊戲時結算名次與獎金。
import { Save } from '../core/SaveManager.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { fishOfMap, FISH_BY_ID } from '../data/fishDatabase.js';
import { MAP_BY_ID, PLAYABLE_MAPS } from '../world/MapRegistry.js';
import { fmt, fmtLen } from '../ui/dom.js';
import { Progress } from './Progress.js';

const DAY = 86400000;
// 以週一 00:00（本地時間）為一週開始
export function weekIndex(t = Date.now()) {
  const local = t - new Date(t).getTimezoneOffset() * 60000;
  return Math.floor((local / DAY + 3) / 7);
}
const weekStart = (wk) => { const utcMs = (wk * 7 - 3) * DAY; return utcMs + new Date(utcMs).getTimezoneOffset() * 60000; };
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const RIVALS = ['阿凱', '釣魚小美', '老周', 'Ken', '溪邊的貓'];
export const PRIZES = [3000, 1500, 800, 400, 250, 150];

export function tourneyOf(wk = weekIndex()) {
  const d = Save.data;
  const owned = PLAYABLE_MAPS.filter((m) => d.maps.includes(m.id));
  const maps = owned.length ? owned : [PLAYABLE_MAPS[0]];
  const r = rng(wk * 977 + maps.length * 13);
  const map = maps[Math.floor(r() * maps.length)];
  const pool = fishOfMap(map.id).filter((f) => !f.special && !f.protected && f.rarity >= 1 && f.rarity <= 2);
  const fishes = pool.length ? pool : fishOfMap(map.id).filter((f) => !f.special);
  const fish = fishes[Math.floor(r() * fishes.length)];
  return { week: wk, map: map.id, fish: fish.id };
}
// 對手成績：prog 0..1 是這週過了多少
export function rivals(t, prog) {
  const f = FISH_BY_ID[t.fish];
  const r = rng(t.week * 31 + 7);
  return RIVALS.map((name) => {
    const k = 0.38 + r() * 0.5;
    const len = f.len[0] + (f.len[1] - f.len[0]) * k * (0.55 + 0.45 * prog);
    return { name, len: Math.round(len * 10) / 10 };
  });
}
export const weekProgress = (wk = weekIndex()) => Math.min(1, Math.max(0, (Date.now() - weekStart(wk)) / (7 * DAY)));
export const daysLeft = (wk = weekIndex()) => Math.max(0, Math.ceil((weekStart(wk + 1) - Date.now()) / DAY));

export function standings(t, best, prog) {
  const list = rivals(t, prog).map((x) => ({ ...x }));
  if (best > 0) list.push({ name: Save.data.playerName || '你', len: best, me: true });
  list.sort((a, b) => b.len - a.len);
  return list;
}

export const Tourney = {
  current() {
    const d = Save.data;
    const wk = weekIndex();
    if (!d.tourney || d.tourney.week !== wk) {
      // 先結算上一週
      this._settle(d.tourney);
      const t = tourneyOf(wk);
      d.tourney = { ...t, best: 0 };
      Save.save();
    }
    return d.tourney;
  },
  _settle(old) {
    if (!old || old.settled || !(old.best > 0)) return;
    old.settled = true;
    const list = standings(old, old.best, 1);
    const rank = list.findIndex((x) => x.me) + 1;
    const prize = PRIZES[rank - 1] || 100;
    const d = Save.data;
    d.stats.tourneyWins = (d.stats.tourneyWins || 0) + (rank === 1 ? 1 : 0);
    d.tourneyResult = { week: old.week, rank, prize, fish: old.fish, len: old.best, seen: false };
    Save.addCoins(prize);
  },
  // 大廳／進地圖時呼叫：上週結果要提示一次
  announce(game) {
    this.current();
    const r = Save.data.tourneyResult;
    if (r && !r.seen) {
      r.seen = true; Save.save();
      const f = FISH_BY_ID[r.fish];
      setTimeout(() => { AudioEngine.fanfare?.(r.rank === 1 ? 3 : 1); game.toast(`🏆 上週大賽（${f?.name}）第 ${r.rank} 名！獎金 🪙 ${fmt(r.prize)}`, 'gold'); }, 900);
      Progress.xp(game, r.rank === 1 ? 300 : r.rank <= 3 ? 150 : 60, '每週大賽');
      Progress.check(game);
    }
  },
  onCatch(game, mapId, fish, size) {
    const t = this.current();
    if (t.map !== mapId || t.fish !== fish.id) return;
    const d = Save.data;
    const first = !(t.best > 0);
    if (size.len <= t.best) { game.toast(`🏆 大賽成績沒有超過本週最佳 ${fmtLen(t.best)}`, 'info'); return; }
    t.best = size.len;
    if (first) d.stats.tourneyEntries = (d.stats.tourneyEntries || 0) + 1;
    Save.save();
    const list = standings(t, t.best, weekProgress());
    const rank = list.findIndex((x) => x.me) + 1;
    setTimeout(() => game.toast(`🏆 每週大賽成績更新：${fmtLen(t.best)}・目前第 ${rank} 名`, 'gold'), 800);
  },
  label(t = this.current()) { return `${MAP_BY_ID[t.map]?.name}・${FISH_BY_ID[t.fish]?.name}`; },
};
