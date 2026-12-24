// 真實比例人物（Quaternius Universal Base Characters，CC0）＋動作（Universal Animation Library，CC0）
// 衣服用骨骼權重分區上色（上衣／袖子／褲子／鞋），並稍微外擴做出布料厚度；帽子、眼鏡掛在頭骨上；釣竿跟著右手。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { stdMat, physMat, patchMaterial } from '../shaders/common.glsl.js';
import { texSet } from '../shaders/surface.glsl.js';

const BASE = `${import.meta.env.BASE_URL}models/`;
const A = { ready: false, body: {}, hair: {}, clips: {} };
const HAIR_FILES = ['simpleparted', 'long', 'buns', 'buzzed', 'buzzedfemale', 'beard'];

export function avatarAssetsReady() { return A.ready; }

export async function loadAvatarAssets() {
  if (A.ready) return true;
  const loader = new GLTFLoader();
  const load = (f) => loader.loadAsync(BASE + f);
  try {
    const [m, f, anims, ...hairs] = await Promise.all([load('avatar_m.glb'), load('avatar_f.glb'), load('anims-lite.glb'), ...HAIR_FILES.map((h) => load(`hair_${h}.glb`))]);
    A.body.m = m.scene; A.body.f = f.scene;
    HAIR_FILES.forEach((h, i) => (A.hair[h] = hairs[i].scene));
    for (const c of anims.animations) A.clips[c.name] = c;
    A.ready = true;
  } catch (e) {
    console.warn('人物模型載入失敗，改用程序化人物', e);
  }
  return A.ready;
}

// 依骨骼名稱分區
const REGION = (name) => {
  if (/^spine|^clavicle/.test(name)) return 'torso';
  if (/^upperarm/.test(name)) return 'upper';
  if (/^lowerarm/.test(name)) return 'lower';
  if (/^pelvis|^thigh|^calf/.test(name)) return 'legs';
  if (/^foot|^ball/.test(name)) return 'shoe';
  return 'skin';
};

function addClothAttribute(mesh) {
  const geo = mesh.geometry;
  if (geo.attributes.aCloth) return;
  const bones = mesh.skeleton.bones;
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const n = si.count, cloth = new Float32Array(n * 4), shoe = new Float32Array(n);
  const reg = bones.map((b) => REGION(b.name));
  for (let i = 0; i < n; i++) {
    let t = 0, u = 0, l = 0, g = 0, s = 0;
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k); if (!w) continue;
      const r = reg[si.getComponent(i, k)];
      if (r === 'torso') t += w; else if (r === 'upper') u += w; else if (r === 'lower') l += w; else if (r === 'legs') g += w; else if (r === 'shoe') s += w;
    }
    cloth.set([t, u, l, g], i * 4); shoe[i] = s;
  }
  geo.setAttribute('aCloth', new THREE.BufferAttribute(cloth, 4));
  geo.setAttribute('aShoe', new THREE.BufferAttribute(shoe, 1));
}

// 身體材質：膚色＋衣服分區
function bodyMaterial(src, o) {
  const m = src.clone();
  const skinHex = new THREE.Color(o.skinColor);
  const ref = new THREE.Color('#b9826a');
  m.color.setRGB(skinHex.r / ref.r, skinHex.g / ref.g, skinHex.b / ref.b);
  const u = {
    uShirt: { value: new THREE.Color(o.shirt) }, uVest: { value: new THREE.Color(o.vest || o.shirt) }, uVestOn: { value: o.vest ? 1 : 0 },
    uPants: { value: new THREE.Color(o.pants) }, uShoe: { value: new THREE.Color(o.shoe) },
    uSleeve: { value: new THREE.Vector2(o.sleeveU, o.sleeveL) },
  };
  const lin = texSet('linen'); u.tCloth = lin.d; u.uClothAvg = lin.avg;
  m.userData.cloth = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aCloth; attribute float aShoe; uniform vec2 uSleeve;\nvarying vec4 vCloth; varying float vShoe; varying vec3 vBind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vCloth = aCloth; vShoe = aShoe; vBind = position;
        { float cm = clamp(aCloth.x + aCloth.y * step(0.5, uSleeve.x) + aCloth.z * step(0.5, uSleeve.y), 0.0, 1.0);
          float pm = clamp(aCloth.w, 0.0, 1.0);
          transformed += objectNormal * (max(cm, pm) * 0.012 + aShoe * 0.018); }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uShirt, uVest, uPants, uShoe; uniform float uVestOn; uniform vec2 uSleeve;
        varying vec4 vCloth; varying float vShoe; varying vec3 vBind;
        uniform sampler2D tCloth; uniform vec3 uClothAvg;
        float cH(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
        float cN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(cH(i), cH(i + vec3(1,0,0)), f.x), mix(cH(i + vec3(0,1,0)), cH(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(cH(i + vec3(0,0,1)), cH(i + vec3(1,0,1)), f.x), mix(cH(i + vec3(0,1,1)), cH(i + vec3(1,1,1)), f.x), f.y), f.z); }
        // 衣褶：沿著身體斜拉的細長皺摺
        float cFold(vec3 p){ float w = cN(p * 5.0) * 2.2; float a = abs(sin(p.y * 34.0 + p.x * 16.0 + w * 4.0)); return (1.0 - a) * (1.0 - a) * smoothstep(0.35, 0.8, cN(p * 6.5 + 3.1)) + cN(p * vec3(14.0, 8.0, 14.0)) * 0.5; }
        float clothN(vec3 p){ return fract(sin(dot(floor(p * 900.0), vec3(12.9, 78.2, 37.7))) * 43758.5); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sleeve = vCloth.y * uSleeve.x + vCloth.z * uSleeve.y;
        float shirtM = smoothstep(0.35, 0.6, vCloth.x + sleeve);
        float pantsM = smoothstep(0.35, 0.6, vCloth.w);
        float shoeM = smoothstep(0.3, 0.55, vShoe);
        vec3 bdx = dFdx(vBind), bdy = dFdy(vBind); vec3 bn = abs(cross(bdx, bdy));
        vec2 cuv = (bn.x > bn.z ? vBind.zy : vBind.xy) * 5.0;
        vec3 ctex = texture2D(tCloth, cuv).rgb / max(uClothAvg, vec3(0.05));
        float cf = cFold(vBind);
        vec3 weave = clamp(mix(vec3(1.0), ctex, 0.8), 0.45, 1.6) * (0.8 + cf * 0.3) * (0.96 + 0.08 * clothN(vBind));
        float front = step(0.0, vBind.z) * step(0.3, vCloth.x);
        vec3 top = mix(uShirt, uVest, uVestOn * smoothstep(0.4, 0.7, vCloth.x));
        diffuseColor.rgb = mix(diffuseColor.rgb, uPants * weave, pantsM);
        diffuseColor.rgb = mix(diffuseColor.rgb, top * weave, shirtM);
        // 門襟與鈕扣、皮帶、鞋底
        float plk = front * smoothstep(0.0022, 0.0010, abs(abs(vBind.x) - 0.016)) * shirtM;
        diffuseColor.rgb *= 1.0 - plk * 0.4;
        float btn = front * shirtM * smoothstep(0.0062, 0.0050, length(vec2(vBind.x, (fract(vBind.y / 0.085) - 0.5) * 0.085)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.70, 0.60), btn);
        float belt = smoothstep(0.24, 0.29, vCloth.x) * smoothstep(0.47, 0.42, vCloth.x) * step(0.45, vCloth.w);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.026, 0.015) * (0.7 + 0.6 * ctex.g), belt);
        vec3 shoeC = mix(uShoe * (0.75 + 0.4 * ctex.r), vec3(0.42, 0.38, 0.32), smoothstep(0.024, 0.018, vBind.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, shoeC, shoeM);
        float clothAll = max(max(shirtM, pantsM), shoeM);`)
      .replace('#include <normal_fragment_maps>', `vec3 nGeo = normal;\n#include <normal_fragment_maps>
        if (clothAll > 0.01) {
          float ch = (cf * 0.010 + texture2D(tCloth, cuv).g * 0.0016 + btn * 0.002) * (1.0 - shoeM * 0.7);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, nGeo), r2 = cross(nGeo, sx);
          float dt = dot(sx, r1) * faceDirection; vec3 gr = sign(dt) * (dFdx(ch) * r1 + dFdy(ch) * r2);
          vec3 nc = normalize(abs(dt) * nGeo - gr);
          normal = normalize(mix(normal, nc, clothAll));
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, mix(0.9, 0.55, max(shoeM, belt)), clothAll);`);
  };
  m.customProgramCacheKey = () => 'humanbody2';
  return m;
}

const HAIR_FOR = (o, female) => { const m = { short: 'simpleparted', long: 'long', ponytail: 'long', bun: 'buns', buzz: female ? 'buzzedfemale' : 'buzzed', none: null }; return o.hair in m ? m[o.hair] : 'simpleparted'; };

// 把來源人物的皮膚網格重新綁定到目標骨架（髮型、鬍子用）
function bindToSkeleton(srcScene, targetBones, material) {
  const out = [];
  const byName = Object.fromEntries(targetBones.map((b) => [b.name, b]));
  srcScene.updateMatrixWorld(true);
  srcScene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const bones = o.skeleton.bones.map((b) => byName[b.name] || targetBones[0]);
    const mesh = new THREE.SkinnedMesh(o.geometry, material || o.material);
    mesh.bind(new THREE.Skeleton(bones, o.skeleton.boneInverses), o.bindMatrix);
    mesh.castShadow = true; mesh.frustumCulled = false;
    out.push(mesh);
  });
  return out;
}

// 在世界空間繞軸旋轉骨頭（不依賴骨頭本身的座標軸方向）
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qw = new THREE.Quaternion();
function rotateBoneWorld(bone, axisWorld, angle) {
  bone.parent.getWorldQuaternion(_qp);
  bone.getWorldQuaternion(_qw);
  _q.setFromAxisAngle(axisWorld, angle).multiply(_qw);
  bone.quaternion.copy(_qp.invert().multiply(_q));
  bone.updateMatrixWorld(true);
}

export function buildHumanAvatar(o, opts) {
  const female = o.body === 'f';
  const src = female ? A.body.f : A.body.m;
  const model = SkeletonUtils.clone(src);
  const root = new THREE.Group();
  const buildK = [0.93, 1, 1.07][o.build] ?? 1;
  model.scale.set(buildK * (female ? 0.94 : 0.95), female ? 0.95 : 0.98, buildK * (female ? 0.94 : 0.95));
  root.add(model);

  let body = null, skeleton = null;
  model.traverse((c) => {
    if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; }
    if (c.isSkinnedMesh && /Superhero|SuperHero/.test(c.name)) body = c;
    if (c.isSkinnedMesh && !skeleton) skeleton = c.skeleton;
  });
  if (body) { skeleton = body.skeleton; addClothAttribute(body); body.material = bodyMaterial(body.material, opts); }
  // 眉毛、眼睛：眉色跟髮色
  model.traverse((c) => {
    if (c.isSkinnedMesh && c !== body && /Eyebrow/i.test(c.name)) { c.material = c.material.clone(); c.material.color = new THREE.Color(opts.hairColor).multiplyScalar(1.6); }
  });
  const bones = skeleton.bones;
  const bone = (n) => bones.find((b) => b.name === n);

  // 頭髮與鬍子
  const hairM = new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.hairColor).multiplyScalar(1.8), roughness: 0.65, side: THREE.DoubleSide });
  const hk = HAIR_FOR(o, female);
  const extras = [];
  if (hk && A.hair[hk]) {
    const m = A.hair[hk].clone(true); m.traverse((c) => { if (c.isMesh) { const mat = c.material.clone(); mat.color = hairM.color; mat.side = THREE.DoubleSide; c.material = mat; } });
    extras.push(...bindToSkeleton(m, bones));
  }
  if ((o.face === 1 || o.face === 3) && A.hair.beard) extras.push(...bindToSkeleton(A.hair.beard.clone(true), bones, hairM));
  extras.forEach((e) => model.add(e));

  // 動作
  const mixer = new THREE.AnimationMixer(model);
  const act = {};
  for (const [k, n] of [['idle', 'Idle_Loop'], ['walk', 'Walk_Loop'], ['run', 'Jog_Fwd_Loop'], ['sit', 'Sitting_Idle_Loop']]) {
    if (!A.clips[n]) continue;
    const a = mixer.clipAction(A.clips[n]); a.play(); a.setEffectiveWeight(k === 'idle' ? 1 : 0); act[k] = a;
  }
  mixer.update(0);
  model.updateMatrixWorld(true);

  // 頭部配件掛載點：以頭骨所在位置建立（世界空間），之後用 attach 保留位置
  const head = bone('Head');
  const headAnchor = new THREE.Group();
  const hp = new THREE.Vector3(); head.getWorldPosition(hp);
  const ref = new THREE.Vector3(); root.getWorldPosition(ref);
  headAnchor.position.copy(hp).sub(ref).add(new THREE.Vector3(0, 0.1, 0.02));
  root.add(headAnchor);
  head.attach(headAnchor);

  return { root, model, mixer, act, bone, headAnchor, female, body };
}

export { rotateBoneWorld, stdMat, physMat, patchMaterial };
