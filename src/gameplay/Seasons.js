// 變種魚＋當季魚
// - 變種：每條魚釣上來時有小機率是金色／白化／墨黑／碧藍版本，售價加倍、圖鑑另外收集。
//   不用新美術：3D 魚身貼圖與介面小圖都用濾鏡調色。
// - 當季魚：依現實月份分春夏秋冬，每張地圖每季有一種「當季魚」：出現率提高、體型偏大、售價 +30%。
import { fishOfMap, FISH_BY_ID } from '../data/fishDatabase.js';

export const VARIANTS = {
  gold:   { name: '金色', icon: '✨', rate: 1 / 90,  mult: 3,   color: '#ffcf4a', filter: 'sepia(1) saturate(4.5) hue-rotate(-12deg) brightness(1.12)' },
  albino: { name: '白化', icon: '🤍', rate: 1 / 110, mult: 2.5, color: '#f4eef0', filter: 'grayscale(1) brightness(1.55) contrast(0.82) sepia(0.18)' },
  melan:  { name: '墨黑', icon: '🖤', rate: 1 / 110, mult: 2,   color: '#8a8aa0', filter: 'brightness(0.42) saturate(0.55) contrast(1.25)' },
  jade:   { name: '碧藍', icon: '💎', rate: 1 / 180, mult: 3.5, color: '#6ae0ff', filter: 'hue-rotate(150deg) saturate(1.7) brightness(1.05)' },
};
export const VARIANT_KEYS = Object.keys(VARIANTS);

// boost：事件或道具讓變種率倍增
export function rollVariant(fish, boost = 1) {
  if (!fish || fish.item) return null;
  let r = Math.random();
  for (const k of VARIANT_KEYS) { r -= VARIANTS[k].rate * boost; if (r < 0) return k; }
  return null;
}
export const variantFilter = (v) => (v && VARIANTS[v] ? VARIANTS[v].filter : '');
// 漁獲箱／水族箱裡的一條魚顯示名稱：「金色 溪哥」
export function fishLabel(c) {
  const f = FISH_BY_ID[c.id];
  const n = f ? f.name : c.id;
  return c.v && VARIANTS[c.v] ? `${VARIANTS[c.v].name}${n}` : n;
}

// ---------- 季節 ----------
export const SEASONS = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
export const SEASON_ICON = { spring: '🌸', summer: '☀️', autumn: '🍁', winter: '❄️' };
export function season(date = new Date()) {
  const m = date.getMonth() + 1;
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
}
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11);
// 這張地圖這一季的當季魚（固定：同一季每次都是同一種）
export function seasonFish(mapId, s = season()) {
  const pool = fishOfMap(mapId).filter((f) => !f.special && !f.protected && f.rarity <= 2);
  if (!pool.length) return null;
  return pool[hash(s + mapId) % pool.length];
}
export const isSeasonFish = (fish, mapId) => !!fish && seasonFish(mapId)?.id === fish.id;
export const SEASON_PRICE = 1.3;
