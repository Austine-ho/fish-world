// 觸覺回饋：搏魚時依張力、魚的拉扯節奏持續震動；咬鉤、暴衝、跳躍、斷線各有不同節奏。
// Android Chrome 支援 navigator.vibrate；iPhone Safari 不支援震動（瀏覽器限制），會自動略過。
import { Save } from './SaveManager.js';

const can = () => typeof navigator !== 'undefined' && 'vibrate' in navigator && Save.data?.settings?.vibrate !== false;
let nextPulse = 0, clock = 0;

function vib(p) { if (can()) { try { navigator.vibrate(p); } catch (e) { /* 忽略 */ } } }

export const Haptics = {
  get supported() { return typeof navigator !== 'undefined' && 'vibrate' in navigator; },
  nibble() { vib(18); },
  // 浮標沉入水中：sink 0..1+，沉越深越強
  sink(s) { vib(Math.round(14 + Math.min(1.1, s) * 50)); },
  bite() { vib([90, 50, 140]); },
  hook(perfect) { vib(perfect ? [50, 30, 80, 30, 120] : [70, 40, 90]); },
  surgeWarn() { vib([40, 60, 40, 60, 40]); },
  surge() { vib([260, 40, 220, 40, 260]); },
  jump() { vib([120, 30, 60, 30, 120]); },
  snap() { vib([400]); },
  escape() { vib([30, 80, 30]); },
  catch(rarity = 0) { vib(rarity >= 3 ? [60, 40, 60, 40, 60, 40, 220] : [50, 40, 120]); },
  stop() { vib(0); nextPulse = 0; },
  // 每影格呼叫：tension 0..1+、pull 魚的拉扯強度、reeling 是否正在收線
  fight(dt, { tension, pull = 0.5, surge = false, reeling = false }) {
    clock += dt;
    if (clock < nextPulse) return;
    // 張力越高脈衝越密越長；魚暴衝時近乎連續；收線時加入捲線器齒輪般的細碎震動
    const k = Math.min(1.2, Math.max(0, tension));
    let len, gap;
    if (surge) { len = 120; gap = 0.14; }
    else { len = Math.round(14 + k * 55 + pull * 20); gap = 0.62 - k * 0.45 + Math.random() * 0.12; }
    if (reeling && !surge) { vib([len, 25, 12, 25, 12]); gap = Math.max(gap, 0.22); }
    else vib(len);
    nextPulse = clock + gap;
  },
};
