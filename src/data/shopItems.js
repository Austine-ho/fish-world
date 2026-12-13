// 釣具商店：釣竿、捲線器、釣線、浮標、魚餌、服飾（地圖通行證價格見 MapRegistry）
export const RODS = [
  { id: 'rod_bamboo', name: '竹製手竿', tier: 0, price: 0, cast: 15, strength: 1.0, dmg: 1.0, desc: '爺爺傳下來的老竹竿，輕巧但承受不了大魚。' },
  { id: 'rod_glass', name: '玻璃纖維竿', tier: 1, price: 900, cast: 21, strength: 1.3, dmg: 1.15, desc: '韌性佳、價格親民的入門路亞竿。' },
  { id: 'rod_carbon', name: '碳纖維路亞竿', tier: 2, price: 3600, cast: 28, strength: 1.65, dmg: 1.35, desc: '高模量碳纖維，靈敏度與拋投距離大幅提升。' },
  { id: 'rod_deep', name: '深海重型拖釣竿', tier: 3, price: 10500, cast: 32, strength: 2.3, dmg: 1.65, desc: '為鮪魚與劍旗魚設計的重型竿，腰力十足。' },
  { id: 'rod_mythril', name: '星光秘銀神竿', tier: 4, price: 28000, cast: 40, strength: 3.1, dmg: 2.1, desc: '以星塵秘銀鍛造，竿身會隨張力發出微光。傳說能釣起雲鯨。' },
];
export const REELS = [
  { id: 'reel_basic', name: '基本紡車輪', price: 0, speed: 1, cool: 1, desc: '簡單可靠的紡車式捲線器。' },
  { id: 'reel_smooth', name: '精密培林捲線器', price: 1500, speed: 1.25, cool: 1.25, desc: '多顆不鏽鋼培林，收線順暢、張力回落更快。' },
  { id: 'reel_drag', name: '強力碳纖剎車輪', price: 5200, speed: 1.4, cool: 1.6, desc: '碳纖維剎車片，大魚暴衝時能有效卸力。' },
  { id: 'reel_abyss', name: '深淵電動捲線器', price: 15000, speed: 1.85, cool: 2.0, desc: '深海作釣專用的電動輪，收線速度驚人。' },
];
export const LINES = [
  { id: 'line_mono', name: '尼龍單絲線', price: 0, durability: 1, stealth: 0, desc: '最基本的尼龍線，耐磨但容易被警覺的魚發現。' },
  { id: 'line_fluoro', name: '碳氟隱形線', price: 1300, durability: 1.15, stealth: 0.45, desc: '折射率接近水，讓高警覺性魚類降低戒心。' },
  { id: 'line_pe', name: 'PE 八股編織線', price: 4200, durability: 1.55, stealth: 0.2, desc: '超高強度，能承受更大的瞬間張力。' },
  { id: 'line_ghost', name: '幽靈極細線', price: 13000, durability: 1.85, stealth: 0.8, desc: '近乎透明又極其強韌，傳說級釣手的選擇。' },
];
export const BOBBERS = [
  { id: 'bob_std', name: '標準浮標', price: 0, window: 0, sonar: false, color: 0xff3a2a, glow: 0, desc: '紅白經典浮標。' },
  { id: 'bob_glow', name: '夜光浮標', price: 700, window: 0.08, sonar: false, color: 0x7aff7a, glow: 2.5, desc: '夜晚也看得清楚，咬鉤判定時間 +0.08 秒。' },
  { id: 'bob_sonar', name: '聲納感應浮標', price: 3200, window: 0.12, sonar: true, color: 0x3ac8ff, glow: 1.5, desc: '顯示水下魚影接近與稀有度提示，判定時間 +0.12 秒。' },
  { id: 'bob_aurora', name: '極光特效浮標', price: 9000, window: 0.2, sonar: true, color: 0xc08aff, glow: 4, desc: '散發極光粒子的華麗浮標，完美刺魚判定放寬。' },
];
export const BAITS = [
  { id: 'bait_worm', name: '蚯蚓', price: 0, pack: 0, infinite: true, desc: '萬用基本餌，無限使用。', effect: {} },
  { id: 'bait_mealworm', name: '麵包蟲', price: 80, pack: 10, desc: '罕見魚咬鉤率 +40%，等待時間 -15%。', effect: { uncommon: 1.4, wait: 0.85 } },
  { id: 'bait_krill', name: '南極磷蝦', price: 180, pack: 10, desc: '海水魚咬鉤率 +60%、稀有魚 +30%。', effect: { sea: 1.6, rare: 1.3 } },
  { id: 'bait_lure', name: '發光路亞', price: 2600, pack: 0, infinite: true, desc: '可重複使用。稀有以上 +35%，夜晚再 +50%。', effect: { rare: 1.35, night: 1.5, wait: 0.9 } },
  { id: 'bait_king', name: '魚王秘製餌', price: 1500, pack: 1, desc: '傳說魚王咬鉤率 +300%（單次使用）。', effect: { legend: 4, rare: 1.5, wait: 1.2 } },
];
export const OUTFITS = [
  { id: 'jacket', slot: 'top', name: '防風外套', price: 800 },
  { id: 'hoodie', slot: 'top', name: '連帽衫', price: 600 },
  { id: 'beanie', slot: 'hat', name: '毛帽', price: 350 },
  { id: 'bucket', slot: 'hat', name: '漁夫帽', price: 450 },
  { id: 'glasses', slot: 'glasses', name: '偏光太陽眼鏡', price: 500 },
];

export const ALL_GEAR = Object.fromEntries([...RODS, ...REELS, ...LINES, ...BOBBERS, ...BAITS].map((x) => [x.id, x]));
export const gear = (id) => ALL_GEAR[id];
