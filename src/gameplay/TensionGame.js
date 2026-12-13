// 張力控線搏魚：張力條、魚隻耐力、距離，含大魚暴衝（Surge）與躍出洗鰓（Jump QTE）
export class TensionGame {
  constructor({ fish, size, rod, reel, line, distance, perfectHook, mods = {} }) {
    this.mods = mods;
    this.fish = fish; this.size = size; this.rod = rod; this.reel = reel; this.line = line;
    const power = fish.power * (0.6 + 0.8 * size.r);
    this.pull = power / (6 * rod.strength * line.durability);   // 相對拉力
    this.tension = 0.25;
    this.stamina = perfectHook ? 0.85 : 1;
    this.distance = distance;
    this.maxDistance = distance + 18 + rod.cast * 0.5;
    this.surge = 0;            // >0 暴衝中（秒）
    this.surgeWarn = 0;        // 預警倒數
    this.jump = null;          // { dir, t }
    this.nextEvent = 3 + Math.random() * 3;
    this.overTime = 0;
    this.slackTime = 0;
    this.result = null;
    this.events = [];
    this.lateral = 0;
    this.t = 0;
  }

  emit(e) { this.events.push(e); }

  press(dir) {
    if (!this.jump) return;
    if (dir === this.jump.dir) {
      this.stamina = Math.max(0, this.stamina - 0.1);
      this.jump = null;
      this.emit({ type: 'jumpOk' });
    } else {
      this._jumpFail();
    }
  }

  _jumpFail() {
    this.jump = null;
    if (this.fish.rarity >= 3 && Math.random() < 0.55) { this.result = 'escape'; this.emit({ type: 'jumpFail', escape: true }); return; }
    this.stamina = Math.min(1, this.stamina + 0.15);
    this.tension = Math.min(1.05, this.tension + 0.25);
    this.emit({ type: 'jumpFail' });
  }

  update(dt, reeling) {
    if (this.result) return;
    this.t += dt;
    const f = this.fish;
    const st = 0.35 + 0.65 * this.stamina;
    // 隨機事件：暴衝與跳躍
    this.nextEvent -= dt;
    if (this.nextEvent <= 0 && !this.surge && !this.surgeWarn && !this.jump) {
      this.nextEvent = 4 + Math.random() * 5;
      const r = Math.random();
      if (r < f.surge * (0.5 + this.stamina * 0.5)) { this.surgeWarn = 0.75 * (this.mods.calm ? 1.8 : 1); this.emit({ type: 'surgeWarn' }); }
      else if (r < f.surge + f.jump && this.distance > 3) { this.jump = { dir: Math.random() < 0.5 ? 'left' : 'right', t: 1.25 * (this.mods.jump ? 1.5 : 1) }; this.emit({ type: 'jump', dir: this.jump.dir }); }
    }
    if (this.surgeWarn > 0) { this.surgeWarn -= dt; if (this.surgeWarn <= 0) { this.surge = 1.4 + Math.random() * 1.4; this.emit({ type: 'surge' }); } }
    if (this.surge > 0) { this.surge -= dt; if (this.surge <= 0) this.emit({ type: 'surgeEnd' }); }
    if (this.jump) { this.jump.t -= dt; if (this.jump.t <= 0) this._jumpFail(); }
    const surging = this.surge > 0;
    const thrash = (Math.sin(this.t * 7.3) * 0.5 + Math.sin(this.t * 13.1) * 0.5) * 0.12 * this.pull * st;
    if (reeling) {
      this.tension += (0.07 + this.pull * 0.62 * st + (surging ? 1.5 : 0)) * dt + thrash * dt * 3;
      const sp = 2.0 * this.reel.speed * (this.mods.reel || 1) * (1 - Math.min(0.75, this.pull * 0.55 * st));
      this.distance -= sp * dt * (surging ? 0.15 : 1);
      const sweet = this.tension > 0.45 && this.tension < 0.85;
      this.stamina -= this.rod.dmg * 0.05 * dt * (sweet ? 1.7 : 0.7) / Math.max(0.6, this.pull);
    } else {
      this.tension -= (0.42 * this.reel.cool - (surging ? 0.25 : 0)) * dt;
      this.tension = Math.max(this.tension, surging ? 0.35 : 0);
      this.distance += this.pull * 1.4 * st * dt * (surging ? 2.4 : 1);
      this.stamina = Math.min(1, this.stamina + 0.012 * dt);
    }
    this.stamina = Math.max(0, this.stamina);
    this.tension = Math.max(0, Math.min(1.1, this.tension));
    this.lateral = Math.sin(this.t * (0.6 + this.pull * 0.4)) * (1.5 + this.stamina * 2.5) + (surging ? Math.sin(this.t * 3) * 2 : 0);
    // 判定
    if (this.tension >= 1) { this.overTime += dt; if (this.overTime > 0.28) { this.result = 'snap'; this.emit({ type: 'snap' }); } }
    else this.overTime = Math.max(0, this.overTime - dt * 2);
    if (this.tension < 0.05 && !surging) { this.slackTime += dt; if (this.slackTime > 2.6 * (this.mods.escape ? 1.8 : 1)) { this.result = 'escape'; this.emit({ type: 'slack' }); } }
    else this.slackTime = 0;
    if (this.distance > this.maxDistance) { this.result = 'escape'; this.emit({ type: 'runaway' }); }
    if (this.distance <= (this.mods.net ? 3 : 1.3)) { this.result = 'caught'; this.emit({ type: 'caught' }); }
  }
}
