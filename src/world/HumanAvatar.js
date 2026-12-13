// 真實比例人物（Quaternius Universal Base Characters，CC0）＋動作（Universal Animation Library，CC0）
// 衣服用骨骼權重分區上色（上衣／袖子／褲子／鞋），並稍微外擴做出布料厚度；帽子、眼鏡掛在頭骨上；釣竿跟著右手。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { stdMat, physMat, patchMaterial } from '../shaders/common.glsl.js';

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
        float clothN(vec3 p){ return fract(sin(dot(floor(p * 900.0), vec3(12.9, 78.2, 37.7))) * 43758.5); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sleeve = vCloth.y * uSleeve.x + vCloth.z * uSleeve.y;
        float shirtM = smoothstep(0.35, 0.6, vCloth.x + sleeve);
        float pantsM = smoothstep(0.35, 0.6, vCloth.w);
        float shoeM = smoothstep(0.3, 0.55, vShoe);
        float weave = 0.92 + 0.08 * clothN(vBind) + 0.05 * sin(vBind.y * 900.0) * sin(vBind.x * 900.0);
        vec3 top = mix(uShirt, uVest, uVestOn * smoothstep(0.4, 0.7, vCloth.x));
        diffuseColor.rgb = mix(diffuseColor.rgb, uPants * weave, pantsM);
        diffuseColor.rgb = mix(diffuseColor.rgb, top * weave, shirtM);
        diffuseColor.rgb = mix(diffuseColor.rgb, uShoe, shoeM);
        float clothAll = max(max(shirtM, pantsM), shoeM);`)
      .replace('#include <normal_fragment_maps>', `vec3 nGeo = normal;\n#include <normal_fragment_maps>
        normal = normalize(mix(normal, nGeo, clothAll * 0.85));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.92, clothAll);`);
  };
  m.customProgramCacheKey = () => 'humanbody';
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
