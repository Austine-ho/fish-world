// 世界：根據 MapRegistry 建立場景（天空、光照、水體、地形、道具、特效），並處理時間／天氣／載具搖晃
import * as THREE from 'three';
import { WS, stdMat, patchMaterial } from '../shaders/common.glsl.js';
import { autoSurface } from '../shaders/autosurface.glsl.js';
import { createSkyMaterial, computeSkyState } from '../shaders/sky.glsl.js';
import { createWaterMaterials, makeWaveSampler, makeDenseGrid } from '../shaders/water.glsl.js';
import { Quality } from '../core/Quality.js';
import { AudioEngine } from '../core/AudioEngine.js';
import { createRain, RippleSystem, SplashSystem } from './Effects.js';
import { mulberry, smooth } from './noise.js';
import { BUILDERS } from './MapBuilder.js';
import { addMeteors, specialSpots } from './Extras.js';

const PALETTES = {
  forest: (h, s, wl, n) => (h < wl - 0.2 ? c(0x6e665c, n) : h < wl + 0.5 ? c(0x8a8276, n) : s > 0.55 ? c(0x5e5a55, n) : mix(0x4d6b2f, 0x3a5426, n)),
  alpine: (h, s, wl, n) => (h < wl - 0.2 ? c(0x6a6a66, n) : h > 34 + n * 14 && s < 0.9 ? c(0xf2f6fb, n * 0.2) : s > 0.7 ? c(0x6e6c70, n) : h < wl + 0.35 ? c(0x7a7460, n) : mix(0x5e7a30, 0x768a40, n)),
  atoll: (h, s, wl, n) => (h < -30 ? c(0x2a3a44, n) : h < wl - 0.3 ? mix(0xe8dcc0, 0xd8ccb0, n) : mix(0xf4ecd8, 0xe8dcc0, n)),
  cave: (h, s, wl, n) => (h < wl ? c(0x2f3a3a, n) : s > 0.6 ? mix(0x2a2e33, 0x1f3236, n) : mix(0x3a3a38, 0x2e3432, n)),
  concrete: (h, s, wl, n) => (h < wl ? c(0x2a2c2a, n) : mix(0x6a6c70, 0x55575c, n)),
  desert: (h, s, wl, n) => (h < wl - 0.2 ? c(0x6a5a40, n) : h < wl + 0.6 ? c(0x9a8050, n) : mix(0xd8a868, 0xc8904e, n)),
  mud: (h, s, wl, n) => (h < wl ? c(0x3a3424, n) : mix(0x4a4a2a, 0x3e3a22, n)),
  road: (h, s, wl, n) => c(0x46484a, n),
  harbor: (h, s, wl, n) => (h < wl ? c(0x1e201e, n) : mix(0x34363a, 0x2a2c30, n)),
  volcanic: (h, s, wl, n) => (h < wl - 0.2 ? mix(0x9a8a3a, 0x7a7030, n) : h > 60 ? c(0x2a1a16, n) : mix(0x1c1a1a, 0x2a2422, n)),
  snow: (h, s, wl, n) => (h < 0 ? c(0x3a4a5a, n) : h > 30 && s > 0.6 ? c(0x5a6070, n) : h < 0.45 ? mix(0xc8dcea, 0xdceaf4, n) : c(0xf2f6fb, n * 0.2)),
  karst: (h, s, wl, n) => (h < wl - 0.2 ? c(0x5a5a48, n) : mix(0x4a6a3a, 0x5a7a44, n)),
  seabed: (h, s, wl, n) => mix(0x8a8270, 0x6a6458, n),
  meadow: (h, s, wl, n) => (h < -2 ? c(0x4a4450, n) : s > 0.8 ? c(0x5a5660, n) : mix(0x4a7a3a, 0x5d8a40, n)),
  // 釣蝦場：池底磁磚、棚內水泥地、棚外草地（棚外地面抬高 0.45，用高度分）
  shrimp: (h, s, wl, n) => (h < wl ? c(0x2a4a48, n) : h < 0.75 ? mix(0x7a7c80, 0x6a6c70, n) : mix(0x2e4424, 0x3a5228, n)),
  // 潮間帶：濕亮的灰褐泥灘、潮溝邊較深、海堤上方是草
  tidal: (h, s, wl, n) => (h < wl - 0.3 ? c(0x3a3428, n) : h < 0.6 ? mix(0x5a5040, 0x4a4234, n) : h < 1.6 ? mix(0x6a6450, 0x5a5440, n) : mix(0x4a6a30, 0x5a7a38, n)),
};
// 各調色盤對應的真實材質組（public/textures，Poly Haven CC0）
const SURFACES = {
  forest:   { flat: 'forest', steep: 'cliff', shore: 'shore', scale: 0.33, photo: 0.55 },
  alpine:   { flat: 'forest', steep: 'cliff', shore: 'shore', scale: 0.3, photo: 0.3 },
  atoll:    { flat: 'sand', steep: 'sand', scale: 0.3, photo: 0.6 },
  cave:     { flat: 'cave_floor', steep: 'cave_wet_rock', scale: 0.35, photo: 0.75 },
  concrete: { flat: 'concrete', steep: 'concrete', scale: 0.25, photo: 0.5 },
  harbor:   { flat: 'wet_asphalt', steep: 'concrete', scale: 0.3, photo: 0.85, wet: 6 },
  desert:   { flat: 'sand', steep: 'cliff', shore: 'shore', scale: 0.3, photo: 0.5 },
  mud:      { flat: 'swamp_mud', steep: 'mud', scale: 0.3, photo: 0.8 },
  road:     { flat: 'asphalt', steep: 'asphalt', scale: 0.2, photo: 0.5 },
  volcanic: { flat: 'pahoehoe', steep: 'basalt_rock', scale: 0.22, photo: 0.75 },
  snow:     { flat: 'snow', steep: 'cliff', scale: 0.3, photo: 0.5 },
  karst:    { flat: 'forest', steep: 'moss', shore: 'shore', scale: 0.33, photo: 0.45 },
  seabed:   { flat: 'sand', steep: 'rock', scale: 0.3, photo: 0.6 },
  meadow:   { flat: 'forest', steep: 'cliff', scale: 0.33, photo: 0.4 },
  shrimp:   { flat: 'concrete', steep: 'concrete', scale: 0.25, photo: 0.55 },
  tidal:    { flat: 'swamp_mud', steep: 'mud', scale: 0.25, photo: 0.7, wet: 1.2 },
};
const _c = new THREE.Color(), _c2 = new THREE.Color();
function c(hex, n) { _c.setHex(hex).multiplyScalar(0.85 + n * 0.3); return _c; }
function mix(a, b, n) { _c.setHex(a).lerp(_c2.setHex(b), n); _c.multiplyScalar(0.9 + n * 0.2); return _c; }

export class World {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = null;
    this.map = null;
    this.time = 12;
    this.weather = 'clear';
    this.animators = [];
    this.platforms = [];
    this.colliders = [];
    this.lightCount = 0;
    this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 2400);
  }

  dispose() {
    if (!this.scene) return;
    this.scene.traverse((o) => {
      if (o.isLight && o.shadow?.map) o.shadow.dispose();   // 陰影貼圖（每張地圖的燈光各一張）
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
        if (m.userData.keep) return;
        // 材質上的貼圖也一起釋放（共用快取貼圖下次用到會自動重新上傳）
        for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.userData?.keep) t.dispose(); }
        if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture && !u.value.userData?.keep) u.value.dispose();
        m.dispose();
      });
    });
    this.scene = null;
  }

  load(map) {
    this.dispose();
    this.map = map;
    const scene = new THREE.Scene();
    this.scene = scene;
    this.animators = []; this.platforms = []; this.colliders = []; this.interacts = []; this.castSnaps = []; this.lightCount = 0; this.lightHooks = []; this.wetRough = undefined; this.snow = null;
    this.vehicle = null;
    const seed = parseInt(map.id, 36) || 7;
    this.rnd = mulberry(seed * 7919);
    scene.add(this.camera);

    // 天空
    this.skyMat = createSkyMaterial();
    const skyGeo = new THREE.SphereGeometry(1000, 48, 24);
    this.sky = new THREE.Mesh(skyGeo, this.skyMat);
    this.sky.frustumCulled = false; this.sky.renderOrder = -1000;
    scene.add(this.sky);
    scene.userData.sky = this.sky;
    this.skyScene = new THREE.Scene();
    this.envSky = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyScene.add(this.envSky);

    // 光照
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = Quality.shadows;
    this.sun.shadow.mapSize.set(Quality.shadowSize, Quality.shadowSize);
    const sc = this.sun.shadow.camera; const R = Quality.level === 'high' ? 38 : 26;
    sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 260;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbcd4ff, 0x4a4030, 0.4);
    scene.add(this.hemi);
    this.flash = 0;

    // 水體
    const wcfg = map.water;
    this.waterLevel = wcfg.level;
    WS.uWaterLevel.value = wcfg.level;
    const wm = createWaterMaterials();
    this.waterU = wm.uniforms;
    const wgeo = makeDenseGrid(900, Quality.waterSeg, 2.4);
    this.waterMul = new THREE.Mesh(wgeo, wm.mul);
    this.waterAdd = new THREE.Mesh(wgeo, wm.add);
    for (const m of [this.waterMul, this.waterAdd]) { m.position.y = wcfg.level; m.frustumCulled = false; scene.add(m); }
    this.waterMul.renderOrder = 10; this.waterAdd.renderOrder = 11;
    this.applyWaterConfig(wcfg);
    this.waveAt = makeWaveSampler(this.waterU);
    this.renderer.water = { meshes: [this.waterMul, this.waterAdd], uniforms: this.waterU, level: wcfg.level };

    // 地形
    this.root = new THREE.Group();
    scene.add(this.root);
    const tcfg = map.terrain;
    this.heightFn = tcfg ? tcfg.height : () => (map.deep ?? -200);
    if (tcfg) this._buildTerrain(tcfg);
    this._buildHeightTexture(map);

    // 共用特效
    this.ripples = new RippleSystem(scene);
    this.splashes = new SplashSystem(scene);
    this.rain = createRain();
    this.rain.visible = false;
    scene.add(this.rain);

    // 場景專屬內容
    const ctx = this._ctx();
    (BUILDERS[map.id] || (() => {}))(ctx);
    if (!map.cave) addMeteors(ctx);
    specialSpots(ctx, map.spots || []);
    this.vehicle = ctx.vehicle || null;
    autoSurface(this.root, patchMaterial);   // 沒有貼圖的物件全部套上照片／程序紋理

    this.time = map.time; this.weather = map.weather;
    WS.uCaustics.value = map.id === '15' ? 0 : 1;
    this.applyLighting(true);
    this.renderer.setGrade(map.grade);
    this.renderer.setScene(scene, this.camera);
    AudioEngine.setAmbience(map.ambience || []);
    return scene;
  }

  applyWaterConfig(w) {
    const u = this.waterU;
    for (let i = 0; i < u.uWaves.value.length; i++) {
      const wv = w.waves[i];
      if (wv) u.uWaves.value[i].set(wv[0], wv[1], wv[2], wv[3]); else u.uWaves.value[i].set(1, 0, 0, 0);
    }
    u.uWaveSpeed.value = w.speed ?? 1;
    u.uWaveFade.value = w.fade ?? 320;
    u.uAbsorb.value.set(...(w.absorb || [0.4, 0.1, 0.08]));
    u.uScatter.value.setRGB(...(w.scatter || [0.02, 0.08, 0.1]));
    u.uDetail.value = w.detail ?? 0.4;
    u.uFoam.value = w.foam ?? 1;
    u.uMirror.value = w.mirror ?? 0;
    u.uFlow.value.set(...(w.flow || [0, 0]));
    u.uCloudMode.value = w.cloud ? 1 : 0;
  }

  _buildTerrain(t) {
    const half = t.size / 2;
    const geo = makeDenseGrid(half, Quality.terrainSeg, 1.7);
    const pos = geo.attributes.position;
    const n = pos.count;
    const colors = new Float32Array(n * 3);
    // meshHeight：網格用的高度（例如冰洞不挖在網格上，改用 hole 在材質裡切掉，避免粗網格拉出長條三角形）
    const hf = t.meshHeight || this.heightFn;
    for (let i = 0; i < n; i++) pos.setY(i, hf(pos.getX(i), pos.getZ(i)));
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal;
    const pal = PALETTES[t.palette] || PALETTES.forest;
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i);
      const slope = 1 - nrm.getY(i);
      const nz = (Math.sin(x * 0.37 + z * 0.11) * Math.cos(z * 0.29 - x * 0.07) + Math.sin(x * 1.7) * Math.cos(z * 1.3) * 0.5) * 0.33 + 0.5;
      const col = pal(h, slope * 2.2, this.waterLevel, Math.min(1, Math.max(0, nz)));
      colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const rough = { harbor: 0.3, concrete: 0.35, shrimp: 0.4, tidal: 0.32, snow: 0.55, cave: 0.7, road: 0.8 }[t.palette] ?? 0.95;
    const surf = SURFACES[t.palette] || SURFACES.forest;
    const mat = stdMat({ vertexColors: true, roughness: rough, metalness: 0 }, Quality.level === 'low' ? {} : { surface: { ...surf, shore: Quality.level === 'high' ? surf.shore : null } });
    if (t.hole) {
      const holes = [].concat(t.hole), prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
      const glsl = holes.map(({ x, z, r }) => `if (distance(vWsPos.xz, vec2(${x.toFixed(2)}, ${z.toFixed(2)})) < ${r.toFixed(2)}) discard;`).join('\n');
      mat.onBeforeCompile = (sh, rd) => {
        prev?.(sh, rd);
        sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          ${glsl}`);
      };
      mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + 'hole' + JSON.stringify(holes);
    }
    this.terrainMat = mat;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = t.palette !== 'road';
    this.root.add(mesh);
    this.terrain = mesh;
  }

  _buildHeightTexture(map) {
    const N = 256;
    const R = map.terrain ? Math.min(map.terrain.size / 2, 220) : 50;
    const data = new Uint16Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -R + (i / (N - 1)) * R * 2, z = -R + (j / (N - 1)) * R * 2;
      data[j * N + i] = THREE.DataUtils.toHalfFloat(Math.max(-500, this.heightFn(x, z)));
    }
    const tex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.HalfFloatType);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    this.waterU.tHeight.value = tex;
    this.waterU.uHRect.value.set(-R, -R, R * 2, R * 2);
    this.waterU.uDeep.value = map.deep ?? (map.terrain ? -60 : -300);
  }

  _ctx() {
    const self = this;
    return {
      map: this.map, scene: this.scene, root: this.root, world: this,
      rnd: this.rnd,
      heightAt: (x, z) => self.heightFn(x, z),
      waterLevel: this.waterLevel,
      addPlatform: (p) => self.platforms.push({ ...p, anchor: p.anchor || 'center' }),
      addCollider: (x, z, r, parent = null) => self.colliders.push({ x, z, r, parent }),
      // 互動點：走近 r 公尺內出現按鈕，按下執行 use(game)；label 可以是函式（依狀態改字）
      addInteract: (o) => { const it = { r: 2.2, ...o }; self.interacts.push(it); return it; },
      addLight: (pos, color, intensity = 5, range = 8, parent = null) => {
        const max = Quality.level === 'high' ? 10 : Quality.level === 'medium' ? 6 : 3;
        if (self.lightCount >= max) return null;
        self.lightCount++;
        const l = new THREE.PointLight(color, intensity * 3, range * 1.6, 1.6);
        l.position.copy(pos);
        (parent || self.scene).add(l);
        return l;
      },
      animate: (fn) => self.animators.push(fn),
      onLighting: (fn) => self.lightHooks.push(fn),
      vehicle: null,
    };
  }

  // ---------- 時間與天氣 ----------
  setTime(h) { this.time = ((h % 24) + 24) % 24; this.applyLighting(); }
  setWeather(w) { this.weather = w; this.applyLighting(true); }

  applyLighting(regenEnv = false) {
    const map = this.map;
    const st = computeSkyState(this.time, map, this.weather);
    this.skyState = st;
    const u = this.skyMat.uniforms;
    WS.uSunDir.value.copy(st.sunDir);
    u.uMoonDir.value.copy(st.moonDir);
    u.uZenith.value.copy(st.zenith); u.uHorizon.value.copy(st.horizon);
    // 地面反射光：用地形實際顏色（草地偏綠、沙地偏黃），讓樹冠、岩石底部有自然的地面反彈光
    {
      const pal = PALETTES[map.terrain?.palette] || PALETTES.forest;
      const gc = new THREE.Color().copy(pal(3, 0.2, 0, 0.5));
      const lum = st.horizon.r * 0.3 + st.horizon.g * 0.55 + st.horizon.b * 0.15;
      u.uGround.value.copy(st.ground).lerp(gc.multiplyScalar(Math.min(1.2, lum * 0.9 + 0.04)), map.cave ? 0 : 0.7);
    }
    u.uGlow.value.copy(st.glow); u.uSunDisk.value.copy(st.sunDisk); u.uCloudColor.value.copy(st.cloudColor);
    u.uCloudCover.value = st.cloud; u.uStars.value = st.stars; u.uMilky.value = st.milky; u.uAurora.value = st.aurora;
    u.uNight.value = st.night; u.uHorizonFog.value = st.horizonFog;
    WS.uSunColor.value.copy(st.lightColor).multiplyScalar(Math.min(1.2, st.lightI / 2.2 + 0.15));
    if (st.sunDir.y < -0.03) { WS.uSunDir.value.copy(st.lightDir); }
    WS.uFogColor.value.copy(st.fogColor);
    WS.uFogDensity.value = st.fogDensity;
    WS.uFogHeight.value = st.fogHeight;
    WS.uFogFalloff.value = st.fogFalloff;
    this.sun.color.copy(st.lightColor);
    this.sun.intensity = map.cave ? 0 : st.lightI;
    this.lightDir = st.lightDir.clone();
    this.hemi.color.copy(st.zenith).lerp(new THREE.Color(1, 1, 1), 0.3);
    this.hemi.groundColor.copy(st.ground);
    this.hemi.intensity = map.cave ? 0.6 : st.ambient * 0.5;
    if (map.cave) { this.hemi.color.setHex(0x4ad8c8); this.hemi.groundColor.setHex(0x183830); }
    const wu = this.waterU;
    wu.uZenith.value.copy(st.zenith); wu.uHorizon.value.copy(st.horizon);
    wu.uLight.value = map.cave ? 0.35 : Math.max(0.08, st.lightI * 0.22 + st.ambient * 0.6);
    wu.uSpec.value = map.cave ? 0.3 : 1;
    wu.uCloudLit.value.copy(st.horizon).lerp(new THREE.Color(1, 1, 1), 0.4).multiplyScalar(0.4 + (1 - st.night) * 0.8);
    wu.uCloudShade.value.copy(st.zenith).multiplyScalar(1.2).lerp(new THREE.Color(0.15, 0.15, 0.3), 0.5);
    const rainy = this.weather === 'rain' || this.weather === 'storm';
    wu.uRain.value = rainy ? 1 : 0;
    if (this.rain) { this.rain.visible = rainy; this.rain.material.uniforms.uIntensity.value = this.weather === 'storm' ? 1 : 0.65; }
    WS.uWind.value = this.weather === 'storm' ? 3 : rainy ? 1.6 : 1;
    if (this.terrainMat) this.terrainMat.roughness = rainy ? (this.wetRough ?? 0.45) : ({ harbor: 0.3, concrete: 0.35, shrimp: 0.4, tidal: 0.32, snow: 0.55, cave: 0.7, road: 0.8 }[map.terrain?.palette] ?? 0.95);
    AudioEngine.setRain(rainy);
    if (this.snow) this.snow.visible = this.weather === 'snow';
    this.scene.environmentIntensity = (map.envIntensity ?? 1) * (0.35 + (1 - st.night) * 0.65);
    // 環境光貼圖：時間變動較大時才重算
    if (regenEnv || this._lastEnvTime === undefined || Math.abs(this._lastEnvTime - this.time) > 0.6) {
      this._lastEnvTime = this.time;
      this.scene.environment = this.renderer.updateEnvironment(this.skyScene);
    }
    (this.lightHooks || []).forEach((f) => f(st));
    this.onLighting && this.onLighting(st);
  }

  // ---------- 查詢 ----------
  terrainHeight(x, z) { return this.heightFn(x, z); }
  waterDepth(x, z) { return this.waterLevel - this.heightFn(x, z); }

  // 平台判定（座標為該平台所在座標系）
  platformAt(x, z, parent = null) {
    let best = null;
    for (const p of this.platforms) {
      if ((p.parent || null) !== parent) continue;
      const dx = x - p.x, dz = z - p.z;
      const r = p.rot || 0, cs = Math.cos(r), sn = Math.sin(r);
      const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
      const inside = p.anchor === 'start'
        ? Math.abs(lx) <= p.w / 2 + 0.05 && lz <= 0.1 && lz >= -p.d - 0.05
        : Math.abs(lx) <= p.w / 2 && Math.abs(lz) <= p.d / 2;
      if (inside && (!best || p.y > best.y)) best = p;
    }
    return best;
  }

  // 世界座標 (x,z) 是否落在任何平台（碼頭、甲板、船上）上方：拋竿落點不能在地板底下
  overDeck(x, z, pad = 0.4) {
    const v = new THREE.Vector3();
    for (const p of this.platforms) {
      let px = x, pz = z;
      if (p.parent) { p.parent.updateWorldMatrix(true, false); v.set(x, 0, z); p.parent.worldToLocal(v); px = v.x; pz = v.z; }
      const dx = px - p.x, dz = pz - p.z;
      const r = p.rot || 0, cs = Math.cos(r), sn = Math.sin(r);
      const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
      const inside = p.anchor === 'start'
        ? Math.abs(lx) <= p.w / 2 + pad && lz <= pad && lz >= -p.d - pad
        : Math.abs(lx) <= p.w / 2 + pad && Math.abs(lz) <= p.d / 2 + pad;
      if (inside) return true;
    }
    return false;
  }

  // 可站立高度（世界座標，非載具）；回傳 null 代表不可走
  groundAt(x, z) {
    const p = this.platformAt(x, z, null);
    const th = this.heightFn(x, z);
    const land = th > this.waterLevel + 0.12 ? th : null;
    if (p && (land === null || p.y > land - 0.3)) return p.y;
    return land;
  }

  // ---------- 每影格 ----------
  update(dt, t, focus) {
    WS.uTime.value = t;
    for (const f of this.animators) f(t, dt);
    this.ripples.update(dt);
    this.splashes.update(dt);
    // 載具隨浪搖晃
    if (this.vehicle) {
      const v = this.vehicle;
      const k = v.scale || 1;
      const L = v.length || 6, B = v.beam || 2;
      const h0 = this.waveAt(v.x, v.z, t);
      const hf = this.waveAt(v.x, v.z - L / 2, t), hb = this.waveAt(v.x, v.z + L / 2, t);
      const hl = this.waveAt(v.x - B / 2, v.z, t), hr = this.waveAt(v.x + B / 2, v.z, t);
      const pitch = Math.atan2(hf - hb, L) * (v.pitchK ?? 0.8);
      const roll = Math.atan2(hl - hr, B) * (v.rollK ?? 0.5);
      const g = v.group;
      const a = 1 - Math.exp(-dt * 3);
      g.position.y += (this.waterLevel + h0 * 0.85 + (v.draft || 0) - g.position.y) * a;
      g.rotation.x += (pitch * k - g.rotation.x) * a;
      g.rotation.z += (roll * k - g.rotation.z) * a;
      if (v.drift) { g.rotation.y += Math.sin(t * 0.05) * 0.0006; }
    }
    // 閃電
    if (this.weather === 'storm') {
      if (Math.random() < dt * 0.12) { this.flash = 1; setTimeout(() => AudioEngine.thunder(), 600 + Math.random() * 1500); }
    }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 2.5);
      const f = this.flash * (0.6 + Math.random() * 0.4);
      this.skyMat.uniforms.uFlash.value = f * 1.2;
      this.waterU.uFlash.value = f;
      this.renderer.grade.uniforms.uFlash.value = f;
      this.sun.intensity = (this.skyState?.lightI ?? 1) + f * 6;
      if (this.flash === 0) this.applyLighting();
    }
    // 陰影相機跟隨
    if (focus) {
      const ld = this.lightDir || WS.uSunDir.value;
      this.sun.position.copy(focus).addScaledVector(ld, 90);
      this.sun.target.position.copy(focus);
      this.waterU.uWaveCenter.value.set(focus.x, focus.z);
    }
  }
}
