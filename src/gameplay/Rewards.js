// 地圖小互動的獎勵：
// - 第一次發現某個小互動：+50 金幣（每個只給一次）；全部發現：+1000 金幣與稱號「好奇的旅人」
// - 每日一次的小加持（喝茶、添柴、放燈、吹笛…）：持續 3 次拋竿，不會疊加
// - 沙灘撿貝殼：每個 +5，撿齊一張圖 +500 與稱號「海灘拾貝人」
import { Save } from '../core/SaveManager.js';
import { AudioEngine } from '../core/AudioEngine.js';

export const FIND_COINS = 50, ALL_FOUND_COINS = 1000, BUFF_CASTS = 3;
// 全部可發現的小互動（地圖:代號）
// 小趣味收集冊：地圖:代號 -> 名稱、還沒找到時的提示
export const FUN_INFO = {
  '01:campfire': ['添柴火', '溪邊營地的火快熄了'],
  '02:campfire': ['添柴火', '冰湖邊的山屋前有營火'],
  '02:chalet': ['推開山屋的門', '湖邊那棟有陽台花箱的山屋'], '02:fireplace': ['在山屋壁爐生火', '山屋裡面冷冷的…'], '02:cairn': ['疊一顆石頭', '登山客會在路邊疊石堆祈福'],
  '03:bungalow': ['走進水上屋', '沿著木棧道走到海上的小屋'], '03:lantern': ['點亮沙灘防風燈', '躺椅旁邊的黃銅燈'], '03:hammock': ['躺上吊床', '兩棵椰子樹之間掛著什麼？'],
  '04:headlamp': ['探險者的頭燈', '洞裡有人留下了營地'],
  '05:vending': ['販賣機買飲料', '碼頭邊有台會發光的機器'],
  '06:campfire': ['添柴火', '綠洲邊的營火'],
  '06:tea': ['喝薄荷茶', '游牧帳篷裡有人在泡茶'],
  '06:well': ['打一桶井水', '綠洲中央的老井'],
  '06:camelride': ['騎駱駝繞一圈', '有一隻駱駝坐著等人'],
  '06:camelpat': ['摸摸駱駝', '站著吃東西的駱駝'],
  '07:horn': ['拉響汽笛', '駕駛艙前面有條拉繩'],
  '08:waterlantern': ['放水燈許願', '在小船上就能做'],
  '09:radio': ['收聽倖存者廣播', '高架橋上的營地有台收音機'],
  '10:campfire': ['添柴火', '帳篷旁的營火'],
  '10:geyser': ['等間歇泉噴發', '冒著蒸氣的泉口'],
  '10:onsenegg': ['煮一顆溫泉蛋', '彩虹溫泉邊有個竹籃'], '10:mudpot': ['往泥漿池丟石頭', '灰色的泥池在冒泡'], '10:terrace': ['摸摸石灰華梯田的溫水', '湖邊白色的階梯'], '11:campfire': ['添柴火', '冰原營地的營火'],
  '11:shanty': ['走進冰釣小屋', '紅色的冰釣小屋門沒鎖'], '11:stove': ['點燃小屋的火爐', '冰釣小屋裡有個鐵爐'], '11:reindeer': ['摸摸馴鹿', '樹林邊有幾頭在低頭吃東西'],
  '12:door': ['水上屋的門', '水上屋可以進去'],
  '12:lamp': ['床頭桌燈', '水上屋裡的床邊'],
  '12:fan': ['天花板吊扇', '水上屋屋頂下'],
  '12:chest': ['角落的木箱', '水上屋角落有個舊木箱'],
  '13:flute': ['吹竹笛', '竹筏的小凳上擱著一支竹笛'],
  '14:chair': ['坐上搏魚椅', '遊艇甲板上的大椅子'],
  '15:skylantern': ['放飛天燈', '發光靈樹下'],
};
export const FUNS = Object.keys(FUN_INFO);
export const TREATS = {
  treat_tea: '薄荷茶提神（咬鉤更快）', treat_fire: '營火暖身（收線更有力）', treat_wish: '許願加持（稀有魚機率↑）',
  treat_flute: '笛聲引魚（咬鉤更快）', treat_drink: '冰飲提神（收線更有力）', treat_egg: '溫泉蛋補元氣（收線更有力、稀有魚↑）',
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
