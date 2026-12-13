// 釣具商店：釣竿、捲線器、釣線、浮標、魚餌、服飾（地圖通行證價格見 MapRegistry）
export const RODS = [
  { id: 'rod_bamboo', name: '竹製手竿', tier: 0, price: 0, cast: 15, strength: 1.0, dmg: 1.0, desc: '爺爺傳下來的老竹竿，輕巧但承受不了大魚。' },
  { id: 'rod_glass', name: '玻璃纖維竿', tier: 1, price: 900, cast: 21, strength: 1.3, dmg: 1.15, desc: '韌性佳、價格親民的入門路亞竿。' },
  { id: 'rod_ultralight', name: '超輕量溪流竿', tier: 1, price: 1800, cast: 24, strength: 1.2, dmg: 1.25, perk: 'bubble', desc: '只有 68 克的溪流專用竿，拋投精準，完美拋竿判定範圍變大。' },
  { id: 'rod_carbon', name: '碳纖維路亞竿', tier: 2, price: 3600, cast: 28, strength: 1.65, dmg: 1.35, desc: '高模量碳纖維，靈敏度與拋投距離大幅提升。' },
  { id: 'rod_sakura', name: '櫻花漆藝竿', tier: 2, price: 6800, cast: 27, strength: 1.8, dmg: 1.5, perk: 'jump', desc: '職人手工上漆的櫻花紋竹竿，竿尖反應細膩，魚躍時壓竿時間更充裕。' },
  { id: 'rod_deep', name: '深海重型拖釣竿', tier: 3, price: 10500, cast: 32, strength: 2.3, dmg: 1.65, desc: '為鮪魚與劍旗魚設計的重型竿，腰力十足。' },
  { id: 'rod_titan', name: '鈦合金巨物竿', tier: 3, price: 18000, cast: 34, strength: 2.7, dmg: 1.8, perk: 'size', desc: '專為怪物級大魚打造，上鉤的魚體型普遍更大。' },
  { id: 'rod_mythril', name: '星光秘銀神竿', tier: 4, price: 28000, cast: 40, strength: 3.1, dmg: 2.1, desc: '以星塵秘銀鍛造，竿身會隨張力發出微光。傳說能釣起雲鯨。' },
];
export const REELS = [
  { id: 'reel_basic', name: '基本紡車輪', price: 0, speed: 1, cool: 1, desc: '簡單可靠的紡車式捲線器。' },
  { id: 'reel_smooth', name: '精密培林捲線器', price: 1500, speed: 1.25, cool: 1.25, desc: '多顆不鏽鋼培林，收線順暢、張力回落更快。' },
  { id: 'reel_baitcast', name: '雙軸鼓式捲線器', price: 3200, speed: 1.5, cool: 1.2, perk: 'calm', desc: '拇指控線的鼓式輪，大魚暴衝前的預警時間更長。' },
  { id: 'reel_drag', name: '強力碳纖剎車輪', price: 5200, speed: 1.4, cool: 1.6, desc: '碳纖維剎車片，大魚暴衝時能有效卸力。' },
  { id: 'reel_abyss', name: '深淵電動捲線器', price: 15000, speed: 1.85, cool: 2.0, desc: '深海作釣專用的電動輪，收線速度驚人。' },
  { id: 'reel_gold', name: '黃金典藏捲線器', price: 24000, speed: 2.1, cool: 2.2, perk: 'coin', desc: '限量鍍金的收藏級捲線器，識貨的收購商會多付 10%。' },
];
export const LINES = [
  { id: 'line_mono', name: '尼龍單絲線', price: 0, durability: 1, stealth: 0, desc: '最基本的尼龍線，耐磨但容易被警覺的魚發現。' },
  { id: 'line_fluoro', name: '碳氟隱形線', price: 1300, durability: 1.15, stealth: 0.45, desc: '折射率接近水，讓高警覺性魚類降低戒心。' },
  { id: 'line_rainbow', name: '彩虹螢光線', price: 2400, durability: 1.3, stealth: 0.1, perk: 'jump', desc: '七彩螢光的醒目釣線，看清魚的動向，壓竿時間更充裕。' },
  { id: 'line_pe', name: 'PE 八股編織線', price: 4200, durability: 1.55, stealth: 0.2, desc: '超高強度，能承受更大的瞬間張力。' },
  { id: 'line_ghost', name: '幽靈極細線', price: 13000, durability: 1.85, stealth: 0.8, desc: '近乎透明又極其強韌，傳說級釣手的選擇。' },
  { id: 'line_dragon', name: '龍鬚金線', price: 22000, durability: 2.3, stealth: 0.6, perk: 'escape', desc: '傳說以龍鬚編成的金線，線鬆了魚也不容易脫鉤。' },
];
export const BOBBERS = [
  { id: 'bob_std', name: '標準浮標', price: 0, window: 0, sonar: false, color: 0xff3a2a, glow: 0, desc: '紅白經典浮標。' },
  { id: 'bob_duck', name: '小黃鴨浮標', price: 450, window: 0.05, sonar: false, color: 0xffd23a, glow: 0, perk: 'luck', desc: '可愛的小鴨子浮標，據說會帶來好運：撈到寶物的機率加倍。' },
  { id: 'bob_glow', name: '夜光浮標', price: 700, window: 0.08, sonar: false, color: 0x7aff7a, glow: 2.5, desc: '夜晚也看得清楚，咬鉤判定時間 +0.08 秒。' },
  { id: 'bob_feather', name: '孔雀羽浮標', price: 2000, window: 0.1, sonar: false, color: 0x2ac0a0, glow: 0, perk: 'bubble', desc: '孔雀羽毛做的傳統浮標，靈敏又漂亮，完美拋竿判定範圍變大。' },
  { id: 'bob_sonar', name: '聲納感應浮標', price: 3200, window: 0.12, sonar: true, color: 0x3ac8ff, glow: 1.5, desc: '顯示水下魚影接近與稀有度提示，判定時間 +0.12 秒。' },
  { id: 'bob_lantern', name: '孔明燈浮標', price: 5500, window: 0.15, sonar: true, color: 0xff9a3a, glow: 3, perk: 'size', desc: '像小天燈一樣溫暖發光，吸引大型魚靠近。附聲納。' },
  { id: 'bob_aurora', name: '極光特效浮標', price: 9000, window: 0.2, sonar: true, color: 0xc08aff, glow: 4, desc: '散發極光粒子的華麗浮標，完美刺魚判定放寬。' },
];
export const BAITS = [
  { id: 'bait_worm', name: '蚯蚓', price: 0, pack: 0, infinite: true, desc: '萬用基本餌，無限使用。', effect: {} },
  { id: 'bait_mealworm', name: '麵包蟲', price: 80, pack: 10, desc: '罕見魚咬鉤率 +40%，等待時間 -15%。', effect: { uncommon: 1.4, wait: 0.85 } },
  { id: 'bait_corn', name: '甜玉米粒', price: 40, pack: 20, desc: '鯉科魚的最愛，咬鉤速度 +30%。', effect: { wait: 0.7 } },
  { id: 'bait_shrimp', name: '活溪蝦', price: 120, pack: 10, desc: '淡水魚咬鉤率 +40%、稀有魚 +25%。', effect: { fresh: 1.4, rare: 1.25, wait: 0.9 } },
  { id: 'bait_krill', name: '南極磷蝦', price: 180, pack: 10, desc: '海水魚咬鉤率 +60%、稀有魚 +30%。', effect: { sea: 1.6, rare: 1.3 } },
  { id: 'bait_squid', name: '魷魚切片', price: 220, pack: 10, desc: '海水魚 +40%，上鉤的魚體型更大。', effect: { sea: 1.4, size: 0.12 } },
  { id: 'bait_cricket', name: '螢光蟋蟀', price: 300, pack: 10, desc: '夜晚稀有魚咬鉤率 +80%。', effect: { night: 1.8, uncommon: 1.2 } },
  { id: 'bait_golden', name: '黃金亮片', price: 900, pack: 3, desc: '閃閃發亮的亮片，撈到寶物的機率大增。', effect: { treasure: 0.3, wait: 0.9 } },
  { id: 'bait_lure', name: '發光路亞', price: 2600, pack: 0, infinite: true, desc: '可重複使用。稀有以上 +35%，夜晚再 +50%。', effect: { rare: 1.35, night: 1.5, wait: 0.9 } },
  { id: 'bait_frog', name: '仿生青蛙路亞', price: 4800, pack: 0, infinite: true, desc: '可重複使用。稀有以上 +50%，大魚機率提升。', effect: { rare: 1.5, size: 0.15 } },
  { id: 'bait_king', name: '魚王秘製餌', price: 1500, pack: 1, desc: '傳說魚王咬鉤率 +300%（單次使用）。', effect: { legend: 4, rare: 1.5, wait: 1.2 } },
];
// 道具：消耗品（購買即獲得，於「道具」分頁啟用，持續 N 次拋竿）與永久裝備
export const TOOLS = [
  { id: 'tool_chum', name: '誘魚粉', price: 150, casts: 5, desc: '撒在水裡吸引魚群：接下來 5 次拋竿，咬鉤速度 +40%。', buff: { wait: 0.6 } },
  { id: 'tool_charm', name: '幸運御守', price: 1200, casts: 10, desc: '神社求來的釣運御守：接下來 10 次拋竿，稀有魚 +30%。', buff: { rare: 1.3 } },
  { id: 'tool_thermos', name: '熱可可保溫瓶', price: 400, casts: 8, desc: '喝口熱可可冷靜一下：接下來 8 次搏魚，暴衝預警時間更長。', buff: { calm: true } },
  { id: 'tool_magnet', name: '尋寶磁鐵', price: 600, casts: 5, desc: '綁在線上的強力磁鐵：接下來 5 次拋竿，35% 機率撈到寶物。', buff: { treasure: 0.35 } },
  { id: 'tool_energy', name: '能量飲料', price: 250, casts: 5, desc: '收線更有力：接下來 5 次搏魚，收線速度 +25%。', buff: { reel: 1.25 } },
  { id: 'tool_net', name: '大抄網', price: 1800, permanent: true, desc: '永久道具：魚拉到 3 公尺內就能直接撈起，不用拉到腳邊。' },
  { id: 'tool_finder', name: '手持魚群探測器', price: 2500, permanent: true, desc: '永久道具：魚一咬鉤，就會顯示是哪種魚、稀有度多少。' },
  { id: 'tool_tacklebox', name: '職人釣具箱', price: 5000, permanent: true, desc: '永久道具：每次釣到魚有 15% 機率額外獲得一份隨機魚餌。' },
];
export const PERK_NAMES = { bubble: '完美拋竿範圍↑', jump: '壓竿時間↑', size: '大魚機率↑', calm: '暴衝預警↑', coin: '收購價 +10%', escape: '不易脫鉤', luck: '寶物機率 ×2' };

export const OUTFITS = [
  { id: 'jacket', slot: 'top', name: '防風外套', price: 800 },
  { id: 'hoodie', slot: 'top', name: '連帽衫', price: 600 },
  { id: 'beanie', slot: 'hat', name: '毛帽', price: 350 },
  { id: 'bucket', slot: 'hat', name: '漁夫帽', price: 450 },
  { id: 'glasses', slot: 'glasses', name: '偏光太陽眼鏡', price: 500 },
];

export const ALL_GEAR = Object.fromEntries([...RODS, ...REELS, ...LINES, ...BOBBERS, ...BAITS, ...TOOLS].map((x) => [x.id, x]));
export const gear = (id) => ALL_GEAR[id];
