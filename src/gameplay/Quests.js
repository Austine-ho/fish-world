// 每日委託：每張地圖每天 3 個任務（指定魚種、尺寸挑戰、特定水域／時段／完美拋竿），完成領金幣。
import { Save } from '../core/SaveManager.js';
import { fishOfMap, TIME_NAMES, timeClass } from '../data/fishDatabase.js';

const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hash = (str) => [...str].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);


function generate(map) {
  const rnd = seeded(hash(dayKey() + map.id));
  const fish = fishOfMap(map.id).filter((f) => !f.protected && !f.special);
  const commons = fish.filter((f) => f.rarity <= 1);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const list = [];
  const a = pick(commons.length ? commons : fish);
  const n = a.rarity === 0 ? 3 : 2;
  list.push({ id: 'q1', type: 'species', fish: a.id, need: n, have: 0, reward: 120 + a.price * n, text: `釣到 ${n} 條「${a.name}」` });
  const big = pick(fish.filter((f) => f.len[1] >= 30) .length ? fish.filter((f) => f.len[1] >= 30) : fish);
  const L = Math.round(big.len[0] + (big.len[1] - big.len[0]) * 0.55);
  list.push({ id: 'q2', type: 'size', fish: big.id, len: L, need: 1, have: 0, reward: 300 + big.price * 2, text: `釣到 ${L} cm 以上的「${big.name}」` });
  const spots = (map.spots || []).filter((s) => !s.special);
  const r = rnd();
  if (spots.length && r < 0.45) {
    const sp = pick(spots);
    list.push({ id: 'q3', type: 'spot', tag: sp.tag, need: 2, have: 0, reward: 260, text: `在「${sp.name}」釣到 2 條魚` });
  } else if (r < 0.75) {
    list.push({ id: 'q3', type: 'perfect', need: 3, have: 0, reward: 220, text: '完成 3 次 Perfect Cast（拋進氣泡圈）' });
  } else {
    const tc = pick(['dawn', 'dusk', 'night']);
    list.push({ id: 'q3', type: 'time', time: tc, need: 2, have: 0, reward: 280, text: `在${TIME_NAMES[tc]}釣到 2 條魚` });
  }
  return { day: dayKey(), list };
}

export const Quests = {
  listeners: new Set(),
  get(map) {
    const d = Save.data;
    d.quests ||= {};
    if (!d.quests[map.id] || d.quests[map.id].day !== dayKey()) { d.quests[map.id] = generate(map); Save.save(); }
    return d.quests[map.id].list;
  },
  // 回傳完成的任務清單
  _progress(map, test) {
    const done = [];
    for (const q of this.get(map)) {
      if (q.done) continue;
      if (test(q)) { q.have++; if (q.have >= q.need) { q.done = true; Save.addCoins(q.reward); done.push(q); } }
    }
    Save.save();
    this.listeners.forEach((f) => f());
    return done;
  },
  onCatch(map, fish, size, { spotTag, hour }) {
    return this._progress(map, (q) =>
      (q.type === 'species' && q.fish === fish.id) ||
      (q.type === 'size' && q.fish === fish.id && size.len >= q.len) ||
      (q.type === 'spot' && q.tag === spotTag) ||
      (q.type === 'time' && q.time === timeClass(hour)));
  },
  onPerfect(map) { return this._progress(map, (q) => q.type === 'perfect'); },
};
