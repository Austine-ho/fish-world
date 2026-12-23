// 遊戲中 HUD：地圖資訊、時間／天氣切換、蓄力條、弧形張力條、耐力條、咬鉤提示、QTE、聲納、觸控按鈕
import { h, icon, root, fmt, uiIcon } from './dom.js';
import { Input } from '../core/Input.js';
import { isTouch } from '../core/Quality.js';
import { Save } from '../core/SaveManager.js';
import { RARITY } from '../data/fishDatabase.js';
import { WEATHER_NAMES, TIME_NAMES, timeClass } from '../data/fishDatabase.js';
import { Quests } from '../gameplay/Quests.js';


export class HUD {
  _set(el, html) { if (el._h !== html) { el._h = html; el.innerHTML = html; } }
  constructor(game) {
    this.game = game;
    this.el = null;
  }

  mount(map) {
    this.unmount();
    const g = this.game;
    const el = h('div', { class: 'hud' });
    this.el = el;
    // 左上
    this.timeBtn = h('button', { class: 'btn small glass', onclick: () => g.cycleTime() });
    this.wxBtn = h('button', { class: 'btn small glass', onclick: () => g.cycleWeather() });
    this.coinEl = h('span', { class: 'coin' });
    el.append(h('div', { class: 'hud-top-left' },
      h('div', { class: 'hud-map glass' }, h('b', {}, `${map.id} ${map.name}`), h('span', {}, map.type)),
      h('div', { class: 'hud-chips' }, this.timeBtn, this.wxBtn, h('div', { class: 'btn small glass' }, this.coinEl), this.evEl = h('div', { class: 'btn small glass hud-ev hidden' })),
      this.questEl = h('div', { class: 'hud-quests glass' + (matchMedia('(pointer: coarse)').matches ? ' min' : ''), onclick: () => this.questEl.classList.toggle('min') })));
    this._questRender = () => this.renderQuests(map);
    Quests.listeners.add(this._questRender);
    this.renderQuests(map);
    // 落點水域標籤＋連釣
    this.zoneEl = h('div', { class: 'hud-zone hidden' });
    this.streakEl = h('div', { class: 'hud-streak hidden' });
    el.append(this.zoneEl, this.streakEl);
    // 右上
    el.append(h('div', { class: 'hud-top-right' },
      h('button', { class: 'btn round glass', title: '全螢幕', html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>', onclick: () => g.toggleFullscreen() }),
      h('button', { class: 'btn round glass', title: '切換視角 (V)', html: icon('eye'), onclick: () => g.toggleView() }),
      h('button', { class: 'btn round glass', title: '攝影模式 (P)', html: icon('camera'), onclick: () => g.openPhoto() }),
      h('button', { class: 'btn round glass', title: '選單 (Esc)', html: icon('menu'), onclick: () => g.openPause() })));
    this.status = h('div', { class: 'hud-status glass' });
    this.toasts = h('div', { class: 'toasts' });
    el.append(this.status, this.toasts, h('div', { class: 'crosshair' }));
    // 蓄力
    this.powerEl = h('div', { class: 'power glass hidden' }, h('div', { class: 'lab' }, h('span', {}, '拋投力道'), h('span', { class: 'pv' }, '0%')), h('div', { class: 'bar' }, h('i')));
    el.append(this.powerEl);
    // 張力
    this.tensionEl = h('div', { class: 'tension hidden' });
    this.tensionEl.innerHTML = `
      <div class="warn hidden">⚠ 暴衝！放線！</div>
      <svg viewBox="0 0 300 170">
        <defs><linearGradient id="tg" x1="0" x2="1"><stop offset="0" stop-color="#6fe39a"/><stop offset=".55" stop-color="#ffcf7a"/><stop offset=".85" stop-color="#ff7a4a"/><stop offset="1" stop-color="#ff3a3a"/></linearGradient></defs>
        <path d="M30 150 A120 120 0 0 1 270 150" stroke="rgba(8,16,26,.42)" stroke-width="18" fill="none" stroke-linecap="round"/>
        <path d="M30 150 A120 120 0 0 1 270 150" stroke="rgba(111,227,154,.25)" stroke-width="22" fill="none" stroke-dasharray="0 170 151 400" />
        <path class="arc-fill" d="M30 150 A120 120 0 0 1 270 150" stroke="url(#tg)" stroke-width="16" fill="none" stroke-linecap="round" stroke-dasharray="0 400"/>
        <line class="needle" x1="150" y1="68" x2="150" y2="22" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
        <text x="30" y="168" fill="rgba(255,255,255,.9)" font-size="12" font-weight="700" text-anchor="middle">鬆</text>
        <text x="270" y="168" fill="rgba(255,255,255,.9)" font-size="12" font-weight="700" text-anchor="middle">斷</text>
      </svg>
      <div class="info"><div class="dist">0.0 m</div><div class="muted" style="font-size:11px">魚隻耐力</div><div class="stam"><i></i></div></div>`;
    el.append(this.tensionEl);
    this.biteEl = h('div', { class: 'bite hidden' }, '!');
    el.append(this.biteEl);
    // QTE
    this.qteL = h('button', { onclick: () => g.fishing.direction('left') }, '◀');
    this.qteR = h('button', { onclick: () => g.fishing.direction('right') }, '▶');
    this.qteEl = h('div', { class: 'qte hidden' }, h('div', { class: 'lab' }, '魚躍出水面！壓低竿頭'), this.qteL, this.qteR);
    el.append(this.qteEl);
    // 浮標特寫圓窗：3D 畫面由 main.js 每影格畫進這個區域
    this.pipEl = h('div', { class: 'pip hidden' }, h('div', { class: 'pip-lens' }, ...[0, 1, 2, 3, 4].map((i) => h('i', { style: { '--i': i } }))), h('div', { class: 'pip-cap' }, '浮標特寫・沉過', h('b', {}, '黃線'), '就揚竿'));
    el.append(this.pipEl);
    this.sonarEl = h('div', { class: 'sonar glass hidden' }, h('div', {}, '聲納感應'), h('div', { class: 'ring' }, h('i')), h('div', { class: 'sv' }, ''));
    el.append(this.sonarEl);
    this.scenicBtn = h('button', { class: 'btn primary scenic-btn hidden', onclick: () => g.openPhoto(true) }, '📷 絕美取景點：拍攝明信片');
    el.append(this.scenicBtn);
    this.actBtn = h('button', { class: 'btn primary act-btn hidden', onclick: () => g.useAct() }, '');
    el.append(this.actBtn);
    // 拋出去後反悔 → 收竿（電腦按 R）
    this.reelBtn = h('button', { class: 'btn glass reel-btn hidden' + (Input.isTouch ? ' touch' : ''), onpointerdown: (e) => e.stopPropagation(), onmousedown: (e) => e.stopPropagation(), onclick: (e) => { e.stopPropagation(); g.reelIn(); } },
      '↩ 收竿', Input.isTouch ? null : h('small', {}, 'R'));
    el.append(this.reelBtn);
    // 觸控
    if (Input.isTouch) {
      const touch = h('div', { class: 'hud-touch' });
      Input.buildTouchControls(touch);
      this.mainBtn = h('div', { class: 'act main' }, '拋竿');
      this.secBtn = h('div', { class: 'act sec' }, '抽竿');
      Input.bindHoldButton(this.mainBtn, () => { Input.primary = true; g.onPrimaryDown(); }, () => { Input.primary = false; g.onPrimaryUp(); });
      Input.bindHoldButton(this.secBtn, () => { Input.secondary = true; g.onSecondaryDown(); }, () => { Input.secondary = false; });
      touch.append(h('div', { class: 'touch-actions' }, this.secBtn, this.mainBtn));
      el.append(touch);
      // 觸控層要在 HUD 按鈕下方
      el.prepend(touch);
    }
    root().append(el);
    this.update();
    this.setActions('cast');
  }

  unmount() { if (this._questRender) Quests.listeners.delete(this._questRender); if (this.el) this.el.remove(); this.el = null; }

  renderQuests(map) {
    if (!this.questEl) return;
    const list = Quests.get(map);
    const n = list.filter((q) => q.done).length;
    this.questEl.replaceChildren(
      h('div', { class: 'qh' }, h('b', {}, '📜 今日委託'), h('span', {}, `${n}/${list.length}`)),
      ...list.map((q) => h('div', { class: 'q' + (q.done ? ' done' : '') },
        h('span', { class: 'qt' }, (q.done ? '✔ ' : '') + q.text),
        h('span', { class: 'qp' }, q.done ? `🪙${q.reward}` : `${q.have}/${q.need}`))));
  }
  hit(text, gold) {
    if (!this.el) return;
    const d = h('div', { class: 'hit-flash' + (gold ? ' gold' : '') }, text);
    this.el.append(d);
    setTimeout(() => d.remove(), 1100);
  }
  zone(text) {
    if (!this.zoneEl) return;
    if (this._zoneText === text) return;
    this._zoneText = text;
    this.zoneEl.classList.toggle('hidden', !text);
    if (text) this.zoneEl.innerHTML = text;
  }
  streak(n) {
    if (!this.streakEl) return;
    this.streakEl.classList.toggle('hidden', n < 2);
    if (n >= 2) { this.streakEl.replaceChildren(`🔥 連續釣獲 ×${n}`, h('span', {}, `　收購價 +${Math.min(50, (n - 1) * 10)}%`)); this.streakEl.classList.remove('pop'); void this.streakEl.offsetWidth; this.streakEl.classList.add('pop'); }
  }
  show(v) { if (this.el) this.el.style.display = v ? '' : 'none'; }

  update() {
    if (!this.el) return;
    const w = this.game.world;
    const tc = timeClass(w.time);   // 和魚的出沒時段用同一套判斷
    this._set(this.timeBtn, `${uiIcon(tc)} ${TIME_NAMES[tc]} ${String(Math.floor(w.time)).padStart(2, '0')}:${String(Math.floor((w.time % 1) * 60)).padStart(2, '0')}`);
    this._set(this.wxBtn, `${uiIcon(w.weather === 'clear' ? 'clear' : w.weather)} ${WEATHER_NAMES[w.weather] || w.weather}`);
    this._set(this.coinEl, `${uiIcon('coin', 'gi-coin')} ${fmt(this.game.save.coins)}`);
  }

  // 操作提示：放在底部中央、幾秒後自動淡出；熟練（釣過 5 條）後不再顯示
  setStatus(t) {
    if (!this.status) return;
    clearTimeout(this._stT);
    const veteran = (Save.data?.stats?.catches || 0) >= 5;
    if (!t || veteran) { this.status.style.display = 'none'; return; }
    this.status.textContent = t; this.status.style.display = ''; this.status.classList.remove('fade');
    this._stT = setTimeout(() => this.status.classList.add('fade'), 3500);
  }

  toast(text, type = 'info') {
    if (!this.toasts) return;
    const t = h('div', { class: `toast ${type}` }, text);
    this.toasts.append(t);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    setTimeout(() => t.remove(), 3200);
  }

  // 經驗值小飄字（不佔 toast 欄位）
  xp(n, why = '') {
    if (!this.el || !n) return;
    const t = h('div', { class: 'xp-float' }, `+${n} 經驗${why ? `・${why}` : ''}`);
    this.el.append(t); setTimeout(() => t.remove(), 1900);
  }
  // 自然事件倒數
  event(e, sec) {
    if (!this.evEl) return;
    if (!e) { this.evEl.classList.add('hidden'); return; }
    const s = Math.max(0, Math.ceil(sec));
    const txt = `${e.icon} ${e.name} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (this.evEl.textContent !== txt) { this.evEl.textContent = txt; this.evEl.title = e.desc; }
    this.evEl.classList.remove('hidden');
  }

  // mode：'bobber' 浮標特寫（等魚）、'under' 水下跟拍（搏魚）
  pip(on, mode = 'bobber') {
    this.pipEl?.classList.toggle('hidden', !on); this.pipOn = !!on; this.pipMode = mode;
    if (!on || !this.pipEl) return;
    const under = mode === 'under';
    this.pipEl.style.visibility = '';
    this.pipEl.classList.toggle('under', under); this.pipEl.classList.remove('hot');
    const cap = this.pipEl.querySelector('.pip-cap');
    if (under) cap.textContent = '水下視角'; else cap.innerHTML = '浮標特寫・沉過<b>黃線</b>就揚竿';
  }
  pipState(text, hot) { if (!this.pipEl) return; this.pipEl.classList.toggle('hot', !!hot); const cap = this.pipEl.querySelector('.pip-cap'); if (cap.textContent !== text) cap.textContent = text; }
  pipRect() { const l = this.pipEl?.querySelector('.pip-lens'); return l ? l.getBoundingClientRect() : null; }

  setActions(mode) {
    if (!this.mainBtn) return;
    const labels = { cast: ['拋竿', '—'], wait: ['收線', '揚竿'], fight: ['收線', '—'] };
    const [m, s] = labels[mode] || labels.cast;
    this.mainBtn.textContent = m; this.secBtn.textContent = s;
    this.secBtn.style.opacity = s === '—' ? 0.35 : 1;
    this.mainBtn.classList.toggle('flash', mode === 'bite');
    this.secBtn.classList.toggle('flash', mode === 'bite');
  }

  canReel(on) { this.reelBtn?.classList.toggle('hidden', !on); }

  power(v) {
    if (!this.powerEl) return;
    if (v === null) { this.powerEl.classList.add('hidden'); return; }
    this.powerEl.classList.remove('hidden');
    this.powerEl.querySelector('i').style.width = `${v * 100}%`;
    this.powerEl.querySelector('.pv').textContent = `${Math.round(v * 100)}%`;
  }

  tension(s) {
    if (!this.tensionEl) return;
    this.el?.classList.toggle('fighting', !!s);
    if (!s) { this.tensionEl.classList.add('hidden'); return; }
    const el = this.tensionEl;
    el.classList.remove('hidden');
    const L = 377; // 半圓弧長
    const t = Math.min(1, s.tension);
    el.querySelector('.arc-fill').setAttribute('stroke-dasharray', `${t * L} 400`);
    const a = Math.PI - t * Math.PI;
    // 指針只畫外側一段，中間留給距離和耐力
    const nd = el.querySelector('.needle'), cs = Math.cos(a), sn = Math.sin(a);
    nd.setAttribute('x1', 150 + cs * 92); nd.setAttribute('y1', 150 - sn * 92); nd.setAttribute('x2', 150 + cs * 130); nd.setAttribute('y2', 150 - sn * 130);
    el.querySelector('.dist').textContent = `${s.distance.toFixed(1)} m`;
    el.querySelector('.stam i').style.width = `${s.stamina * 100}%`;
    el.classList.toggle('surge', s.surge);
    const warn = el.querySelector('.warn');
    const steer = s.side ? (s.touch ? `搖桿往${s.side > 0 ? '左' : '右'}拉竿！` : `按 ${s.side > 0 ? 'A／←' : 'D／→'} 往反方向拉竿！`) : '';
    warn.classList.toggle('hidden', !(s.warn || s.surge || s.side || s.dive));
    warn.textContent = s.surge ? '🔥 暴衝中！放線！' : s.warn ? '⚠ 暴衝預警' : s.side ? `${s.side > 0 ? '魚往右衝 ➡' : '⬅ 魚往左衝'}　${steer}` : '⬇ 下鑽中！按住收線撐住！';
    warn.classList.toggle('side', !!s.side && !s.surge && !s.warn);
  }

  // 大魚搶餌的抉擇：k = 剩餘時間比例；null 收起
  steal(k, holding = false) {
    if (!this.el) return;
    if (k === null) { if (this.stealEl) this.el.classList.remove('focus'); this.stealEl?.remove(); this.stealEl = null; return; }
    if (!this.stealEl) {
      this.stealEl = h('div', { class: 'steal glass' }, h('b', {}, '🦈 大魚來搶餌！'), h('div', { class: 'opts' }, h('span', { class: 'keep' }, '按住收線：搶回小魚'), h('span', { class: 'let' }, '放開：讓牠吞，賭大的')), h('div', { class: 'bar' }, h('i')));
      this.el.append(this.stealEl); this.el.classList.add('focus');
    }
    this.stealEl.classList.toggle('holding', holding);
    this.stealEl.querySelector('.bar i').style.transform = `scaleX(${Math.max(0, k)})`;
  }

  bite(on) { if (this.biteEl) this.biteEl.classList.toggle('hidden', !on); if (!on && this.mainBtn) this.mainBtn.classList.remove('flash'); }

  qte(dir) {
    if (!this.qteEl) return;
    this.qteEl.classList.toggle('hidden', !dir); this.el?.classList.toggle('focus', !!dir);
    this.qteL.classList.toggle('target', dir === 'left');
    this.qteR.classList.toggle('target', dir === 'right');
    this.qteEl.querySelector('.lab').textContent = Input.isTouch ? '魚躍出水面！點擊亮起的方向' : `魚躍出水面！按 ${dir === 'left' ? '← / Q' : '→ / E'} 壓竿`;
  }

  sonar(info) {
    if (!this.sonarEl) return;
    if (!info) { this.sonarEl.classList.add('hidden'); return; }
    this.sonarEl.classList.remove('hidden');
    const r = RARITY[info.rarity];
    const dot = this.sonarEl.querySelector('.ring i');
    const k = Math.min(1, info.dist / 9);
    dot.style.transform = `translateY(${-k * 30}px)`;
    dot.style.background = r.color; dot.style.boxShadow = `0 0 10px ${r.color}`;
    this.sonarEl.querySelector('.sv').innerHTML = `<b style="color:${r.color}">${r.name}</b> 魚影 ${info.dist.toFixed(1)} m`;
  }

  // 互動按鈕：畫面中下方，走近互動點才出現（鍵盤 G）
  interact(it, label) {
    if (!this.actBtn) return;
    this.actBtn.classList.toggle('hidden', !it);
    if (it) this.actBtn.innerHTML = `<b>${label}</b><small>${isTouch ? '' : ' 〔G〕'}</small>`;
  }

  // 取景點：右上角小膠囊，釣魚中隱藏，不擋畫面
  scenic(spot) {
    this._spot = spot;
    if (!this.scenicBtn) return;
    const fishing = this.game?.fishing && this.game.fishing.state !== 'idle';
    this.scenicBtn.classList.toggle('hidden', !spot || fishing);
    if (spot) this.scenicBtn.textContent = `📷 取景點「${spot.name}」`;
  }
}
