// 光影垂釣的完整版設定：免費版 01–03 三張地圖，其餘 04–15 要完整版（靠港 NT$199 買斷序號，3 台裝置）。
// 已經用金幣解鎖過的地圖不會被收回（收費前就買到的玩家保留）。
import * as L from './DockinLicense.js';
import { Save, TEST_MODE } from './SaveManager.js';

export const PRODUCT = 'fish-world';
export const BUY_URL = `https://www.dockin.store/apps/${PRODUCT}`;
// GET https://www.dockin.store/api/license/public-key（2026-12-14 取得，SPKI base64，公開資訊）
const PUBLIC_KEY_B64 = 'MCowBQYDK2VwAyEAb0I7+t/PF83U06vUHHiavXqh31Y4C6xRtZAVN+JoUx0=';
// 靠港收款開放、使用者說可以賣了才改成 true。false 時所有地圖照舊用金幣解鎖，不上鎖。
export const SALE_OPEN = false;
export const FREE_MAPS = ['01', '02', '03'];

L.configure({ product: PRODUCT, publicKeyB64: PUBLIC_KEY_B64, load: () => Save.data.license || null, store: (lic) => { Save.data.license = lic; Save.save(); } });
L.setSaleOpen(SALE_OPEN);

export const License = {
  async start() { try { await L.probe(); return await L.init(); } catch (e) { return null; } },
  isFull: () => TEST_MODE && !new URLSearchParams(location.search).has('locks') ? true : L.isFull(),
  locksOn: () => L.locksOn(),
  // 這張地圖可以玩嗎（完整版／還沒上鎖／免費地圖／收費前已經解鎖過）
  canPlay(id) { return this.isFull() || !L.locksOn() || FREE_MAPS.includes(id) || Save.data.maps.includes(id); },
  // 這張地圖要完整版才能買通行證嗎
  needsFull(id) { return L.locksOn() && !this.isFull() && !FREE_MAPS.includes(id) && !Save.data.maps.includes(id); },
  activate: (k) => L.activate(k),
  onChange: (f) => L.onLicense(f),
  key: () => (Save.data.license?.key ? L.fmtKey(Save.data.license.key) : ''),
};
