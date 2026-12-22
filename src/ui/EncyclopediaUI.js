// 3D 可旋轉魚類圖鑑：依地圖／稀有度分類、剪影與出沒提示、紀錄、科普簡介、里程碑獎勵
import * as THREE from 'three';
import { h, panel, root, fmtLen, fmtWeight } from './dom.js';
import { Save } from '../core/SaveManager.js';
import { FISH, RARITY, TIME_NAMES, WEATHER_NAMES, ZONE_NAMES, fishOfMap } from '../data/fishDatabase.js';
import { FIGHT_STYLES, fightStyle } from '../gameplay/TensionGame.js';
import { PLAYABLE_MAPS, MAP_BY_ID } from '../world/MapRegistry.js';
import { createFish } from '../world/FishEntity.js';
import { skinIcon, loadSkins, getSkin } from '../world/FishSkins.js';
import { VARIANTS, VARIANT_KEYS, seasonFish, season, SEASON_ICON } from '../gameplay/Seasons.js';

// 共用預覽渲染器（避免重複建立 WebGL context）
let preview = null;
function getPreview() {
  if (preview) return preview;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const g = new THREE.SphereGeometry(10, 32, 16);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 v; void main(){ float y = normalize(v).y; gl_FragColor = vec4(mix(vec3(.08,.12,.18), vec3(1.2,1.25,1.3), smoothstep(-.2,.9,y)) + vec3(2.)*smoothstep(.96,.99,dot(normalize(v), normalize(vec3(.4,.8,.3)))), 1.); }' });
  envScene.add(new THREE.Mesh(g, m));
  scene.environment = pm.fromScene(envScene, 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 2); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8ac8ff, 1.5); rim.position.set(-2, 1, -3); scene.add(rim);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 50);
  camera.position.set(0, 0.15, 2.6);
  preview = { renderer, scene, camera, fish: null, rotY: 0.6, rotX: 0.1, raf: 0, host: null };
  return preview;
}

export function mountPreview(host, species, opts = {}) {
  // 先載入這條魚的照片皮膚（有的話），再建立預覽
  if (species && !getSkin(species.id) && skinIcon(species.id)) {
    host._want = species.id;
    loadSkins([species.id]).then(() => { if (host._want === species.id && host.isConnected) _mount(host, species, opts); });
  }
  _mount(host, species, opts);
}
function _mount(host, species, { silhouette = false, autoRotate = true, variant = null } = {}) {
  const p = getPreview();
  if (p.host !== host) { host.prepend(p.renderer.domElement); p.host = host; }
  if (p.fish) { p.scene.remove(p.fish.group); p.fish.dispose(); p.fish = null; }
  if (species) {
    const f = createFish(species, { preview: true, dark: silhouette, variant });
    f.setSwim(4, 0.05);
    const s = species.look.shape === 'ray' ? 1.1 : species.look.shape === 'crab' ? 2.2 : species.look.shape === 'sunfish' ? 1.3 : 1.6;
    f.group.scale.setScalar(s);
    p.scene.add(f.group);
    p.fish = f;
  }
  const resize = () => { const w = host.clientWidth || 300, hh = host.clientHeight || 200; p.renderer.setSize(w, hh, false); p.camera.aspect = w / hh; p.camera.updateProjectionMatrix(); };
  resize();
  // 拖曳旋轉
  const cv = p.renderer.domElement;
  if (!cv._bound) {
    cv._bound = true;
    let drag = false, lx = 0, ly = 0;
    const down = (x, y) => { drag = true; lx = x; ly = y; p.auto = false; };
    const move = (x, y) => { if (!drag) return; p.rotY += (x - lx) * 0.01; p.rotX = THREE.MathUtils.clamp(p.rotX + (y - ly) * 0.01, -1, 1); lx = x; ly = y; };
    cv.addEventListener('mousedown', (e) => down(e.clientX, e.clientY));
    window.addEventListener('mousemove', (e) => move(e.clientX, e.clientY));
    window.addEventListener('mouseup', () => (drag = false));
    cv.addEventListener('touchstart', (e) => { const t = e.touches[0]; down(t.clientX, t.clientY); }, { passive: true });
    cv.addEventListener('touchmove', (e) => { const t = e.touches[0]; move(t.clientX, t.clientY); e.preventDefault(); }, { passive: false });
    cv.addEventListener('touchend', () => (drag = false));
  }
  p.auto = autoRotate;
  cancelAnimationFrame(p.raf);
  let last = performance.now();
  const loop = () => {
    if (!host.isConnected) { cancelAnimationFrame(p.raf); return; }
    p.raf = requestAnimationFrame(loop);
    const nw = performance.now(); const dt = (nw - last) / 1000; last = nw;
    if (p.auto) p.rotY += dt * 0.5;
    if (p.fish) { p.fish.group.rotation.set(p.rotX, p.rotY, 0); }
    p.fish?.mats.body.userData.sway && (p.fish.mats.body.userData.sway.uSwayPhase.value += dt * 4);
    p.renderer.render(p.scene, p.camera);
  };
  loop();
}

export function dexProgress(mapId) {
  const list = mapId ? fishOfMap(mapId) : FISH;
  const got = list.filter((f) => Save.data.dex[f.id]).length;
  return { got, total: list.length };
}

export function openDex(game, focusId = null) {
  const d = Save.data;
  let filter = 'all';
  const tabs = [['all', '全部'], ...PLAYABLE_MAPS.map((m) => [m.id, m.id]), ['r4', '★傳說'], ['r3', '史詩'], ['rec', '🏆紀錄']];
  const all = dexProgress();
  const { wrap, body } = panel({ title: `漁獲圖鑑 ${all.got}/${all.total}`, onClose: () => wrap.remove(), tabs, activeTab: 'all', onTab: (k) => { filter = k; drawList(); }, wide: true });
  body.style.overflow = 'hidden';
  const list = h('div', { class: 'dex-list' });
  const detail = h('div', { class: 'dex-detail' });
  body.append(h('div', { class: 'dex' }, list, detail));
  let selected = focusId || FISH[0].id;

  // 個人紀錄牆：最重的前 20 條、各稀有度收集數、皇冠巨物數
  const drawRecords = () => {
    list.innerHTML = ''; detail.innerHTML = '';
    const recs = FISH.filter((f) => d.dex[f.id]).map((f) => ({ f, r: d.dex[f.id] })).sort((a, b) => b.r.maxWeight - a.r.maxWeight);
    list.append(h('div', { style: { gridColumn: '1/-1', fontSize: '13px' }, class: 'muted' }, recs.length ? '依最重紀錄排序（點一下看詳細）' : '還沒有紀錄，去釣第一條魚吧！'));
    recs.slice(0, 20).forEach(({ f, r }, i) => {
      const rr = RARITY[f.rarity];
      list.append(h('button', { class: 'dex-item rec-row', style: { gridColumn: '1/-1' }, onclick: () => { filter = f.map; selected = f.id; drawList(); drawDetail(); } },
        h('b', { class: 'rk' }, i < 3 ? ['🥇', '🥈', '🥉'][i] : `${i + 1}`),
        h('span', { style: { color: rr.color, fontWeight: 700 } }, f.name),
        h('span', { class: 'muted' }, MAP_BY_ID[f.map].name),
        h('span', {}, fmtLen(r.maxLen)), h('b', {}, fmtWeight(r.maxWeight)), h('span', { class: 'muted' }, `×${r.count}`)));
    });
    const st = d.stats;
    detail.append(h('h2', { style: { margin: '0 0 8px' } }, '🏆 個人紀錄'),
      h('div', { class: 'stat-grid' },
        h('div', { class: 'stat' }, '總釣獲', h('b', {}, `${st.catches} 條`)),
        h('div', { class: 'stat' }, '👑 皇冠巨物', h('b', {}, `${st.crowns || 0} 條`)),
        h('div', { class: 'stat' }, '破紀錄次數', h('b', {}, `${st.records || 0} 次`)),
        h('div', { class: 'stat' }, '完美拋竿', h('b', {}, `${st.perfectCasts} 次`))),
      h('div', { class: 'stat-grid', style: { marginTop: '8px' } }, ...RARITY.map((rr, k) => { const all = FISH.filter((f) => f.rarity === k); return h('div', { class: 'stat' }, h('span', { style: { color: rr.color } }, rr.name), h('b', {}, `${all.filter((f) => d.dex[f.id]).length}/${all.length}`)); })));
  };
  const drawList = () => {
    if (filter === 'rec') return drawRecords();
    list.innerHTML = '';
    let fishes = FISH;
    if (filter.startsWith('r')) fishes = FISH.filter((f) => f.rarity === +filter.slice(1));
    else if (filter !== 'all') fishes = fishOfMap(filter);
    if (filter !== 'all' && !filter.startsWith('r')) {
      const m = MAP_BY_ID[filter]; const pg = dexProgress(filter);
      list.append(h('div', { style: { gridColumn: '1/-1', fontSize: '13px' }, class: 'muted' }, `${m.name}・完成度 ${pg.got}/${pg.total}${pg.got === pg.total ? '・🏆 已完成！' : '・全部收集可獲得專屬稱號與魚王秘製餌'}`));
    }
    fishes.forEach((f) => {
      const rec = d.dex[f.id]; const r = RARITY[f.rarity];
      list.append(h('button', { class: 'dex-item' + (selected === f.id ? ' on' : ''), onclick: () => { selected = f.id; drawList(); drawDetail(); } },
        skinIcon(f.id) ? h('img', { class: 'sil-img', src: skinIcon(f.id), loading: 'lazy', alt: '', style: { filter: rec ? 'drop-shadow(0 4px 8px rgba(0,0,0,.45))' : 'brightness(0) opacity(.55)' } })
          : h('div', { class: 'sil', style: { filter: rec ? 'none' : 'brightness(0) opacity(.6)' } }, f.look.shape === 'crab' ? '🦀' : '🐟'),
        h('div', { class: 'rar', style: { color: r.color } }, r.name),
        h('div', {}, rec ? f.name : '？？？')));
    });
  };
  const drawDetail = () => {
    if (filter === 'rec') return;
    const f = FISH.find((x) => x.id === selected);
    const rec = d.dex[f.id]; const r = RARITY[f.rarity]; const m = MAP_BY_ID[f.map];
    detail.innerHTML = '';
    const view = h('div', { class: 'dex-view' }, h('div', { class: 'hint' }, rec ? '拖曳旋轉 360° 檢視' : '尚未釣獲・剪影'));
    detail.append(view);
    const cond = [f.time ? '時段：' + f.time.map((t) => TIME_NAMES[t]).join('、') : '時段：全天', f.weather ? '天氣：' + f.weather.map((w) => WEATHER_NAMES[w]).join('、') : null, `水域：${ZONE_NAMES[f.zone] || f.zone}`].filter(Boolean).join('・');
    detail.append(
      h('div', {}, h('span', { class: 'badge', style: { background: r.color, color: '#111' } }, r.name), f.protected ? h('span', { class: 'badge', style: { background: '#6fe39a', color: '#111', marginLeft: '6px' } }, '保育類') : null),
      h('h2', { style: { margin: '0' } }, rec ? f.name : '？？？'),
      h('div', { class: 'muted', style: { fontSize: '13px' } }, rec ? f.en : '未知魚種', '・', m.name),
      h('div', { class: 'stat', style: { fontSize: '12px' } }, '出沒提示：', cond),
      h('div', { class: 'stat', style: { fontSize: '12px' } }, `搏魚性格：${FIGHT_STYLES[fightStyle(f)].name}・${FIGHT_STYLES[fightStyle(f)].tip}`));
    if (rec) {
      detail.append(h('div', { class: 'stat-grid' },
        h('div', { class: 'stat' }, '最大體長', h('b', {}, fmtLen(rec.maxLen))),
        h('div', { class: 'stat' }, '最重紀錄', h('b', {}, fmtWeight(rec.maxWeight))),
        h('div', { class: 'stat' }, '累積釣獲', h('b', {}, `${rec.count} 條`)),
        h('div', { class: 'stat' }, '首次釣獲', h('b', {}, `${new Date(rec.firstDate).toLocaleDateString('zh-TW')}`))),
        h('div', { class: 'dex-vars' }, h('span', { class: 'muted' }, '變種：'), ...VARIANT_KEYS.map((k) => {
          const n = rec.vars?.[k] || 0, v = VARIANTS[k];
          return h('button', { class: 'chip' + (n ? '' : ' locked'), disabled: !n, title: n ? `已釣 ${n} 條` : '還沒釣到', onclick: (e) => { e.currentTarget.parentNode.querySelectorAll('.chip').forEach((x) => x.classList.remove('on')); e.currentTarget.classList.add('on'); mountPreview(view, f, { variant: k }); } }, n ? `${v.icon} ${v.name}×${n}` : `🔒 ${v.name}`);
        })),
        seasonFish(f.map)?.id === f.id ? h('div', { class: 'stat', style: { fontSize: '12px', color: '#ffb36a' } }, `${SEASON_ICON[season()]} 這一季的當季魚：出現率提高、收購價 +30%`) : null,
        h('p', { style: { fontSize: '13px', lineHeight: 1.7 } }, f.desc),
        h('div', { class: 'muted', style: { fontSize: '12px' } }, `標準體長 ${fmtLen(f.len[0])}～${fmtLen(f.len[1])}・基礎收購價 🪙 ${f.price}`));
    } else detail.append(h('p', { class: 'muted', style: { fontSize: '13px' } }, '在符合條件的時段、天氣與水域拋竿，就有機會遇見牠。'));
    requestAnimationFrame(() => mountPreview(view, f, { silhouette: !rec }));
  };
  drawList(); drawDetail();
  root().append(wrap);
}
