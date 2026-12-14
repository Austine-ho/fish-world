// 統一輸入層：鍵盤滑鼠（Pointer Lock）＋手機觸控（虛擬搖桿／拖曳視角／動作按鈕）
import { isTouch } from './Quality.js';

class InputManager {
  constructor() {
    this.keys = new Set();
    this.move = { x: 0, y: 0 };      // -1..1，y 往前為正
    this.lookDelta = { x: 0, y: 0 };
    this.run = false;
    this.primary = false;            // 拋竿蓄力／收線（按住）
    this.secondary = false;
    this.handlers = {};              // 事件：primaryDown, primaryUp, secondaryDown, reelIn（R 收竿）, dir(left/right), toggleView, photo, menu, time, weather
    this.enabled = false;            // 遊戲中才啟用
    this.canvas = null;
    this.isTouch = isTouch;
    this.sensitivity = 1;
  }
  on(name, fn) { (this.handlers[name] ||= []).push(fn); }
  emit(name, arg) { (this.handlers[name] || []).forEach((f) => f(arg)); }

  init(canvas) {
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.repeat) { this.keys.add(e.code); return; }
      this.keys.add(e.code);
      if (!this.enabled) return;
      switch (e.code) {
        case 'Space': this.primary = true; this.emit('primaryDown'); e.preventDefault(); break;
        case 'KeyF': this.secondary = true; this.emit('secondaryDown'); break;
        case 'KeyV': this.emit('toggleView'); break;
        case 'KeyP': this.emit('photo'); break;
        case 'KeyT': this.emit('time'); break;
        case 'KeyY': this.emit('weather'); break;
        case 'Escape': this.emit('menu'); break;
        case 'KeyR': this.emit('reelIn'); break;
        case 'ArrowLeft': case 'KeyQ': this.emit('dir', 'left'); break;
        case 'ArrowRight': case 'KeyE': this.emit('dir', 'right'); break;
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (!this.enabled) return;
      if (e.code === 'Space') { this.primary = false; this.emit('primaryUp'); }
      if (e.code === 'KeyF') this.secondary = false;
    });
    window.addEventListener('blur', () => { this.keys.clear(); if (this.primary) { this.primary = false; this.emit('primaryUp'); } });

    // 滑鼠
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.isTouch) return;
      if (document.pointerLockElement !== canvas) {
        canvas.requestPointerLock?.();
        return; // 第一下只鎖定滑鼠
      }
      if (e.button === 0) { this.primary = true; this.emit('primaryDown'); }
      if (e.button === 2) { this.secondary = true; this.emit('secondaryDown'); }
    });
    window.addEventListener('mouseup', (e) => {
      if (!this.enabled || this.isTouch) return;
      if (e.button === 0 && this.primary) { this.primary = false; this.emit('primaryUp'); }
      if (e.button === 2) this.secondary = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled || document.pointerLockElement !== canvas) return;
      this.lookDelta.x += e.movementX * 0.0022 * this.sensitivity;
      this.lookDelta.y += e.movementY * 0.0022 * this.sensitivity;
    });
    canvas.addEventListener('wheel', (e) => { if (this.enabled) this.emit('wheel', Math.sign(e.deltaY)); }, { passive: true });
  }

  get pointerLocked() { return document.pointerLockElement === this.canvas; }
  unlockPointer() { if (document.pointerLockElement) document.exitPointerLock?.(); }

  // 建立手機觸控控制（由 HUD 呼叫並傳入容器）
  buildTouchControls(root) {
    const stick = document.createElement('div');
    stick.className = 'touch-stick';
    stick.innerHTML = '<div class="touch-stick-knob"></div>';
    const lookPad = document.createElement('div');
    lookPad.className = 'touch-look';
    root.appendChild(lookPad);
    root.appendChild(stick);
    const knob = stick.firstChild;

    let stickId = null, sx = 0, sy = 0;
    const R = 52;
    stick.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0]; stickId = t.identifier;
      const r = stick.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2;
      this._stickMove(t, sx, sy, R, knob); e.preventDefault();
    }, { passive: false });
    stick.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) if (t.identifier === stickId) this._stickMove(t, sx, sy, R, knob);
      e.preventDefault();
    }, { passive: false });
    const endStick = (e) => {
      for (const t of e.changedTouches) if (t.identifier === stickId) {
        stickId = null; this.move.x = 0; this.move.y = 0; this.run = false; knob.style.transform = '';
      }
    };
    stick.addEventListener('touchend', endStick); stick.addEventListener('touchcancel', endStick);

    // 視角拖曳＋滑動判定（洗鰓 QTE 可左右滑動）
    let lookId = null, lx = 0, ly = 0, startX = 0, startT = 0;
    lookPad.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0]; lookId = t.identifier; lx = startX = t.clientX; ly = t.clientY; startT = performance.now();
    }, { passive: true });
    lookPad.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) if (t.identifier === lookId) {
        this.lookDelta.x += (t.clientX - lx) * 0.0055 * this.sensitivity;
        this.lookDelta.y += (t.clientY - ly) * 0.0055 * this.sensitivity;
        lx = t.clientX; ly = t.clientY;
      }
      e.preventDefault();
    }, { passive: false });
    const endLook = (e) => {
      for (const t of e.changedTouches) if (t.identifier === lookId) {
        const dx = t.clientX - startX, dt = performance.now() - startT;
        if (Math.abs(dx) > 60 && dt < 350) this.emit('swipe', dx < 0 ? 'left' : 'right');
        lookId = null;
      }
    };
    lookPad.addEventListener('touchend', endLook); lookPad.addEventListener('touchcancel', endLook);
    return { stick, lookPad };
  }

  _stickMove(t, sx, sy, R, knob) {
    let dx = t.clientX - sx, dy = t.clientY - sy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.move.x = dx / R; this.move.y = -dy / R;
    this.run = d > R * 0.95;
  }

  // 按鈕綁定（觸控與滑鼠點擊皆可）
  bindHoldButton(el, down, up) {
    const d = (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add('pressed'); down(); };
    const u = (e) => { e.preventDefault(); el.classList.remove('pressed'); up && up(); };
    el.addEventListener('touchstart', d, { passive: false });
    el.addEventListener('touchend', u, { passive: false });
    el.addEventListener('touchcancel', u, { passive: false });
    el.addEventListener('mousedown', (e) => { if (!this.isTouch) d(e); });
    el.addEventListener('mouseup', (e) => { if (!this.isTouch) u(e); });
    el.addEventListener('mouseleave', (e) => { if (!this.isTouch && el.classList.contains('pressed')) u(e); });
  }

  consumeLook() { const d = { ...this.lookDelta }; this.lookDelta.x = 0; this.lookDelta.y = 0; return d; }

  readMove() {
    if (this.isTouch && (this.move.x || this.move.y)) return { x: this.move.x, y: this.move.y, run: this.run };
    let x = 0, y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD')) x += 1;
    if (this.keys.has('KeyA')) x -= 1;
    return { x, y, run: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') };
  }
}

export const Input = new InputManager();
