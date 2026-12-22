// 釣具商店：釣竿、捲線器、釣線、浮標、魚餌、服飾（地圖通行證價格見 MapRegistry）
export const RODS = [
  { id: 'rod_bamboo', name: '竹製手竿', tier: 0, price: 0, cast: 15, strength: 1.0, dmg: 1.0, desc: '爺爺傳下來的老竹竿，輕巧但承受不了大魚。' },
  { id: 'rod_glass', name: '玻璃纖維竿', tier: 1, price: 900, cast: 21, strength: 1.3, dmg: 1.15, desc: '韌性佳、價格親民的入門路亞竿。' },
  { id: 'rod_telescopic', name: '伸縮旅行竿', tier: 1, price: 1300, cast: 22, strength: 1.25, dmg: 1.2, perk: 'luck', desc: '收起來只有 40 公分，旅行必備。到處都撿得到好東西：寶物機率加倍。' },
  { id: 'rod_ultralight', name: '超輕量溪流竿', tier: 1, price: 1800, cast: 24, strength: 1.2, dmg: 1.25, perk: 'bubble', desc: '只有 68 克的溪流專用竿，拋投精準，完美拋竿判定範圍變大。' },
  { id: 'rod_carbon', name: '碳纖維路亞竿', tier: 2, price: 3600, cast: 28, strength: 1.65, dmg: 1.35, desc: '高模量碳纖維，靈敏度與拋投距離大幅提升。' },
  { id: 'rod_sakura', name: '櫻花漆藝竿', tier: 2, price: 6800, cast: 27, strength: 1.8, dmg: 1.5, perk: 'jump', desc: '職人手工上漆的櫻花紋竹竿，竿尖反應細膩，魚躍時壓竿時間更充裕。' },
  { id: 'rod_ice', name: '冰釣短竿', tier: 2, price: 8200, cast: 24, strength: 2.0, dmg: 1.6, perk: 'calm', desc: '極地釣客愛用的短竿，手感扎實，魚暴衝前的預警時間更長。' },
  { id: 'rod_deep', name: '深海重型拖釣竿', tier: 3, price: 10500, cast: 32, strength: 2.3, dmg: 1.65, desc: '為鮪魚與劍旗魚設計的重型竿，腰力十足。' },
  { id: 'rod_titan', name: '鈦合金巨物竿', tier: 3, price: 18000, cast: 34, strength: 2.7, dmg: 1.8, perk: 'size', desc: '專為怪物級大魚打造，上鉤的魚體型普遍更大。' },
  { id: 'rod_mythril', name: '星光秘銀神竿', tier: 4, price: 28000, cast: 40, strength: 3.1, dmg: 2.1, desc: '以星塵秘銀鍛造，竿身會隨張力發出微光。傳說能釣起雲鯨。' },
  { id: 'rod_dragon', name: '龍骨神竿', tier: 4, price: 46000, cast: 44, strength: 3.6, dmg: 2.4, perk: 'size', desc: '以古龍脊骨打磨而成的傳說之竿，上鉤的魚體型普遍更大。' },
];
export const REELS = [
  { id: 'reel_basic', name: '基本紡車輪', price: 0, speed: 1, cool: 1, desc: '簡單可靠的紡車式捲線器。' },
  { id: 'reel_smooth', name: '精密培林捲線器', price: 1500, speed: 1.25, cool: 1.25, desc: '多顆不鏽鋼培林，收線順暢、張力回落更快。' },
  { id: 'reel_fly', name: '復古飛蠅輪', price: 2600, speed: 1.3, cool: 1.5, perk: 'jump', desc: '經典的木紋飛蠅捲線器，魚躍出水面時壓竿時間更充裕。' },
  { id: 'reel_baitcast', name: '雙軸鼓式捲線器', price: 3200, speed: 1.5, cool: 1.2, perk: 'calm', desc: '拇指控線的鼓式輪，大魚暴衝前的預警時間更長。' },
  { id: 'reel_drag', name: '強力碳纖剎車輪', price: 5200, speed: 1.4, cool: 1.6, desc: '碳纖維剎車片，大魚暴衝時能有效卸力。' },
  { id: 'reel_abyss', name: '深淵電動捲線器', price: 15000, speed: 1.85, cool: 2.0, desc: '深海作釣專用的電動輪，收線速度驚人。' },
  { id: 'reel_gold', name: '黃金典藏捲線器', price: 24000, speed: 2.1, cool: 2.2, perk: 'coin', desc: '限量鍍金的收藏級捲線器，識貨的收購商會多付 10%。' },
  { id: 'reel_crystal', name: '水晶星辰捲線器', price: 36000, speed: 2.4, cool: 2.5, perk: 'escape', desc: '透明水晶打造、裡面流轉著星光，線鬆了魚也不容易脫鉤。' },
];
export const LINES = [
  { id: 'line_mono', name: '尼龍單絲線', price: 0, durability: 1, stealth: 0, desc: '最基本的尼龍線，耐磨但容易被警覺的魚發現。' },
  { id: 'line_fluoro', name: '碳氟隱形線', price: 1300, durability: 1.15, stealth: 0.45, desc: '折射率接近水，讓高警覺性魚類降低戒心。' },
  { id: 'line_neon', name: '夜光螢光線', price: 1800, durability: 1.2, stealth: 0.15, perk: 'bubble', desc: '在暗處會發光的釣線，拋投更準，完美拋竿判定範圍變大。' },
  { id: 'line_rainbow', name: '彩虹螢光線', price: 2400, durability: 1.3, stealth: 0.1, perk: 'jump', desc: '七彩螢光的醒目釣線，看清魚的動向，壓竿時間更充裕。' },
  { id: 'line_pe', name: 'PE 八股編織線', price: 4200, durability: 1.55, stealth: 0.2, desc: '超高強度，能承受更大的瞬間張力。' },
  { id: 'line_ghost', name: '幽靈極細線', price: 13000, durability: 1.85, stealth: 0.8, desc: '近乎透明又極其強韌，傳說級釣手的選擇。' },
  { id: 'line_dragon', name: '龍鬚金線', price: 22000, durability: 2.3, stealth: 0.6, perk: 'escape', desc: '傳說以龍鬚編成的金線，線鬆了魚也不容易脫鉤。' },
  { id: 'line_silk', name: '天蠶絲線', price: 30000, durability: 2.6, stealth: 0.9, perk: 'coin', desc: '傳說中的天蠶吐絲，幾乎看不見又極其強韌。高級漁獲收購價 +10%。' },
];
export const BOBBERS = [
  { id: 'bob_std', name: '標準浮標', price: 0, window: 0, sonar: false, color: 0xff3a2a, glow: 0, desc: '紅白經典浮標。' },
  { id: 'bob_duck', name: '小黃鴨浮標', price: 450, window: 0.05, sonar: false, color: 0xffd23a, glow: 0, perk: 'luck', desc: '可愛的小鴨子浮標，據說會帶來好運：撈到寶物的機率加倍。' },
  { id: 'bob_bamboo', name: '竹節浮標', price: 900, window: 0.08, sonar: false, color: 0xc8a860, glow: 0, desc: '手工削製的竹節浮標，吃水穩定，判定時間 +0.08 秒。' },
  { id: 'bob_glow', name: '夜光浮標', price: 700, window: 0.08, sonar: false, color: 0x7aff7a, glow: 2.5, desc: '夜晚也看得清楚，咬鉤判定時間 +0.08 秒。' },
  { id: 'bob_feather', name: '孔雀羽浮標', price: 2000, window: 0.1, sonar: false, color: 0x2ac0a0, glow: 0, perk: 'bubble', desc: '孔雀羽毛做的傳統浮標，靈敏又漂亮，完美拋竿判定範圍變大。' },
  { id: 'bob_sonar', name: '聲納感應浮標', price: 3200, window: 0.12, sonar: true, color: 0x3ac8ff, glow: 1.5, desc: '顯示水下魚影接近與稀有度提示，判定時間 +0.12 秒。' },
  { id: 'bob_lantern', name: '孔明燈浮標', price: 5500, window: 0.15, sonar: true, color: 0xff9a3a, glow: 3, perk: 'size', desc: '像小天燈一樣溫暖發光，吸引大型魚靠近。附聲納。' },
  { id: 'bob_koi', name: '錦鯉浮標', price: 7200, window: 0.17, sonar: true, color: 0xff5a3a, glow: 0.6, perk: 'luck', desc: '紅白錦鯉造型，招財又招寶：寶物機率加倍，附聲納。' },
  { id: 'bob_star', name: '流星浮標', price: 12000, window: 0.22, sonar: true, color: 0xffe05a, glow: 3, perk: 'size', desc: '會閃爍的星星浮標，吸引大型魚靠近。附聲納。' },
  { id: 'bob_aurora', name: '極光特效浮標', price: 9000, window: 0.2, sonar: true, color: 0xc08aff, glow: 4, desc: '散發極光粒子的華麗浮標，完美刺魚判定放寬。' },
];
export const BAITS = [
  { id: 'bait_worm', name: '蚯蚓', price: 0, pack: 0, infinite: true, desc: '萬用基本餌，無限使用。', effect: {} },
  { id: 'bait_mealworm', name: '麵包蟲', price: 80, pack: 10, desc: '罕見魚咬鉤率 +40%，等待時間 -15%。', effect: { uncommon: 1.4, wait: 0.85 } },
  { id: 'bait_corn', name: '甜玉米粒', price: 40, pack: 20, desc: '鯉科魚的最愛，咬鉤速度 +30%。', effect: { wait: 0.7 } },
  { id: 'bait_bread', name: '吐司麵包球', price: 30, pack: 20, desc: '捏成小球的白吐司，便宜又好用，咬鉤速度 +20%。', effect: { wait: 0.8 } },
  { id: 'bait_liver', name: '雞肝蝦餌', price: 60, pack: 20, desc: '釣蝦場必備的雞肝：咬餌速度 +40%，上鉤的蝦更大隻。', effect: { wait: 0.6, size: 0.08 } },
  { id: 'bait_cheese', name: '起司塊', price: 160, pack: 10, desc: '香味濃郁，罕見魚 +60%。', effect: { uncommon: 1.6 } },
  { id: 'bait_shrimp', name: '活溪蝦', price: 120, pack: 10, desc: '淡水魚咬鉤率 +40%、稀有魚 +25%。', effect: { fresh: 1.4, rare: 1.25, wait: 0.9 } },
  { id: 'bait_krill', name: '南極磷蝦', price: 180, pack: 10, desc: '海水魚咬鉤率 +60%、稀有魚 +30%。', effect: { sea: 1.6, rare: 1.3 } },
  { id: 'bait_squid', name: '魷魚切片', price: 220, pack: 10, desc: '海水魚 +40%，上鉤的魚體型更大。', effect: { sea: 1.4, size: 0.12 } },
  { id: 'bait_cricket', name: '螢光蟋蟀', price: 300, pack: 10, desc: '夜晚稀有魚咬鉤率 +80%。', effect: { night: 1.8, uncommon: 1.2 } },
  { id: 'bait_firefly', name: '螢火蟲燈餌', price: 650, pack: 5, desc: '會發光的特製餌，夜晚稀有魚 +120%。', effect: { night: 2.2, rare: 1.15 } },
  { id: 'bait_crab', name: '小螃蟹', price: 420, pack: 8, desc: '大型海水魚的最愛：海水魚 +50%，體型更大。', effect: { sea: 1.5, size: 0.18 } },
  { id: 'bait_golden', name: '黃金亮片', price: 900, pack: 3, desc: '閃閃發亮的亮片，撈到寶物的機率大增。', effect: { treasure: 0.3, wait: 0.9 } },
  { id: 'bait_lure', name: '發光路亞', price: 2600, pack: 0, infinite: true, desc: '可重複使用。稀有以上 +35%，夜晚再 +50%。', effect: { rare: 1.35, night: 1.5, wait: 0.9 } },
  { id: 'bait_frog', name: '仿生青蛙路亞', price: 4800, pack: 0, infinite: true, desc: '可重複使用。稀有以上 +50%，大魚機率提升。', effect: { rare: 1.5, size: 0.15 } },
  { id: 'bait_spinner', name: '旋轉亮片路亞', price: 3800, pack: 0, infinite: true, desc: '可重複使用。轉動的亮片閃閃發光：寶物機率提升、咬鉤更快。', effect: { treasure: 0.12, wait: 0.85 } },
  { id: 'bait_king', name: '魚王秘製餌', price: 1500, pack: 1, desc: '傳說魚王咬鉤率 +300%（單次使用）。', effect: { legend: 4, rare: 1.5, wait: 1.2 } },
];
// 道具：消耗品（購買即獲得，於「道具」分頁啟用，持續 N 次拋竿）與永久裝備
export const TOOLS = [
  { id: 'tool_chum', name: '誘魚粉', price: 150, casts: 5, desc: '撒在水裡吸引魚群：接下來 5 次拋竿，咬鉤速度 +40%。', buff: { wait: 0.6 } },
  { id: 'tool_charm', name: '幸運御守', price: 1200, casts: 10, desc: '神社求來的釣運御守：接下來 10 次拋竿，稀有魚 +30%。', buff: { rare: 1.3 } },
  { id: 'tool_thermos', name: '熱可可保溫瓶', price: 400, casts: 8, desc: '喝口熱可可冷靜一下：接下來 8 次搏魚，暴衝預警時間更長。', buff: { calm: true } },
  { id: 'tool_magnet', name: '尋寶磁鐵', price: 600, casts: 5, desc: '綁在線上的強力磁鐵：接下來 5 次拋竿，35% 機率撈到寶物。', buff: { treasure: 0.35 } },
  { id: 'tool_energy', name: '能量飲料', price: 250, casts: 5, desc: '收線更有力：接下來 5 次搏魚，收線速度 +25%。', buff: { reel: 1.25 } },
  { id: 'tool_lamp', name: '集魚燈', price: 700, casts: 6, desc: '照亮水面吸引魚群：接下來 6 次拋竿，咬鉤速度 +50%（夜晚特別好用）。', buff: { wait: 0.5 } },
  { id: 'tool_map', name: '藏寶圖', price: 900, casts: 4, desc: '標著寶物位置的古老地圖：接下來 4 次拋竿，45% 機率撈到寶物。', buff: { treasure: 0.45 } },
  { id: 'tool_bell', name: '竿梢鈴鐺', price: 1500, permanent: true, desc: '永久道具：魚真正吃餌、浮標沉到黃線時，竿尖鈴鐺會「叮」一聲。新手好幫手。' },
  { id: 'tool_umbrella', name: '大釣魚傘', price: 2200, permanent: true, desc: '永久道具：雨天、雪天也能專心釣魚，壞天氣時稀有魚 +25%。' },
  { id: 'tool_cooler', name: '大容量冰箱', price: 3500, permanent: true, desc: '永久道具：漁獲箱容量從 40 條加大到 80 條。' },
  { id: 'tool_net', name: '大抄網', price: 1800, permanent: true, desc: '永久道具：魚拉到 3 公尺內就能直接撈起，不用拉到腳邊。' },
  { id: 'tool_finder', name: '手持魚群探測器', price: 2500, permanent: true, desc: '永久道具：魚一咬鉤，就會顯示是哪種魚、稀有度多少。' },
  { id: 'tool_tacklebox', name: '職人釣具箱', price: 5000, permanent: true, desc: '永久道具：每次釣到魚有 15% 機率額外獲得一份隨機魚餌。' },
];
// 料理：烤魚小遊戲用的調味料（消耗品，一次料理用一份）與永久廚具
export const COOK_ITEMS = [
  { id: 'cook_salt', name: '海鹽', price: 0, infinite: true, mult: 1.0, desc: '最基本的調味，烤魚的本味。（無限使用）' },
  { id: 'cook_lemon', name: '檸檬', price: 60, pack: 5, mult: 1.15, desc: '擠上檸檬汁，清爽解膩。料理價值 +15%。' },
  { id: 'cook_soy', name: '醬油', price: 90, pack: 5, mult: 1.2, desc: '日式醬燒風味。料理價值 +20%。' },
  { id: 'cook_herb', name: '迷迭香', price: 150, pack: 5, mult: 1.3, desc: '香草烤魚，香氣四溢。料理價值 +30%。' },
  { id: 'cook_chili', name: '辣椒粉', price: 120, pack: 5, mult: 1.25, buff: 'reel', desc: '吃了全身發熱！料理價值 +25%，美味料理會讓收線速度提升。' },
  { id: 'cook_bbq', name: '秘製燒烤醬', price: 400, pack: 3, mult: 1.6, desc: '老闆的獨門配方。料理價值 +60%。' },
  { id: 'cook_grill', name: '鑄鐵烤網', price: 2400, permanent: true, desc: '永久廚具：受熱更均勻，「完美熟度」範圍變寬。' },
  { id: 'cook_fan', name: '竹編扇', price: 800, permanent: true, desc: '永久廚具：搧火更有力，火候更好控制。' },
];

// 吃自己烤的魚獲得的料理加持（存在 buffs 裡，持續 N 次拋竿）
// 我的家・水族箱用品：飼料（消耗）、裝飾（永久）、水族箱升級（容量）
export const HOME_ITEMS = [
  { id: 'food_flakes', kind: 'food', name: '綜合魚飼料', price: 80, pack: 10, grow: 0.03, desc: '每次餵食讓魚長大約 3%。' },
  { id: 'food_premium', kind: 'food', name: '高級紅蟲', price: 320, pack: 10, grow: 0.07, desc: '營養滿點，每次讓魚長大約 7%。' },
  { id: 'food_magic', kind: 'food', name: '魔法成長藥水', price: 900, pack: 3, grow: 0.16, desc: '閃閃發光的秘藥，一次長大約 16%，還能突破體型上限。', over: true },
  { id: 'decor_coral', kind: 'decor', name: '繽紛珊瑚礁', price: 500, desc: '粉橘色的珊瑚叢，水族箱瞬間熱鬧起來。' },
  { id: 'decor_castle', kind: 'decor', name: '沉沒古堡', price: 900, desc: '長滿苔蘚的石砌城堡，魚會在塔間穿梭。' },
  { id: 'decor_chest', kind: 'decor', name: '海盜寶箱', price: 1200, desc: '會一開一合吐泡泡的寶箱，滿滿金幣。' },
  { id: 'decor_driftwood', kind: 'decor', name: '青苔沉木', price: 400, desc: '扭曲的老沉木掛著青苔，自然風造景。' },
  { id: 'decor_lights', kind: 'decor', name: '幻彩 LED 燈', price: 700, desc: '燈光會緩緩變換顏色，晚上最漂亮。' },
  { id: 'aqua_lv2', kind: 'tank', level: 2, cap: 12, name: '中型水族箱', price: 3000, desc: '升級成 12 條容量的大缸，附實木底櫃。' },
  { id: 'aqua_lv3', kind: 'tank', level: 3, cap: 20, name: '豪華全景水族箱', price: 12000, desc: '金邊全景巨缸，容量 20 條，燈光與水流全面升級。' },
];
export const TANK_CAP = { 1: 6, 2: 12, 3: 20 };

export const MEALS = [
  { id: 'meal_perfect', name: '完美烤魚加持', buff: { rare: 1.3, wait: 0.85 } },
  { id: 'meal_good', name: '烤魚加持', buff: { rare: 1.15 } },
  { id: 'meal_chili', name: '麻辣烤魚加持', buff: { reel: 1.25, rare: 1.1 } },
  // 地圖小互動給的每日小加持
  { id: 'treat_tea', name: '薄荷茶提神', buff: { wait: 0.85 } },
  { id: 'treat_fire', name: '營火暖身', buff: { reel: 1.15 } },
  { id: 'treat_wish', name: '許願加持', buff: { rare: 1.15 } },
  { id: 'treat_flute', name: '笛聲引魚', buff: { wait: 0.88 } },
  { id: 'treat_drink', name: '冰飲提神', buff: { reel: 1.1 } },
  { id: 'treat_egg', name: '溫泉蛋補元氣', buff: { reel: 1.1, rare: 1.08 } },
];

export const PERK_NAMES = { bubble: '完美拋竿範圍↑', jump: '壓竿時間↑', size: '大魚機率↑', calm: '暴衝預警↑', coin: '收購價 +10%', escape: '不易脫鉤', luck: '寶物機率 ×2' };

export const OUTFITS = [
  { id: 'jacket', slot: 'top', name: '防風外套', price: 800 },
  { id: 'hoodie', slot: 'top', name: '連帽衫', price: 600 },
  { id: 'beanie', slot: 'hat', name: '毛帽', price: 350 },
  { id: 'bucket', slot: 'hat', name: '漁夫帽', price: 450 },
  { id: 'glasses', slot: 'glasses', name: '偏光太陽眼鏡', price: 500 },
];

export const ALL_GEAR = Object.fromEntries([...RODS, ...REELS, ...LINES, ...BOBBERS, ...BAITS, ...TOOLS, ...COOK_ITEMS, ...MEALS].map((x) => [x.id, x]));
export const gear = (id) => ALL_GEAR[id];
