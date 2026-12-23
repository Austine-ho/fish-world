// 特效：GPU 粒子場、雨絲、丁達爾光束、水面漣漪、氣泡魚群點、閃電
import * as THREE from 'three';
import { WS, WS_PARS, WS_FUNCS, NOISE_GLSL } from '../shaders/common.glsl.js';
import { Quality } from '../core/Quality.js';

// ---- 粒子場（螢火蟲、雪、蒸汽、星塵、灰塵、孢子） ----
// mode: 0 漂浮, 1 下落(雪), 2 上升(蒸汽/氣泡), 3 螢火蟲閃爍
export function createParticles({ count = 300, area = [60, 20, 60], center = [0, 0, 0], color = 0xffffff, size = 0.15, mode = 0, speed = 1, additive = true, opacity = 1, follow = false, soft = 0.5 }) {
  count = Math.max(8, Math.round(count * Quality.particles));
  const g = new THREE.BufferGeometry();
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i++) seeds[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      ...WS,
      uColor: { value: new THREE.Color(color) },
      uSize: { value: size },
      uArea: { value: new THREE.Vector3(...area) },
      uCenter: { value: new THREE.Vector3(...center) },
      uMode: { value: mode },
      uSpeed: { value: speed },
      uOpacity: { value: opacity },
      uScale: { value: window.innerHeight * 0.5 },
      uSoft: { value: soft },
      uFollow: { value: follow ? 1 : 0 },
    },
    vertexShader: /* glsl */`
      ${WS_PARS}
      attribute vec4 seed;
      uniform vec3 uArea; uniform vec3 uCenter; uniform float uMode; uniform float uSpeed; uniform float uSize; uniform float uScale; uniform float uFollow;
      varying float vAlpha; varying vec3 vW;
      void main(){
        float t = uTime * uSpeed;
        vec3 c = uFollow > 0.5 ? vec3(cameraPosition.x, uCenter.y, cameraPosition.z) : uCenter;
        vec3 p = (seed.xyz - 0.5) * uArea;
        vAlpha = 1.0;
        if (uMode < 0.5) { p += vec3(sin(t * 0.3 + seed.w * 20.0), sin(t * 0.21 + seed.x * 13.0) * 0.5, cos(t * 0.27 + seed.y * 17.0)) * 1.5; }
        else if (uMode < 1.5) { p.y = (fract(seed.y - t * 0.06 * (0.6 + seed.w)) - 0.5) * uArea.y; p.x += sin(t + seed.w * 30.0) * 0.6; p.z += cos(t * 0.8 + seed.x * 30.0) * 0.6; }
        else if (uMode < 2.5) { float ph = fract(seed.y + t * 0.05 * (0.5 + seed.w)); p.y = ph * uArea.y - uArea.y * 0.5; p.x += sin(ph * 6.0 + seed.w * 9.0) * ph * 2.0; vAlpha = sin(ph * 3.14159); }
        else { p += vec3(sin(t * 0.4 + seed.w * 20.0), sin(t * 0.7 + seed.x * 13.0) * 0.4, cos(t * 0.33 + seed.y * 17.0)) * 2.0; vAlpha = pow(max(sin(t * 1.5 + seed.w * 40.0), 0.0), 3.0); }
        if (uFollow > 0.5) { p.xz = mod(p.xz + uArea.xz * 0.5 - c.xz + 1000.0 * uArea.xz, uArea.xz) - uArea.xz * 0.5; }
        vec3 wp = c + p;
        vW = wp;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uScale / max(-mv.z, 0.1) * (0.6 + seed.w * 0.8);
      }`,
    fragmentShader: /* glsl */`
      ${WS_PARS}
      ${NOISE_GLSL}
      ${WS_FUNCS}
      uniform vec3 uColor; uniform float uOpacity; uniform float uSoft;
      varying float vAlpha; varying vec3 vW;
      void main(){
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d);
        float a = smoothstep(0.5, 0.5 * (1.0 - uSoft), r);
        if (a <= 0.0) discard;
        float fa = fogAmount(vW);
        gl_FragColor = vec4(uColor, a * vAlpha * uOpacity * (1.0 - fa));
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 20;
  pts.userData.noReflect = true;
  return pts;
}

// ---- 雨絲 ----
export function createRain(count = Quality.rain) {
  const g = new THREE.BufferGeometry();
  const seeds = new Float32Array(count * 2 * 4);
  const ends = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const s = [Math.random(), Math.random(), Math.random(), Math.random()];
    for (let k = 0; k < 2; k++) { seeds.set(s, (i * 2 + k) * 4); ends[i * 2 + k] = k; }
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 6), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  g.setAttribute('endp', new THREE.BufferAttribute(ends, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...WS, uIntensity: { value: 1 }, uColor: { value: new THREE.Color(0.75, 0.8, 0.9) } },
    vertexShader: /* glsl */`
      ${WS_PARS}
      attribute vec4 seed; attribute float endp; uniform float uIntensity; varying float vA;
      void main(){
        vec3 area = vec3(40.0, 22.0, 40.0);
        float sp = 14.0 + seed.w * 6.0;
        vec3 vel = vec3(1.5 * uWind, -sp, 0.6 * uWind);
        vec3 p = (seed.xyz - 0.5) * area;
        p.y = area.y * 0.5 - mod(seed.y * area.y + uTime * sp, area.y);
        p.xz = mod(p.xz + area.xz * 0.5 - cameraPosition.xz + 1000.0 * area.xz, area.xz) - area.xz * 0.5;
        vec3 wp = vec3(cameraPosition.x, cameraPosition.y, cameraPosition.z) + p;
        wp -= vel * 0.035 * endp;
        vA = (endp > 0.5 ? 0.0 : 0.35) * uIntensity * step(seed.x, uIntensity);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: `uniform vec3 uColor; varying float vA; void main(){ gl_FragColor = vec4(uColor, vA); }`,
  });
  const lines = new THREE.LineSegments(g, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 25;
  lines.userData.noReflect = true;
  return lines;
}

// ---- 光束（丁達爾光、天窗光、探照燈） ----
export function createLightShaft({ radiusTop = 0.5, radiusBottom = 3, height = 20, color = 0xfff0c8, intensity = 0.25, noise = true } = {}) {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 24, 1, true);
  geo.translate(0, -height / 2, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...WS, uColor: { value: new THREE.Color(color) }, uInt: { value: intensity }, uH: { value: height }, uNoise: { value: noise ? 1 : 0 } },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying float vY; varying vec3 vW;
      uniform float uH;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        vY = -position.y / uH;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      ${WS_PARS}
      ${NOISE_GLSL}
      uniform vec3 uColor; uniform float uInt; uniform float uNoise;
      varying vec3 vN; varying vec3 vV; varying float vY; varying vec3 vW;
      void main(){
        // 邊緣柔化要夠寬，否則光柱看起來像一根實心圓筒
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 3.2);
        float along = smoothstep(0.0, 0.12, vY) * (1.0 - smoothstep(0.5, 1.0, vY));
        float n = uNoise > 0.5 ? 0.55 + 0.45 * vnoise(vec2(atan(vN.z, vN.x) * 4.0, vY * 0.8 - uTime * 0.08)) : 1.0;
        n *= uNoise > 0.5 ? 0.6 + 0.6 * vnoise(vec2(atan(vN.z, vN.x) * 11.0, vY * 0.4 + uTime * 0.05)) : 1.0;
        gl_FragColor = vec4(uColor * edge * along * n * uInt, 1.0);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 30;
  m.userData.noReflect = true;
  return m;
}

// ---- 水面漣漪環 ----
export class RippleSystem {
  constructor(scene, max = 24) {
    this.items = [];
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < max; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uT: { value: 1 }, uColor: { value: new THREE.Color(0.8, 0.9, 1) }, uStr: { value: 1 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */`
          uniform float uT; uniform vec3 uColor; uniform float uStr; varying vec2 vUv;
          void main(){
            float d = length(vUv - 0.5) * 2.0;
            float r = uT;
            float ring = smoothstep(0.08, 0.0, abs(d - r)) + smoothstep(0.06, 0.0, abs(d - r * 0.6)) * 0.5;
            float a = ring * (1.0 - uT) * uStr * step(d, 1.0);
            gl_FragColor = vec4(uColor * a, 1.0);
          }`,
      });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false; m.renderOrder = 15; m.userData.noReflect = true;
      scene.add(m);
      this.items.push({ mesh: m, t: 1, life: 1, size: 1 });
    }
  }
  spawn(x, y, z, size = 2, life = 1.4, strength = 0.6) {
    const it = this.items.find((i) => i.t >= 1) || this.items[0];
    it.mesh.position.set(x, y + 0.03, z);
    it.mesh.scale.setScalar(size);
    it.t = 0; it.life = life; it.size = size;
    it.mesh.material.uniforms.uStr.value = strength;
    it.mesh.visible = true;
  }
  update(dt) {
    for (const it of this.items) {
      if (it.t >= 1) continue;
      it.t = Math.min(1, it.t + dt / it.life);
      it.mesh.material.uniforms.uT.value = it.t;
      if (it.t >= 1) it.mesh.visible = false;
    }
  }
}

// ---- 水花（簡易 CPU 粒子） ----
// 水花：圓形水珠（大小、透明度隨生命變化）＋霧狀水氣＋水面白色泡沫環
export class SplashSystem {
  constructor(scene, max = 520) {
    this.max = max;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.life0 = new Float32Array(max).fill(1);
    this.size = new Float32Array(max);
    this.kind = new Float32Array(max); // 0 水珠, 1 水霧
    this.aLife = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('aLife', new THREE.BufferAttribute(this.aLife, 1));
    g.setAttribute('aKind', new THREE.BufferAttribute(this.kind, 1));
    this.geo = g;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 600 } },
      vertexShader: `attribute float aSize; attribute float aLife; attribute float aKind; varying float vLife; varying float vKind;
        uniform float uScale;
        void main(){ vLife = aLife; vKind = aKind; vec4 mv = modelViewMatrix * vec4(position,1.);
          float grow = aKind > .5 ? (1.6 - aLife) : 1.;
          gl_PointSize = aSize * grow * uScale / max(.5, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vLife; varying float vKind;
        void main(){ vec2 c = gl_PointCoord - .5; float d = length(c);
          if (d > .5) discard;
          float a;
          vec3 col;
          if (vKind > .5) { a = smoothstep(.5, .0, d) * .28 * vLife; col = vec3(.92,.96,1.); }
          else { float rim = smoothstep(.5,.32,d); float hl = smoothstep(.22,.0,length(c - vec2(-.14,-.14)));
            a = rim * (.55 + .35 * vLife); col = mix(vec3(.78,.88,.95), vec3(1.), .45 + hl * .55); }
          gl_FragColor = vec4(col, a); }`,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 22;
    this.points.userData.noReflect = true;
    scene.add(this.points);
    this.i = 0;
    for (let k = 0; k < max; k++) this.pos[k * 3 + 1] = -9999;
    // 泡沫環
    this.rings = [];
    const rc = document.createElement('canvas'); rc.width = rc.height = 128;
    const q = rc.getContext('2d');
    const gr = q.createRadialGradient(64, 64, 20, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    q.fillStyle = gr; q.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 140; i++) { const ang = Math.random() * Math.PI * 2, r = 30 + Math.random() * 26; q.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`; q.beginPath(); q.arc(64 + Math.cos(ang) * r, 64 + Math.sin(ang) * r, 1 + Math.random() * 2.5, 0, Math.PI * 2); q.fill(); }
    this.ringTex = new THREE.CanvasTexture(rc);
    this.ringGeo = new THREE.PlaneGeometry(1, 1); this.ringGeo.rotateX(-Math.PI / 2);
    this.scene = scene;
  }
  burst(x, y, z, n = 24, power = 3) {
    for (let k = 0; k < n; k++) {
      const i = this.i++ % this.max;
      const mist = k % 4 === 3;
      const a = Math.random() * Math.PI * 2, s = Math.random() * power * (mist ? 0.35 : 0.55);
      this.pos[i * 3] = x + Math.cos(a) * 0.1; this.pos[i * 3 + 1] = y + 0.02; this.pos[i * 3 + 2] = z + Math.sin(a) * 0.1;
      this.vel[i * 3] = Math.cos(a) * s; this.vel[i * 3 + 1] = power * (mist ? 0.25 + Math.random() * 0.3 : 0.5 + Math.random() * 0.9); this.vel[i * 3 + 2] = Math.sin(a) * s;
      this.life0[i] = this.life[i] = mist ? 0.9 + Math.random() * 0.6 : 0.5 + Math.random() * 0.6;
      this.kind[i] = mist ? 1 : 0;
      this.size[i] = mist ? 0.25 + power * 0.08 : 0.025 + Math.random() * 0.045;
    }
    if (n >= 10 && this.rings.length < 12) {
      const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ map: this.ringTex, transparent: true, depthWrite: false, opacity: 0.9 }));
      m.position.set(x, y + 0.03, z); m.renderOrder = 21; m.userData.noReflect = true;
      this.scene.add(m);
      this.rings.push({ m, t: 0, r: 0.4 + power * 0.35 });
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const mist = this.kind[i] > 0.5;
      this.vel[i * 3 + 1] -= (mist ? 1.5 : 9.8) * dt;
      if (mist) { this.vel[i * 3] *= 1 - dt * 2; this.vel[i * 3 + 2] *= 1 - dt * 2; }
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.aLife[i] = Math.max(0, this.life[i] / this.life0[i]);
      if (this.life[i] <= 0) this.pos[i * 3 + 1] = -9999;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aLife.needsUpdate = true;
    this.geo.attributes.aKind.needsUpdate = true;
    for (let k = this.rings.length - 1; k >= 0; k--) {
      const r = this.rings[k];
      r.t += dt;
      const s = r.r * (0.6 + r.t * 1.6);
      r.m.scale.set(s, 1, s);
      r.m.material.opacity = Math.max(0, 0.9 - r.t / 1.6);
      if (r.t > 1.6) { this.scene.remove(r.m); r.m.material.dispose(); this.rings.splice(k, 1); }
    }
  }
}

// ---- 氣泡圈（魚群活躍點） ----
export function createHotspotMesh() {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: WS.uTime, uActive: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform float uActive; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 p = (vUv - 0.5) * 2.0; float d = length(p);
        float a = 0.0;
        for (int i = 0; i < 3; i++) { float r = fract(uTime * 0.35 + float(i) / 3.0); a += smoothstep(0.05, 0.0, abs(d - r)) * (1.0 - r) * 0.5; }
        vec2 g = floor(p * 7.0); vec2 f = fract(p * 7.0) - 0.5;
        float bub = step(0.72, h(g + floor(uTime * 2.0))) * smoothstep(0.3, 0.12, length(f)) * smoothstep(1.0, 0.3, d);
        a += bub * 0.9;
        gl_FragColor = vec4(vec3(0.85, 0.95, 1.0) * a * uActive * step(d, 1.0), 1.0);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.scale.setScalar(4.5);
  m.renderOrder = 16;
  m.userData.noReflect = true;
  group.add(m);
  group.userData.mat = mat;
  return group;
}
