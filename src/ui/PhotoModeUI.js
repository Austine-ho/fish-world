// 攝影模式：焦距、景深、時間、濾鏡、快門（存入相簿；打卡點首拍得探索獎勵）
import { h, root, icon } from './dom.js';
import { Quality } from '../core/Quality.js';
import { Save } from '../core/SaveManager.js';
import { AudioEngine } from '../core/AudioEngine.js';

const FILTERS = [['原色', 0], ['暖陽', 1], ['冷調', 2], ['黑白', 3], ['復古', 4], ['青橙', 5], ['夢幻', 6]];

export class PhotoModeUI {
  constructor(game) { this.game = game; this.el = null; }

  open(spot = null) {
    const g = this.game;
    this.spot = spot;
    const cam = g.world.camera;
    this.saved = { fov: cam.fov, time: g.world.time, filter: g.renderer.grade.uniforms.uFilter.value, view: g.player.view };
    g.hud.show(false);
    g.player.frozen = true;
    g.player.setView('fp');
    g.player.fpRod.visible = false;
    g.mode = 'photo';
    const bokeh = g.renderer.bokeh;
    const canDof = Quality.dof;
    const range = (label, min, max, step, val, fn) => {
      const r = h('input', { type: 'range', min, max, step, value: val });
      r.addEventListener('input', () => fn(parseFloat(r.value)));
      return h('label', {}, label, r);
    };
    const filters = h('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap' } });
    const drawF = () => { filters.innerHTML = ''; FILTERS.forEach(([n, v]) => filters.append(h('button', { class: 'chip' + (g.renderer.grade.uniforms.uFilter.value === v ? ' on' : ''), onclick: () => { g.renderer.grade.uniforms.uFilter.value = v; drawF(); } }, n))); };
    drawF();
    const controls = h('div', { class: 'photo-controls glass' },
      range('焦距 FOV', 15, 100, 1, cam.fov, (v) => { cam.fov = v; cam.updateProjectionMatrix(); }),
      canDof ? range('景深光圈', 0, 1, 0.01, 0, (v) => { bokeh.enabled = v > 0.02; bokeh.uniforms.aperture.value = v * 0.012; }) : h('label', {}, '景深', h('span', { style: { fontSize: '11px' } }, '極致畫質可用')),
      canDof ? range('對焦距離', 1, 80, 0.5, 10, (v) => { bokeh.uniforms.focus.value = v; }) : null,
      range('時間', 0, 24, 0.1, g.world.time, (v) => { g.world.setTime(v); g.hud.update(); }),
      h('label', {}, '濾鏡', filters),
      h('button', { class: 'shutter', title: '拍照', onclick: () => this.shoot() }),
      h('button', { class: 'btn', onclick: () => this.close() }, '離開'));
    this.el = h('div', { class: 'photo-ui' }, h('div', { class: 'photo-frame' }),
      spot ? h('div', { class: 'glass', style: { position: 'absolute', top: '16px', left: '50%', transform: 'translateX(-50%)', padding: '8px 16px', fontSize: '14px' } }, `📮 取景點：${spot.name}`) : null,
      controls);
    root().append(this.el);
    if (spot && spot.yaw !== undefined) { g.player.yaw = spot.yaw; g.player.pitch = 0.02; }
  }

  shoot() {
    const g = this.game;
    AudioEngine.shutter();
    this.el.style.visibility = 'hidden';
    const full = g.renderer.capture(1920);
    const thumb = g.renderer.capture(720, 'image/jpeg', 0.82);
    this.el.style.visibility = '';
    root().append(Object.assign(h('div', { class: 'flash-white' }), {}));
    setTimeout(() => document.querySelector('.flash-white')?.remove(), 500);
    const d = Save.data;
    const map = g.world.map;
    d.photos.push({ id: Date.now().toString(36), map: map.id, spot: this.spot?.name || '', date: Date.now(), img: thumb });
    if (d.photos.length > 30) d.photos.shift();
    if (this.spot) {
      const key = `${map.id}:${this.spot.name}`;
      if (!d.scenic.includes(key)) { d.scenic.push(key); Save.addCoins(300); g.toast(`📮 解鎖明信片「${this.spot.name}」！探索獎勵 🪙 300`, 'gold'); g.hud.scenic(null); }
    } else g.toast('照片已存入相簿', 'ok');
    Save.save();
    // 提供原尺寸下載
    const a = document.createElement('a'); a.href = full; a.download = `afterlight-${map.id}-${Date.now()}.jpg`;
    this._last = a;
    const dl = h('button', { class: 'btn small', style: { position: 'absolute', top: '16px', right: '16px' }, html: icon('download') + ' 下載原圖', onclick: () => { a.click(); dl.remove(); } });
    this.el.append(dl);
    setTimeout(() => dl.remove(), 5000);
  }

  close() {
    const g = this.game;
    if (!this.el) return;
    const cam = g.world.camera;
    cam.fov = this.saved.fov; cam.updateProjectionMatrix();
    g.renderer.bokeh.enabled = false;
    g.renderer.grade.uniforms.uFilter.value = 0;
    this.el.remove(); this.el = null;
    g.hud.show(true);
    g.player.setView(this.saved.view);
    g.player.frozen = !['idle', 'waiting'].includes(g.fishing.state);
    g.mode = 'play';
  }
}
