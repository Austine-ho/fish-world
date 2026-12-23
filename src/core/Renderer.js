// 渲染管線：WebGLRenderer、ACESFilmic 色調映射、陰影、平面反射、後處理（Bloom / DOF / 調色濾鏡 / 熱浪扭曲）
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { Quality } from './Quality.js';
import { WS } from '../shaders/common.glsl.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: WS.uTime,
    uSat: { value: 1.05 },
    uContrast: { value: 1.04 },
    uTint: { value: new THREE.Color(1, 1, 1) },
    uLift: { value: new THREE.Vector3(0, 0, 0) },
    uVignette: { value: 0.35 },
    uHaze: { value: 0 },
    uFilter: { value: 0 },
    uFlash: { value: 0 },
    uGrain: { value: 0.012 },
    uSharp: { value: 0.4 },
    uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uSat, uContrast, uVignette, uHaze, uFilter, uFlash, uGrain, uSharp; uniform vec2 uTexel;
    uniform vec3 uTint; uniform vec3 uLift; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      if (uHaze > 0.0) {
        float m = smoothstep(0.25, 0.5, uv.y) * smoothstep(0.75, 0.5, uv.y);
        uv.x += sin(uv.y * 140.0 + uTime * 5.0) * 0.0016 * uHaze * m;
        uv.y += cos(uv.x * 90.0 + uTime * 3.7) * 0.0012 * uHaze * m;
      }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      // 對比自適應銳化（CAS 簡化版）：補回升採樣與 TAA 缺席造成的柔化
      if (uSharp > 0.0) {
        vec3 n = texture2D(tDiffuse, uv + vec2(0.0, uTexel.y)).rgb, s2 = texture2D(tDiffuse, uv - vec2(0.0, uTexel.y)).rgb;
        vec3 e = texture2D(tDiffuse, uv + vec2(uTexel.x, 0.0)).rgb, w = texture2D(tDiffuse, uv - vec2(uTexel.x, 0.0)).rgb;
        vec3 mn = min(c, min(min(n, s2), min(e, w))), mx = max(c, max(max(n, s2), max(e, w)));
        vec3 amp = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, 1e-3), 0.0, 1.0));
        c = clamp(c + (c * 4.0 - (n + s2 + e + w)) * amp * uSharp * 0.25, 0.0, 1.0);
      }
      c *= uTint;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, uSat);
      c = (c - 0.5) * uContrast + 0.5 + uLift;
      int f = int(uFilter + 0.5);
      if (f == 1) c *= vec3(1.1, 1.0, 0.84);                                   // 暖陽
      else if (f == 2) c = c * vec3(0.88, 1.0, 1.12) + vec3(0.0, 0.01, 0.03);  // 冷調
      else if (f == 3) { float g = dot(c, vec3(0.3, 0.59, 0.11)); c = vec3(g); c = (c - 0.5) * 1.15 + 0.5; } // 黑白
      else if (f == 4) { float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(g) * vec3(1.07, 0.95, 0.75), 0.6) * 0.95 + 0.04; } // 復古
      else if (f == 5) { float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c * vec3(0.85, 1.0, 1.08), c * vec3(1.15, 0.98, 0.82), smoothstep(0.2, 0.7, g)); } // 青橙
      else if (f == 6) { c = mix(c, vec3(dot(c, vec3(0.33))), 0.25) * vec3(1.02, 0.96, 1.08) + vec3(0.03, 0.0, 0.04); } // 夢幻
      float vig = length(vUv - 0.5) * 1.35;
      c *= 1.0 - uVignette * pow(vig, 2.6);
      c += (h(vUv * 1000.0 + fract(uTime)) - 0.5) * uGrain;
      c += vec3(0.8, 0.85, 1.0) * uFlash * 0.25;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: Quality.level !== 'low', powerPreference: 'high-performance', preserveDrawingBuffer: false });
    const r = this.renderer;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.pmrem = new THREE.PMREMGenerator(r);
    this.scene = null;
    this.camera = null;
    this.water = null;          // { meshes:[], uniforms }
    this.reflCam = new THREE.PerspectiveCamera();
    this.reflRT = null;
    this.size = new THREE.Vector2();
    this._buildComposer();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 300));
  }

  _buildComposer() {
    const r = this.renderer;
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: Quality.level === 'high' ? 4 : Quality.level === 'medium' ? 2 : 0 });
    this.composer = new EffectComposer(r, rt);
    this.renderPass = new RenderPass(null, null);
    this.composer.addPass(this.renderPass);
    this.bokeh = new BokehPass(new THREE.Scene(), new THREE.PerspectiveCamera(), { focus: 10, aperture: 0.002, maxblur: 0.008 });
    this.bokeh.enabled = false;
    this.composer.addPass(this.bokeh);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.6, 0.88);
    this.bloom.enabled = Quality.bloom;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
  }

  applyQuality() {
    this.renderer.shadowMap.enabled = Quality.shadows;
    this.bloom.enabled = Quality.bloom;
    this.resize();
    if (this.reflRT) { this.reflRT.dispose(); this.reflRT = null; }
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(Quality.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.composer.setPixelRatio(Quality.pixelRatio);
    this.composer.setSize(w, h);
    const bs = Quality.level === 'high' ? 0.5 : 0.35;
    this.bloom.setSize(w * Quality.pixelRatio * bs, h * Quality.pixelRatio * bs);
    this.grade.uniforms.uTexel.value.set(1 / (w * Quality.pixelRatio), 1 / (h * Quality.pixelRatio));
    this.grade.uniforms.uSharp.value = Quality.pixelRatio < (window.devicePixelRatio || 1) ? 0.7 : 0.4;
    if (this.camera) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    this.size.set(w, h);
    if (this.reflRT) { this.reflRT.dispose(); this.reflRT = null; }
    this.onResize && this.onResize(w, h);
  }

  setScene(scene, camera) {
    this.scene = scene; this.camera = camera;
    this.renderPass.scene = scene; this.renderPass.camera = camera;
    this.bokeh.scene = scene; this.bokeh.camera = camera;
    this.bokeh.uniforms.aspect.value = camera.aspect;
    camera.aspect = this.size.x / this.size.y; camera.updateProjectionMatrix();
  }

  setGrade(g = {}) {
    const u = this.grade.uniforms;
    u.uSat.value = g.sat ?? 1.05;
    u.uContrast.value = g.contrast ?? 1.04;
    u.uTint.value.setRGB(...(g.tint || [1, 1, 1]));
    u.uLift.value.set(...(g.lift || [0, 0, 0]));
    u.uVignette.value = g.vignette ?? 0.35;
    u.uHaze.value = g.haze ?? 0;
    // 光暈只給真正的光源（燈、太陽、霓虹）；門檻太低會讓白沙、天空整片泛白，看起來像起霧
    // 光暈上限壓低：手機螢幕上燈箱、火光很容易整片泛白
    this.bloom.strength = Math.min(g.bloom ?? 0.35, 0.6) * 0.42;
    this.bloom.threshold = Math.max(g.bloomThreshold != null ? g.bloomThreshold + 0.35 : 1.25, 1.0);
    this.bloom.radius = Math.min(g.bloomRadius ?? 0.35, 0.4);
    this.renderer.toneMappingExposure = g.exposure ?? 1.0;
  }

  // 由天空場景產生 PBR 環境光（IBL）
  updateEnvironment(skyScene) {
    if (this._envRT) this._envRT.dispose();
    this._envRT = this.pmrem.fromScene(skyScene, 0.02, 0.1, 2000, { size: Quality.level === 'low' ? 64 : 128 });
    return this._envRT.texture;
  }

  _renderReflection() {
    const w = this.water;
    if (!w || !Quality.reflection || !w.meshes[0].visible || w.uniforms.uCloudMode.value > 0.5) { if (w) w.uniforms.uUseRefl.value = 0; return; }
    const cam = this.camera;
    if (!this.reflRT) {
      const s = Quality.reflection;
      this.reflRT = new THREE.WebGLRenderTarget(Math.max(64, this.size.x * Quality.pixelRatio * s), Math.max(64, this.size.y * Quality.pixelRatio * s), { type: THREE.HalfFloatType });
    }
    const level = w.level;
    const normal = new THREE.Vector3(0, 1, 0);
    const planePos = new THREE.Vector3(0, level, 0);
    const camPos = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    planePos.x = camPos.x; planePos.z = camPos.z;
    if (camPos.y < level + 0.05) { w.uniforms.uUseRefl.value = 0; return; }
    const rot = new THREE.Matrix4().extractRotation(cam.matrixWorld);
    const view = planePos.clone().sub(camPos).reflect(normal).negate().add(planePos);
    const look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot).add(camPos);
    const target = planePos.clone().sub(look).reflect(normal).negate().add(planePos);
    const rc = this.reflCam;
    rc.position.copy(view);
    rc.up.set(0, 1, 0).applyMatrix4(rot).reflect(normal);
    rc.lookAt(target);
    rc.far = cam.far; rc.near = cam.near;
    rc.updateMatrixWorld();
    rc.projectionMatrix.copy(cam.projectionMatrix);
    // 斜投影裁切平面
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, planePos);
    plane.applyMatrix4(rc.matrixWorldInverse);
    const clip = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pm = rc.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(clip.x) + pm[8]) / pm[0], (Math.sign(clip.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    pm[2] = clip.x; pm[6] = clip.y; pm[10] = clip.z + 1 - 0.003; pm[14] = clip.w;
    rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
    const tm = w.uniforms.uTexMat.value;
    tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    tm.multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
    // 繪製
    w.meshes.forEach((m) => (m.visible = false));
    const hidden = [];
    this.scene.traverse((o) => { if (o.userData.noReflect && o.visible) { o.visible = false; hidden.push(o); } });
    const sky = this.scene.userData.sky;
    if (sky) sky.position.copy(rc.position);
    const r = this.renderer;
    const prevRT = r.getRenderTarget();
    const prevShadow = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.reflRT);
    r.clear();
    r.render(this.scene, rc);
    r.setRenderTarget(prevRT);
    r.shadowMap.autoUpdate = prevShadow;
    if (sky) sky.position.copy(camPos);
    w.meshes.forEach((m) => (m.visible = true));
    hidden.forEach((o) => (o.visible = true));
    w.uniforms.tReflect.value = this.reflRT.texture;
    w.uniforms.uUseRefl.value = 1;
  }

  render() {
    if (!this.scene || !this.camera) return;
    const sky = this.scene.userData.sky;
    if (sky) sky.position.setFromMatrixPosition(this.camera.matrixWorld);
    this.camera.updateMatrixWorld();
    this._renderReflection();
    this.composer.render();
  }

  // 子畫面（浮標特寫）：先畫到離屏貼圖，再用圓形遮罩貼到畫布指定位置（CSS 像素、左上為原點）
  // under：水下模式（搏魚時跟拍魚）——藏起水面與天空，換成水色漸層背景與濃霧
  renderPip(cam, rect, under = null) {
    if (!this.scene || !rect || rect.width < 8) return;
    const r = this.renderer, sky = this.scene.userData.sky, w = this.water;
    const dpr = r.getPixelRatio(), S = Math.round(rect.width * dpr);
    if (!this.pipRT || this.pipRT.width !== S) {
      this.pipRT?.dispose();
      this.pipRT = new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, samples: Quality.level === 'low' ? 0 : 4 });
      if (!this.pipQuad) {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 60, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000');
        g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, Math.PI * 2); g.fill();
        this.pipQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ alphaMap: new THREE.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false }));
        this.pipQuad.frustumCulled = false;
        this.pipScene = new THREE.Scene(); this.pipScene.add(this.pipQuad);
        this.pipOrtho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      }
      this.pipQuad.material.map = this.pipRT.texture; this.pipQuad.material.needsUpdate = true;
    }
    if (sky) sky.position.copy(cam.position);
    cam.aspect = 1; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const useRefl = w?.uniforms.uUseRefl.value; if (w) w.uniforms.uUseRefl.value = 0;
    // 陰影沿用主畫面剛算好的，不重算；中途出錯也一定要把場景還原
    const restore = under ? this._underwater(under) : null, au = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    try { r.setRenderTarget(this.pipRT); r.clear(); r.render(this.scene, cam); }
    finally { r.setRenderTarget(null); r.shadowMap.autoUpdate = au; restore?.(); }
    if (w) w.uniforms.uUseRefl.value = useRefl;
    if (sky) sky.position.setFromMatrixPosition(this.camera.matrixWorld);
    const H = this.canvas.clientHeight, x = rect.left, y = H - rect.top - rect.height;
    const ac = r.autoClear; r.autoClear = false;
    r.setViewport(x, y, rect.width, rect.height);
    r.render(this.pipScene, this.pipOrtho);
    r.setViewport(0, 0, this.canvas.clientWidth, H);
    r.autoClear = ac;
  }

  // 暫時把場景換成水下的樣子，回傳還原函式（只改 uniform 與可見性，不會重新編譯 shader）
  _underwater({ color, hemi, sun }) {
    const sc = this.scene, sky = sc.userData.sky, w = this.water;
    const key = color.getHexString();
    if (this._uwKey !== key) {
      this._uwKey = key; this._uwTex?.dispose();
      const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
      const css = (k, add) => `rgb(${['r', 'g', 'b'].map((q) => Math.round(255 * Math.min(1, Math.pow(color[q], 1 / 2.2) * k + add))).join(',')})`;
      const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, css(1.5, 0.12)); gr.addColorStop(0.35, css(1.05, 0.02)); gr.addColorStop(1, css(0.45, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
      this._uwTex = new THREE.CanvasTexture(c); this._uwTex.colorSpace = THREE.SRGBColorSpace;
    }
    const old = { bg: sc.background, fc: WS.uFogColor.value.clone(), fd: WS.uFogDensity.value, ff: WS.uFogFalloff.value, sky: sky?.visible, hi: hemi.intensity, hc: hemi.color.clone(), hg: hemi.groundColor.clone(), si: sun.intensity, water: w?.meshes.map((m) => m.visible) };
    sc.background = this._uwTex;
    WS.uFogColor.value.copy(color); WS.uFogDensity.value = 1.1; WS.uFogFalloff.value = 0.001;
    if (sky) sky.visible = false;
    w?.meshes.forEach((m) => (m.visible = false));
    sun.intensity = Math.min(sun.intensity, 0.7); hemi.intensity = 1.5; hemi.color.setRGB(0.75, 1, 1); hemi.groundColor.copy(color).multiplyScalar(1.5);
    return () => {
      sc.background = old.bg; WS.uFogColor.value.copy(old.fc); WS.uFogDensity.value = old.fd; WS.uFogFalloff.value = old.ff;
      if (sky) sky.visible = old.sky;
      w?.meshes.forEach((m, i) => (m.visible = old.water[i]));
      sun.intensity = old.si; hemi.intensity = old.hi; hemi.color.copy(old.hc); hemi.groundColor.copy(old.hg);
    };
  }

  // 截圖：回傳 dataURL（在同一影格內 render 再讀取）
  capture(maxW = 1920, type = 'image/jpeg', q = 0.9) {
    this.render();
    const src = this.canvas;
    const scale = Math.min(1, maxW / src.width);
    const c = document.createElement('canvas');
    c.width = Math.round(src.width * scale); c.height = Math.round(src.height * scale);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL(type, q);
  }
}
