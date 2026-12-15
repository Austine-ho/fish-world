// 張力控線搏魚：張力條、魚隻耐力、距離，含大魚暴衝（Surge）、躍出洗鰓（Jump QTE）、
// 側衝（要往反方向拉竿）、下鑽（要撐住張力不讓牠鑽進障礙物），每種魚依「搏魚性格」出招比例不同。

// 搏魚性格：runner 長距離衝刺、diver 往底下鑽、jumper 愛跳出水面甩頭、sider 左右亂竄、normal 一般
export const FIGHT_STYLES = {
  normal: { name: '穩健型', tip: '張力保持在綠色區慢慢收' },
  runner: { name: '衝刺型', tip: '暴衝很長，警告出現就放線，衝完再猛收' },
  diver: { name: '下鑽型', tip: '往底下鑽時要按住收線撐住張力，線一鬆就會鑽進障礙物' },
  jumper: { name: '跳躍型', tip: '常躍出水面甩頭，看準方向壓竿' },
  sider: { name: '橫衝型', tip: '會往左右亂竄，要把搖桿往反方向拉竿' },
};
export function fightStyle(f) {
  if (f.style) return f.style;
  if (f.item) return 'normal';
  const shape = f.look?.shape;
  if (shape === 'tuna' || shape === 'shark' || (f.surge >= 0.7 && f.sea)) return 'runner';
  if (shape === 'catfish' || shape === 'eel' || shape === 'ray' || shape === 'crab' || ['pool', 'wreck', 'roots', 'abyss', 'crocden', 'kraken'].includes(f.zone)) return f.rarity >= 1 || f.power >= 4 ? 'diver' : 'normal';
  if (f.jump >= 0.35) return 'jumper';
  if (f.rarity >= 1 && (shape === 'deep' || shape === 'fusiform') && f.power >= 4) return 'sider';
  return 'normal';
}

// 失敗原因 → 玩家看得懂的一句話＋下次怎麼做
export const FAIL_TIPS = {
  snap: '張力在紅區停太久，線斷了。指針進紅區就放開收線。',
  snapSurge: '暴衝時還在收線，線斷了。看到「暴衝預警」就先放開。',
  slack: '線放太久太鬆，魚脫鉤了。張力掉到底時要再按住收線。',
  runaway: '魚游得太遠拉不回來。暴衝結束後要趁魚累了趕快收線。',
  jump: '魚跳出水面甩頭時壓錯方向（或太慢），被甩掉了。',
  snag: '魚往下鑽時線太鬆，鑽進障礙物裡把線磨斷了。下鑽時要按住收線撐住。',
  side: '魚往旁邊橫衝時沒有往反方向拉竿，魚掙脫了。',
};

export class TensionGame {
  constructor({ fish, size, rod, reel, line, distance, perfectHook, mods = {} }) {
    this.mods = mods;
    this.fish = fish; this.size = size; this.rod = rod; this.reel = reel; this.line = line;
    this.style = fightStyle(fish);
    // assist：0～0.5，新手或最近一直失敗時放寬（張力上升變慢、容錯時間變長）
    this.assist = mods.assist || 0;
    const power = fish.power * (0.6 + 0.8 * size.r);
    this.pull = power / (6 * rod.strength * line.durability);   // 相對拉力
    this.tension = 0.25;
    this.stamina = perfectHook ? 0.85 : 1;
    this.distance = distance;
    this.maxDistance = distance + 18 + rod.cast * 0.5 + (this.style === 'runner' ? 8 : 0) + this.assist * 16;
    this.surge = 0;            // >0 暴衝中（秒）
    this.surgeWarn = 0;        // 預警倒數
    this.jump = null;          // { dir, t }
    this.side = null;          // { dir, t, held }：側衝，要往反方向拉
    this.dive = null;          // { t, slack }：下鑽
    this.nextEvent = 2.5 + Math.random() * 2.5;
    this.overTime = 0;
    this.slackTime = 0;
    this.result = null;
    this.reason = null;
    this.events = [];
    this.lateral = 0;
    this.latBias = 0;
    this.t = 0;
  }

  emit(e) { this.events.push(e); }
  _end(result, reason) { this.result = result; this.reason = reason; }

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
    if (this.fish.rarity >= 3 && Math.random() < 0.55 * (1 - this.assist)) { this._end('escape', 'jump'); this.emit({ type: 'jumpFail', escape: true }); return; }
    this.stamina = Math.min(1, this.stamina + 0.15);
    this.tension = Math.min(1.05, this.tension + 0.25);
    this.emit({ type: 'jumpFail' });
  }

  // 依性格挑下一個招式
  _pickEvent() {
    const f = this.fish, s = this.style, r = Math.random();
    const w = {
      surge: f.surge * (0.5 + this.stamina * 0.5) * (s === 'runner' ? 1.6 : 1),
      jump: this.distance > 3 ? f.jump * (s === 'jumper' ? 1.8 : 1) : 0,
      side: (s === 'sider' ? 0.55 : f.rarity >= 1 ? 0.18 : 0) * (0.4 + this.stamina * 0.6),
      dive: s === 'diver' ? 0.5 : 0,
    };
    const tot = w.surge + w.jump + w.side + w.dive;
    // 總和小於 1 時剩下的機率＝這一輪不出招
    let k = r * Math.max(1, tot);
    for (const key of ['surge', 'jump', 'side', 'dive']) { k -= w[key]; if (k <= 0) return key; }
    return null;
  }

  update(dt, reeling, steer = 0) {
    if (this.result) return;
    this.t += dt;
    const st = 0.35 + 0.65 * this.stamina;
    const easy = 1 - this.assist * 0.4;
    // 隨機事件
    this.nextEvent -= dt;
    if (this.nextEvent <= 0 && !this.surge && !this.surgeWarn && !this.jump && !this.side && !this.dive) {
      this.nextEvent = 3.5 + Math.random() * 4.5;
      const ev = this._pickEvent();
      if (ev === 'surge') { this.surgeWarn = 0.75 * (this.mods.calm ? 1.8 : 1) * (1 + this.assist); this.emit({ type: 'surgeWarn' }); }
      else if (ev === 'jump') { this.jump = { dir: Math.random() < 0.5 ? 'left' : 'right', t: 1.25 * (this.mods.jump ? 1.5 : 1) * (1 + this.assist) }; this.emit({ type: 'jump', dir: this.jump.dir }); }
      else if (ev === 'side') { this.side = { dir: Math.random() < 0.5 ? -1 : 1, t: 0, held: 0 }; this.emit({ type: 'side', dir: this.side.dir }); }
      else if (ev === 'dive') { this.dive = { t: 0, slack: 0, dur: 2.2 + Math.random() * 1.2 }; this.emit({ type: 'dive' }); }
    }
    if (this.surgeWarn > 0) { this.surgeWarn -= dt; if (this.surgeWarn <= 0) { this.surge = (1.4 + Math.random() * 1.4) * (this.style === 'runner' ? 1.6 : 1); this.emit({ type: 'surge' }); } }
    if (this.surge > 0) { this.surge -= dt; if (this.surge <= 0) { this.emit({ type: 'surgeEnd' }); if (this.style === 'runner') this.stamina = Math.max(0, this.stamina - 0.08); } }
    if (this.jump) { this.jump.t -= dt; if (this.jump.t <= 0) this._jumpFail(); }
    if (this.result) return;
    // 側衝：魚往 dir 那邊衝，玩家要把搖桿往反方向（-dir）拉；撐住 1.1 秒就化解，2.4 秒內沒擋住就被拉走一大段
    if (this.side) {
      const sd = this.side; sd.t += dt;
      const counter = steer * sd.dir < -0.35;
      if (counter) sd.held += dt;
      if (sd.held >= 1.1) { this.side = null; this.stamina = Math.max(0, this.stamina - 0.12); this.emit({ type: 'sideOk' }); }
      else if (sd.t >= 2.4 * (1 + this.assist)) {
        this.side = null; this.distance += 3.5; this.tension = Math.min(1.05, this.tension + 0.2); this.stamina = Math.min(1, this.stamina + 0.08);
        if (this.fish.rarity >= 2 && Math.random() < 0.35 * (1 - this.assist * 1.5)) { this._end('escape', 'side'); this.emit({ type: 'sideFail', escape: true }); return; }
        this.emit({ type: 'sideFail' });
      }
    }
    // 下鑽：期間線要撐住（張力 > 0.3），鬆太久就鑽進障礙物
    if (this.dive) {
      const dv = this.dive; dv.t += dt;
      if (this.tension < 0.3) dv.slack += dt; else dv.slack = Math.max(0, dv.slack - dt * 0.5);
      if (dv.slack > 1.4 * (1 + this.assist)) { this._end('escape', 'snag'); this.emit({ type: 'snag' }); return; }
      if (dv.t >= dv.dur) { this.dive = null; this.stamina = Math.max(0, this.stamina - 0.1); this.emit({ type: 'diveOk' }); }
    }
    const surging = this.surge > 0, diving = !!this.dive;
    const shake = this.style === 'jumper' ? 1.8 : 1;
    const thrash = (Math.sin(this.t * 7.3) * 0.5 + Math.sin(this.t * 13.1) * 0.5) * 0.12 * this.pull * st * shake;
    if (reeling) {
      this.tension += ((0.07 + this.pull * 0.62 * st + (surging ? 1.5 : 0) + (diving ? 0.25 : 0)) * dt + thrash * dt * 3) * easy;
      const sp = 2.0 * this.reel.speed * (this.mods.reel || 1) * (1 - Math.min(0.75, this.pull * 0.55 * st));
      this.distance -= sp * dt * (surging ? 0.15 : diving ? 0.3 : 1);
      const sweet = this.tension > 0.45 && this.tension < 0.85;
      this.stamina -= this.rod.dmg * 0.05 * dt * (sweet ? 1.7 : 0.7) * (diving ? 1.4 : 1) / Math.max(0.6, this.pull);
    } else {
      this.tension -= (0.42 * this.reel.cool - (surging ? 0.25 : 0)) * dt;
      this.tension = Math.max(this.tension, surging ? 0.35 : 0);
      this.distance += this.pull * 1.4 * st * dt * (surging ? (this.style === 'runner' ? 3.2 : 2.4) : 1) * (1 - this.assist * 0.5);
      this.stamina = Math.min(1, this.stamina + 0.012 * dt);
    }
    // 側衝中沒擋：魚往旁邊拉，張力慢慢上升
    if (this.side && !(steer * this.side.dir < -0.35)) this.tension += 0.12 * dt * easy;
    this.stamina = Math.max(0, this.stamina);
    this.tension = Math.max(0, Math.min(1.1, this.tension));
    this.latBias += ((this.side ? this.side.dir * 4.5 : 0) - this.latBias) * Math.min(1, dt * 3);
    this.lateral = Math.sin(this.t * (0.6 + this.pull * 0.4)) * (1.5 + this.stamina * 2.5) + (surging ? Math.sin(this.t * 3) * 2 : 0) + this.latBias;
    // 判定
    if (this.tension >= 1) { this.overTime += dt; if (this.overTime > 0.28 * (1 + this.assist * 1.5)) { this._end('snap', surging ? 'snapSurge' : 'snap'); this.emit({ type: 'snap' }); } }
    else this.overTime = Math.max(0, this.overTime - dt * 2);
    if (this.tension < 0.05 && !surging && !diving) { this.slackTime += dt; if (this.slackTime > 2.6 * (this.mods.escape ? 1.8 : 1) * (1 + this.assist)) { this._end('escape', 'slack'); this.emit({ type: 'slack' }); } }
    else this.slackTime = 0;
    if (this.distance > this.maxDistance) { this._end('escape', 'runaway'); this.emit({ type: 'runaway' }); }
    if (this.distance <= (this.mods.net ? 3 : 1.3)) { this._end('caught', null); this.emit({ type: 'caught' }); }
  }
}
