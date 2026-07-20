/**
 * حامل الكاميرا.
 * 🅲 **الوكيل ٣ يملك هذا الملف.**
 *
 * الحالة الآن: نقل حرفي لما كان داخل `Scribe.driveCamera` — يكفي ليعمل، ولا يكفي ليُقنع.
 * المطلوب: نعومة محترمة، ومنع دخول الكاميرا في الحجر عبر `Collider.cameraDistance`،
 * ومجال رؤية يتّسع قليلًا عند الركض، واهتزاز خفيف عند الاصطدام.
 */

import * as THREE from 'three';
import type { CameraRig, CameraSubject, Collider } from './seams';

export class OrbitRig implements CameraRig {
  private collider: Collider | null = null;
  private readonly floorAt: (x: number, z: number) => number;

  constructor(floorAt: (x: number, z: number) => number) {
    this.floorAt = floorAt;
  }

  setCollider(collider: Collider | null): void {
    this.collider = collider;
  }

  drive(camera: THREE.PerspectiveCamera, s: CameraSubject, dt: number): void {
    const eye = s.eye();
    const dir = new THREE.Vector3(
      -Math.sin(s.yaw) * Math.cos(s.pitch),
      Math.sin(s.pitch),
      -Math.cos(s.yaw) * Math.cos(s.pitch)
    );

    if (s.view === 'first') {
      camera.position.lerp(eye, Math.min(1, 22 * dt));
      camera.lookAt(eye.clone().add(dir));
      return;
    }

    const back = dir.clone().negate();
    const want = this.collider ? this.collider.cameraDistance(eye, back, s.orbit) : s.orbit;

    const wanted = eye.clone().addScaledVector(dir, -want).add(new THREE.Vector3(0, 0.55, 0));
    const floor = this.floorAt(wanted.x, wanted.z) + 0.9;
    if (wanted.y < floor) wanted.y = floor;

    camera.position.lerp(wanted, Math.min(1, 11 * dt));
    camera.lookAt(eye.clone().addScaledVector(dir, 2.2));
  }
}
