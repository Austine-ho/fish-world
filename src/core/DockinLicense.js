// 靠港 DOCKIN 買斷制序號（免費試玩＋完整版）通用客戶端
// 從新春派對 public/js/license.js 抽出。規格：~/Desktop/studio-site/docs/INTEGRATION.md 第 A 節。
// 用法：
//   import * as L from './dockin-license.js';
//   L.configure({ product: 'myslug', publicKeyB64: '<SPKI base64，GET SITE/api/license/public-key 去掉 PEM 頭尾>',
//                 load: () => save.license, store: (lic) => { save.license = lic; persist(); } });
//   await L.probe(); const msg = await L.init(); // 開遊戲時
//   const r = await L.activate(輸入的序號);       // 玩家輸入序號
//   L.isFull() / L.onLicense(fn) / L.locksOn()   // 判斷完整版（locksOn() 為 false 時全部開放）
// 不放任何金鑰；公鑰可以公開。
const DAY = 86400e3;
const REFRESH = 7 * DAY;        // 每 7 天重新報到（同裝置不占名額，避免被 30 天規則讓出）
const RETRY = DAY;              // 報到失敗隔天再試
const OFFLINE_GRACE = 30 * DAY; // 舊 WebView 不支援 Ed25519 時，伺服器確認過 30 天內仍算完整版

const cfg = {
  site: 'https://www.dockin.store', // 平台網址只放這裡
  product: '',
  publicKeyB64: '',
  load: () => null,       // 回傳存檔裡的 { token, key, okAt, tryAt } 或 null
  store: (_lic) => {},    // 寫回存檔並立刻存檔
  timeoutMs: 10000,
};
export function configure(o) { Object.assign(cfg, o); cfg.site = String(cfg.site).replace(/\/+$/, ''); pubKey = null; }

const enc = new TextEncoder(), dec = new TextDecoder();
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

let full = false;
const listeners = new Set();
export const onLicense = (f) => { listeners.add(f); return () => listeners.delete(f); };
const setFull = (v) => { if (full !== v) { full = v; for (const f of listeners) f(full); } };
export const isFull = () => full;

// ---------- 平台準備好了才上鎖（不然玩家付了錢卻開不了）----------
const READY_KEY = () => `dockin.ready.${cfg.product}`;
const wasReady = () => { try { return localStorage.getItem(READY_KEY()) === '1'; } catch { return false; } };
let locksOff = null;
// 收款開放前（SALE_OPEN=false）一律不上鎖；網址加 ?locks=1 可在測試時強制上鎖
let saleOpen = false;
export const setSaleOpen = (v) => { saleOpen = !!v; };
const forceLocks = () => { try { return new URLSearchParams(location.search).get('locks') === '1'; } catch { return false; } };
export const locksOn = () => forceLocks() || (saleOpen && !(locksOff ?? !wasReady()));
export async function probe() {
  let ready = null;
  try {
    const res = await fetch(`${cfg.site}/api/license/public-key`, { cache: 'no-store' });
    const pem = res.ok ? await res.text() : '';
    ready = res.ok && pem.replace(/-----[^-]+-----|\s/g, '') === cfg.publicKeyB64;
  } catch { /* 沒網路：維持上次結果 */ }
  if (ready === null) return locksOn();
  try { ready ? localStorage.setItem(READY_KEY(), '1') : localStorage.removeItem(READY_KEY()); } catch {}
  locksOff = !ready;
  return ready;
}

// ---------- 裝置識別碼 ----------
let devCache = null;
const cleanDev = (s) => String(s).replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 128);
export async function deviceId() {
  if (devCache) return devCache;
  const cap = globalThis.Capacitor; // Android：@capacitor/device
  if (cap?.isNativePlatform?.() && cap.Plugins?.Device?.getId) {
    try { const { identifier } = await cap.Plugins.Device.getId(); if (identifier) return (devCache = cleanDev('and-' + identifier)); } catch {}
  }
  const k = `dockin.device.${cfg.product}`;
  let id = null;
  try { id = localStorage.getItem(k); } catch {}
  if (!id || !/^web-[A-Za-z0-9_.:-]{8,124}$/.test(id)) {
    id = cleanDev('web-' + (globalThis.crypto?.randomUUID?.() || Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('-')));
    try { localStorage.setItem(k, id); } catch {}
  }
  return (devCache = id);
}

// ---------- 序號格式（字元集 A-H J-N P-Z 2-9，16 碼）----------
export const normKey = (t) => String(t || '').toUpperCase().replace(/[\s-]/g, '');
const validKey = (k) => /^[A-HJ-NP-Z2-9]{16}$/.test(k);
export const fmtKey = (k) => normKey(k).replace(/(.{4})(?=.)/g, '$1-');

// ---------- 離線驗證 ----------
let pubKey = null;
async function pub() {
  if (!pubKey) pubKey = await crypto.subtle.importKey('spki', unb64(cfg.publicKeyB64), { name: 'Ed25519' }, false, ['verify']);
  return pubKey;
}
// { ok, body } ／ { ok:false } ／ { unsupported:true }（瀏覽器不支援 Ed25519，可改用 @noble/ed25519）
export async function verifyToken(token, dev) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return { ok: false };
  const [b, s] = parts;
  let key;
  try { key = await pub(); } catch { return { unsupported: true }; }
  let good = false;
  try { good = await crypto.subtle.verify({ name: 'Ed25519' }, key, unb64u(s), enc.encode(b)); } catch { return { ok: false }; }
  if (!good) return { ok: false };
  let body;
  try { body = JSON.parse(dec.decode(unb64u(b))); } catch { return { ok: false }; }
  if (!body || body.v !== 1 || body.product !== cfg.product || body.device_id !== dev) return { ok: false, body };
  return { ok: true, body };
}

// ---------- 呼叫平台 ----------
const MSG = {
  400: '序號格式不正確，請檢查是不是少打或打錯字',
  404: '序號不正確，請確認有沒有打錯（序號裡沒有 I、O、0、1）',
  403: '此序號已停用，如有問題請聯絡客服',
  409: '這組序號已在 3 台裝置使用。30 天沒用的裝置會自動讓出名額，或請聯絡客服',
  429: '嘗試太多次，請稍後再試',
  net: '網路或伺服器問題，請確認網路後再試一次',
};
async function callActivate(key, dev) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), cfg.timeoutMs);
  try {
    const res = await fetch(`${cfg.site}/api/license/activate`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product: cfg.product, license_key: key, device_id: dev }), signal: ctl.signal,
    });
    let data = {};
    try { data = await res.json(); } catch {}
    if (res.ok && data.ok && data.token) return { data };
    if (res.ok && data.ok) return { err: '完整版序號功能還沒開放，請稍後再試', code: 'closed' };
    if (res.status >= 500) return { err: MSG.net, code: 'net', status: res.status };
    return { err: MSG[res.status] || data.message || MSG.net, code: data.error || String(res.status), status: res.status };
  } catch {
    return { err: MSG.net, code: 'net' };
  } finally { clearTimeout(timer); }
}

export async function activate(text) {
  const key = normKey(text);
  if (!validKey(key)) return { err: MSG[400] };
  const dev = await deviceId();
  const r = await callActivate(key, dev);
  if (r.err) return r;
  const v = await verifyToken(r.data.token, dev);
  if (!v.ok && !v.unsupported) return { err: '平台回傳的授權驗證不過，請更新後再試' };
  cfg.store({ token: r.data.token, key: normKey(r.data.license_key || key), okAt: Date.now(), tryAt: Date.now() });
  setFull(true);
  return { ok: true, first: !!r.data.first_activation, devices: r.data.devices, max: r.data.max_devices };
}

// 開遊戲時：離線驗證；超過 7 天重新報到；存檔碼從別台帶過來就用存檔裡的序號啟用這台
export async function init({ online = globalThis.navigator?.onLine !== false } = {}) {
  const lic = cfg.load();
  if (!lic?.token) { setFull(false); return null; }
  const dev = await deviceId();
  const v = await verifyToken(lic.token, dev);
  setFull(v.ok || (v.unsupported && Date.now() - (lic.okAt || 0) < OFFLINE_GRACE));
  if (!online || !lic.key) return null;
  const moved = !v.ok && v.body && v.body.device_id !== dev;
  const due = Date.now() - (lic.okAt || 0) > REFRESH && Date.now() - (lic.tryAt || 0) > RETRY;
  if (!moved && !due) return null;
  cfg.store({ ...lic, tryAt: Date.now() });
  const r = await callActivate(lic.key, dev);
  if (r.data) {
    const v2 = await verifyToken(r.data.token, dev);
    if (v2.ok || v2.unsupported) { cfg.store({ token: r.data.token, key: lic.key, okAt: Date.now(), tryAt: Date.now() }); setFull(true); }
    return moved ? '已在這台裝置啟用完整版' : null;
  }
  if (r.code === 'revoked') { cfg.store(null); setFull(false); return '完整版序號已被停用，目前改回免費版'; }
  if (moved && r.code === 'device_limit') return '存檔裡的序號已在 3 台裝置使用，這台先用免費版';
  return null;
}

// 免費內容判斷：完整版、或平台還沒準備好（不上鎖）、或在免費清單裡
export const canUse = (id, freeList) => full || !locksOn() || freeList.includes(id);
