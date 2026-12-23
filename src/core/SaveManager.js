// 玩家存檔：金幣、裝備、圖鑑、地圖解鎖、相簿…（localStorage）
// 測試帳號：網址加上 ?test 會改用獨立的測試存檔，不影響一般進度
export const TEST_MODE = new URLSearchParams(location.search).has('test');
// 體驗帳號：?test=all 全部內容開放並附體驗面板，同樣是獨立存檔
export const ALL_MODE = new URLSearchParams(location.search).get('test') === 'all';
const KEY = ALL_MODE ? 'afterlight-angler-save-all' : TEST_MODE ? 'afterlight-angler-save-test' : 'afterlight-angler-save-v1';

function defaults() {
  return {
    version: 1,
    playerName: '',
    coins: 300,
    created: Date.now(),
    avatar: { body: 'm', build: 1, skin: 1, hair: 'short', hairColor: 0, face: 0, top: 'vest', topColor: 0, hat: 'straw', glasses: false, pants: 0 },
    wardrobe: ['vest', 'tee', 'straw', 'none-hat', 'cap'],
    gear: { rod: 'rod_bamboo', reel: 'reel_basic', line: 'line_mono', bobber: 'bob_std', bait: 'bait_worm' },
    owned: ['rod_bamboo', 'reel_basic', 'line_mono', 'bob_std', 'bait_worm'],
    baits: { bait_worm: Infinity },
    buffs: {},
    maps: ['01'],
    dex: {},          // fishId -> { count, maxLen, maxWeight, firstDate, firstMap }
    cooler: [],       // 漁獲箱：尚未出售的魚
    aquarium: [],     // 水族箱展示
    home: { level: 1, food: { food_flakes: 5 }, decor: [], decorOn: [] },  // 我的家：水族箱等級、飼料、裝飾
    photos: [],       // { id, map, spot, date, img }
    scenic: [],       // 已拍攝的打卡點 id
    collect: {},      // 地圖上撿到的小東西：key -> 已撿的編號陣列
    found: [],        // 發現過的地圖小互動（地圖:代號）
    daily: {},        // 每日一次的小獎勵：key -> 日期
    titles: [],
    title: '',
    milestones: [],
    stats: { casts: 0, catches: 0, perfectCasts: 0, coinsEarned: 0 },
    fightLog: [],     // 最近 12 次搏魚結果（1 成功／0 失敗），用來自動調整難度
    pity: 0,          // 連續幾條沒釣到稀有以上的魚（保底）
    legendSeen: {},   // 傳說魚出沒預兆提示過的時間窗
    settings: { quality: null, volume: 0.8, music: 0.5, view: 'fp', sensitivity: 1 },
  };
}

function reviveInfinity(obj) {
  for (const k in obj.baits) if (obj.baits[k] === null || obj.baits[k] === 'Infinity') obj.baits[k] = Infinity;
  return obj;
}

export const Save = {
  data: defaults(),
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const d = defaults();
        this.data = reviveInfinity({ ...d, ...parsed, avatar: { ...d.avatar, ...parsed.avatar }, gear: { ...d.gear, ...parsed.gear }, settings: { ...d.settings, ...parsed.settings }, home: { ...d.home, ...parsed.home }, stats: { ...d.stats, ...parsed.stats } });
        // 數值壞掉（NaN 會被存成 null）時補回來，避免金幣、經驗整個算不出來
        for (const k of ['coins', 'xp', 'level']) if (k in this.data && !Number.isFinite(this.data[k])) this.data[k] = k === 'level' ? 1 : 0;
      }
    } catch (e) { console.warn('存檔讀取失敗，使用新存檔', e); this.data = defaults(); }
    return this.data;
  },
  save() {
    try {
      const copy = { ...this.data, baits: Object.fromEntries(Object.entries(this.data.baits).map(([k, v]) => [k, v === Infinity ? 'Infinity' : v])) };
      localStorage.setItem(KEY, JSON.stringify(copy));
    } catch (e) {
      // 容量不足時先砍掉舊照片
      if (this.data.photos.length > 4) { this.data.photos.splice(0, 4); this.save(); }
    }
  },
  reset() { this.data = defaults(); this.save(); },
  hasProfile() { return !!this.data.playerName; },
  addCoins(n) { if (!Number.isFinite(n)) return; this.data.coins = Math.max(0, Math.round(this.data.coins + n)); if (n > 0) this.data.stats.coinsEarned += n; this.save(); },
  // 預留雲端帳號介面（Supabase / Firebase Auth）
  auth: {
    provider: null,
    user: null,
    async signIn(provider) { throw new Error(`尚未設定 ${provider} 登入，目前使用訪客本地存檔`); },
    async signOut() { this.user = null; },
    async syncUp() { /* TODO: 上傳 Save.data 至雲端 */ },
    async syncDown() { /* TODO: 從雲端取回存檔 */ },
  },
};
