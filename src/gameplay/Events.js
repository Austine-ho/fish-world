// 限時自然事件：釣魚時不定時發生，持續 1.5～2 分鐘
// - 魚群洄游：咬鉤快一倍，水面到處是魚跳的水花
// - 流星雨（夜晚）：稀有魚 ×1.8、變種魚 ×2，天空劃過流星
// - 彩虹（白天、晴／霧）：收購價 +25%，天邊掛一道彩虹
// - 滿月之夜（夜晚；現實接近滿月時機率更高）：傳說魚 ×2.5、稀有 ×1.3，月亮又大又亮
import * as THREE from 'three';
import { Save } from '../core/SaveManager.js';
import { timeClass } from '../data/fishDatabase.js';

export const EVENTS = {
  // 狂咬時刻：連續釣獲每滿 3 條觸發（不是自然事件，不算進天象成就、也不會隨機發生）
  frenzy:  { name: '狂咬時刻', icon: '🔥', dur: 60, desc: '魚群搶食！咬鉤速度 ×2.5・收購價 +10%', mods: { wait: 0.4, price: 1.1 }, combo: true },
  run:     { name: '魚群洄游', icon: '🐟', dur: 90,  desc: '咬鉤速度 ×2', mods: { wait: 0.5 } },
  meteor:  { name: '流星雨', icon: '🌠', dur: 120, desc: '稀有魚 ×1.8・變種魚 ×2', mods: { rare: 1.8, variant: 2 }, night: true },
  rainbow: { name: '彩虹', icon: '🌈', dur: 120, desc: '收購價 +25%', mods: { price: 1.25 }, day: true },
  moon:    { name: '滿月之夜', icon: '🌕', dur: 150, desc: '傳說魚王 ×2.5・稀有魚 ×1.3', mods: { legend: 2.5, rare: 1.3 }, night: true },
};

// 現實月相：0 新月、0.5 滿月
export function moonPhase(date = new Date()) {
  const ref = Date.UTC(2000, 0, 6, 18, 14);
  const p = ((date.getTime() - ref) / 86400000) / 29.530588;
  return p - Math.floor(p);
}

export class EventSystem {
  constructor(game) { this.game = game; this.cur = null; this.next = 70 + Math.random() * 90; this.fx = null; }
  reset() { this._clearFx(); this.cur = null; this.next = 50 + Math.random() * 80; }
  mods() { return this.cur ? EVENTS[this.cur.id].mods : {}; }
  eligible() {
    const w = this.game.world;
    if (!w.map) return [];
    const tc = timeClass(w.time), night = tc === 'night' || tc === 'dusk';
    const list = ['run'];
    if (night) list.push('meteor');
    if (night && (Math.abs(moonPhase() - 0.5) < 0.08 || Math.random() < 0.4)) list.push('moon');
    if (!night && (w.weather === 'clear' || w.weather === 'fog' || w.weather === 'rain')) list.push('rainbow');
    return list;
  }
  start(id) {
    const e = EVENTS[id];
    this._clearFx();
    this.cur = { id, t: e.dur };
    const d = Save.data; d.eventsSeen ||= [];
    if (!e.combo && !d.eventsSeen.includes(id)) { d.eventsSeen.push(id); Save.save(); }
    this.game.hud.toast(`${e.icon} ${e.combo ? '' : '自然事件'}「${e.name}」開始了！${e.desc}`, 'gold');
    this.game.hud.event?.(e, e.dur);
    this._buildFx(id);
    import('./Progress.js').then(({ Progress }) => Progress.check(this.game));
  }
  update(dt) {
    if (this.game.mode !== 'play' && this.game.mode !== 'catch') return;
    if (this.cur) {
      this.cur.t -= dt;
      this.game.hud.event?.(EVENTS[this.cur.id], this.cur.t);
      this._updateFx(dt);
      // 狂咬時刻期間，自然事件照常倒數，不會被連釣擠掉
      const combo = EVENTS[this.cur.id].combo;
      if (combo) this.next -= dt;
      if (this.cur.t <= 0) {
        this.game.hud.toast(`${EVENTS[this.cur.id].icon} 「${EVENTS[this.cur.id].name}」結束了`, 'info');
        this._clearFx(); this.cur = null; this.next = combo ? Math.max(6, this.next) : 150 + Math.random() * 150;
        this.game.hud.event?.(null);
      }
      return;
    }
    this.next -= dt;
    if (this.next <= 0) {
      const list = this.eligible();
      if (list.length && Math.random() < 0.55) this.start(list[Math.floor(Math.random() * list.length)]);
      else this.next = 60 + Math.random() * 90;
    }
  }

  // ---------- 畫面效果 ----------
  _buildFx(id) {
    const w = this.game.world, cam = w.camera;
    const g = new THREE.Group(); g.userData.noReflect = true;
    this.fx = { id, g, t: 0, items: [] };
    if (id === 'meteor') {
      const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      for (let i = 0; i < 6; i++) {
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(-14, -6, 0)]);
        const ln = new THREE.Line(geo, mat.clone()); ln.frustumCulled = false; ln.renderOrder = 2;
        g.add(ln); this.fx.items.push({ o: ln, t: -Math.random() * 3, dur: 0.7 + Math.random() * 0.5 });
      }
      w.scene.add(g);
    } else if (id === 'rainbow') {
      const geo = new THREE.TorusGeometry(160, 9, 8, 96, Math.PI);
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        uniforms: { uO: { value: 0 } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `uniform float uO; varying vec3 vP;
          vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
          void main(){ float r = (length(vP.xy) - 151.) / 18.; if (r < 0. || r > 1.) discard;
            float edge = smoothstep(0., .18, r) * smoothstep(1., .82, r);
            float fade = smoothstep(-10., 40., vP.y);
            gl_FragColor = vec4(hue(r * .78), uO * edge * fade * .32); }`,
      });
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false;
      const p = this.game.player?.worldPos() || new THREE.Vector3();
      const yaw = w.map?.spawn?.yaw || 0;
      m.position.set(p.x - Math.sin(yaw) * 230, -25, p.z - Math.cos(yaw) * 230);
      m.rotation.y = yaw;
      g.add(m); this.fx.mat = mat; w.scene.add(g);
    } else if (id === 'moon') {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256;
      const c = cv.getContext('2d');
      const gr = c.createRadialGradient(128, 128, 20, 128, 128, 128);
      gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.28, 'rgba(255,246,220,1)'); gr.addColorStop(0.32, 'rgba(255,240,210,.45)'); gr.addColorStop(1, 'rgba(255,240,210,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
      c.fillStyle = 'rgba(200,190,170,.35)'; [[110, 112, 12], [146, 138, 9], [120, 150, 7], [140, 104, 6]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); });
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
      sp.scale.setScalar(70); g.add(sp); this.fx.sprite = sp; w.scene.add(g);
    } else if (id === 'run' || id === 'frenzy') {
      w.scene.add(g);
    }
    void cam;
  }
  _updateFx(dt) {
    const f = this.fx; if (!f) return;
    f.t += dt;
    const w = this.game.world, cam = w.camera;
    const fadeIn = Math.min(1, f.t / 3), fadeOut = Math.min(1, Math.max(0, this.cur.t) / 3), k = fadeIn * fadeOut;
    if (f.id === 'meteor') {
      const p = cam.getWorldPosition(new THREE.Vector3());
      for (const it of f.items) {
        it.t += dt;
        if (it.t > it.dur) {
          it.t = -0.8 - Math.random() * 2.5;
          const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 60;
          it.o.position.set(p.x + Math.sin(a) * r, p.y + 60 + Math.random() * 50, p.z + Math.cos(a) * r);
          it.o.rotation.set(0, a + Math.PI / 2 + (Math.random() - 0.5), (Math.random() - 0.5) * 0.4);
          it.o.scale.setScalar(1 + Math.random() * 1.5);
        }
        const q = it.t < 0 ? 0 : it.t / it.dur;
        it.o.material.opacity = it.t < 0 ? 0 : Math.sin(q * Math.PI) * 0.9 * k;
        if (it.t >= 0) it.o.position.addScaledVector(new THREE.Vector3(-14, -6, 0).applyEuler(it.o.rotation), dt * 1.6);
      }
    } else if (f.id === 'rainbow') {
      f.mat.uniforms.uO.value = k;
    } else if (f.id === 'moon') {
      const p = cam.getWorldPosition(new THREE.Vector3());
      const yaw = w.map?.spawn?.yaw || 0;
      f.sprite.position.set(p.x - Math.sin(yaw + 0.5) * 260, p.y + 120, p.z - Math.cos(yaw + 0.5) * 260);
      f.sprite.material.opacity = k;
    } else if (f.id === 'run' || f.id === 'frenzy') {
      // 魚群：在釣點附近不停冒出魚跳水花
      const hs = this.game.fishing.hotspots;
      if (hs.length && Math.random() < dt * 5 * k) {
        const hh = hs[Math.floor(Math.random() * hs.length)];
        const x = hh.x + (Math.random() - 0.5) * 9, z = hh.z + (Math.random() - 0.5) * 9;
        if (this.game.fishing._isWater(x, z)) {
          w.splashes.burst(x, w.waterLevel, z, 8, 1.2);
          w.ripples.spawn(x, w.waterLevel, z, 1.4, 0.9, 0.5);
        }
      }
    }
  }
  _clearFx() {
    const f = this.fx; if (!f) return;
    f.g.parent?.remove(f.g);
    f.g.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    this.fx = null;
  }
}
