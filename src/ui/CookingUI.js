// 營火烤魚小遊戲：從漁獲箱／水族箱挑一條魚＋調味料 → 控制火候、適時翻面 → 上菜評分 → 自己吃（料理加持）或賣給小吃攤
import { h, panel, root, fmt, fmtLen, confirmBox } from './dom.js';
import { Save } from '../core/SaveManager.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { Haptics } from '../core/Haptics.js';
import { FISH_BY_ID, RARITY } from '../data/fishDatabase.js';
import { COOK_ITEMS } from '../data/shopItems.js';
import { loadSkins, skinIcon } from '../world/FishSkins.js';
import { fishLabel, variantFilter } from '../gameplay/Seasons.js';
import { Progress } from '../gameplay/Progress.js';

const BASE = import.meta.env.BASE_URL;
const SEASONINGS = COOK_ITEMS.filter((c) => !c.permanent);
const stockOf = (d, c) => (c.infinite ? Infinity : d.cook?.[c.id] || 0);

export async function openCooking(game) {
  await loadSkins([]);
  const d = Save.data;
  d.cook ||= {};
  const pool = [...d.cooler.map((c, i) => ({ c, from: 'cooler', i })), ...d.aquarium.map((c, i) => ({ c, from: 'aquarium', i }))];
  let pick = pool[0] || null, season = SEASONINGS[0];
  const { wrap, body, panel: pnl } = panel({ title: '營火烤魚', onClose: () => { wrap.remove(); game.lobby?.refreshProfile?.(); }, wide: true });
  if (!pool.length) {
    body.append(h('p', { class: 'muted' }, '漁獲箱和水族箱都是空的。先去釣幾條魚回來烤吧！'));
    root().append(wrap); return;
  }
  // 固定在面板底部的開始列：不管清單捲到哪都看得到「開始烤魚」
  const sumImg = h('div', { class: 'cf-thumb' });
  const sumTxt = h('div', { class: 'cf-txt' });
  const startBtn = h('button', { class: 'btn primary cook-start', onclick: () => { if (!pick) return; wrap.remove(); grill(game, pick, season); } },
    h('img', { class: 'bi', src: `${BASE}ui/icon_cook.webp`, alt: '' }), '開始烤魚');
  const foot = h('div', { class: 'cook-foot' }, sumImg, sumTxt, startBtn);
  const refresh = () => {
    body.querySelectorAll('.cook-fish').forEach((el) => el.classList.toggle('on', el._p === pick));
    body.querySelectorAll('.cook-s').forEach((el) => el.classList.toggle('on', el._c === season));
    const f = pick && FISH_BY_ID[pick.c.id];
    sumImg.innerHTML = '';
    if (f) { const src = skinIcon(f.id); sumImg.append(src ? h('img', { src, alt: '', style: { filter: variantFilter(pick.c.v) } }) : h('span', {}, '🐟')); }
    sumTxt.innerHTML = '';
    sumTxt.append(h('b', {}, f ? `${fishLabel(pick.c)}・${fmtLen(pick.c.len)}` : '還沒選魚'), h('small', {}, `調味：${season.name}${season.mult > 1 ? `（售價 +${Math.round((season.mult - 1) * 100)}%）` : ''}`));
    startBtn.disabled = !pick;
  };
  body.append(h('p', { class: 'muted', style: { margin: '0 0 10px', fontSize: '13px' } }, '挑一條魚、選好調味料，按下方「開始烤魚」到營火邊烤。烤好可以自己吃（獲得釣魚加持）或賣給小吃攤。'));
  body.append(h('div', { class: 'cook-step' }, h('i', {}, '1'), '挑一條魚'));
  const list = h('div', { class: 'cook-pick' });
  pool.forEach((p) => {
    const f = FISH_BY_ID[p.c.id]; const src = skinIcon(f.id);
    const el = h('button', { class: 'cook-fish', onclick: () => { pick = p; refresh(); } },
      src ? h('img', { src, alt: '', style: { filter: variantFilter(p.c.v) } }) : h('div', { class: 'emo' }, '🐟'),
      h('b', {}, fishLabel(p.c)), h('small', { style: { color: RARITY[f.rarity].color } }, `${RARITY[f.rarity].name}・${fmtLen(p.c.len)}`),
      h('small', { class: 'muted' }, p.from === 'cooler' ? '漁獲箱' : '水族箱'));
    el._p = p;
    list.append(el);
  });
  body.append(list);
  body.append(h('div', { class: 'cook-step' }, h('i', {}, '2'), '選調味料'));
  const srow = h('div', { class: 'cook-season' });
  SEASONINGS.forEach((c) => {
    const n = stockOf(d, c);
    const el = h('button', { class: 'cook-s', disabled: n <= 0, onclick: () => { season = c; refresh(); } },
      h('img', { src: `${BASE}shop/${c.id}.webp`, alt: '' , onerror: (e) => { e.target.remove(); } }), h('span', {}, c.name), h('small', {}, n === Infinity ? '∞' : `×${n}`), c.mult > 1 ? h('em', {}, `+${Math.round((c.mult - 1) * 100)}%`) : null);
    el._c = c;
    srow.append(el);
  });
  body.append(srow);
  pnl.append(foot);
  refresh();
  root().append(wrap);
}

function grill(game, pick, season) {
  const d = Save.data;
  const f = FISH_BY_ID[pick.c.id];
  // 從箱子拿出來、扣調味料
  (pick.from === 'cooler' ? d.cooler : d.aquarium).splice((pick.from === 'cooler' ? d.cooler : d.aquarium).indexOf(pick.c), 1);
  if (!season.infinite) { d.cook[season.id]--; if (d.cook[season.id] <= 0) delete d.cook[season.id]; }
  Save.save();
  const grillPro = d.owned.includes('cook_grill'), fanPro = d.owned.includes('cook_fan');
  const LO = grillPro ? 55 : 62, HI = grillPro ? 90 : 84;       // 完美熟度區間
  const size = Math.min(1.8, Math.max(0.6, 0.6 + pick.c.len / 55));  // 大魚烤比較久
  const side = [0, 0];       // 兩面熟度 0..130
  let down = 0, heat = 0.45, flare = 0, t = 0, flipping = 0, done = false, sizzleT = 0;

  const src = skinIcon(f.id);
  const fishImg = h('div', { class: 'cg-fish' }, src ? h('img', { src, alt: '' }) : h('div', { class: 'emo' }, '🐟'), h('i', { class: 'marks', style: src ? { WebkitMaskImage: `url(${src})`, maskImage: `url(${src})` } : {} }));
  const canvas = h('canvas', { class: 'cg-fx' });
  const meter = (label) => { const bar = h('i'); const el = h('div', { class: 'cg-meter' }, h('span', {}, label), h('div', { class: 'track' }, h('u', { style: { left: `${LO / 1.3}%`, width: `${(HI - LO) / 1.3}%` } }), bar)); el.bar = bar; return el; };
  const mA = meter('朝下這面'), mB = meter('朝上這面');
  const heatBar = h('i');
  const tip = h('div', { class: 'cg-tip' }, '火會慢慢變小，點「搧火」加大火力；朝下那面才會熟，記得翻面！');
  const fanBtn = h('button', { class: 'btn cg-btn' }, '🪭 搧火');
  const flipBtn = h('button', { class: 'btn cg-btn blue' }, '🔄 翻面');
  const serveBtn = h('button', { class: 'btn cg-btn primary', disabled: true }, '🍽️ 上菜');
  const quitBtn = h('button', { class: 'btn round cg-quit', title: '放棄' }, '✕');
  const ui = h('div', { class: 'cook-game' },
    h('div', { class: 'cg-bg', style: { backgroundImage: `url(${BASE}cook/cook_bg.webp)` } }),
    canvas,
    h('div', { class: 'cg-grill' }, fishImg),
    h('div', { class: 'cg-top' }, h('div', { class: 'cg-name' }, `${fishLabel(pick.c)}・${fmtLen(pick.c.len)}`, h('small', {}, `調味：${season.name}`)), mA, mB),
    h('div', { class: 'cg-heat' }, h('span', {}, '火力'), h('div', { class: 'track' }, heatBar)),
    tip,
    h('div', { class: 'cg-acts' }, fanBtn, flipBtn, serveBtn), quitBtn);
  root().append(ui);
  document.body.classList.add('catching');

  const fan = () => { heat = Math.min(1.15, heat + (fanPro ? 0.2 : 0.14)); AudioEngine.click(); ui.classList.remove('puff'); void ui.offsetWidth; ui.classList.add('puff'); };
  fanBtn.onclick = fan;
  flipBtn.onclick = () => { if (flipping > 0) return; flipping = 0.4; down = 1 - down; AudioEngine.plop(); Haptics.nibble(); fishImg.classList.toggle('flipped'); };
  quitBtn.onclick = () => confirmBox('放棄這條魚？魚不會退回。', close, '放棄');
  const close = () => { done = true; ui.remove(); document.body.classList.remove('catching'); game.lobby?.refreshProfile?.(); };

  // 火焰粒子
  const ctx = canvas.getContext('2d');
  const parts = [];
  const resize = () => { canvas.width = ui.clientWidth * Math.min(2, devicePixelRatio); canvas.height = ui.clientHeight * Math.min(2, devicePixelRatio); };
  resize();
  let last = performance.now();
  const look = (v) => {
    // 熟度 → 顏色：生（原色）→ 金黃 → 焦黑
    const cook = Math.min(1, v / 75), burn = Math.max(0, (v - 88) / 40);
    return `${pick.c.v ? `${variantFilter(pick.c.v)} ` : ''}sepia(${(cook * 0.75).toFixed(2)}) saturate(${(1 + cook * 0.5 - burn * 0.9).toFixed(2)}) brightness(${(1 - cook * 0.08 - burn * 0.62).toFixed(2)}) contrast(${(1 + cook * 0.1).toFixed(2)})`;
  };
  const frame = (now) => {
    if (done || !ui.clientWidth) { if (!done && ui.isConnected) requestAnimationFrame(frame); return; }   // 畫面沒有大小時（隱藏／已移除）不畫
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    heat += (0.3 - heat) * dt * 0.22;                          // 火自然變小
    if (heat > 0.82 && Math.random() < dt * 0.9) { flare = 1.2; AudioEngine.sizzle(2); Haptics.nibble(); tip.textContent = '🔥 火太大了，冒火了！小心烤焦'; }
    flare = Math.max(0, flare - dt);
    flipping = Math.max(0, flipping - dt);
    const rate = Math.pow(Math.max(0, heat), 1.35) * 16 * (flare > 0 ? 2.2 : 1) / size;
    if (flipping <= 0) side[down] = Math.min(130, side[down] + rate * dt);
    side[1 - down] = Math.max(0, side[1 - down] - dt * 0.4);
    sizzleT -= dt; if (sizzleT <= 0) { AudioEngine.sizzle(0.4 + heat); sizzleT = 0.5 - heat * 0.3; }
    if (t > 6 && flare <= 0) tip.textContent = side[down] > HI ? '⚠️ 朝下那面快焦了，趕快翻面！' : side[down] > LO ? '朝下那面熟了，可以翻面囉' : side[0] >= LO && side[1] >= LO ? '兩面都金黃了，上菜吧！' : '火候控制好，等它慢慢變金黃…';
    // 介面
    mA.bar.style.width = `${Math.min(100, side[down] / 1.3)}%`; mA.bar.style.background = barColor(side[down]);
    mB.bar.style.width = `${Math.min(100, side[1 - down] / 1.3)}%`; mB.bar.style.background = barColor(side[1 - down]);
    heatBar.style.height = `${Math.min(100, heat / 1.15 * 100)}%`;
    fishImg.querySelector('img, .emo').style.filter = look(side[1 - down]);
    fishImg.querySelector('.marks').style.opacity = Math.min(0.85, Math.max(0, (side[1 - down] - 40) / 40));
    fishImg.style.setProperty('--shake', flare > 0 ? 1 : 0);
    serveBtn.disabled = side[0] < 30 || side[1] < 30;
    // 火焰與煙
    const W = canvas.width, H = canvas.height, k = canvas.width / ui.clientWidth;
    const n = Math.round((8 + heat * 26 + flare * 30) * dt * 60 / 4);
    for (let i = 0; i < n; i++) parts.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.34, y: H * 0.86, vx: (Math.random() - 0.5) * 30 * k, vy: -(90 + Math.random() * 160 * (0.5 + heat + flare)) * k, life: 0, max: 0.5 + Math.random() * 0.6, r: (10 + Math.random() * 22) * k * (0.6 + heat), smoke: false });
    const burnt = Math.max(side[down], side[1 - down]) > 95;
    if (Math.random() < dt * (2 + side[down] / 30)) parts.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.18, y: H * 0.58, vx: (Math.random() - 0.5) * 12 * k, vy: -(30 + Math.random() * 30) * k, life: 0, max: 2.5, r: 18 * k, smoke: true, dark: burnt });
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life += dt; if (p.life > p.max) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; const a = 1 - p.life / p.max;
      if (p.smoke) { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = p.dark ? `rgba(30,25,22,${a * 0.35})` : `rgba(220,215,210,${a * 0.16})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.life * 1.4), 0, 7); ctx.fill(); continue; }
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * a + 1);
      g.addColorStop(0, `rgba(255,230,150,${a * 0.9})`); g.addColorStop(0.4, `rgba(255,120,30,${a * 0.6})`); g.addColorStop(1, 'rgba(200,40,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * a + 1, 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  serveBtn.onclick = () => {
    done = true;
    const score1 = (v) => (v >= LO && v <= HI ? 1 : v < LO ? Math.max(0, 1 - (LO - v) / 45) : Math.max(0, 1 - (v - HI) / 28));
    const sc = (score1(side[0]) + score1(side[1])) / 2;
    const rawSide = Math.min(side[0], side[1]) < LO - 25, burntSide = Math.max(side[0], side[1]) > HI + 22;
    const [grade, stars] = sc >= 0.92 ? ['完美金黃烤魚', 3] : sc >= 0.7 ? ['香噴噴烤魚', 2] : sc >= 0.4 ? [burntSide ? '有點焦的烤魚' : '普通烤魚', 1] : [burntSide ? '烤成黑炭了…' : '半生不熟的烤魚', 0];
    const dish = Math.round(pick.c.price * (0.5 + 1.6 * sc) * season.mult);
    d.stats.dishes = (d.stats.dishes || 0) + 1;
    if (stars === 3) d.stats.perfectDishes = (d.stats.perfectDishes || 0) + 1;
    Save.save();
    Progress.xp(game, 10 + stars * 8, '烤魚');
    Progress.check(game);
    stars >= 2 ? AudioEngine.fanfare(stars === 3 ? 3 : 1) : AudioEngine.escape();
    const mealId = stars === 3 ? 'meal_perfect' : stars === 2 ? (season.buff === 'reel' ? 'meal_chili' : 'meal_good') : null;
    const res = h('div', { class: 'cg-result glass' },
      h('div', { class: 'stars' }, '★'.repeat(stars) + '☆'.repeat(3 - stars)),
      h('h2', {}, grade),
      h('div', { class: 'cg-plate', style: { backgroundImage: `url(${BASE}cook/cook_plate.webp)` } }, fishImg.cloneNode(true)),
      h('p', { class: 'muted' }, `${fishLabel(pick.c)}・${season.name}調味・兩面熟度 ${Math.round(side[0])}／${Math.round(side[1])}`),
      h('div', { class: 'acts' },
        h('button', { class: 'btn', disabled: !mealId, onclick: () => { d.buffs ||= {}; d.buffs[mealId] = (d.buffs[mealId] || 0) + 5; Save.save(); game.toast(`好吃！獲得「${mealId === 'meal_perfect' ? '完美烤魚加持' : mealId === 'meal_chili' ? '麻辣烤魚加持' : '烤魚加持'}」，持續 5 次拋竿`, 'gold'); close(); } }, mealId ? '😋 自己吃（獲得釣魚加持）' : '這…還是別吃了'),
        h('button', { class: 'btn primary', onclick: () => { Save.addCoins(dish); Save.save(); AudioEngine.coin(); game.toast(`小吃攤收購了你的料理：🪙 ${fmt(dish)}`, 'ok'); close(); } }, `賣給小吃攤 🪙 ${fmt(dish)}`)));
    const m = res.querySelector('.cg-fish'); m.classList.remove('flipped'); m.querySelector('img, .emo').style.filter = look((side[0] + side[1]) / 2); m.querySelector('.marks').style.opacity = 0.7;
    ui.append(res);
  };
}

const barColor = (v) => (v > 100 ? '#3a2a22' : v > 84 ? '#c8642a' : v > 60 ? '#ffc23a' : '#f0d8b0');
