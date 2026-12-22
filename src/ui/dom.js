// DOM 小工具與內嵌線條圖示
export const root = () => document.getElementById('ui');

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : coinText(String(c)));
  return el;
}

// 文字裡的 🪙 換成 Gemini 金幣圖
function coinText(str) {
  if (!str.includes('🪙')) return document.createTextNode(str);
  const f = document.createDocumentFragment();
  str.split('🪙').forEach((part, i) => { if (i) { const im = document.createElement('img'); im.className = 'gi-coin'; im.src = import.meta.env.BASE_URL + 'ui/icon_coin.webp'; im.alt = '🪙'; f.append(im); } if (part) f.append(document.createTextNode(part)); });
  return f;
}

const P = {
  home: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/><path d="M9 15c1.5-2 4.5-2 6 0-1.5 2-4.5 2-6 0z"/>',
  fire: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 0-6 0-9z"/><path d="M5 22h14"/>',
  fish: '<path d="M6.5 12c3-5 9-6 13 0-4 6-10 5-13 0z"/><path d="M6.5 12 2 8v8z"/><circle cx="16" cy="11" r=".8"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  shop: '<path d="M3 9 5 3h14l2 6"/><path d="M3 9h18v11H3z"/><path d="M9 20v-6h6v6"/>',
  shirt: '<path d="M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3c-1 2-2.5 3-4 3S9 5 8 3z"/>',
  camera: '<path d="M4 7h3l2-3h6l2 3h3v13H4z"/><circle cx="12" cy="13" r="4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  play: '<path d="m6 4 14 8-14 8z"/>',
  water: '<path d="M2 12c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2"/><path d="M2 18c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2"/>',
};
// 介面圖示：有 Gemini 產的圖（public/ui/icon_*.webp）就用圖，沒有才用線條 SVG
const GI = { star: 'star', quest: 'quest', map: 'map', book: 'dex', shop: 'shop', fire: 'cook', home: 'home', shirt: 'wardrobe', camera: 'camera', gear: 'settings', x: 'close', eye: 'view', menu: 'menu', download: 'download', trash: 'trash', lock: 'lock', play: 'play', box: 'cooler', back: 'back', sun: 'day', cloud: 'rain', fish: 'cooler', user: 'wardrobe', water: 'map' };
const UI_BASE = import.meta.env.BASE_URL + 'ui/';
export const icon = (name, cls = 'icon') => (GI[name] ? `<img class="${cls} gi" src="${UI_BASE}icon_${GI[name]}.webp" alt="" draggable="false">` : `<svg class="${cls}" viewBox="0 0 24 24">${P[name] || ''}</svg>`);
export const uiIcon = (id, cls = 'icon gi') => `<img class="${cls}" src="${UI_BASE}icon_${id}.webp" alt="" draggable="false">`;
export const iconEl = (name) => { const s = document.createElement('span'); s.style.display = 'inline-flex'; s.innerHTML = icon(name); return s; };

export function panel({ title, onClose, tabs, activeTab, onTab, wide }) {
  const body = h('div', { class: 'panel-body' });
  const head = h('div', { class: 'panel-head' }, h('h2', {}, title), h('button', { class: 'btn round', 'aria-label': '關閉', html: icon('x'), onclick: onClose }));
  const p = h('div', { class: 'panel glass' }, head);
  if (wide) p.style.width = 'min(1200px, 100%)';
  let tabBar = null;
  if (tabs) {
    tabBar = h('div', { class: 'tabs' });
    const draw = (act) => {
      tabBar.innerHTML = '';
      tabs.forEach(([k, label]) => tabBar.append(h('button', { class: 'tab' + (k === act ? ' on' : ''), onclick: () => { draw(k); onTab(k); } }, label)));
    };
    draw(activeTab);
    p.append(tabBar);
  }
  p.append(body);
  const wrap = h('div', { class: 'panel-wrap', onclick: (e) => { if (e.target === wrap) onClose(); } }, p);
  return { wrap, body, head, panel: p };
}

export function confirmBox(text, onYes, yesLabel = '確定') {
  const { wrap, body } = panel({ title: '確認', onClose: () => wrap.remove() });
  wrap.querySelector('.panel').style.width = 'min(420px, 100%)';
  body.append(h('p', {}, text), h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'flex-end' } },
    h('button', { class: 'btn', onclick: () => wrap.remove() }, '取消'),
    h('button', { class: 'btn primary', onclick: () => { wrap.remove(); onYes(); } }, yesLabel)));
  root().append(wrap);
}

export const fmt = (n) => Math.round(n).toLocaleString('zh-TW');
export const fmtWeight = (kg) => (kg >= 1 ? `${kg.toFixed(kg >= 100 ? 0 : 1)} kg` : `${Math.round(kg * 1000)} g`);
export const fmtLen = (cm) => (cm >= 100 ? `${(cm / 100).toFixed(2)} m` : `${cm.toFixed(1)} cm`);
