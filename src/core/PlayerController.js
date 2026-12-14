// 第一／第三人稱小範圍步行：地形與平台高度貼合、水深阻擋、碰撞、載具甲板、Body-Cam 呼吸晃動
import * as THREE from 'three';
const _rc = new THREE.Raycaster();
import { Input } from './Input.js';
import { buildAvatar, buildRod } from '../world/AvatarBuilder.js';

const EYE = 1.62;
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

export class PlayerController {
  constructor(world, camera) {
    this.world = world;
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.yaw = 0; this.pitch = -0.08;
    this.view = 'fp';
    this.frame = null;         // 載具群組（null = 世界座標）
    this.frozen = false;       // 釣魚時鎖定移動
    this.lookLocked = false;
    this.walkPhase = 0;
    this.speedNow = 0;
    this.time = 0;
    this.shake = 0;
  }

  spawn(map, avatarOpt, rodTier) {
    const w = this.world;
    this.frame = w.vehicle ? w.vehicle.group : null;
    const s = map.spawn;
    this.pos.set(s.x, 0, s.z);
    this.yaw = s.yaw || 0; this.pitch = -0.1;
    const g = this._groundAt(s.x, s.z);
    this.pos.y = g ?? 0.5;
    this.spawnPos = this.pos.clone();
    this.bounds = map.bounds || null;
    this.minX = map.minX ?? -Infinity; this.maxX = map.maxX ?? Infinity;
    // 角色與釣竿
    this.avatar = buildAvatar(avatarOpt);
    (this.frame || w.scene).add(this.avatar.group);
    this._occ = null;
    this.fpRod = buildRod(rodTier);
    this.tpRod = buildRod(rodTier);
    this.avatar.attachRod(this.tpRod);
    this.camera.add(this.fpRod);
    this.fpRod.position.set(0.4, -0.5, -0.55);
    this.fpRod.rotation.set(-0.95, 0.22, -0.16);
    this.fpRod.scale.setScalar(0.85);
    this.setView(this.view);
  }

  dispose() {
    if (this.fpRod) {
      this.camera.remove(this.fpRod);
      // 第一人稱釣竿的幾何與材質要釋放，不然每換一張地圖就漏一份
      this.fpRod.traverse((o) => { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => { if (!m.userData?.keep) m.dispose(); }); });
    }
    this.fpRod = null;
  }

  setView(v) {
    this.view = v;
    if (!this.avatar) return;
    this.avatar.group.visible = v === 'tp';
    this.fpRod.visible = v === 'fp';
  }
  get rod() { return this.view === 'fp' ? this.fpRod : this.tpRod; }
  rodTipWorld(out = new THREE.Vector3()) { this.camera.updateMatrixWorld(); this.avatar.group.updateMatrixWorld(true); return this.rod.userData.tip.getWorldPosition(out); }

  _groundAt(x, z) {
    const w = this.world;
    if (this.frame) { const p = w.platformAt(x, z, this.frame); return p ? p.y : null; }
    return w.groundAt(x, z);
  }

  _blocked(x, z, curY) {
    if (x < this.minX || x > this.maxX) return null;
    if (this.bounds && Math.hypot(x - this.spawnPos.x, z - this.spawnPos.z) > this.bounds && !(this.world.platformAt && this.world.platformAt(x, z, this.frame || null))) return null;
    const g = this._groundAt(x, z);
    if (g === null) return null;
    if (g - curY > 0.55 || curY - g > 1.4) return null;
    return g;
  }

  // 玩家世界座標
  worldPos(out = new THREE.Vector3()) {
    out.copy(this.pos);
    if (this.frame) { this.frame.updateMatrixWorld(); out.applyMatrix4(this.frame.matrixWorld); }
    return out;
  }
  forward(out = new THREE.Vector3()) {
    out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    if (this.frame) out.applyQuaternion(_q.setFromAxisAngle(_v.set(0, 1, 0), this.frame.rotation.y));
    return out;
  }

  update(dt) {
    this.time += dt;
    const look = Input.consumeLook();
    if (!this.lookLocked) {
      this.yaw -= look.x;
      this.pitch = THREE.MathUtils.clamp(this.pitch - look.y, -1.25, 1.1);
    }
    let moving = 0;
    if (!this.frozen) {
      const m = Input.readMove();
      const len = Math.hypot(m.x, m.y);
      if (len > 0.08) {
        const sp = (m.run ? 4.4 : 2.3) * Math.min(1, len);
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
        const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
        const dx = (fx * m.y + rx * m.x) / Math.max(1, len) * sp * dt;
        const dz = (fz * m.y + rz * m.x) / Math.max(1, len) * sp * dt;
        let nx = this.pos.x + dx, nz = this.pos.z + dz;
        let g = this._blocked(nx, nz, this.pos.y);
        if (g === null) { g = this._blocked(nx, this.pos.z, this.pos.y); if (g !== null) nz = this.pos.z; }
        if (g === null) { g = this._blocked(this.pos.x, nz, this.pos.y); if (g !== null) nx = this.pos.x; }
        if (g !== null) {
          // 圓形碰撞體
          for (const c of this.world.colliders) {
            if ((c.parent || null) !== this.frame || c.r <= 0) continue;   // r=0：門打開了，不擋
            const ddx = nx - c.x, ddz = nz - c.z, d = Math.hypot(ddx, ddz);
            if (d < c.r + 0.3 && d > 0.0001) { nx = c.x + (ddx / d) * (c.r + 0.3); nz = c.z + (ddz / d) * (c.r + 0.3); }
          }
          const g2 = this._blocked(nx, nz, this.pos.y);
          if (g2 !== null) {
            moving = Math.hypot(nx - this.pos.x, nz - this.pos.z) / dt;
            this.pos.x = nx; this.pos.z = nz; this.pos.y += (g2 - this.pos.y) * Math.min(1, dt * 14);
          }
        }
      }
    }
    this.speedNow += (moving - this.speedNow) * Math.min(1, dt * 8);
    this.walkPhase += this.speedNow * dt * 2.2;
    this._updateCamera(dt);
    if (this.avatar) {
      this.avatar.walk = Math.min(1, this.speedNow / 2.3);
      this.avatar.group.position.copy(this.pos);
      this.avatar.group.rotation.y = this.yaw + Math.PI;
      this.avatar.update(dt, this.time);
    }
  }

  _updateCamera(dt) {
    const cam = this.camera;
    const bob = Math.sin(this.walkPhase * 2) * 0.035 * Math.min(1, this.speedNow / 2);
    const breathe = Math.sin(this.time * 1.4) * 0.006;
    const sway = Math.sin(this.walkPhase) * 0.012 * Math.min(1, this.speedNow / 2);
    const shake = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    this.shake = Math.max(0, this.shake - dt * 0.4);
    _e.set(this.pitch + breathe * 0.6 + shake * 0.5, this.yaw + shake * 0.5, sway + Math.sin(this.time * 0.7) * 0.004);
    const qLocal = _q.setFromEuler(_e);
    if (this.view === 'fp') {
      const eye = _v.set(this.pos.x, this.pos.y + EYE + bob + breathe, this.pos.z);
      if (this.frame) { this.frame.updateMatrixWorld(); eye.applyMatrix4(this.frame.matrixWorld); cam.quaternion.copy(this.frame.quaternion).multiply(qLocal); }
      else cam.quaternion.copy(qLocal);
      cam.position.copy(eye);
    } else {
      const dist = 3.4;
      const back = new THREE.Vector3(0, 0, 1).applyQuaternion(qLocal).multiplyScalar(dist);
      const pivot = new THREE.Vector3(this.pos.x, this.pos.y + 1.75, this.pos.z);
      const camPos = pivot.clone().add(back).add(new THREE.Vector3(Math.cos(this.yaw) * 0.6, 0, -Math.sin(this.yaw) * 0.6));
      if (this.frame) {
        this.frame.updateMatrixWorld();
        camPos.applyMatrix4(this.frame.matrixWorld);
        pivot.applyMatrix4(this.frame.matrixWorld);
        cam.quaternion.copy(this.frame.quaternion).multiply(qLocal);
      } else {
        const th = this.world.terrainHeight(camPos.x, camPos.z);
        camPos.y = Math.max(camPos.y, th + 0.4, this.world.waterLevel + 0.3);
        cam.quaternion.copy(qLocal);
      }
      // 鏡頭遮擋：從角色頭部打射線到鏡頭位置，撞到物件就拉近
      if (!this._occ || this._occT++ > 120) this._collectOccluders();
      const dir = camPos.clone().sub(pivot); const len = dir.length(); dir.divideScalar(len);
      _rc.set(pivot, dir); _rc.far = len; _rc.near = 0.2;
      const hit = _rc.intersectObjects(this._occ, false)[0];
      if (hit) camPos.copy(pivot).addScaledVector(dir, Math.max(0.6, hit.distance - 0.25));
      cam.position.copy(camPos);
    }
    cam.updateMatrixWorld();
  }

  _collectOccluders() {
    this._occT = 0;
    const list = [];
    const av = this.avatar?.group;
    this.world.scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.castShadow || !o.visible) return;
      for (let p = o; p; p = p.parent) if (p === av || p === this.camera) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius > 80) return;
      list.push(o);
    });
    this._occ = list;
  }
}
