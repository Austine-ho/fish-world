// 裝置偵測與畫質分級：low / medium / high
export const isTouch = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && matchMedia('(pointer: coarse)').matches;
export const isMobile = isTouch || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

const PRESETS = {
  low:    { name: '流暢', pixelRatio: 1,   shadows: false, shadowSize: 1024, reflection: 0,    bloom: false, dof: false, waterSeg: 96,  terrainSeg: 110, particles: 0.35, foliage: 0.35, rain: 500 },
  medium: { name: '均衡', pixelRatio: 1.5, shadows: true,  shadowSize: 1024, reflection: 0.3,  bloom: true,  dof: false, waterSeg: 140, terrainSeg: 150, particles: 0.6,  foliage: 0.6,  rain: 1200 },
  high:   { name: '極致', pixelRatio: 2,   shadows: true,  shadowSize: 2048, reflection: 0.5,  bloom: true,  dof: true,  waterSeg: 200, terrainSeg: 210, particles: 1,    foliage: 1,    rain: 3000 },
};

export const Quality = {
  level: 'high',
  ...PRESETS.high,
  set(level) {
    if (!PRESETS[level]) level = 'medium';
    this.level = level;
    Object.assign(this, PRESETS[level]);
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, PRESETS[level].pixelRatio);
  },
  auto() { return isMobile ? 'medium' : 'high'; },
  levels: Object.keys(PRESETS),
  label(l) { return PRESETS[l].name; },
};
