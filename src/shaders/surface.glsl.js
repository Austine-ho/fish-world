// 真實照片材質（Poly Haven CC0）：依世界座標投影貼圖，不需要 UV
// 地形：平地用 flat 組、陡坡用 steep 組（側面投影）、水邊用 shore 組；岩石用同一組做上／側投影。
// 顏色＝照片紋理 × 調色盤亮度，保留各地圖的色調；遠處混合大尺度取樣以減少重複感。
import * as THREE from 'three';

const sets = {};
const loader = new THREE.TextureLoader();
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

function prep(t, srgb) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

// 一組材質：diff / nor / rough 三張，加上反照率平均值（線性空間）
export function texSet(key) {
  if (sets[key]) return sets[key];
  const base = `${import.meta.env.BASE_URL}textures/${key}/`;
  const avg = { value: new THREE.Color(0.35, 0.35, 0.35) };
  const d = prep(loader.load(base + 'diff.jpg', (t) => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 16;
      const g = c.getContext('2d'); g.drawImage(t.image, 0, 0, 16, 16);
      const px = g.getImageData(0, 0, 16, 16).data; let r = 0, gg = 0, b = 0;
      for (let i = 0; i < px.length; i += 4) { r += s2l(px[i] / 255); gg += s2l(px[i + 1] / 255); b += s2l(px[i + 2] / 255); }
      const n = px.length / 4; avg.value.setRGB(r / n, gg / n, b / n);
    } catch (e) { /* 取不到就用預設 */ }
  }), true);
  const n = prep(loader.load(base + 'nor.jpg'), false);
  const r = prep(loader.load(base + 'rough.jpg'), false);
  return (sets[key] = { d: { value: d }, n: { value: n }, r: { value: r }, avg });
}

// 產生 shader uniforms 與 defines
export function surfaceUniforms(o) {
  const u = { uSurfScale: { value: o.scale ?? 0.33 }, uSurfPhoto: { value: o.photo ?? 0.6 }, uSurfNormal: { value: o.normal ?? 1 } };
  const add = (p, key) => { const s = texSet(key); u[p + '_d'] = s.d; u[p + '_n'] = s.n; u[p + '_r'] = s.r; u[p + '_avg'] = s.avg; };
  add('sA', o.flat);
  add('sB', o.steep || o.flat);
  if (o.shore) add('sC', o.shore);
  return u;
}

export const SURF_PARS = /* glsl */`
uniform sampler2D sA_d, sA_n, sA_r, sB_d, sB_n, sB_r; uniform vec3 sA_avg, sB_avg;
#ifdef SURF_SHORE
uniform sampler2D sC_d, sC_n, sC_r; uniform vec3 sC_avg;
#endif
uniform float uSurfScale, uSurfPhoto, uSurfNormal;
float sWet = 0.0;
float sLum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

// 放在 color_fragment 之後：算出反照率、法線擾動、粗糙度
export const SURF_COLOR = /* glsl */`
  vec3 sPert = vec3(0.0); float sRough = 0.5; float sNFade = 0.0;
  {
    vec3 sWN = inverseTransformDirection(normalize(vNormal), viewMatrix);
    float sDist = length(vWsPos - cameraPosition);
    float sFar = smoothstep(10.0, 70.0, sDist);
    vec2 uvT = vWsPos.xz * uSurfScale;
    bool sideX = abs(sWN.x) > abs(sWN.z);
    vec2 uvS = (sideX ? vWsPos.zy : vWsPos.xy) * uSurfScale;
    float wS = smoothstep(0.3, 0.55, 1.0 - abs(sWN.y));
    // 平地（上投影）＋遠處大尺度混合
    vec3 dA = mix(texture2D(sA_d, uvT).rgb, texture2D(sA_d, uvT * 0.23 + 0.31).rgb, sFar * 0.65);
    vec3 nA = texture2D(sA_n, uvT).xyz * 2.0 - 1.0;
    float rA = texture2D(sA_r, uvT).r;
    // 陡坡（側投影）
    // 兩個側投影依法線方向平滑混合，避免牆面拉長條紋
    float wX = smoothstep(0.25, 0.75, abs(sWN.x) / (abs(sWN.x) + abs(sWN.z) + 1e-4));
    vec3 dB = mix(texture2D(sB_d, vWsPos.xy * uSurfScale).rgb, texture2D(sB_d, vWsPos.zy * uSurfScale).rgb, wX);
    vec3 nB = texture2D(sB_n, uvS).xyz * 2.0 - 1.0;
    float rB = texture2D(sB_r, uvS).r;
    vec3 pA = vec3(nA.x, 0.0, nA.y);
    vec3 pB = sideX ? vec3(0.0, nB.y, nB.x) : vec3(nB.x, nB.y, 0.0);
    vec3 sD = mix(dA, dB, wS); vec3 sAvg = mix(sA_avg, sB_avg, wS);
    sPert = mix(pA, pB, wS); sRough = mix(rA, rB, wS);
    #ifdef SURF_SHORE
      float wC = (1.0 - smoothstep(uWaterLevel + 0.25, uWaterLevel + 1.1, vWsPos.y)) * (1.0 - wS);
      vec3 nC = texture2D(sC_n, uvT).xyz * 2.0 - 1.0;
      sD = mix(sD, texture2D(sC_d, uvT).rgb, wC); sAvg = mix(sAvg, sC_avg, wC);
      sPert = mix(sPert, vec3(nC.x, 0.0, nC.y), wC); sRough = mix(sRough, texture2D(sC_r, uvT).r, wC);
    #endif
    vec3 base = diffuseColor.rgb;
    vec3 tinted = base * sD / max(sAvg, vec3(0.03));                    // 調色盤色相＋照片紋理
    vec3 photo = sD * (sLum(base) / max(sLum(sAvg), 0.03));            // 照片色相＋調色盤亮度
    diffuseColor.rgb = mix(tinted, photo, uSurfPhoto);
    sNFade = uSurfNormal * (1.0 - smoothstep(35.0, 140.0, sDist));
    #ifdef SURF_WET
      // 積水：低頻雜訊決定水窪形狀，水面平滑、顏色變深、映出天空
      float wn = vnoise(vWsPos.xz * 0.15) * 0.6 + vnoise(vWsPos.xz * 0.47 + 7.3) * 0.28 + vnoise(vWsPos.xz * 1.9) * 0.12;
      sWet = smoothstep(0.47, 0.56, wn) * (1.0 - wS) * (1.0 - smoothstep(SURF_WET - 0.5, SURF_WET, vWsPos.y));
      float damp = smoothstep(0.34, 0.5, wn) * (1.0 - wS);
      diffuseColor.rgb *= mix(1.0, 0.72, damp) * mix(1.0, 0.55, sWet);
      sNFade *= 1.0 - 0.97 * sWet;
    #endif
  }`;

export const SURF_NORMAL = /* glsl */`
  {
    vec3 sw = inverseTransformDirection(normal, viewMatrix);
    sw = normalize(sw + sPert * sNFade);
    normal = normalize((viewMatrix * vec4(sw, 0.0)).xyz);
  }`;

export const SURF_ROUGH = /* glsl */`
  roughnessFactor = mix(clamp(roughnessFactor * (0.45 + sRough * 0.75), 0.04, 1.0), 0.05, sWet);`;
