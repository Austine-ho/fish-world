// 17 大場景（+大廳）完整參數：光照、霧、水色、波浪、地形函數、出生點、釣點、打卡點、環境音、調色
import { makeNoise, smooth, clamp } from './noise.js';

const W = (deg, L, st) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180), st, L];
const calm = [W(20, 9, 0.05), W(70, 5, 0.04), W(-40, 3.3, 0.03)];
const lake = [W(30, 14, 0.06), W(80, 7, 0.05), W(-20, 4, 0.04), W(140, 2.6, 0.03)];
const sea = [W(10, 32, 0.12), W(40, 18, 0.1), W(-25, 9, 0.08), W(75, 5, 0.06), W(120, 3, 0.04)];
const storm = [W(0, 70, 0.22), W(25, 42, 0.2), W(-30, 24, 0.16), W(60, 12, 0.12), W(100, 6, 0.08), W(-80, 3.5, 0.05)];

const n1 = makeNoise(11), n2 = makeNoise(22), n3 = makeNoise(33), n4 = makeNoise(44), n5 = makeNoise(55);
// 11 極光冰原：走得進去的紅色冰釣小屋裡的冰洞（世界座標，MapBuilder 的小屋擺在 18,-22、轉 -0.5）
export const SHANTY_HOLE = { x: 18.58, z: -22.02 };
// 10 火山地熱硫磺湖的原始地形（MapRegistry 裡再把池子底下整平）
function volcanoH(x, z) {
        const d = Math.hypot(x, z + 30);
        let h = d < 28 ? -6 * (1 - (d / 28) ** 2) : (d - 28) * 0.12;
        h += n4.ridge(x * 0.08, z * 0.08, 3) * 1.4 * smooth(26, 32, d);
        // 主火山：放射狀侵蝕溝＋鋸齒火山口；旁邊一座小火山渣錐；湖四周的破火山口壁
        const dv = Math.hypot(x - 70, z + 190), av = Math.atan2(z + 190, x - 70);
        const gully = 1 - Math.abs(Math.sin(av * 7 + n4.fbm(x * 0.02, z * 0.02, 2) * 3)) ** 3 * 0.22 * smooth(14, 40, dv);
        h += Math.max(0, 85 - dv * 0.9 + n4.fbm(x * 0.03, z * 0.03, 3) * 6 * smooth(10, 30, dv)) * gully * (dv < 16 ? 0.75 + dv / 64 + Math.sin(av * 5) * 0.04 : 1);
        const dc = Math.hypot(x + 70, z + 150);
        h += Math.max(0, 30 - dc * 0.75) * (dc < 7 ? 0.8 + dc / 35 : 1);
        const cv = (x * 70 + (z + 30) * -160) / (Math.hypot(x, z + 30) * 174.6 + 1e-6); // 朝主火山方向的 cos：那一側留缺口
        h += smooth(80, 150, d) * (n4.ridge(x * 0.012, z * 0.012, 4) * 34 + 6) * (1 - smooth(0.55, 0.85, cv));
        return h;
}

export const MAPS = [
  {
    id: 'lobby', name: '湖畔木屋碼頭', hidden: true,
    time: 18.1, weather: 'clear', weathers: ['clear'],
    sky: { azimuth: Math.PI * 0.95, clouds: 0.45 },
    fog: { density: 0.0045, height: 0, falloff: 0.06 },
    water: { level: 0, waves: lake, speed: 0.8, absorb: [0.4, 0.12, 0.09], scatter: [0.03, 0.09, 0.1], detail: 0.35, mirror: 0.15 },
    terrain: {
      size: 420, height: (x, z) => {
        let h = clamp((z - 3) * 0.22, -5, 3) + n1.fbm(x * 0.04, z * 0.04, 4) * 1.2 * smooth(0, 6, z);
        const d = Math.hypot(x, z + 80);
        h += smooth(110, 200, d) * (n1.ridge(x * 0.006, z * 0.006, 5) * 70 + 10);
        return h;
      },
      palette: 'forest',
    },
    spawn: { x: 0, z: -9, yaw: 0 },
    ambience: [['water', 0.8], ['crickets', 0.6], ['wind', 0.5]],
    grade: { sat: 1.08, contrast: 1.05, bloom: 0.45, vignette: 0.4 },
  },
  {
    id: '01', name: '晨霧松林溪谷', type: '岸邊碎石灘', price: 0, vehicle: null,
    desc: '清晨的金色光束穿過松林樹冠，在溪水泡沫與水底卵石上灑下焦散光紋。',
    time: 6.6, weather: 'clear', weathers: ['clear', 'fog', 'rain'],
    sky: { azimuth: -Math.PI * 0.35, clouds: 0.3, glow: 0xffb070, mix: 0.3 },
    fog: { density: 0.0042, height: -1, falloff: 0.11, color: 0xc8d0d0, colorMix: 0.3 },
    water: { level: 0, waves: calm, speed: 0.9, absorb: [0.45, 0.11, 0.1], scatter: [0.02, 0.07, 0.06], detail: 0.55, foam: 1.2, flow: [1.2, 0] },
    terrain: {
      size: 400, height: (x, z) => {
        const zc = -20 + Math.sin(x * 0.035) * 5;
        const d = Math.abs(z - zc);
        let h = d < 11 ? -2.4 + Math.pow(d / 11, 2) * 2.4 : (d - 11) * 0.14;
        h += n1.fbm(x * 0.15, z * 0.15, 3) * 0.35;
        h -= 2.2 * Math.exp(-((x + 14) ** 2 + (z - zc) ** 2) / 50);
        h += smooth(16, 70, d) * (n1.ridge(x * 0.02, z * 0.02, 4) * 22);
        return h;
      },
      palette: 'forest',
    },
    spawn: { x: 0, z: -4, yaw: 0 },
    bounds: 70,
    spots: [{ x: -14, z: -20, r: 6, tag: 'pool', name: '深潭' }, { x: 22, z: -24, r: 6, tag: 'rapids', name: '瀑布水花區' }],
    scenic: [{ x: 8, z: -6, name: '金色光束', yaw: 0.4 }, { x: -18, z: -6, name: '霧中深潭', yaw: -0.3 }, { x: 26, z: -8, name: '溪石瀑布', yaw: 0.1 }],
    ambience: [['stream', 1], ['birds', 0.8], ['wind', 0.4]],
    grade: { sat: 1.08, contrast: 1.08, bloom: 0.22, bloomThreshold: 0.92, tint: [1.03, 1.0, 0.96] },
  },
  {
    id: '02', name: '高山鏡面冰湖', type: '岸邊木棧道', price: 600, vehicle: null,
    desc: '湖面平靜如鏡，倒映雪山與藍天；岸邊浮著薄冰，空氣冷冽清透。',
    time: 10.5, weather: 'clear', weathers: ['clear', 'snow', 'fog'],
    sky: { azimuth: 0.4, clouds: 0.25 },
    fog: { density: 0.0022, height: 0, falloff: 0.02, color: 0xd8e4f0, colorMix: 0.3 },
    water: { level: 0, waves: [W(30, 6, 0.015), W(-50, 3, 0.012)], speed: 0.6, absorb: [0.3, 0.08, 0.06], scatter: [0.01, 0.05, 0.09], detail: 0.12, mirror: 0.55 },
    terrain: {
      size: 700, height: (x, z) => {
        const d = Math.hypot(x, z + 70);
        let h = d < 60 ? -14 * (1 - Math.pow(d / 60, 1.6)) : (d - 60) * 0.08;
        h += n2.fbm(x * 0.05, z * 0.05, 3) * 0.6;
        h += smooth(95, 260, d) * (n2.ridge(x * 0.0055, z * 0.0055, 6) * 150 + 15);
        return h;
      },
      palette: 'alpine',
    },
    spawn: { x: 0, z: -2, yaw: 0 },
    bounds: 60,
    spots: [{ x: 0, z: -60, r: 12, tag: 'deep', name: '湖心深水' }],
    scenic: [{ x: 0, z: -22, name: '鏡湖雪峰', yaw: 0 }, { x: 16, z: 3, name: '冰晶湖岸', yaw: -0.6 }],
    ambience: [['lake', 0.5], ['wind', 0.9]],
    grade: { sat: 1.1, contrast: 1.06, bloom: 0.3, tint: [1.0, 1.0, 1.0] },
  },
  {
    id: '03', name: '秘境珊瑚環礁島', type: '小型無人沙洲島', price: 1000, vehicle: null,
    desc: '360 度環海的白沙小島，透明的藍綠潟湖下珊瑚與焦散光紋清晰可見。',
    time: 12.5, weather: 'clear', weathers: ['clear', 'rain'],
    sky: { azimuth: 0.6, clouds: 0.4, zenith: 0x1f6fe0, mix: 0.3 },
    fog: { density: 0.0018, height: 0, falloff: 0.03 },
    water: { level: 0, waves: sea.map((w) => [w[0], w[1], w[2] * 0.6, w[3]]), speed: 1, absorb: [0.32, 0.055, 0.045], scatter: [0.0, 0.13, 0.14], detail: 0.5, foam: 1.4 },
    terrain: {
      size: 400, height: (x, z) => {
        const d = Math.hypot(x, z);
        let h;
        if (d < 16) h = 1.4 * (1 - (d / 16) ** 2) + 0.1;
        else if (d < 55) h = -1.0 - (d - 16) * 0.035 + Math.max(0, n3.fbm(x * 0.12, z * 0.12, 3)) * 1.4;
        else if (d < 62) h = -0.6 - (d - 55) * 0.05;
        else h = -1 - (d - 62) * 1.6;
        return Math.max(h, -45) + n3.fbm(x * 0.3, z * 0.3, 2) * 0.15;
      },
      palette: 'atoll',
    },
    spawn: { x: 0, z: -9, yaw: 0 },
    bounds: 30,
    spots: [{ x: 0, z: -58, r: 8, tag: 'reef', name: '礁緣' }, { x: 45, z: 30, r: 8, tag: 'reef', name: '東側礁緣' }, { x: -24, z: -24, r: 7, tag: 'siren', name: '人魚礁湖', special: 0x7ae8ff }],
    scenic: [{ x: 0, z: 12, name: '椰影白沙', yaw: Math.PI }, { x: -11, z: -6, name: '潟湖之心', yaw: 0.6 }],
    ambience: [['water', 1], ['wind', 0.5]],
    grade: { sat: 1.12, contrast: 1.05, bloom: 0.3 },
  },
  {
    id: '04', name: '地底螢光溶洞', type: '洞內岩石平台', price: 1500, vehicle: null,
    desc: '天窗灑下一束強光照亮藍綠深潭，洞壁的發光苔蘚像星空一樣閃爍。',
    time: 12, weather: 'clear', weathers: ['clear'], cave: true,
    sky: { azimuth: 0.3, clouds: 0.2 },
    fog: { density: 0.012, height: 0, falloff: 0.05, color: 0x0a2228, colorMix: 0.85 },
    envIntensity: 0.12,
    water: { level: 0, waves: calm, speed: 0.5, absorb: [0.5, 0.08, 0.1], scatter: [0.0, 0.09, 0.09], detail: 0.25, foam: 0.4 },
    terrain: {
      size: 160, height: (x, z) => {
        const dp = Math.hypot(x, z + 14);
        let h = 0.9 + n4.fbm(x * 0.2, z * 0.2, 3) * 0.5;
        if (dp < 15) h = Math.min(h, -7.5 * (1 - (dp / 15) ** 2) + 0.2 * (dp / 15));
        else if (dp < 18) h = Math.min(h, smooth(15, 18, dp) * 0.9);
        const d0 = Math.hypot(x, z + 8);
        h += smooth(24, 34, d0) * (28 + n4.fbm(x * 0.1, z * 0.1, 3) * 8);
        return h;
      },
      palette: 'cave',
    },
    spawn: { x: 0, z: 6, yaw: 0 },
    bounds: 30,
    spots: [{ x: 0, z: -14, r: 7, tag: 'pool', name: '天窗深潭' }],
    scenic: [{ x: -9, z: 1, name: '光柱與深潭', yaw: 0.5 }, { x: 10, z: 3, name: '螢光苔壁', yaw: -0.9 }],
    ambience: [['cave', 1]],
    grade: { sat: 1.1, contrast: 1.1, bloom: 0.9, bloomThreshold: 0.6, exposure: 1.25, vignette: 0.5 },
  },
  {
    id: '05', name: '雨夜賽博霓虹港', type: '濕滑貨櫃碼頭', price: 2200, vehicle: null,
    desc: '高飽和霓虹招牌倒映在積水碼頭上，雨絲劃過濃霧中的體積光。',
    time: 23, weather: 'rain', weathers: ['rain', 'clear', 'fog'],
    sky: { azimuth: 0, clouds: 0.95, brightness: 0.6, horizon: 0x3a1a4a, mix: 0.7, lift: [0.075, 0.03, 0.10], nightAmb: 0.55 },
    envIntensity: 2,
    fog: { density: 0.009, height: 0, falloff: 0.06, color: 0x1e1a2c, colorMix: 0.7 },
    water: { level: 0, waves: [W(10, 12, 0.05), W(70, 6, 0.04), W(-40, 3, 0.03)], speed: 0.8, absorb: [0.9, 0.55, 0.45], scatter: [0.01, 0.015, 0.025], detail: 0.4 },
    terrain: {
      size: 300, height: (x, z) => {
        if (z > -2) return 1.4;
        if (z < -82) return 1.4;
        return -9 + n5.fbm(x * 0.05, z * 0.05, 2) * 1;
      },
      palette: 'harbor', flatShading: false,
    },
    spawn: { x: 0, z: 2, yaw: 0 },
    bounds: 40, minX: -38, maxX: 38,
    spots: [{ x: 0, z: -40, r: 10, tag: 'deep', name: '航道中央' }, { x: -22, z: -12, r: 7, tag: 'kraken', name: '章魚礁', special: 0xff7a5a }],
    scenic: [{ x: -14, z: 2, name: '霓虹倒影', yaw: 0.3 }, { x: 16, z: 4, name: '貨櫃迷宮', yaw: -0.4 }],
    ambience: [['city', 1], ['water', 0.5]],
    grade: { sat: 1.25, contrast: 1.12, bloom: 0.95, bloomThreshold: 0.55, exposure: 1.4, vignette: 0.45, tint: [1.0, 0.95, 1.06] },
  },
  {
    id: '06', name: '夕陽沙漠綠洲', type: '棕櫚樹沙岸', price: 2800, vehicle: null,
    desc: '火燒雲把天空染成橘紅，熱浪讓遠方沙丘微微扭曲，金色倒影鋪滿池面。',
    time: 17.7, weather: 'clear', weathers: ['clear'],
    sky: { azimuth: Math.PI, clouds: 0.5, glow: 0xff4a10, horizon: 0xff8a3a, mix: 0.45 },
    fog: { density: 0.0028, height: 0, falloff: 0.03, color: 0xe8a060, colorMix: 0.4 },
    water: { level: 0, waves: calm, speed: 0.7, absorb: [0.4, 0.15, 0.14], scatter: [0.03, 0.09, 0.07], detail: 0.25, mirror: 0.3, foam: 0.15 },
    terrain: {
      size: 600, height: (x, z) => {
        const d = Math.hypot(x, z + 24);
        let h = d < 20 ? -4.5 * (1 - (d / 20) ** 2) : (d - 20) * 0.09;
        const dune = Math.abs(Math.sin(x * 0.025 + n2.fbm(x * 0.01, z * 0.01, 3) * 4 + z * 0.012));
        h += smooth(26, 90, d) * dune * 14;
        h += n2.fbm(x * 0.08, z * 0.08, 2) * 0.3;
        return h;
      },
      palette: 'desert',
    },
    spawn: { x: 0, z: 0, yaw: 0 },
    bounds: 40,
    spots: [{ x: 0, z: -26, r: 8, tag: 'deep', name: '綠洲深處' }],
    scenic: [{ x: 14, z: -10, name: '火燒雲倒影', yaw: 0.2 }, { x: -12, z: -4, name: '棕櫚剪影', yaw: -0.5 }],
    ambience: [['wind', 1], ['water', 0.4]],
    grade: { sat: 1.12, contrast: 1.06, bloom: 0.5, haze: 0, exposure: 1.2, tint: [1.03, 0.99, 0.93] },
  },
  {
    id: '07', name: '暴風雨遠洋漁船', type: '搖晃的遠洋拖網船', price: 3800, vehicle: 'trawler',
    desc: '巨浪推著船身劇烈起伏，探照燈掃過雨霧，閃電瞬間照亮整片怒海。',
    time: 19.5, weather: 'storm', weathers: ['storm', 'rain', 'clear'],
    sky: { azimuth: 0.5, clouds: 1, lift: [0.028, 0.05, 0.07], nightAmb: 0.6 },
    envIntensity: 1.8,
    fog: { density: 0.01, height: 0, falloff: 0.02, color: 0x2a3440, colorMix: 0.6 },
    water: { level: 0, waves: storm, speed: 1, absorb: [0.5, 0.15, 0.1], scatter: [0.0, 0.04, 0.06], detail: 0.7, foam: 1.6, fade: 500 },
    terrain: null, deep: -300,
    spawn: { x: 0, z: -1.6, yaw: 0 },
    spots: [{ x: -20, z: -26, r: 12, tag: 'pod', name: '虎鯨洄游海域', special: 0x9ae0ff }],
    scenic: [{ x: 0, z: -5, name: '船頭怒濤', yaw: 0 }, { x: 0, z: 4, name: '雷光甲板', yaw: Math.PI }],
    ambience: [['storm', 1], ['windstrong', 1]],
    grade: { sat: 0.85, contrast: 1.15, bloom: 0.6, exposure: 1.3, vignette: 0.5, tint: [0.92, 0.98, 1.05] },
  },
  {
    id: '08', name: '紅樹林迷霧沼澤', type: '手划平底木舟', price: 4500, vehicle: 'canoe',
    desc: '貼著水面的低矮霧氣籠罩盤根錯節的紅樹林，螢火蟲在墨綠水面上閃爍。',
    time: 19.3, weather: 'clear', weathers: ['clear', 'fog', 'rain'],
    sky: { azimuth: -0.8, clouds: 0.4, moon: 2.6, milky: true, nightAmb: 0.5, lift: [0.008, 0.018, 0.014] },
    fog: { density: 0.012, height: -0.5, falloff: 0.35, color: 0x6a7a6a, colorMix: 0.5 },
    water: { level: 0, waves: calm, speed: 0.4, absorb: [1.2, 0.9, 1.3], scatter: [0.025, 0.04, 0.015], detail: 0.25 },
    terrain: {
      size: 300, height: (x, z) => {
        let h = -2.2 + n3.fbm(x * 0.03, z * 0.03, 4) * 2.4;
        h -= 1.5 * Math.exp(-(x * x + z * z) / 300);
        return h;
      },
      palette: 'mud',
    },
    spawn: { x: 0, z: 0.6, yaw: 0 },
    spots: [{ x: -12, z: -14, r: 6, tag: 'roots', name: '盤根區' }, { x: 14, z: -10, r: 6, tag: 'roots', name: '氣根叢' }, { x: -30, z: -20, r: 8, tag: 'crocden', name: '鱷魚灘', special: 0xff4a3a }],
    scenic: [{ x: 0, z: -1, name: '螢火迷霧', yaw: 0 }],
    ambience: [['frogs', 1], ['crickets', 0.8], ['water', 0.3]],
    grade: { sat: 0.95, contrast: 1.05, bloom: 0.7, bloomThreshold: 0.7, exposure: 1.35, tint: [0.96, 1.02, 0.95] },
  },
  {
    id: '09', name: '末日水沒都市', type: '廢棄高架橋斷面', price: 5400, vehicle: null,
    desc: '清澈積水淹沒了街道，水下仍可見柏油路標線、半沉公車與傾斜的路燈。',
    time: 15.5, weather: 'clear', weathers: ['clear', 'rain', 'fog'],
    sky: { azimuth: -0.6, clouds: 0.5 },
    fog: { density: 0.004, height: 0, falloff: 0.03, color: 0xb8c0b8, colorMix: 0.3 },
    water: { level: 0, waves: calm, speed: 0.6, absorb: [0.28, 0.12, 0.1], scatter: [0.02, 0.06, 0.06], detail: 0.3 },
    terrain: { size: 500, height: () => -2.6, palette: 'road' },
    spawn: { x: 0, z: -2.6, yaw: 0 },
    spots: [{ x: -15, z: -14, r: 7, tag: 'shallow', name: '公車殘骸' }, { x: 10, z: -30, r: 10, tag: 'deep', name: '地鐵入口' }],
    scenic: [{ x: -20, z: 0, name: '高架橋斷崖', yaw: 0.3 }, { x: 24, z: 0, name: '沉沒街景', yaw: -0.4 }],
    ambience: [['wind', 0.8], ['water', 0.5], ['birds', 0.4]],
    grade: { sat: 0.92, contrast: 1.08, bloom: 0.35, tint: [1.0, 1.0, 0.97] },
  },
  {
    id: '10', name: '火山地熱硫磺湖', type: '黑色冷卻熔岩岸', price: 6800, vehicle: null,
    desc: '岩漿的紅光與冷冽月光在黃綠硫磺湖面交會，濃密白煙從水面蒸騰而起。',
    time: 22.5, weather: 'clear', weathers: ['clear', 'fog'],
    sky: { azimuth: 0.2, clouds: 0.25, moon: 3.6, milky: true, nightAmb: 0.6, lift: [0.035, 0.014, 0.012] },
    fog: { density: 0.006, height: 0, falloff: 0.08, color: 0x4a3030, colorMix: 0.5 },
    water: { level: 0, waves: calm, speed: 0.5, absorb: [0.7, 0.35, 1.5], scatter: [0.05, 0.065, 0.012], detail: 0.45 },
    terrain: {
      size: 600, height: (x, z) => {
        // 彩虹溫泉與泥漿池底下整平成一小塊台地，池面才看得到
        let h = volcanoH(x, z);
        for (const [cx, cz, r0, r1] of [[8, 14, 6.2, 10], [-11, 17, 4.5, 7.5]]) h += (volcanoH(cx, cz) - 0.15 - h) * (1 - smooth(r0, r1, Math.hypot(x - cx, z - cz)));
        return h;
      },
      palette: 'volcanic',
    },
    spawn: { x: 0, z: 1, yaw: 0 },
    bounds: 45,
    spots: [{ x: 10, z: -38, r: 6, tag: 'vent', name: '熱泉口' }],
    scenic: [{ x: -14, z: -6, name: '月與熔岩', yaw: 0.6 }, { x: 18, z: -6, name: '蒸氣湖面', yaw: -0.4 }],
    ambience: [['lava', 1], ['wind', 0.5]],
    grade: { sat: 1.12, contrast: 1.12, bloom: 0.8, bloomThreshold: 0.65, vignette: 0.5 },
  },
  {
    id: '11', name: '極光冰原冰釣營', type: '冰層鑿洞帳篷區', price: 8200, vehicle: null,
    desc: '綠色極光在夜空中流動，帳篷透出暖光，冰洞下的深水泛著幽藍微光。',
    time: 1, weather: 'clear', weathers: ['clear', 'snow'],
    sky: { azimuth: 0, clouds: 0.1, aurora: true, milky: true },
    fog: { density: 0.003, height: 0, falloff: 0.04, color: 0x1a2a3a, colorMix: 0.5 },
    water: { level: 0, waves: [W(0, 2, 0.01)], speed: 0.3, absorb: [0.4, 0.1, 0.06], scatter: [0.01, 0.06, 0.1], detail: 0.15, foam: 0, castSnap: { x: 0, z: -5 } },
    terrain: {
      size: 700, height: (x, z) => {
        const dh = Math.hypot(x, z + 5);
        if (dh < 1.25 || Math.hypot(x - SHANTY_HOLE.x, z - SHANTY_HOLE.z) < 0.3) return -4;
        let h = 0.35 + smooth(1.25, 1.5, dh) * 0.05;
        h += smooth(6, 30, Math.hypot(x, z)) * Math.max(0, n5.fbm(x * 0.05, z * 0.05, 3)) * 1.2;
        const d = Math.hypot(x, z);
        h += smooth(150, 320, d) * (n5.ridge(x * 0.005, z * 0.005, 5) * 90);
        return h;
      },
      meshHeight: (x, z) => {
        let h = 0.35 + 0.05;
        h += smooth(6, 30, Math.hypot(x, z)) * Math.max(0, n5.fbm(x * 0.05, z * 0.05, 3)) * 1.2;
        const d = Math.hypot(x, z);
        h += smooth(150, 320, d) * (n5.ridge(x * 0.005, z * 0.005, 5) * 90);
        return h;
      },
      hole: [{ x: 0, z: -5, r: 1.3 }, { ...SHANTY_HOLE, r: 0.3 }],
      palette: 'snow',
    },
    spawn: { x: 0, z: -2, yaw: 0 },
    bounds: 40,
    spots: [{ x: 0, z: -5, r: 2, tag: 'hole', name: '冰洞' }, { ...SHANTY_HOLE, r: 1.2, tag: 'hole', name: '小屋冰洞' }],
    scenic: [{ x: 6, z: 4, name: '極光帳篷', yaw: -2.4 }, { x: -8, z: -10, name: '冰原星河', yaw: 0.3 }],
    ambience: [['wind', 0.9], ['fire', 0.4]],
    grade: { sat: 1.1, contrast: 1.06, bloom: 0.6, exposure: 1.3, tint: [0.96, 1.0, 1.05] },
  },
  {
    id: '12', name: '海上木造水上屋', type: '高腳水上別墅露台', price: 9800, vehicle: null,
    desc: '粉紫色晚霞下，木縫透出暖黃燈籠光，清澈潟湖裡魚群環繞木樁游動。',
    time: 18.6, weather: 'clear', weathers: ['clear', 'rain'],
    sky: { azimuth: Math.PI * 0.9, clouds: 0.55, horizon: 0xf08ac0, glow: 0xff7aa0, zenith: 0x5a4ab0, mix: 0.5 },
    fog: { density: 0.0025, height: 0, falloff: 0.03, color: 0xc090c0, colorMix: 0.4 },
    water: { level: 0, waves: sea.map((w) => [w[0], w[1], w[2] * 0.4, w[3]]), speed: 0.8, absorb: [0.3, 0.06, 0.05], scatter: [0.0, 0.11, 0.13], detail: 0.4 },
    terrain: {
      size: 400, height: (x, z) => {
        let h = -2.8 + n1.fbm(x * 0.06, z * 0.06, 3) * 0.8;
        const d = Math.hypot(x - 60, z + 90);
        h += Math.max(0, 6 - d * 0.18);
        return h;
      },
      palette: 'atoll',
    },
    spawn: { x: 0, z: 2, yaw: 0 },
    spots: [{ x: 8, z: -18, r: 8, tag: 'deep', name: '潟湖深溝' }],
    scenic: [{ x: -4, z: -2, name: '粉紫晚霞露台', yaw: 0.2 }, { x: 10, z: 6, name: '燈籠木棧', yaw: -1 }],
    ambience: [['water', 1], ['chimes', 0.6]],
    grade: { sat: 1.12, contrast: 1.04, bloom: 0.55, tint: [1.03, 0.98, 1.04] },
  },
  {
    id: '13', name: '古風竹筏桂林山水', type: '漂流竹筏', price: 12000, vehicle: 'raft',
    desc: '細雨中的喀斯特峰林層層疊疊，像一幅水墨青綠山水倒映在江面上。',
    time: 8.2, weather: 'clear', weathers: ['clear', 'fog', 'rain'],
    sky: { azimuth: -0.4, clouds: 0.6, horizon: 0xc8d4cc, mix: 0.4 },
    fog: { density: 0.009, height: 2, falloff: 0.045, color: 0xbac8c0, colorMix: 0.6 },
    water: { level: 0, waves: calm, speed: 0.6, absorb: [0.5, 0.18, 0.22], scatter: [0.03, 0.08, 0.06], detail: 0.35, mirror: 0.35, flow: [0, 0.6] },
    terrain: {
      size: 700, height: (x, z) => {
        const rx = x - Math.sin(z * 0.012) * 18;
        let h = Math.abs(rx) < 30 ? -4.5 : -4.5 + (Math.abs(rx) - 30) * 0.4;
        h = Math.min(h, 3) + n2.fbm(x * 0.05, z * 0.05, 3) * 0.6;
        return h;
      },
      palette: 'karst',
    },
    spawn: { x: 0, z: 1.2, yaw: 0 },
    spots: [{ x: 0, z: -25, r: 10, tag: 'deep', name: '江心深流' }, { x: -20, z: -12, r: 7, tag: 'dragonpool', name: '龍潭', special: 0xffd04a }],
    scenic: [{ x: 0, z: -1.5, name: '煙雨峰林', yaw: 0 }],
    ambience: [['stream', 0.6], ['birds', 0.6]],
    grade: { sat: 0.85, contrast: 1.05, bloom: 0.3, tint: [0.97, 1.02, 1.0], lift: [0.02, 0.025, 0.02] },
  },
  {
    id: '14', name: '深海沉船海溝游艇', type: '豪華海釣遊艇甲板', price: 15500, vehicle: 'yacht',
    desc: '寶藍色深海泛起菲涅爾反光，聲納波紋下隱約可見巨大沉船的輪廓。',
    time: 11.5, weather: 'clear', weathers: ['clear', 'rain', 'storm'],
    sky: { azimuth: 0.8, clouds: 0.3, zenith: 0x2a78f0, horizon: 0xcfe6ff, mix: 0.5 },
    fog: { density: 0.0014, height: 0, falloff: 0.02, color: 0xbcd8f4, colorMix: 0.5 },
    water: { level: 0, waves: sea, speed: 1, absorb: [0.4, 0.07, 0.03], scatter: [0.0, 0.04, 0.12], detail: 0.55, foam: 1, fade: 450 },
    terrain: {
      size: 300, height: (x, z) => {
        const d = Math.hypot(x - 4, z + 26);
        return -60 + smooth(60, 15, d) * 44 + n3.fbm(x * 0.05, z * 0.05, 3) * 2;
      },
      palette: 'seabed',
    },
    deep: -80,
    spawn: { x: 0, z: 0, yaw: 0 },
    spots: [{ x: 4, z: -26, r: 12, tag: 'wreck', name: '沉船上方' }, { x: 0, z: 28, r: 12, tag: 'abyss', name: '海溝深淵', special: 0x5a8aff }],
    scenic: [{ x: 0, z: -4, name: '湛藍船首', yaw: 0 }, { x: 0, z: 6, name: '飛橋遠眺', yaw: Math.PI }],
    ambience: [['ocean', 1], ['wind', 0.6]],
    grade: { sat: 1.15, contrast: 1.06, bloom: 0.35, exposure: 1.08 },
  },
  {
    id: '15', name: '星河雲海天空之島', type: '懸浮空島草坪懸崖', price: 22000, vehicle: null,
    desc: '腳下雲海翻湧，頭頂銀河橫亙，發光的水晶池水滿溢而出化成雲瀑。',
    time: 22, weather: 'clear', weathers: ['clear'],
    sky: { azimuth: 0.4, clouds: 0.15, milky: true, alwaysStars: true, zenith: 0x0a0a30, mix: 0.4, moon: 3.4, nightAmb: 0.75, lift: [0.022, 0.026, 0.07] },
    envIntensity: 1.8,
    fog: { density: 0.002, height: -18, falloff: 0.05, color: 0x2a2a5a, colorMix: 0.5 },
    water: { level: -18, waves: [W(20, 30, 0.12), W(80, 15, 0.1)], speed: 0.3, cloud: true, absorb: [1, 1, 1], scatter: [0.1, 0.1, 0.1], detail: 0 },
    terrain: {
      size: 300, height: (x, z) => {
        const d = Math.hypot(x, z) + n4.fbm(x * 0.08, z * 0.08, 3) * 4;
        if (d < 22) return n4.fbm(x * 0.06, z * 0.06, 3) * 1.5 + smooth(22, 10, d) * 0.6;
        return -80;
      },
      palette: 'meadow',
    },
    spawn: { x: 0, z: -6, yaw: 0 },
    bounds: 26,
    spots: [{ x: -22, z: -26, r: 9, tag: 'cloudgate', name: '雲海龍門', special: 0xffe0a0 }],
    scenic: [{ x: -6, z: -16, name: '雲海懸崖', yaw: 0.3 }, { x: 8, z: 4, name: '水晶雲瀑', yaw: 2.5 }, { x: 0, z: 14, name: '銀河草坪', yaw: Math.PI }],
    ambience: [['wind', 0.6], ['chimes', 1]],
    grade: { sat: 1.12, contrast: 1.05, bloom: 0.75, bloomThreshold: 0.65, exposure: 1.2 },
    defaultZone: 'cloud',
  },
  {
    id: '16', name: '夜市釣蝦場', type: '鐵皮屋頂水泥蝦池', price: 3200, vehicle: null, after: '05',
    desc: '日光燈管照在綠色的池水上，打氣機咕嘟咕嘟冒泡，角落的烤爐飄來鹽烤泰國蝦的香味。',
    time: 21.5, weather: 'clear', weathers: ['clear'],
    sky: { azimuth: 0.3, clouds: 0.45, moon: 2.4, nightAmb: 0.55 },
    fog: { density: 0.005, height: 0, falloff: 0.05, color: 0x1a2230, colorMix: 0.5 },
    water: { level: 0, waves: [W(20, 3, 0.012), W(-60, 1.6, 0.008)], speed: 0.6, absorb: [0.9, 0.35, 0.6], scatter: [0.03, 0.07, 0.04], detail: 0.25, mirror: 0.25, foam: 0.3 },
    terrain: {
      size: 260, height: (x, z) => {
        // 兩座水泥池（大池、公蝦池）挖下去，其餘是蝦場水泥地；遠處是夜裡的田野與山丘
        const pit = (x0, x1, z0, z1) => clamp(Math.min(x - x0, x1 - x, z - z0, z1 - z) / 0.25, 0, 1);
        const k = Math.max(pit(-8.5, 8.5, -16.5, -4.5), pit(12.5, 19.5, -14.5, -6.5));
        let h = 0.55 + (-1.5 - 0.55) * k;
        const d = Math.hypot(x, z + 5);
        const out = Math.max(Math.abs(x - 5) - 21, -24 - z, z - 8);
        h += smooth(0, 2, out) * 0.45;
        h += smooth(40, 70, d) * n2.fbm(x * 0.03, z * 0.03, 3) * 1.5 + smooth(80, 130, d) * (n2.ridge(x * 0.008, z * 0.008, 4) * 40 + 4);
        return h;
      },
      palette: 'shrimp',
    },
    spawn: { x: 0, z: -3.4, yaw: 0 },
    bounds: 26,
    spots: [{ x: 0, z: -10.5, r: 7, tag: 'pool', name: '泰國蝦大池' }, { x: 16, z: -10.5, r: 3.6, tag: 'kingpond', name: '公蝦池' }],
    scenic: [{ x: -6, z: -1, name: '日光燈蝦池', yaw: 0.4 }, { x: 13, z: 1, name: '鹽烤泰國蝦', yaw: -0.8 }],
    ambience: [['water', 0.5], ['crickets', 0.6], ['city', 0.25]],
    grade: { sat: 1.1, contrast: 1.05, bloom: 0.5, bloomThreshold: 0.7, exposure: 1.3, tint: [0.99, 1.02, 1.0] },
  },
  {
    id: '17', name: '夕陽潮間帶', type: '退潮泥灘與潮溝', price: 5000, vehicle: null, after: '08',
    desc: '退潮後露出一大片會反光的泥灘，招潮蟹在洞口揮著大螯，遠方的風車慢慢轉，夕陽把一切染成金色。',
    time: 17.4, weather: 'clear', weathers: ['clear', 'fog'],
    sky: { azimuth: Math.PI * 1.02, clouds: 0.45, glow: 0xff6a20, horizon: 0xffa050, mix: 0.4 },
    fog: { density: 0.0028, height: 0, falloff: 0.04, color: 0xe8a878, colorMix: 0.45 },
    water: { level: 0, waves: [W(10, 7, 0.03), W(60, 4, 0.02), W(-30, 2.4, 0.015)], speed: 0.7, absorb: [0.6, 0.3, 0.28], scatter: [0.04, 0.07, 0.06], detail: 0.3, mirror: 0.45, foam: 0.6 },
    terrain: {
      size: 600, height: (x, z) => {
        // 緩緩往海邊（-z）傾斜的泥灘；中間一條蜿蜒潮溝；零星小水窪；身後（+z）是海堤與草地
        let h = 0.22 + z * 0.006 + n3.fbm(x * 0.12, z * 0.12, 3) * 0.06;
        const cz = -26 + Math.sin(x * 0.045) * 7 + Math.sin(x * 0.013) * 5;
        const dc = Math.abs(z - cz);
        if (dc < 9) h = Math.min(h, -1.6 * (1 - (dc / 9) ** 2) + 0.05);
        h -= 0.3 * Math.max(0, n4.fbm(x * 0.09 + 3, z * 0.09, 2) - 0.25) * 3;
        if (z < -60) h -= (-60 - z) * 0.05;
        h += smooth(14, 22, z) * 2.2;
        return h;
      },
      palette: 'tidal',
    },
    spawn: { x: 0, z: 4, yaw: 0 },
    bounds: 48,
    spots: [{ x: 0, z: -26, r: 8, tag: 'creek', name: '潮溝' }],
    scenic: [{ x: -8, z: -4, name: '夕照泥灘', yaw: 0.2 }, { x: 10, z: 8, name: '海堤風車', yaw: -0.5 }],
    ambience: [['water', 0.6], ['wind', 0.6], ['birds', 0.5]],
    grade: { sat: 1.12, contrast: 1.06, bloom: 0.45, exposure: 1.15, tint: [1.04, 0.99, 0.93] },
  },
];

export const MAP_BY_ID = Object.fromEntries(MAPS.map((m) => [m.id, m]));
export const PLAYABLE_MAPS = MAPS.filter((m) => !m.hidden);
