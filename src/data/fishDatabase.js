// 魚類資料（含 16 釣蝦場、17 潮間帶的蝦蟹）：所屬地圖、稀有度、出沒時段／天氣、水域、尺寸重量、售價、搏魚特性、外觀參數與生態簡介
export const RARITY = [
  { key: 'common', name: '普通', color: '#b8bec6', weight: 56 },
  { key: 'uncommon', name: '罕見', color: '#5fd17a', weight: 27 },
  { key: 'rare', name: '稀有', color: '#4aa8ff', weight: 12 },
  { key: 'epic', name: '史詩', color: '#b46bff', weight: 4.2 },
  { key: 'legendary', name: '傳說魚王', color: '#ffc542', weight: 0.8 },
];

export const TIME_NAMES = { dawn: '清晨', day: '白天', dusk: '黃昏', night: '深夜' };
export const WEATHER_NAMES = { clear: '晴', rain: '雨', fog: '霧', snow: '雪', storm: '暴風雨' };
export const ZONE_NAMES = { any: '任何水域', shallow: '淺灘', deep: '深水區', rapids: '瀑布水花區', reef: '礁緣', wreck: '沉船旁', hole: '冰洞', pool: '深潭', vent: '熱泉口', roots: '盤根區', cloud: '雲海', flat: '泥灘（徒手抓）',
  siren: '人魚礁湖（特殊釣點）', pod: '虎鯨洄游海域（特殊釣點）', abyss: '海溝深淵（特殊釣點）', dragonpool: '龍潭（特殊釣點）', cloudgate: '雲海龍門（特殊釣點）', kingpond: '公蝦池', crocden: '鱷魚灘（特殊釣點）', kraken: '章魚礁（特殊釣點）' };

// F(id, 名稱, 英文, 地圖, 稀有度, [長度cm], [重量kg], 基礎售價, 選項)
function F(id, name, en, map, rarity, len, wt, price, o = {}) {
  return {
    id, name, en, map, rarity, len, wt, price,
    time: o.time || null, weather: o.weather || null, zone: o.zone || 'any',
    power: o.power ?? 2 + rarity * 1.6, surge: o.surge ?? (rarity >= 2 ? 0.35 + rarity * 0.1 : 0.1), jump: o.jump ?? 0.15, wary: o.wary ?? rarity * 0.15,
    protected: !!o.protected, sea: !!o.sea, special: !!o.special, gift: o.gift || null, desc: o.desc || '', look: o.look,
  };
}

export const FISH = [
  // ---- 01 晨霧松林溪谷 ----
  F('zacco', '溪哥', 'Pale Chub', '01', 0, [8, 18], [0.02, 0.09], 18, { zone: 'shallow', jump: 0.1, desc: '臺灣溪流常見的粗首馬口鱲，繁殖期雄魚會換上藍綠與粉紅的婚姻色。', look: { shape: 'fusiform', back: '#5d7a6a', belly2: '#e9eef0', pattern: 'bars', bars: 9, accent: '#4f8fd0', fin: '#e07a8a', eye: 1.2 } }),
  F('kuhua', '苦花', 'Taiwan Shovel-jaw Carp', '01', 1, [15, 35], [0.1, 0.6], 65, { zone: 'rapids', desc: '臺灣鏟頷魚，用鏟子般的下頷刮食石頭上的藻類，石頭上的刮痕是牠們來過的證據。', look: { shape: 'fusiform', back: '#3e4a3a', belly2: '#c9cfc0', pattern: 'scales', fin: '#6b5a3a', scales: 0.3 } }),
  F('rainbow', '虹鱒', 'Rainbow Trout', '01', 1, [25, 65], [0.3, 4], 80, { jump: 0.45, desc: '身側一抹桃紅色的虹帶是牠的招牌，上鉤後常常躍出水面甩頭掙扎。', look: { shape: 'fusiform', back: '#5a6b4a', belly2: '#eae6dc', pattern: 'rainbow', accent: '#e8708a', fin: '#7a7a5a', hScale: 1.05 } }),
  F('brown', '褐鱒', 'Brown Trout', '01', 2, [30, 75], [0.5, 7], 240, { time: ['dawn', 'dusk'], zone: 'pool', wary: 0.5, desc: '警覺性極高的鱒魚，喜歡躲在深潭倒木下方，晨昏才會出來覓食。', look: { shape: 'fusiform', back: '#6b5530', belly2: '#e8d6a0', pattern: 'spots', accent: '#8a2a1a', fin: '#8a6a3a' } }),
  F('shibin', '臺灣石𩼧', 'Taiwan Stone Barbel', '01', 0, [10, 25], [0.03, 0.25], 22, { desc: '俗稱石賓，身上有 6～7 條黑色橫斑，喜歡在石縫間覓食，是溪釣最常見的對象。', look: { shape: 'fusiform', back: '#6a6a4a', belly2: '#e6e0c8', pattern: 'bars', bars: 7, accent: '#2a2a1a', fin: '#a08050' } }),
  F('ayu', '香魚', 'Ayu Sweetfish', '01', 1, [15, 30], [0.05, 0.3], 90, { time: ['dawn', 'day'], zone: 'rapids', desc: '身上帶有淡淡的西瓜香氣，在急流中啃食石頭上的藻類，具有強烈的地盤意識。', look: { shape: 'fusiform', back: '#6a7a5a', belly2: '#f0eadc', pattern: 'scales', accent: '#e8c040', fin: '#e8c86a', scales: 0.2 } }),
  F('loach', '臺灣間爬岩鰍', 'Taiwan Hillstream Loach', '01', 1, [6, 12], [0.01, 0.04], 70, { zone: 'rapids', power: 1.5, desc: '腹鰭特化成吸盤，能牢牢吸附在瀑布下的岩石上，是臺灣特有種。', look: { shape: 'ray', back: '#7a6a4a', belly2: '#d8ccb0', pattern: 'marble', accent: '#3a2a1a', fin: '#8a7a5a' } }),
  F('spinibarbus', '何氏棘魞', 'Hollandi Spinibarbus', '01', 2, [30, 80], [0.5, 8], 320, { zone: 'pool', power: 7, surge: 0.65, desc: '俗稱「竹篙頭」，臺灣溪流中體型最大、力氣最猛的鯉科魚，被釣友稱為溪流戰鬥機。', look: { shape: 'fusiform', back: '#4a5a4a', belly2: '#d8d8c8', pattern: 'scales', fin: '#8a5a3a', scales: 0.35, hScale: 1.05 } }),
  F('catfish01', '鯰魚', 'Amur Catfish', '01', 2, [30, 70], [0.4, 4], 200, { time: ['dusk', 'night'], zone: 'pool', power: 5, desc: '夜行性的底棲掠食者，靠著長長的觸鬚在黑暗中感應獵物的動靜。', look: { shape: 'catfish', back: '#3a3a30', belly2: '#c8c0a8', pattern: 'marble', accent: '#24241c', fin: '#3a3a30' } }),
  F('eel01', '日本鰻鱺', 'Japanese Eel', '01', 3, [50, 110], [0.5, 3], 900, { time: ['night'], weather: ['rain', 'storm', 'fog'], zone: 'pool', power: 6, surge: 0.7, wary: 0.4, desc: '在深海產卵、溯河成長的神祕洄游魚。下雨的夜晚會離開石縫四處覓食。', look: { shape: 'eel', back: '#3a4030', belly2: '#d8d0b0', pattern: 'none', fin: '#4a4a3a' } }),
  F('formosana', '櫻花鉤吻鮭', 'Formosan Landlocked Salmon', '01', 4, [25, 45], [0.3, 1.5], 3000, { time: ['dawn'], weather: ['fog'], protected: true, desc: '冰河時期遺留在臺灣高山溪流的陸封型鮭魚，國寶級保育類。釣獲後拍照留念並原地放流。', look: { shape: 'fusiform', back: '#4a5a6a', belly2: '#f2e6e0', pattern: 'bigspots', accent: '#2a3a4a', fin: '#c98a9a', irid: 0.8 } }),

  // ---- 02 高山鏡面冰湖 ----
  F('minnow', '歐亞鱥', 'Eurasian Minnow', '02', 0, [6, 12], [0.01, 0.03], 15, { zone: 'shallow', desc: '成群在冰冷淺水中閃爍的小魚，是湖中大魚的主食。', look: { shape: 'fusiform', back: '#5a6a4a', belly2: '#f0e0c0', pattern: 'bars', bars: 12, accent: '#2a3020', fin: '#c05a3a' } }),
  F('whitefish', '高山白鮭', 'Lake Whitefish', '02', 0, [25, 50], [0.3, 2], 30, { desc: '銀白色的冷水魚，嘴小而向下，以湖底的小型無脊椎動物為食。', look: { shape: 'fusiform', back: '#8a9aa6', belly2: '#ffffff', pattern: 'scales', fin: '#c0c8d0', metal: 0.5, scales: 0.25 } }),
  F('char', '北極紅點鮭', 'Arctic Char', '02', 1, [30, 70], [0.5, 5], 110, { zone: 'deep', desc: '全世界分布最北的淡水魚之一，繁殖期腹部會變成火焰般的橘紅色。', look: { shape: 'fusiform', back: '#3a4a5a', belly2: '#ff7a3a', pattern: 'spots', accent: '#ffb0a0', fin: '#ff8a5a' } }),
  F('laketrout', '湖鱒', 'Lake Trout', '02', 2, [40, 100], [1, 15], 300, { zone: 'deep', power: 6, desc: '冰湖深處的掠食者，壽命可超過 50 年，成長極為緩慢。', look: { shape: 'fusiform', back: '#4a5040', belly2: '#e0e0d0', pattern: 'marble', accent: '#c8d0b0', fin: '#5a6050', hScale: 1.1 } }),
  F('taimen', '哲羅鮭', 'Siberian Taimen', '02', 4, [90, 160], [10, 45], 5200, { time: ['dawn', 'dusk'], weather: ['snow'], zone: 'deep', power: 12, surge: 0.8, desc: '世界最大的鮭科魚，傳說會捕食落水的老鼠與水鳥，被稱為「河中之狼」。', look: { shape: 'fusiform', back: '#5a3a2a', belly2: '#d8c0a0', pattern: 'spots', accent: '#1a1210', fin: '#a03a2a', hScale: 1.1 } }),

  // ---- 03 秘境珊瑚環礁島 ----
  F('clown', '小丑魚', 'Clownfish', '03', 0, [6, 11], [0.02, 0.06], 22, { sea: true, zone: 'shallow', desc: '與海葵共生，身上的黏液保護牠不被海葵觸手螫傷。群體中最大的個體會轉變為雌性。', look: { shape: 'deep', hScale: 0.8, back: '#ff7a1a', belly2: '#ff9a3a', pattern: 'clown', fin: '#ff8a2a', tail: 'round', eye: 1.4 } }),
  F('bluetang', '藍倒吊', 'Blue Tang', '03', 0, [15, 30], [0.2, 0.6], 35, { sea: true, desc: '寶藍色身體配上黃色尾巴，尾柄上藏著鋒利如手術刀的硬棘。', look: { shape: 'deep', back: '#1a4ad8', belly2: '#3a6af0', pattern: 'stripes', accent: '#0a1a50', fin: '#ffd21a', tail: 'lunate' } }),
  F('parrot', '鸚哥魚', 'Parrotfish', '03', 1, [30, 70], [0.6, 6], 120, { sea: true, zone: 'reef', desc: '用鳥喙般的牙齒啃食珊瑚，排出的細沙正是熱帶白沙灘的重要來源。', look: { shape: 'fusiform', hScale: 1.4, back: '#2ac0a0', belly2: '#ff9ac0', pattern: 'marble', accent: '#ff6ab0', fin: '#5ad0f0', tail: 'lunate', irid: 0.7 } }),
  F('gt', '浪人鰺', 'Giant Trevally', '03', 2, [60, 160], [5, 60], 420, { sea: true, zone: 'reef', power: 9, surge: 0.7, desc: '路亞玩家口中的「GT」，衝擊力驚人的礁區霸主，會成群圍捕小魚。', look: { shape: 'tuna', hScale: 1.5, back: '#3a4a5a', belly2: '#c8d0d8', pattern: 'scales', fin: '#2a3038', tail: 'lunate', metal: 0.6 } }),
  F('napoleon', '蘇眉魚', 'Humphead Wrasse', '03', 3, [80, 200], [10, 180], 1500, { sea: true, zone: 'reef', time: ['day'], protected: true, power: 11, desc: '額頭隆起、眼後有兩道眉紋的巨型隆頭魚，是會吃棘冠海星的珊瑚守護者，屬保育類。', look: { shape: 'deep', hScale: 0.85, back: '#2a8a7a', belly2: '#6ac0b0', pattern: 'marble', accent: '#1a5a5a', fin: '#2a7a8a', tail: 'round', arch: 0.4 } }),

  // ---- 04 地底螢光溶洞 ----
  F('cavefish', '盲眼洞穴魚', 'Blind Cave Tetra', '04', 0, [6, 12], [0.01, 0.04], 28, { desc: '在黑暗中退化了眼睛與色素，靠側線感知水流找食物。', look: { shape: 'fusiform', back: '#e8c8c0', belly2: '#f8e8e0', pattern: 'plain', fin: '#f0d0c8', blind: true, eye: 0.7, irid: 0.2 } }),
  F('ghostlamp', '幽靈燈魚', 'Ghost Lampfish', '04', 1, [10, 22], [0.05, 0.2], 90, { desc: '傳說中會在溶洞深潭點燈的小魚，青綠色的發光器在黑暗中一閃一閃。', look: { shape: 'fusiform', back: '#1a3a40', belly2: '#2a5a60', pattern: 'neon', accent: '#4affe0', glow: '#5affe0', glowI: 1.5, fin: '#2affd0', finOpacity: 0.5 } }),
  F('stalakoi', '鐘乳石鯉', 'Stalactite Carp', '04', 2, [30, 60], [0.8, 4], 330, { zone: 'pool', desc: '鱗片像鐘乳石一樣帶著乳白色的礦物紋路，據說吸收了洞穴中的鈣質。', look: { shape: 'fusiform', hScale: 1.3, back: '#c8c0b0', belly2: '#f0ece0', pattern: 'marble', accent: '#8a8070', fin: '#d8d0c0', barbels: true, metal: 0.3 } }),
  F('cavecat', '巨型洞穴鯰', 'Giant Cave Catfish', '04', 3, [90, 180], [15, 70], 1300, { zone: 'pool', power: 11, surge: 0.8, jump: 0.02, desc: '盤踞在深潭底部的巨物，長長的鬚可以感知數公尺外的動靜。', look: { shape: 'catfish', back: '#3a3a40', belly2: '#8a8a90', pattern: 'marble', accent: '#5a5a66', fin: '#2a2a30', barbels: true, tail: 'round', eye: 0.6 } }),
  F('abysswhite', '深淵白龍魚', 'Abyssal White Dragon', '04', 4, [100, 170], [8, 30], 6000, { time: ['night'], zone: 'pool', power: 12, desc: '溶洞傳說的主角，通體雪白、鱗片在天窗月光下泛出彩虹光暈。', look: { shape: 'eel', hScale: 1.6, wScale: 1.3, back: '#f0f4ff', belly2: '#ffffff', pattern: 'scales', fin: '#c0e0ff', glow: '#a0d0ff', glowI: 0.5, irid: 1, dorsal: 1.5, tail: 'round' } }),

  // ---- 05 雨夜賽博霓虹港 ----
  F('neonsardine', '霓虹沙丁', 'Neon Sardine', '05', 0, [12, 22], [0.05, 0.15], 20, { sea: true, desc: '聚集在港口燈光下的沙丁魚群，鱗片映出招牌的粉紫光芒。', look: { shape: 'fusiform', back: '#2a3a6a', belly2: '#e0e8ff', pattern: 'neon', accent: '#ff4af0', fin: '#a0a8c0', metal: 0.6, glow: '#ff4af0', glowI: 0.3 } }),
  F('blackbream', '港口黑鯛', 'Blackhead Seabream', '05', 0, [20, 45], [0.3, 2.2], 40, { sea: true, zone: 'shallow', desc: '喜歡在碼頭消波塊與樁柱間覓食，咬餌謹慎，是港口釣客的老對手。', look: { shape: 'deep', hScale: 0.75, back: '#2a2e34', belly2: '#8a9098', pattern: 'bars', bars: 6, accent: '#1a1c20', fin: '#1a1a1a' } }),
  F('hairtail', '深海帶魚', 'Largehead Hairtail', '05', 1, [60, 140], [0.5, 4], 110, { sea: true, time: ['night', 'dusk'], zone: 'deep', desc: '銀白如刀的細長魚，夜晚會垂直立在水中等待獵物，牙齒非常銳利。', look: { shape: 'ribbon', back: '#c8d0dc', belly2: '#ffffff', pattern: 'plain', fin: '#d8e0f0', metal: 0.9, tail: 'whip', rough: 0.15 } }),
  F('cyberbass', '機械改裝鱸魚', 'Cyber-modded Bass', '05', 2, [40, 80], [1, 6], 380, { sea: true, wary: 0.4, desc: '身上嵌著不明電路紋路的鱸魚，有人說牠們是逃出水族實驗室的個體。', look: { shape: 'fusiform', hScale: 1.2, back: '#3a4450', belly2: '#9aa4b0', pattern: 'neon', accent: '#3affff', fin: '#5a6470', glow: '#3affff', glowI: 1.2, metal: 0.8 } }),
  F('voltgeel', '變異電鰻', 'Mutant Voltage Eel', '05', 3, [100, 220], [6, 20], 1450, { sea: true, time: ['night'], weather: ['rain', 'storm'], power: 10, jump: 0.05, desc: '雨夜時會被霓虹招牌的電流吸引，咬鉤瞬間釣線都會微微發麻。', look: { shape: 'eel', back: '#1a1a2a', belly2: '#ffcf3a', pattern: 'neon', accent: '#ffe83a', fin: '#2a2a40', glow: '#ffe83a', glowI: 1.4, tail: 'round' } }),

  // ---- 06 夕陽沙漠綠洲 ----
  F('pupfish', '沙漠鱂魚', 'Desert Pupfish', '06', 0, [4, 7], [0.005, 0.02], 25, { zone: 'shallow', desc: '能忍受攝氏 40 度以上水溫與高鹽度，是沙漠中的生存高手。', look: { shape: 'deep', hScale: 0.65, back: '#3a5ad0', belly2: '#c0d0f0', pattern: 'bars', bars: 5, accent: '#1a2a6a', fin: '#1a2a5a', tail: 'round', eye: 1.3 } }),
  F('tilapia', '綠洲吳郭魚', 'Oasis Tilapia', '06', 0, [15, 40], [0.2, 1.5], 22, { desc: '適應力超強的慈鯛，會把魚卵含在嘴裡保護。', look: { shape: 'deep', hScale: 0.8, back: '#5a6a5a', belly2: '#c8c8b0', pattern: 'bars', bars: 7, accent: '#3a4a3a', fin: '#8a5a4a', tail: 'round' } }),
  F('lungfish', '沙漠肺魚', 'African Lungfish', '06', 1, [40, 100], [1, 10], 140, { zone: 'deep', jump: 0.02, desc: '乾季時能鑽進泥中作繭休眠數年，用肺呼吸空氣等待雨季歸來。', look: { shape: 'eel', hScale: 1.4, wScale: 1.3, back: '#5a5040', belly2: '#a89a80', pattern: 'spots', accent: '#2a2018', fin: '#4a4030', tail: 'round', dorsal: 0.8 } }),
  F('nileperch', '尼羅河尖吻鱸', 'Nile Perch', '06', 2, [60, 180], [5, 120], 480, { time: ['dusk'], zone: 'deep', power: 10, desc: '非洲最大的淡水魚之一，眼睛在夕陽下會反射出琥珀色的光。', look: { shape: 'fusiform', hScale: 1.3, back: '#6a6a5a', belly2: '#e0dcd0', pattern: 'scales', fin: '#6a6050', eyeRing: '#ffb030', eye: 1.2, metal: 0.4 } }),
  F('tigerfish', '巨型虎魚', 'Goliath Tigerfish', '06', 3, [60, 140], [5, 50], 1600, { power: 11, jump: 0.5, surge: 0.85, desc: '口中有 32 顆匕首般外露的利齒，是非洲水域最兇猛的掠食者。', look: { shape: 'fusiform', hScale: 1.2, back: '#7a8a8a', belly2: '#eef0f0', pattern: 'stripes', accent: '#2a2a2a', fin: '#d03a2a', tail: 'fork', metal: 0.6 } }),

  // ---- 07 暴風雨遠洋漁船 ----
  F('mackerel', '白腹鯖', 'Chub Mackerel', '07', 0, [25, 45], [0.3, 1.2], 26, { sea: true, desc: '成群洄游的青背魚，背上的波浪紋就像暴風中的海面。', look: { shape: 'tuna', back: '#2a5a6a', belly2: '#eef2f4', pattern: 'tiger', accent: '#0a1a24', fin: '#2a4a5a', metal: 0.7, tail: 'lunate' } }),
  F('mahi', '鬼頭刀', 'Mahi-mahi', '07', 1, [60, 150], [4, 25], 150, { sea: true, jump: 0.55, desc: '金黃與藍綠交織的海中彩虹，離水後體色會快速褪去。', look: { shape: 'fusiform', hScale: 1.5, back: '#2a9a7a', belly2: '#ffd83a', pattern: 'spots', accent: '#1a5aa0', fin: '#3aa0d0', arch: 0.6, sail: false, dorsal: 1.6, tail: 'fork', irid: 0.6 } }),
  F('swordfish', '劍旗魚', 'Swordfish', '07', 2, [150, 300], [50, 300], 900, { sea: true, zone: 'deep', power: 13, surge: 0.8, jump: 0.5, desc: '用扁平長劍橫掃魚群，能加熱眼睛與大腦以適應深海的低溫。', look: { shape: 'tuna', back: '#2a2a3a', belly2: '#9a9aa8', pattern: 'plain', fin: '#1a1a2a', tail: 'lunate', horn: true, metal: 0.5 } }),
  F('bluefin', '藍鰭黑鮪魚', 'Pacific Bluefin Tuna', '07', 3, [120, 280], [40, 400], 2600, { sea: true, zone: 'deep', power: 15, surge: 0.9, jump: 0.1, desc: '海洋中的魚雷，時速可達 70 公里，是遠洋漁人夢寐以求的「黑色鑽石」。', look: { shape: 'tuna', back: '#0a1a3a', belly2: '#d8dce8', pattern: 'plain', fin: '#ffd83a', tail: 'lunate', metal: 0.7, hScale: 1.2 } }),
  F('greatwhite', '大白鯊', 'Great White Shark', '07', 4, [300, 550], [500, 1800], 8000, { sea: true, weather: ['storm'], time: ['night', 'dusk'], protected: true, power: 18, surge: 1, jump: 0.2, desc: '海洋頂級掠食者，能嗅到數公里外的血腥味。保育類，釣獲後須立即剪線放流。', look: { shape: 'shark', back: '#5a6470', belly2: '#f4f4f4', pattern: 'plain', fin: '#5a6470', tail: 'shark', dorsal: 1.3, eye: 0.8, rough: 0.6, irid: 0 } }),

  // ---- 08 紅樹林迷霧沼澤 ----
  F('mudskipper', '彈塗魚', 'Mudskipper', '08', 0, [8, 18], [0.02, 0.08], 24, { zone: 'shallow', desc: '能用胸鰭在泥灘上「走路」與跳躍的兩棲魚，眼睛長在頭頂。', look: { shape: 'catfish', back: '#5a5040', belly2: '#a89a80', pattern: 'spots', accent: '#3aa0ff', fin: '#6a5a40', eye: 1.8, dorsal: 1.4, tail: 'round' } }),
  F('archer', '射水魚', 'Banded Archerfish', '08', 1, [12, 30], [0.1, 0.5], 95, { zone: 'roots', desc: '能從嘴裡射出水柱擊落樹葉上的昆蟲，命中率驚人。', look: { shape: 'deep', hScale: 0.75, back: '#c8c8a0', belly2: '#f0f0e0', pattern: 'bars', bars: 5, accent: '#1a1a1a', fin: '#d0c890', eye: 1.4 } }),
  F('elcat', '電鯰', 'Electric Catfish', '08', 2, [40, 100], [2, 20], 360, { time: ['night', 'dusk'], power: 8, jump: 0.02, desc: '可釋放高達 350 伏特的電擊，用來麻痺獵物與自衛。', look: { shape: 'catfish', hScale: 1.4, back: '#8a7a60', belly2: '#d8ccb0', pattern: 'bigspots', accent: '#2a2418', fin: '#9a8a70', barbels: true, dorsal: 0, tail: 'round' } }),
  F('gar', '鱷雀鱔', 'Alligator Gar', '08', 3, [120, 250], [20, 120], 1350, { zone: 'roots', power: 12, surge: 0.7, desc: '擁有鱷魚般長吻與菱形硬鱗的「活化石」，祖先可追溯至一億年前。', look: { shape: 'gar', back: '#5a6040', belly2: '#c8c0a0', pattern: 'spots', accent: '#2a2a1a', fin: '#5a5030', tail: 'round', rough: 0.5, scales: 0.4 } }),
  F('arapaima', '巨骨舌魚', 'Arapaima', '08', 4, [180, 300], [60, 200], 7000, { time: ['dusk', 'night'], weather: ['fog'], power: 16, surge: 0.9, jump: 0.35, desc: '亞馬遜的巨人，需要浮上水面呼吸空氣。尾部的鱗片邊緣泛著鮮紅色。', look: { shape: 'eel', hScale: 2.2, wScale: 1.6, back: '#3a4a3a', belly2: '#d8c8b0', pattern: 'scales', accent: '#c02a1a', fin: '#a02a1a', tail: 'round', scales: 0.5, dorsal: 1.2 } }),

  // ---- 09 末日水沒都市 ----
  F('sewertilapia', '下水道吳郭魚', 'Sewer Tilapia', '09', 0, [15, 40], [0.2, 1.4], 20, { desc: '從舊城下水道遷徙而來的適應者，什麼都吃。', look: { shape: 'deep', hScale: 0.8, back: '#4a4e44', belly2: '#a0a090', pattern: 'bars', bars: 6, accent: '#2a2e24', fin: '#5a5a4a', tail: 'round' } }),
  F('wastecarp', '廢土變異鯉', 'Wasteland Carp', '09', 0, [30, 80], [0.8, 8], 38, { desc: '鱗片上帶著油漬般的虹彩，據說在廢墟水域中長得特別快。', look: { shape: 'fusiform', hScale: 1.5, back: '#5a5a3a', belly2: '#d0c890', pattern: 'scales', fin: '#8a6a3a', barbels: true, irid: 1, scales: 0.4 } }),
  F('rustsnake', '鏽鱗雷龍魚', 'Rust-scale Snakehead', '09', 1, [40, 90], [1, 8], 130, { zone: 'shallow', desc: '藏在半沉公車與路燈之間伏擊獵物，鱗片像生鏽的鐵皮。', look: { shape: 'eel', hScale: 1.8, wScale: 1.3, back: '#7a4a2a', belly2: '#d0a070', pattern: 'bigspots', accent: '#3a2010', fin: '#6a3a1a', tail: 'round', dorsal: 1 } }),
  F('ironsturgeon', '鐵甲鱘', 'Ironclad Sturgeon', '09', 2, [100, 200], [10, 70], 520, { zone: 'deep', power: 10, jump: 0.05, desc: '背上五列骨板宛如裝甲，緩慢巡游在被淹沒的柏油路面上。', look: { shape: 'shark', hScale: 0.8, back: '#4a4e54', belly2: '#c8c8c0', pattern: 'spots', accent: '#e0e0d8', fin: '#3a3e44', tail: 'shark', barbels: true, rough: 0.5 } }),
  F('citycat', '城市巨鯰', 'Metro Giant Catfish', '09', 3, [150, 260], [40, 150], 1500, { time: ['night', 'dusk'], zone: 'deep', power: 14, surge: 0.85, jump: 0.01, desc: '住在淹沒地鐵站裡的巨鯰，都市傳說說牠曾吞下一整台腳踏車。', look: { shape: 'catfish', hScale: 1.2, back: '#2a2e2a', belly2: '#9a9a90', pattern: 'marble', accent: '#4a4e48', fin: '#2a2a2a', barbels: true, tail: 'round', eye: 0.6 } }),

  // ---- 10 火山地熱硫磺湖 ----
  F('heatcrucian', '耐高溫火山鯽', 'Thermal Crucian', '10', 0, [10, 30], [0.1, 0.8], 30, { desc: '能在接近 40 度的地熱湖水中生存，鱗片帶著硫磺般的淡黃。', look: { shape: 'deep', hScale: 0.85, back: '#8a7a3a', belly2: '#e8e0a0', pattern: 'scales', fin: '#c0a040', scales: 0.3, metal: 0.4 } }),
  F('sulfurgoby', '硫磺蝦虎', 'Sulfur Goby', '10', 1, [6, 14], [0.01, 0.05], 85, { zone: 'vent', desc: '守在熱泉口附近的蝦虎魚，靠細菌形成的菌毯為食。', look: { shape: 'catfish', hScale: 1.1, back: '#c8b030', belly2: '#f0e8a0', pattern: 'spots', accent: '#5a4a10', fin: '#e0c040', eye: 1.6, tail: 'round' } }),
  F('obsidianeel', '黑曜石鰻', 'Obsidian Eel', '10', 2, [80, 160], [2, 9], 450, { zone: 'deep', power: 9, jump: 0.03, desc: '漆黑發亮的鰻魚，鱗片如火山玻璃般反射出銳利的光。', look: { shape: 'eel', back: '#0a0a0e', belly2: '#2a2a30', pattern: 'plain', fin: '#1a1a20', metal: 0.8, rough: 0.08, irid: 0.6, tail: 'round' } }),
  F('lavalotus', '熔岩紅蓮魚', 'Lava Lotus Fish', '10', 3, [40, 90], [2, 12], 1550, { zone: 'vent', power: 11, desc: '鰭像盛開的紅蓮，游動時鱗片間透出熔岩般的橘紅光芒。', look: { shape: 'deep', hScale: 0.9, back: '#5a0a0a', belly2: '#ff6a1a', pattern: 'marble', accent: '#ffb03a', fin: '#ff3a1a', glow: '#ff5a1a', glowI: 1.5, tail: 'round', dorsal: 1.6, finOpacity: 0.7 } }),
  F('phoenix', '火山口鳳凰魚', 'Crater Phoenix', '10', 4, [80, 140], [5, 20], 6500, { time: ['night'], zone: 'vent', power: 14, jump: 0.6, desc: '傳說每百年從熔岩中重生一次的神魚，尾鰭像燃燒的羽毛。', look: { shape: 'fusiform', hScale: 1.2, back: '#ff3a0a', belly2: '#ffe03a', pattern: 'rainbow', accent: '#ffff8a', fin: '#ff8a1a', glow: '#ff7a1a', glowI: 2.2, tailSize: 1.8, dorsal: 2, irid: 1 } }),

  // ---- 11 極光冰原冰釣營 ----
  F('arcticcod', '極地鱈魚', 'Arctic Cod', '11', 0, [15, 35], [0.1, 0.5], 28, { zone: 'hole', desc: '血液中含有抗凍蛋白，能在接近零下 2 度的海水中游動。', look: { shape: 'fusiform', back: '#6a6050', belly2: '#e8e4dc', pattern: 'spots', accent: '#3a3428', fin: '#7a7060', barbels: true } }),
  F('sculpin', '北極杜父魚', 'Arctic Sculpin', '11', 0, [10, 30], [0.05, 0.4], 26, { zone: 'hole', jump: 0.01, desc: '大頭大嘴、渾身是刺的底棲魚，擬態成冰洞下的岩石。', look: { shape: 'catfish', hScale: 1.3, back: '#5a4a3a', belly2: '#c0a080', pattern: 'marble', accent: '#2a1a10', fin: '#6a5a40', dorsal: 1.5, tail: 'round', eye: 1.3 } }),
  F('grayling', '北極茴魚', 'Arctic Grayling', '11', 1, [25, 50], [0.3, 1.8], 120, { zone: 'hole', desc: '擁有船帆般巨大背鰭的鮭科魚，背鰭上點綴著藍紫色斑點。', look: { shape: 'fusiform', back: '#5a6070', belly2: '#d8dce0', pattern: 'spots', accent: '#1a1a20', fin: '#8a5aa0', sail: true, irid: 0.7 } }),
  F('kingcrab', '帝王蟹', 'Red King Crab', '11', 2, [40, 180], [2, 12], 600, { sea: true, zone: 'hole', power: 7, surge: 0.2, jump: 0, desc: '腳展可達 1.8 公尺的巨蟹，其實和寄居蟹是近親。', look: { shape: 'crab', back: '#c03a2a', belly2: '#f0a080', pattern: 'spots', accent: '#7a1a10', fin: '#c03a2a' } }),
  F('sleepershark', '格陵蘭睡鯊', 'Greenland Shark', '11', 4, [250, 500], [200, 900], 7500, { sea: true, time: ['night'], zone: 'hole', protected: true, power: 15, surge: 0.5, jump: 0, desc: '已知壽命最長的脊椎動物，可活 250～500 歲，動作極慢卻力大無窮。保育類放流。', look: { shape: 'shark', hScale: 1.15, wScale: 1.2, back: '#4a4a50', belly2: '#7a7a80', pattern: 'marble', accent: '#3a3a40', fin: '#4a4a50', tail: 'shark', dorsal: 0.5, eye: 0.6, rough: 0.7, irid: 0 } }),

  // ---- 12 海上木造水上屋 ----
  F('damsel', '雀鯛', 'Damselfish', '12', 0, [5, 12], [0.01, 0.05], 20, { sea: true, zone: 'shallow', desc: '在水上屋木樁間成群游動的小魚，地盤意識很強。', look: { shape: 'deep', hScale: 0.85, back: '#2a8aff', belly2: '#ffe03a', pattern: 'plain', fin: '#ffd02a', tail: 'fork', eye: 1.3, irid: 0.8 } }),
  F('snapper', '紅寶石鯛', 'Ruby Snapper', '12', 0, [25, 60], [0.4, 4], 45, { sea: true, desc: '寶石紅色的笛鯛，傍晚時會游到潟湖邊緣覓食。', look: { shape: 'fusiform', hScale: 1.4, back: '#e03a4a', belly2: '#ffc0c0', pattern: 'scales', fin: '#ff6a7a', scales: 0.3, metal: 0.3 } }),
  F('grouper', '石斑魚', 'Grouper', '12', 1, [40, 120], [2, 40], 160, { sea: true, zone: 'deep', power: 9, jump: 0.02, surge: 0.6, desc: '上鉤後會立刻往礁洞裡鑽，要在第一時間把牠拉離底部。', look: { shape: 'fusiform', hScale: 1.5, wScale: 1.3, back: '#6a5040', belly2: '#c8b090', pattern: 'bigspots', accent: '#3a2818', fin: '#5a4030', tail: 'round', eye: 1.1 } }),
  F('barracuda', '大梭魚', 'Great Barracuda', '12', 2, [80, 170], [5, 40], 420, { sea: true, power: 9, jump: 0.4, desc: '潟湖邊緣的銀色魚雷，獠牙外露，好奇心強，會靠近閃亮的東西。', look: { shape: 'gar', hScale: 1.3, back: '#5a6a7a', belly2: '#eef0f4', pattern: 'bars', bars: 14, accent: '#3a4a5a', fin: '#4a5a6a', tail: 'fork', metal: 0.7 } }),
  F('manta', '魔鬼魚（鬼蝠魟）', 'Manta Ray', '12', 3, [200, 500], [300, 1300], 1800, { sea: true, time: ['dusk', 'night'], protected: true, power: 16, surge: 0.8, jump: 0.3, desc: '展翼可達 7 公尺的溫柔巨人，傍晚會被水上屋的燈光引來濾食浮游生物。保育類放流。', look: { shape: 'ray', back: '#1a1e26', belly2: '#f0f0f0', pattern: 'plain', fin: '#1a1e26', tail: 'whip', dorsal: 0, eye: 1, rough: 0.5, irid: 0 } }),

  // ---- 13 古風竹筏桂林山水 ----
  F('carp', '鯉魚', 'Common Carp', '13', 0, [30, 90], [0.8, 12], 25, { desc: '「鯉躍龍門」的主角，喜歡在細雨時浮上水面吞食落下的花瓣。', look: { shape: 'fusiform', hScale: 1.5, back: '#7a6a3a', belly2: '#e8d8a0', pattern: 'scales', fin: '#c08a4a', barbels: true, scales: 0.45, metal: 0.3 } }),
  F('grasscarp', '草魚', 'Grass Carp', '13', 0, [40, 110], [1, 20], 30, { desc: '以水草為食的大型鯉科魚，四大家魚之一。', look: { shape: 'fusiform', hScale: 1.1, back: '#5a6a4a', belly2: '#e0dcc0', pattern: 'scales', fin: '#7a7a5a', scales: 0.4 } }),
  F('mandarin', '鱖魚（桂魚）', 'Mandarin Fish', '13', 1, [25, 60], [0.3, 3], 140, { zone: 'deep', desc: '「桃花流水鱖魚肥」，身上有豹紋般的斑塊，背鰭硬棘有毒。', look: { shape: 'fusiform', hScale: 1.5, back: '#8a7a40', belly2: '#e8d8a0', pattern: 'bigspots', accent: '#3a2a10', fin: '#7a6a30', dorsal: 1.3, tail: 'round' } }),
  F('rouge', '胭脂魚', 'Chinese Sucker', '13', 2, [40, 100], [1, 15], 480, { zone: 'deep', desc: '背鰭高高揚起如船帆，成魚通體胭脂紅，被稱為「一帆風順」。', look: { shape: 'deep', hScale: 1.1, back: '#b03a3a', belly2: '#f0b0a0', pattern: 'bars', bars: 3, accent: '#5a1a1a', fin: '#c04a4a', sail: true } }),
  F('csturgeon', '中華鱘', 'Chinese Sturgeon', '13', 4, [200, 400], [100, 500], 7000, { time: ['dawn'], weather: ['rain', 'fog'], zone: 'deep', protected: true, power: 17, surge: 0.85, jump: 0.05, desc: '與恐龍同時代的活化石，一級保護動物。在煙雨中與牠相遇是一生難得的緣分，須放流。', look: { shape: 'shark', hScale: 0.85, back: '#4a5058', belly2: '#e8e8e0', pattern: 'spots', accent: '#d8d8d0', fin: '#4a5058', tail: 'shark', barbels: true, rough: 0.5, irid: 0.2 } }),

  // ---- 14 深海沉船海溝游艇 ----
  F('amberjack', '紅甘', 'Greater Amberjack', '14', 0, [50, 120], [3, 30], 55, { sea: true, power: 7, desc: '身側有一條金黃色縱帶的強壯掠食魚，喜歡在沉船周圍巡游。', look: { shape: 'tuna', hScale: 1.1, back: '#6a5a7a', belly2: '#eeeef0', pattern: 'rainbow', accent: '#ffd03a', fin: '#c0a040', metal: 0.5, tail: 'lunate' } }),
  F('yellowfin', '黃鰭鮪', 'Yellowfin Tuna', '14', 1, [80, 200], [10, 150], 190, { sea: true, zone: 'deep', power: 12, surge: 0.7, desc: '長長的黃色第二背鰭與臀鰭像鐮刀，耐力驚人。', look: { shape: 'tuna', back: '#1a2a5a', belly2: '#e8ecf0', pattern: 'neon', accent: '#ffd83a', fin: '#ffd83a', tail: 'lunate', metal: 0.6 } }),
  F('sailfish', '旗魚', 'Sailfish', '14', 2, [150, 300], [30, 90], 880, { sea: true, power: 12, jump: 0.75, desc: '海洋中游速最快的魚之一，會豎起湛藍的帆狀背鰭圍捕魚群。', look: { shape: 'tuna', back: '#1a3a8a', belly2: '#e8ecf4', pattern: 'bars', bars: 12, accent: '#5aa0ff', fin: '#2a4aa0', sail: true, horn: true, tail: 'lunate', irid: 0.6 } }),
  F('sunfish', '翻車魚', 'Ocean Sunfish', '14', 3, [180, 330], [250, 2000], 1900, { sea: true, time: ['day'], power: 13, surge: 0.4, jump: 0.05, desc: '世界最重的硬骨魚，會側躺在海面曬太陽讓海鳥幫忙清理寄生蟲。', look: { shape: 'sunfish', back: '#8a96a6', belly2: '#d8dce4', pattern: 'marble', accent: '#c0c8d4', fin: '#7a8696', tail: 'clavus', dorsal: 1, eye: 1.2, rough: 0.6 } }),
  F('oarfish', '皇帶魚（地震魚）', 'Giant Oarfish', '14', 4, [300, 800], [50, 270], 8000, { sea: true, zone: 'wreck', weather: ['storm', 'rain'], power: 14, surge: 0.6, jump: 0, desc: '世界最長的硬骨魚，頭頂有鮮紅的冠狀背鰭。民間傳說牠浮上海面預示著地震。', look: { shape: 'ribbon', back: '#c8d0dc', belly2: '#ffffff', pattern: 'spots', accent: '#5a6a8a', fin: '#ff3a3a', tail: 'whip', metal: 0.85, rough: 0.12, dorsal: 2 } }),

  // ---- 15 星河雲海天空之島 ----
  F('stardust', '星塵飛魚', 'Stardust Flyingfish', '15', 0, [15, 30], [0.1, 0.4], 35, { zone: 'cloud', jump: 0.6, desc: '展開透明的胸鰭在雲海上滑翔，鱗片上沾著閃閃發亮的星塵。', look: { shape: 'fusiform', back: '#3a4aa0', belly2: '#dce4ff', pattern: 'galaxy', accent: '#ffe8a0', fin: '#a0c0ff', glow: '#8aa0ff', glowI: 0.5, finOpacity: 0.5 } }),
  F('prism', '虹霓鰭魚', 'Prism Finfish', '15', 1, [20, 45], [0.2, 1], 130, { zone: 'cloud', desc: '鰭膜會把星光折射成彩虹，雨後的雲海最常見。', look: { shape: 'deep', hScale: 0.8, back: '#8a5aff', belly2: '#ffd0f0', pattern: 'rainbow', accent: '#5affd0', fin: '#ff8ae0', glow: '#c08aff', glowI: 0.6, irid: 1, dorsal: 1.5, tailSize: 1.4 } }),
  F('crystalkoi', '晶羽鯉', 'Crystal-plume Carp', '15', 2, [40, 80], [1, 6], 500, { zone: 'cloud', desc: '鰭像水晶羽毛般半透明，傳說是從空島水晶池中誕生的。', look: { shape: 'fusiform', hScale: 1.3, back: '#bfe8ff', belly2: '#ffffff', pattern: 'marble', accent: '#7ac8ff', fin: '#cfeeff', glow: '#8fd8ff', glowI: 0.8, finOpacity: 0.45, tailSize: 1.6, irid: 1 } }),
  F('moonkoi', '月光錦鯉', 'Moonlight Koi', '15', 3, [60, 110], [3, 14], 1700, { zone: 'cloud', time: ['night'], power: 10, desc: '只在月光下現身的錦鯉，白色鱗片上的紅斑會隨月相改變形狀。', look: { shape: 'fusiform', hScale: 1.4, back: '#f8f8ff', belly2: '#ffffff', pattern: 'koi', accent: '#ff3a3a', fin: '#ffffff', glow: '#d0e0ff', glowI: 0.5, barbels: true, tailSize: 1.5, finOpacity: 0.7 } }),
  F('cloudwhale', '雲鯨幼體', 'Cloud Whale Calf', '15', 4, [300, 600], [400, 1500], 9000, { zone: 'cloud', time: ['night', 'dawn'], power: 18, surge: 0.7, jump: 0.3, desc: '在星河雲海中長大的神秘生物，成年後據說能托起一整座空島。溫柔地放牠回雲海吧。', look: { shape: 'shark', hScale: 1.4, wScale: 1.4, back: '#7a8ad8', belly2: '#f0f4ff', pattern: 'galaxy', accent: '#ffffff', fin: '#8a9ae8', tail: 'lunate', dorsal: 0.3, glow: '#a0b0ff', glowI: 0.5, eye: 0.7, irid: 0.5 } }),
  // ---- 16 夜市釣蝦場（室內水泥池，泰國蝦為主；咬餌很輕、不會跳，力氣小但會倒退衝） ----
  F('prawn_f', '泰國蝦（母蝦）', 'Giant River Prawn (female)', '16', 0, [12, 18], [0.03, 0.07], 18, { power: 1.2, surge: 0.25, jump: 0, wary: 0.1, desc: '釣蝦場最常見的泰國蝦，學名羅氏沼蝦。母蝦螯短、肚子寬，抱卵時腹部滿是橘色的卵。', look: { shape: 'fusiform', wScale: 1.3, hScale: 0.7, back: '#7a8a9a', belly2: '#d8e0e8', pattern: 'bars', bars: 6, accent: '#4a5a6a', fin: '#e08a4a', tail: 'fork' } }),
  F('whiteleg', '白蝦', 'Whiteleg Shrimp', '16', 0, [10, 16], [0.02, 0.05], 15, { power: 1, surge: 0.2, jump: 0, desc: '原本是海水養殖蝦，有些蝦場會混池放養。身體半透明，烤熟後是漂亮的橘紅色。', look: { shape: 'fusiform', wScale: 1.2, hScale: 0.65, back: '#c8ccd0', belly2: '#f0f2f4', pattern: 'spots', accent: '#6a6a70', fin: '#e8b0a0', tail: 'fork' } }),
  F('prawn_m', '泰國蝦（公蝦）', 'Giant River Prawn (male)', '16', 1, [16, 25], [0.06, 0.2], 60, { power: 2, surge: 0.4, jump: 0, wary: 0.2, desc: '公蝦頭大、兩隻長螯比身體還長。上鉤後會用力往後彈，拉太急螯一夾就脫鉤。', look: { shape: 'fusiform', wScale: 1.4, hScale: 0.75, back: '#4a6a8a', belly2: '#c8d4e0', pattern: 'bars', bars: 6, accent: '#2a3a5a', fin: '#f08a3a', tail: 'fork' } }),
  F('redclaw', '澳洲淡水龍蝦', 'Redclaw Crayfish', '16', 1, [12, 22], [0.05, 0.25], 80, { power: 2.2, surge: 0.3, jump: 0, desc: '又叫紅螯螯蝦，大螯外側有一塊鮮紅色的斑。蝦場常拿牠來當「龍蝦池」的主角。', look: { shape: 'fusiform', wScale: 1.5, hScale: 0.75, back: '#3a6a6a', belly2: '#a8c0b0', pattern: 'marble', accent: '#c03a2a', fin: '#3a6a6a', tail: 'round' } }),
  F('bluepaw', '藍鉗大公蝦', 'Blue-claw Champion Prawn', '16', 2, [22, 32], [0.15, 0.4], 320, { zone: 'kingpond', power: 3.2, surge: 0.55, jump: 0, wary: 0.4, desc: '長到極限的老公蝦，兩隻藍色長螯又粗又硬。蝦場的「賽神蝦」比賽，冠軍公蝦超過 300 公克。', look: { shape: 'fusiform', wScale: 1.5, hScale: 0.8, back: '#1a4ab0', belly2: '#b8c8e8', pattern: 'bars', bars: 6, accent: '#0a2060', fin: '#f08a3a', tail: 'fork' } }),
  F('goldprawn', '黃金泰國蝦', 'Golden Giant Prawn', '16', 3, [18, 28], [0.1, 0.3], 1300, { time: ['night', 'dusk'], power: 3, surge: 0.5, jump: 0, wary: 0.5, desc: '體色變異的泰國蝦，整隻像黃金一樣發亮。老闆說十幾年才看過兩隻。', look: { shape: 'fusiform', wScale: 1.4, hScale: 0.75, back: '#e8b030', belly2: '#ffe8a0', pattern: 'bars', bars: 6, accent: '#b07a10', fin: '#ffb030', tail: 'fork', metal: 0.5 } }),
  F('prawnking', '蝦王', 'Prawn King', '16', 4, [30, 42], [0.3, 0.6], 5200, { zone: 'kingpond', time: ['night'], power: 4.5, surge: 0.7, jump: 0, wary: 0.6, desc: '傳說蝦場最深的角落住著一隻沒人釣得起來的老公蝦，殼是深寶藍色、螯上全是傷疤。', look: { shape: 'fusiform', wScale: 1.6, hScale: 0.85, back: '#1a2a6a', belly2: '#8a9ad8', pattern: 'bars', bars: 6, accent: '#0a0a3a', fin: '#c05aff', tail: 'fork', irid: 0.6 } }),

  // ---- 17 夕陽潮間帶（螃蟹用手抓：zone 'flat' 只在泥灘上出現；潮溝用釣竿釣彈塗魚、烏魚、青蟹） ----
  F('fiddler', '弧邊招潮蟹', 'Arcuate Fiddler Crab', '17', 0, [2, 4], [0.005, 0.02], 16, { sea: true, zone: 'flat', desc: '公蟹有一隻特別大的橘紅色螯，退潮時會在洞口不停揮舞，像在招喚潮水回來。', look: { shape: 'crab', fiddler: true, back: '#6a7a8a', belly2: '#c0c8d0', pattern: 'spots', accent: '#3ab0c0', fin: '#e8582a' } }),
  F('soldier', '短指和尚蟹', 'Soldier Crab', '17', 0, [1.5, 2.5], [0.003, 0.01], 14, { sea: true, zone: 'flat', desc: '圓滾滾的淺藍色身體像一顆小球，會成群在沙灘上行軍，一受驚就螺旋狀鑽進沙裡。', look: { shape: 'crab', back: '#8ab0e0', belly2: '#e8eef8', pattern: 'plain', fin: '#c8a0d0' } }),
  F('bluemudskipper', '大彈塗魚', 'Blue-spotted Mudskipper', '17', 0, [8, 18], [0.01, 0.06], 20, { sea: true, power: 1.5, jump: 0.5, desc: '會用胸鰭在泥灘上「走路」的魚，身上有亮藍色斑點，求偶時會高高跳起來展示。', look: { shape: 'catfish', back: '#5a5a3a', belly2: '#c8c0a0', pattern: 'spots', accent: '#4ab0ff', fin: '#6a6a4a', eye: 1.5, dorsal: 1.4, tail: 'round' } }),
  F('ghostcrab', '角眼沙蟹', 'Horn-eyed Ghost Crab', '17', 1, [3, 5], [0.02, 0.06], 55, { sea: true, zone: 'flat', desc: '眼柄頂端長著像角一樣的突起，跑得飛快，是沙灘上的短跑冠軍。', look: { shape: 'crab', back: '#d8c8a0', belly2: '#f0e8d0', pattern: 'plain', fin: '#e8dcc0' } }),
  F('hermit', '寄居蟹', 'Land Hermit Crab', '17', 1, [3, 7], [0.01, 0.05], 50, { sea: true, zone: 'flat', desc: '住在空螺殼裡，長大了就要找更大的殼搬家。常躲在潮間帶的石頭底下。', look: { shape: 'crab', back: '#b04a5a', belly2: '#f0d0c0', pattern: 'spots', accent: '#e8d0a0', fin: '#a03a4a' } }),
  F('mullet', '烏魚', 'Flathead Grey Mullet', '17', 1, [30, 70], [0.5, 4], 110, { sea: true, power: 5, jump: 0.45, desc: '冬天洄游到臺灣西岸產卵，烏魚子就是牠的卵。潮水漲起時會成群衝進潮溝。', look: { shape: 'fusiform', back: '#4a5a64', belly2: '#e0e4e8', pattern: 'stripes', accent: '#3a444c', fin: '#5a646c', metal: 0.5, tail: 'fork' } }),
  F('mudcrab', '鋸緣青蟹', 'Mud Crab', '17', 2, [10, 22], [0.3, 1.8], 420, { sea: true, power: 5, surge: 0.3, jump: 0, desc: '紅蟳、沙公都是牠。大螯的力氣可以夾斷手指，退潮時躲在潮溝邊的泥洞裡。', look: { shape: 'crab', back: '#3a4a2a', belly2: '#c0b080', pattern: 'marble', accent: '#e08a3a', fin: '#3a4a2a' } }),
  F('twfiddler', '臺灣招潮蟹', 'Taiwanese Fiddler Crab', '17', 3, [2, 3.5], [0.005, 0.015], 900, { sea: true, zone: 'flat', protected: true, desc: '臺灣特有種，只住在西部幾處河口濕地。棲地越來越少，抓到要拍照後放回原處。', look: { shape: 'crab', fiddler: true, back: '#2a3a4a', belly2: '#c8d0d8', pattern: 'spots', accent: '#3ad8e0', fin: '#ff7a2a' } }),
  F('goldcrab', '夕照黃金蟹', 'Sunset Golden Crab', '17', 4, [5, 9], [0.05, 0.15], 6000, { sea: true, zone: 'flat', time: ['dusk'], desc: '只在夕陽把泥灘染成金色的那幾分鐘出現，整隻蟹殼像拋光過的黃金。據說抓到牠的人會一整年好運。', look: { shape: 'crab', fiddler: true, back: '#e8a020', belly2: '#ffe8a0', pattern: 'plain', fin: '#ff8a20', metal: 0.6 } }),

  // ---- 特殊生物（每張圖 1～3 種；有的只在「特殊釣點」出現，見各地圖 spots 裡 special: true 的水域） ----
  F('mermaid', '美人魚', 'Mermaid', '03', 4, [150, 190], [50, 70], 20000, { sea: true, special: true, zone: 'siren', time: ['dusk', 'night'], weather: ['clear'], protected: true, power: 9, surge: 0.5, jump: 0.5, wary: 0.8, gift: { coins: 6000, title: '人魚的朋友', msg: '美人魚把一顆發光的珍珠放在你手心，游回月光裡。' }, desc: '傳說只在晴朗的黃昏與月夜，才會在環礁裡的人魚礁湖唱歌。被釣到時並不害怕，只是好奇地看著你。放她回去，她會留下禮物。', look: { wScale: 1.7, round: 1.15, shape: 'eel', hScale: 2.4, back: '#2a8a8a', belly2: '#f0d8c8', pattern: 'scales', fin: '#3ac0b0', tail: 'fork', irid: 1 } }),
  F('seaturtle', '綠蠵龜', 'Green Sea Turtle', '03', 3, [70, 120], [60, 180], 1600, { sea: true, special: true, zone: 'reef', time: ['day', 'dusk'], protected: true, power: 9, surge: 0.4, jump: 0, desc: '會回到自己出生的沙灘產卵的長壽海龜，在礁緣吃海草。保育類，拍照後放流。', look: { wScale: 3.2, round: 2.4, shape: 'ray', back: '#6a5a3a', belly2: '#e0d8a0', pattern: 'spots', accent: '#3a2a1a', fin: '#7a6a4a', tail: 'whip' } }),
  F('seasnake', '青環海蛇', 'Banded Sea Krait', '03', 2, [70, 150], [0.5, 2], 480, { sea: true, special: true, zone: 'reef', time: ['dusk', 'night'], power: 5, surge: 0.6, jump: 0, desc: '毒性很強但個性溫和，扁扁的尾巴像槳，晚上會上岸消化食物。小心收線，別用手抓。', look: { wScale: 1.3, round: 1.1, shape: 'eel', back: '#7a9ab8', belly2: '#c8d8e0', pattern: 'bars', accent: '#101418', fin: '#7a9ab8', tail: 'fork' } }),
  F('olm', '洞螈', 'Olm', '04', 2, [20, 30], [0.02, 0.05], 900, { special: true, zone: 'pool', protected: true, power: 1.5, surge: 0.1, jump: 0, desc: '住在全黑洞穴裡的「人魚寶寶」，眼睛退化、皮膚透出粉紅色，十年不吃東西也能活。保育類。', look: { wScale: 1.5, round: 1.2, shape: 'eel', back: '#f0c8c0', belly2: '#f8e0d8', pattern: 'plain', fin: '#f0b0a8', tail: 'fork' } }),
  F('lobster', '錦繡龍蝦', 'Ornate Spiny Lobster', '05', 2, [30, 55], [1, 5], 950, { sea: true, special: true, time: ['night'], power: 4, surge: 0.3, jump: 0, desc: '身上是藍綠色的花紋，兩根長觸角比身體還長。晚上才從碼頭石縫出來找吃的。', look: { wScale: 1.6, round: 1.3, shape: 'fusiform', hScale: 0.6, back: '#2a8a8a', belly2: '#d0e0a0', pattern: 'spots', accent: '#e0c040', fin: '#2a8a8a' } }),
  F('octopus', '巨型章魚', 'Giant Pacific Octopus', '05', 3, [300, 600], [20, 70], 3200, { sea: true, special: true, zone: 'kraken', time: ['night'], weather: ['rain', 'storm'], power: 13, surge: 0.7, jump: 0, desc: '世界上最大的章魚，聰明到會開瓶蓋。下雨的夜裡會爬出貨櫃碼頭下的章魚礁，用八隻腳纏住釣線。', look: { wScale: 1.9, round: 1.3, shape: 'ray', back: '#a0402a', belly2: '#e0a080', pattern: 'spots', accent: '#6a2010', fin: '#a0402a', tail: 'whip' } }),
  F('desertcroc', '撒哈拉遺存鱷', 'Desert Crocodile', '06', 3, [150, 250], [60, 180], 3000, { special: true, zone: 'deep', time: ['dusk', 'night'], protected: true, power: 14, surge: 0.6, jump: 0.05, desc: '沙漠綠化前留下來的鱷魚後代，乾季躲在洞裡休眠，住在撒哈拉的綠洲水塘。保育類。', look: { wScale: 2, round: 1.6, shape: 'eel', hScale: 1.6, back: '#a08a5a', belly2: '#e0d0a0', pattern: 'bars', accent: '#5a4a2a', fin: '#a08a5a', tail: 'fork' } }),
  F('orca', '殺人鯨（虎鯨）', 'Orca', '07', 4, [600, 900], [3000, 6000], 15000, { sea: true, special: true, zone: 'pod', protected: true, power: 24, surge: 1, jump: 0.35, wary: 0.5, desc: '海洋真正的霸主，會成群合作圍捕鯊魚。只在拖網船外的虎鯨洄游海域出現，體型比漁船還要嚇人。保育類，拍照後放流。', look: { wScale: 1.35, round: 1.0, shape: 'shark', back: '#101216', belly2: '#f4f4f4', pattern: 'plain', fin: '#101216', tail: 'shark', dorsal: 2.2, eye: 0.5 } }),
  F('saltcroc', '灣鱷', 'Saltwater Crocodile', '08', 4, [350, 600], [400, 1000], 12000, { special: true, zone: 'crocden', time: ['dusk', 'night'], protected: true, power: 20, surge: 0.9, jump: 0.05, wary: 0.6, desc: '現存最大的爬蟲類，能在水裡一動也不動地等上好幾個小時。紅樹林深處的鱷魚灘是牠的地盤，夜裡水面那兩點紅光就是牠的眼睛。保育類。', look: { wScale: 2.2, round: 1.7, shape: 'eel', hScale: 1.7, back: '#4a5a3a', belly2: '#d0c8a0', pattern: 'bars', accent: '#2a3020', fin: '#4a5a3a', tail: 'fork' } }),
  F('piranha', '紅腹食人魚', 'Red-bellied Piranha', '08', 1, [15, 33], [0.3, 3.5], 130, { special: true, zone: 'roots', power: 4, surge: 0.6, jump: 0.2, desc: '牙齒像剃刀一樣鋒利，其實很膽小，通常成群行動來保護自己。收線時小心手指。', look: { shape: 'deep', back: '#5a6068', belly2: '#e04020', pattern: 'spots', accent: '#c0c8d0', fin: '#3a3a40', tail: 'fork' } }),
  F('snapturtle', '鱷龜', 'Alligator Snapping Turtle', '09', 3, [50, 80], [30, 100], 2500, { special: true, zone: 'shallow', power: 11, surge: 0.4, jump: 0, desc: '背上有三排尖刺，張開嘴吐出粉紅色像蟲的舌頭釣魚。水淹城市後在公車殘骸裡安了家。', look: { wScale: 3, round: 1.7, shape: 'ray', back: '#3a3a30', belly2: '#8a8a70', pattern: 'spots', accent: '#5a5a40', fin: '#4a4a3a', tail: 'whip' } }),
  F('lavasalamander', '熔岩蠑螈', 'Lava Salamander', '10', 3, [60, 120], [5, 15], 4200, { special: true, zone: 'vent', time: ['night'], power: 9, surge: 0.5, jump: 0.1, desc: '身上的裂縫透出熔岩般的橘光，只在夜裡熱泉口最燙的地方出現。釣起來時連釣線都在冒煙。', look: { wScale: 1.8, round: 1.5, shape: 'eel', hScale: 1.5, back: '#1a1614', belly2: '#3a2a20', pattern: 'spots', accent: '#ff7a20', fin: '#2a1a14', tail: 'fork', glow: 0xff6a10 } }),
  F('narwhal', '一角鯨', 'Narwhal', '11', 4, [400, 550], [800, 1600], 12000, { sea: true, special: true, zone: 'hole', time: ['night'], protected: true, power: 18, surge: 0.8, jump: 0, desc: '頭上那根長長的「角」其實是一顆牙齒，可以感覺水溫和鹽度。極光很亮的晚上會從冰洞下方游過。保育類。', look: { wScale: 1.35, round: 1.0, shape: 'shark', back: '#7a7a7a', belly2: '#e8e4d8', pattern: 'spots', accent: '#3a3a3a', fin: '#6a6a6a', tail: 'shark', dorsal: 0 } }),
  F('tigershark', '虎鯊', 'Tiger Shark', '12', 3, [300, 500], [300, 600], 3600, { sea: true, special: true, zone: 'deep', time: ['dusk', 'night'], power: 15, surge: 0.9, jump: 0.15, desc: '身上有淡淡的虎斑，什麼都吃，連車牌都在牠肚子裡找到過。傍晚會游進潟湖深溝。', look: { wScale: 1.2, round: 1.0, shape: 'shark', back: '#6a6a5a', belly2: '#f0f0e8', pattern: 'bars', accent: '#3a3a30', fin: '#6a6a5a', tail: 'shark', dorsal: 1.1 } }),
  F('jellyfish', '幽光水母', 'Glowing Jellyfish', '12', 1, [30, 90], [2, 20], 160, { sea: true, special: true, time: ['night'], power: 2, surge: 0.05, jump: 0, desc: '夜裡會被水上屋的燈引來，傘裡發出粉紫色的光。觸手會螫人，只能用網子撈。', look: { wScale: 2.6, round: 1.0, shape: 'ray', back: '#e0a0f0', belly2: '#f8e0ff', pattern: 'plain', fin: '#d090e0', tail: 'whip', glow: 0xc070ff } }),
  F('seahorse', '大海馬', 'Big-belly Seahorse', '12', 2, [20, 35], [0.05, 0.15], 700, { sea: true, special: true, zone: 'shallow', protected: true, power: 1.2, surge: 0.05, jump: 0, desc: '由爸爸懷孕生寶寶的奇妙魚類，用尾巴捲住水草休息。保育類。', look: { shape: 'eel', back: '#d0a040', belly2: '#f0d080', pattern: 'spots', accent: '#7a5020', fin: '#e0b050', tail: 'fork' } }),
  F('goldarowana', '金龍魚', 'Golden Arowana', '13', 4, [60, 90], [3, 7], 16000, { special: true, zone: 'dragonpool', time: ['dawn'], weather: ['clear', 'fog'], power: 10, surge: 0.6, jump: 0.6, wary: 0.7, desc: '全身鱗片像金幣一樣閃亮，被當成帶來好運的「龍魚」。只在清晨的龍潭水面附近跳出來吃蟲。', look: { shape: 'fusiform', back: '#c8a030', belly2: '#ffe080', pattern: 'scales', fin: '#e0b040', tail: 'fork', irid: 1 } }),
  F('giantsalamander', '中國大鯢', 'Chinese Giant Salamander', '13', 3, [100, 180], [20, 50], 4000, { special: true, zone: 'deep', time: ['night'], weather: ['rain', 'fog'], protected: true, power: 10, surge: 0.3, jump: 0, desc: '世界上最大的兩棲動物，叫聲像嬰兒哭，所以又叫「娃娃魚」。下雨的夜裡從江底石洞出來。保育類。', look: { wScale: 1.9, round: 1.6, shape: 'catfish', back: '#5a4a3a', belly2: '#8a7a60', pattern: 'spots', accent: '#3a2a1a', fin: '#5a4a3a', tail: 'fork' } }),
  F('giantsquid', '大王魷魚', 'Giant Squid', '14', 4, [800, 1300], [150, 275], 18000, { sea: true, special: true, zone: 'abyss', time: ['night'], power: 22, surge: 0.95, jump: 0, wary: 0.5, desc: '眼睛跟餐盤一樣大，是動物界最大的眼睛。住在一千公尺深的海溝，幾乎沒有人看過活的。只在夜裡海溝深淵上方偶爾浮上來。', look: { wScale: 1.5, round: 1.1, shape: 'eel', hScale: 2, back: '#a03020', belly2: '#e08060', pattern: 'spots', accent: '#6a1a10', fin: '#b04030', tail: 'fork' } }),
  F('coelacanth', '腔棘魚', 'Coelacanth', '14', 4, [150, 200], [60, 90], 9000, { sea: true, special: true, zone: 'wreck', time: ['night'], protected: true, power: 12, surge: 0.4, jump: 0, desc: '曾被認為和恐龍一起滅絕了六千五百萬年，1938 年才又被漁夫撈到的「活化石」。鰭像小小的手腳。保育類。', look: { wScale: 1.2, round: 1.0, shape: 'fusiform', back: '#2a3a5a', belly2: '#5a6a8a', pattern: 'spots', accent: '#e0e8f0', fin: '#2a3a5a', tail: 'fork' } }),
  F('anglerfish', '深海鮟鱇', 'Humpback Anglerfish', '14', 3, [15, 30], [0.5, 3], 2400, { sea: true, special: true, zone: 'abyss', time: ['night'], power: 5, surge: 0.3, jump: 0, desc: '頭上長著一根會發光的「釣竿」，在全黑的深海裡釣別的魚。牠也是一位釣魚高手。', look: { wScale: 1.4, round: 1.0, shape: 'deep', back: '#1a1614', belly2: '#2a2420', pattern: 'plain', fin: '#1a1614', tail: 'fork', glow: 0x80c0ff } }),
  F('skydragon', '雲海飛龍魚', 'Sky Dragon Fish', '15', 4, [300, 500], [80, 200], 25000, { special: true, zone: 'cloudgate', time: ['dawn', 'dusk'], power: 16, surge: 0.8, jump: 0.7, wary: 0.7, desc: '傳說鯉魚躍過雲海龍門就會變成龍。牠在日出和日落時穿過雲層，身上的鱗片像珍珠一樣反光。', look: { shape: 'ribbon', back: '#e8f0ff', belly2: '#ffffff', pattern: 'scales', fin: '#a0d0ff', tail: 'fork', irid: 1, glow: 0x9ad0ff } }),
];

// 補足 01～15 共 75 種
export const FISH_BY_ID = Object.fromEntries(FISH.map((f) => [f.id, f]));
export const fishOfMap = (mapId) => FISH.filter((f) => f.map === mapId);

export function timeClass(hour) {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

// 依條件挑選咬鉤魚種
export function pickFish({ mapId, hour, weather, depth, spotTag, perfect, bait, line, boost = null, rng = Math.random }) {
  const tc = timeClass(hour);
  const pool = fishOfMap(mapId).filter((f) => {
    if (f.time && !f.time.includes(tc)) return false;
    if (f.weather && !f.weather.includes(weather)) return false;
    if (f.zone === 'any') return true;
    if (f.zone === 'shallow') return depth < 3.5;
    if (f.zone === 'deep') return depth > 4.5 || spotTag === 'deep';
    return f.zone === spotTag || (spotTag && spotTag === f.zone);
  });
  if (!pool.length) return fishOfMap(mapId)[0];
  const weights = pool.map((f) => {
    let w = RARITY[f.rarity].weight;
    if (perfect && f.rarity >= 2) w *= 1.7;
    if (bait) {
      if (bait.rare && f.rarity >= 2) w *= bait.rare;
      if (bait.uncommon && f.rarity === 1) w *= bait.uncommon;
      if (bait.legend && f.rarity === 4) w *= bait.legend;
      if (bait.sea && f.sea) w *= bait.sea;
      if (bait.fresh && !f.sea) w *= bait.fresh;
      if (bait.night && tc === 'night' && f.rarity >= 1) w *= bait.night;
    }
    if (f.wary && line) w *= 1 - f.wary * (1 - (line.stealth || 0)) * 0.6;
    if (f.zone !== 'any' && f.zone === spotTag) w *= 2.2;
    if (boost && boost[f.id]) w *= boost[f.id];
    return Math.max(w, 0.01);
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) return pool[i]; }
  return pool[pool.length - 1];
}

// 隨機尺寸：回傳 { len, weight, sizeClass }
export function rollSize(f, bonus = 0, rng = Math.random) {
  let r = Math.pow(rng(), 1.6 - Math.min(0.5, bonus));
  if (rng() < 0.03 + bonus * 0.05) r = 0.97 + rng() * 0.03;
  const len = f.len[0] + (f.len[1] - f.len[0]) * r;
  const weight = f.wt[0] + (f.wt[1] - f.wt[0]) * Math.pow(r, 2.2);
  const sizeClass = r > 0.96 ? 'CROWN' : r > 0.7 ? 'L' : r > 0.35 ? 'M' : 'S';
  return { len: Math.round(len * 10) / 10, weight: Math.round(weight * 100) / 100, sizeClass, r };
}

export const SIZE_NAMES = { S: '小型', M: '中型', L: '大型', CROWN: '👑 皇冠巨物' };

export function salePrice(f, size) {
  const mult = { S: 0.75, M: 1, L: 1.45, CROWN: 2.6 }[size.sizeClass] || 1;
  return Math.round(f.price * mult * (0.85 + size.r * 0.3));
}

// 水族箱養魚長大：pct 成長比例；over = 可突破體型上限（魔法藥水）
export function growFish(c, pct, over = false) {
  const f = FISH_BY_ID[c.id]; if (!f) return 0;
  c.len0 ??= c.len;
  const cap = f.len[1] * (over ? 1.6 : 1.3);
  const before = c.len;
  c.len = Math.round(Math.min(Math.max(cap, before), before * (1 + pct)) * 10) / 10;
  const r = Math.max(0, (c.len - f.len[0]) / (f.len[1] - f.len[0]));
  c.weight = Math.round((f.wt[0] + (f.wt[1] - f.wt[0]) * Math.pow(r, 2.2)) * 100) / 100;
  c.size = r > 0.96 ? 'CROWN' : r > 0.7 ? 'L' : r > 0.35 ? 'M' : 'S';
  c.price = Math.round(salePrice(f, { sizeClass: c.size, r: Math.min(r, 1.8) }) * ({ gold: 3, albino: 2.5, melan: 2, jade: 3.5 }[c.v] || 1));
  return Math.round((c.len - before) * 10) / 10;
}
