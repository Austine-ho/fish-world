// 浮標模型：每種浮標有自己的外型，共用一支「標示天線」。
// 原點 = 靜止時的水面。天線高 H；下沉量 sink 0..1 → group.y = -sink*H。
// 黃色標示線在天線一半高度：沉到黃線（sink≈0.5）代表魚真正吃餌，沉越深越容易刺中。
import * as THREE from 'three';

export const BOB_H = 0.34;
export const MARK_SINK = 0.5;

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, ...o });
const glow = (color, k = 1.2, o = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4, ...o });

function antenna(g, { tip = 0xff3a1a, tipGlow = 0.8, x = 0, base = 0.05 } = {}) {
  const seg = (y0, y1, mat, r = 0.0075) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 8), mat); m.position.set(x, (y0 + y1) / 2, 0); g.add(m); return m; };
  const mark = BOB_H * MARK_SINK;
  seg(base, mark - 0.018, std(0x1a2a1a));
  seg(mark - 0.018, mark + 0.018, glow(0xffe23a, 0.9), 0.0105);          // 黃色標示線
  seg(mark + 0.018, BOB_H - 0.06, std(0xf4f4f0));
  seg(BOB_H - 0.06, BOB_H, glow(tip, tipGlow), 0.0085);                  // 螢光頂端
}

const lathe = (pts, mat, seg = 20) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);

const BUILDERS = {
  bob_std(g) {
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(0xe8261a)));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std(0xffffff)));
    antenna(g, { base: 0.06 });
  },
  bob_duck(g) {
    const y = std(0xffd21f, { roughness: 0.45 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12), y); body.scale.set(1.25, 0.8, 0.95); body.position.y = 0.01; g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 10), y); tail.rotation.z = Math.PI / 2 + 0.6; tail.position.set(-0.09, 0.045, 0); g.add(tail);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.047, 16, 12), y); head.position.set(0.055, 0.095, 0); g.add(head);
    const beak = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), std(0xff7a14)); beak.scale.set(1.6, 0.55, 1.1); beak.position.set(0.1, 0.085, 0); g.add(beak);
    for (const z of [-0.028, 0.028]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), std(0x111111, { roughness: 0.1 })); e.position.set(0.085, 0.108, z); g.add(e); }
    antenna(g, { x: -0.04, base: 0.05 });
  },
  bob_glow(g) {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.12, 6, 14), glow(0x7aff7a, 1.6, { transparent: true, opacity: 0.92 }));
    m.position.y = -0.01; g.add(m);
    antenna(g, { tip: 0x7aff7a, tipGlow: 3, base: 0.07 });
  },
  bob_feather(g) {
    const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([Math.sin(t * Math.PI) ** 0.8 * 0.026 + 0.002, -0.12 + t * 0.2]); }
    g.add(lathe(pts, std(0x1a8a7a, { roughness: 0.3, metalness: 0.2 })));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 18), std(0xd8a838, { metalness: 0.7, roughness: 0.25 })); band.rotation.x = Math.PI / 2; band.position.y = -0.01; g.add(band);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), glow(0x2a4ad8, 0.3)); eye.scale.set(1, 1.6, 0.4); eye.position.set(0, -0.04, 0.024); g.add(eye);
    antenna(g, { base: 0.08, tip: 0xff2a6a });
  },
  bob_sonar(g) {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.06, 6, 16), std(0xf2f4f8, { metalness: 0.3, roughness: 0.25 })); body.position.y = -0.005; g.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.007, 8, 24), glow(0x3ac8ff, 2.4)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; g.add(ring);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0x1a3a6a, { metalness: 0.4 })); cap.position.y = 0.025; g.add(cap);
    antenna(g, { tip: 0x3ac8ff, tipGlow: 2.5, base: 0.07 });
  },
  bob_lantern(g) {
    const pts = [[0.012, -0.06], [0.045, -0.045], [0.062, 0.0], [0.058, 0.05], [0.04, 0.085], [0.014, 0.095]];
    g.add(lathe(pts, glow(0xff9a3a, 1.8, { side: THREE.DoubleSide, roughness: 0.7 }), 12));
    for (const yy of [-0.05, 0.088]) { const r = new THREE.Mesh(new THREE.TorusGeometry(yy < 0 ? 0.03 : 0.025, 0.004, 6, 16), std(0x6a2a10)); r.rotation.x = Math.PI / 2; r.position.y = yy; g.add(r); }
    antenna(g, { tip: 0xffb04a, tipGlow: 2, base: 0.095 });
  },
  bob_aurora(g) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), glow(0xb07aff, 1.5, { metalness: 0.5, roughness: 0.1, transparent: true, opacity: 0.9 }));
    c.scale.y = 1.4; c.name = 'spin'; g.add(c);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.004, 6, 30), glow(0x5affc8, 2.5)); halo.rotation.x = Math.PI / 2; halo.name = 'spin'; g.add(halo);
    antenna(g, { tip: 0x5affc8, tipGlow: 3, base: 0.09 });
  },
  bob_bamboo(g) {
    const m = std(0xc8a860, { roughness: 0.6 });
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 12), m); c.position.y = -0.08 + i * 0.053; g.add(c); const n = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.004, 6, 14), std(0x8a6a30)); n.rotation.x = Math.PI / 2; n.position.y = -0.054 + i * 0.053; g.add(n); }
    antenna(g, { base: 0.08 });
  },
  bob_koi(g) {
    const white = std(0xfaf6ef, { roughness: 0.3 }), red = std(0xff4a2a, { roughness: 0.3 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 18, 12), white); body.scale.set(1.5, 0.75, 0.8); g.add(body);
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), red); spot.scale.set(1.2, 0.55, 0.82); spot.position.set(0.02, 0.02, 0); g.add(spot);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.06, 3), red); tail.rotation.z = Math.PI / 2; tail.scale.z = 0.25; tail.position.set(-0.1, 0.01, 0); g.add(tail);
    for (const z of [-0.03, 0.03]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), std(0x111111)); e.position.set(0.075, 0.02, z); g.add(e); }
    antenna(g, { base: 0.04, tip: 0xff4a2a });
  },
  bob_star(g) {
    const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.035 : 0.08, a = Math.PI / 2 + i * Math.PI / 5; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }); geo.center();
    const st = new THREE.Mesh(geo, glow(0xffe05a, 1.6, { metalness: 0.3 })); st.name = 'spin'; st.position.y = 0.01; g.add(st);
    antenna(g, { base: 0.09, tip: 0xffe05a, tipGlow: 3 });
  },
};

// 未列出的浮標（例如之後新增的）用標準外型＋自己的顏色
export function buildBobber(bob) {
  const g = new THREE.Group();
  const inner = new THREE.Group(); g.add(inner);
  (BUILDERS[bob?.id] || ((x) => { BUILDERS.bob_std(x); x.children[0].material.color.set(bob?.color ?? 0xe8261a); }))(inner);
  inner.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  g.userData.inner = inner;
  g.userData.spin = []; inner.traverse((o) => { if (o.name === 'spin') g.userData.spin.push(o); });
  return g;
}
