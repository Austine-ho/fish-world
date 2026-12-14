// 程序貼圖小工具：油漆面（接縫、鏽痕、髒污、刮痕）、公車車身、屋瓦、販賣機面板。
// 都是 Canvas 畫的 UV 貼圖，可以用在會動的船上；同參數只畫一次。
import * as THREE from 'three';

const cache = {};
const once = (k, f) => (cache[k] ||= f());
function cnv(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.userData.keep = true;
  return t;
}
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const css = (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c);

// 油漆面：seams 'grid' 鋼板、'h' 橫木條、'v' 直條、null 無；rust 0~1；grime 底部髒污
export function paintTex(base, { seams = 'grid', rust = 0.4, grime = 0.5, scratches = 0.5, size = 512, cell = 128, seed = 7 } = {}) {
  return once(`paint_${css(base)}_${seams}_${rust}_${grime}_${scratches}_${size}_${cell}_${seed}`, () => cnv(size, size, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = css(base); g.fillRect(0, 0, w, h);
    // 油漆深淺不均（大塊）
    for (let i = 0; i < 60; i++) { const v = r() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${0.03 + r() * 0.04})`; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 90, 20 + r() * 60, r() * 3, 0, 7); g.fill(); }
    // 細顆粒
    for (let i = 0; i < 4000; i++) { const v = r() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${r() * 0.06})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    // 接縫
    g.fillStyle = 'rgba(0,0,0,.28)';
    if (seams === 'grid' || seams === 'v') for (let x = cell; x < w; x += cell) { g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 2, 0, 1, h); g.fillStyle = 'rgba(0,0,0,.28)'; }
    if (seams === 'grid' || seams === 'h') for (let y = cell * (seams === 'h' ? 0.35 : 1); y < h; y += cell * (seams === 'h' ? 0.35 : 1)) { g.fillRect(0, y, w, 2); }
    if (seams === 'grid') { g.fillStyle = 'rgba(0,0,0,.35)'; for (let x = cell; x < w; x += cell) for (let y = 12; y < h; y += 24) { g.beginPath(); g.arc(x - 6, y, 1.6, 0, 7); g.fill(); g.beginPath(); g.arc(x + 8, y, 1.6, 0, 7); g.fill(); } }
    // 刮痕
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1;
    for (let i = 0; i < 40 * scratches; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 14); g.stroke(); }
    // 底部髒污
    const gr = g.createLinearGradient(0, h * 0.55, 0, h); gr.addColorStop(0, 'rgba(40,30,20,0)'); gr.addColorStop(1, `rgba(40,30,20,${0.45 * grime})`); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // 鏽：點狀鏽斑＋往下流的鏽痕
    for (let i = 0; i < 70 * rust; i++) {
      const x = r() * w, y = r() * h * 0.8, len = 20 + r() * 120;
      const lg = g.createLinearGradient(0, y, 0, y + len); lg.addColorStop(0, 'rgba(130,62,20,.65)'); lg.addColorStop(1, 'rgba(130,62,20,0)');
      g.fillStyle = lg; g.fillRect(x, y, 1.5 + r() * 4, len);
      g.fillStyle = 'rgba(100,45,15,.7)'; g.beginPath(); g.arc(x + 1, y, 1.5 + r() * 4, 0, 7); g.fill();
    }
  }));
}

// 公車側面：黃色車身、一排車窗（深色玻璃反光、窗框）、腰線、車門、輪拱、泥痕與鏽
export function busSideTex() {
  return once('busSide', () => cnv(1024, 320, (g, w, h) => {
    const r = rng(3);
    g.fillStyle = '#d8a32a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0f0e8'; g.fillRect(0, 0, w, h * 0.12);
    g.fillStyle = '#2a5aa8'; g.fillRect(0, h * 0.68, w, h * 0.05);
    // 車窗
    for (let i = 0; i < 7; i++) {
      const x = 40 + i * 138, y = h * 0.16, ww = 122, hh = h * 0.36;
      if (i === 1) continue;
      g.fillStyle = '#20262c'; g.fillRect(x, y, ww, hh);
      const gl = g.createLinearGradient(x, y, x + ww, y + hh); gl.addColorStop(0, 'rgba(160,190,210,.45)'); gl.addColorStop(0.4, 'rgba(160,190,210,.05)'); gl.addColorStop(1, 'rgba(160,190,210,.25)');
      g.fillStyle = gl; g.fillRect(x, y, ww, hh);
      if (r() < 0.4) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.beginPath(); const cx = x + r() * ww, cy = y + r() * hh; for (let k = 0; k < 6; k++) { g.moveTo(cx, cy); g.lineTo(cx + (r() - 0.5) * 80, cy + (r() - 0.5) * 60); } g.stroke(); }
      g.strokeStyle = '#3a3a3a'; g.lineWidth = 5; g.strokeRect(x, y, ww, hh);
    }
    // 車門
    g.fillStyle = '#2a2e32'; g.fillRect(178, h * 0.16, 122, h * 0.7); g.strokeStyle = '#555'; g.lineWidth = 4; g.strokeRect(178, h * 0.16, 122, h * 0.7); g.fillRect(238, h * 0.16, 3, h * 0.7);
    // 輪拱
    g.fillStyle = '#121212'; for (const x of [210, 830]) { g.beginPath(); g.arc(x, h, 78, Math.PI, 0); g.fill(); }
    // 泥痕＋水漬（水淹過的高度）
    const mud = g.createLinearGradient(0, h * 0.55, 0, h); mud.addColorStop(0, 'rgba(70,55,35,0)'); mud.addColorStop(0.3, 'rgba(70,55,35,.55)'); mud.addColorStop(1, 'rgba(50,40,25,.85)'); g.fillStyle = mud; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(60,50,30,.5)'; g.fillRect(0, h * 0.6, w, 3);
    for (let i = 0; i < 80; i++) { const x = r() * w, y = r() * h * 0.6, len = 20 + r() * 90; const lg = g.createLinearGradient(0, y, 0, y + len); lg.addColorStop(0, 'rgba(120,58,20,.6)'); lg.addColorStop(1, 'rgba(120,58,20,0)'); g.fillStyle = lg; g.fillRect(x, y, 2 + r() * 4, len); }
    for (let i = 0; i < 3000; i++) { const v = r() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${r() * 0.05})`; g.fillRect(r() * w, r() * h, 2, 2); }
  }));
}
export function busFrontTex() {
  return once('busFront', () => cnv(256, 320, (g, w, h) => {
    g.fillStyle = '#d8a32a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#20262c'; g.fillRect(16, h * 0.14, w - 32, h * 0.4);
    const gl = g.createLinearGradient(0, h * 0.14, w, h * 0.54); gl.addColorStop(0, 'rgba(170,200,220,.4)'); gl.addColorStop(1, 'rgba(170,200,220,.05)'); g.fillStyle = gl; g.fillRect(16, h * 0.14, w - 32, h * 0.4);
    g.fillStyle = '#111'; g.fillRect(40, h * 0.02, w - 80, h * 0.09); g.fillStyle = '#ffb030'; g.fillRect(48, h * 0.04, w - 96, h * 0.05);
    g.fillStyle = '#e8e8d8'; for (const x of [34, w - 64]) { g.beginPath(); g.arc(x + 15, h * 0.72, 16, 0, 7); g.fill(); }
    g.fillStyle = '#333'; g.fillRect(20, h * 0.82, w - 40, 14);
    const mud = g.createLinearGradient(0, h * 0.55, 0, h); mud.addColorStop(0, 'rgba(70,55,35,0)'); mud.addColorStop(1, 'rgba(50,40,25,.85)'); g.fillStyle = mud; g.fillRect(0, 0, w, h);
  }));
}

// 中式屋瓦：一壟一壟的筒瓦，瓦當收邊，青苔
export function roofTileTex() {
  return once('roofTile', () => cnv(512, 512, (g, w, h) => {
    const r = rng(5);
    g.fillStyle = '#2a2c30'; g.fillRect(0, 0, w, h);
    const col = 24;
    for (let x = 0; x < w; x += col) {
      const gr = g.createLinearGradient(x, 0, x + col, 0); gr.addColorStop(0, '#1a1c20'); gr.addColorStop(0.5, '#4a4e54'); gr.addColorStop(1, '#1e2024');
      g.fillStyle = gr; g.fillRect(x + 2, 0, col - 4, h);
      for (let y = 0; y < h; y += 28) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 2, y, col - 4, 3); }
    }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${70 + r() * 30},${90 + r() * 30},${50},${0.15 + r() * 0.2})`; g.beginPath(); g.arc(r() * w, r() * h, 2 + r() * 8, 0, 7); g.fill(); }
    for (let i = 0; i < 2500; i++) { const v = r() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${r() * 0.06})`; g.fillRect(r() * w, r() * h, 2, 2); }
  }));
}

// 販賣機正面展示窗：三層層架，每層一排飲料（罐裝、寶特瓶），下方價格燈與按鈕
export function vendWindowTex() {
  return once('vendWin', () => cnv(256, 400, (g, w, h) => {
    const r = rng(9);
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#f4f8ff'); bg.addColorStop(1, '#d8e4f4'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const cols = ['#d83a2a', '#2a8a3a', '#f0c020', '#2a5ad8', '#e87a20', '#8a3ab0', '#f4f4f4', '#1a1a1a', '#e8508a', '#3ab8c8'];
    const rows = 4, rh = h / rows;
    for (let i = 0; i < rows; i++) {
      const y0 = i * rh;
      for (let k = 0; k < 6; k++) {
        const x = 12 + k * 40, c = cols[(i * 6 + k * 3 + (r() * 3 | 0)) % cols.length];
        const bottle = (i + k) % 3 === 0;
        const bw = bottle ? 22 : 26, bh = bottle ? rh * 0.62 : rh * 0.48, by = y0 + rh * 0.78 - bh;
        const cg = g.createLinearGradient(x, 0, x + bw, 0); cg.addColorStop(0, c); cg.addColorStop(0.35, '#ffffff'); cg.addColorStop(0.5, c); cg.addColorStop(1, '#00000088');
        g.fillStyle = cg;
        if (bottle) { g.fillRect(x + 2, by + bh * 0.25, bw, bh * 0.75); g.fillRect(x + 8, by, bw - 12, bh * 0.3); g.fillStyle = '#ffffff'; g.fillRect(x + 7, by - 4, bw - 10, 5); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x + 2, by + bh * 0.45, bw, bh * 0.22); g.fillStyle = c; g.fillRect(x + 6, by + bh * 0.5, bw - 8, bh * 0.1); }
        else { g.fillRect(x, by, bw, bh); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x, by + bh * 0.3, bw, 3); g.fillStyle = '#b8b8b8'; g.fillRect(x + 1, by - 3, bw - 2, 4); }
      }
      // 層架＋價格燈＋按鈕
      g.fillStyle = '#9aa4b0'; g.fillRect(0, y0 + rh * 0.78, w, 5);
      for (let k = 0; k < 6; k++) { const x = 12 + k * 40; g.fillStyle = '#101010'; g.fillRect(x, y0 + rh * 0.84, 28, 10); g.fillStyle = '#ff4a2a'; g.fillRect(x + 3, y0 + rh * 0.855, 22, 5); g.fillStyle = '#e8e8e8'; g.beginPath(); g.arc(x + 14, y0 + rh * 0.95, 4, 0, 7); g.fill(); }
    }
    // 玻璃反光
    const gl = g.createLinearGradient(0, 0, w, h); gl.addColorStop(0, 'rgba(255,255,255,.35)'); gl.addColorStop(0.35, 'rgba(255,255,255,0)'); gl.addColorStop(0.6, 'rgba(255,255,255,.12)'); gl.addColorStop(0.7, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(0, 0, w, h);
  }));
}
// 販賣機側面／頂部招牌：大色塊與波浪圖樣（不放文字）
export function vendSideTex(color) {
  return once('vendSide' + css(color), () => cnv(256, 512, (g, w, h) => {
    const r = rng(13);
    g.fillStyle = css(color); g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.beginPath(); g.moveTo(0, h * 0.55); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.55 + Math.sin(x / w * 6.28) * 26); g.lineTo(w, h * 0.62); for (let x = w; x >= 0; x -= 8) g.lineTo(x, h * 0.62 + Math.sin(x / w * 6.28) * 26); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(w * 0.5, h * 0.3, w * 0.32, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(w * 0.5, h * 0.3, w * 0.18, 0, 7); g.fill();
    for (let i = 0; i < 2500; i++) { const v = r() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${r() * 0.06})`; g.fillRect(r() * w, r() * h, 2, 2); }
    const gr = g.createLinearGradient(0, h * 0.7, 0, h); gr.addColorStop(0, 'rgba(30,25,20,0)'); gr.addColorStop(1, 'rgba(30,25,20,.5)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 25; i++) { g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(r() * w, r() * h, 1, 4 + r() * 10); }
  }));
}
