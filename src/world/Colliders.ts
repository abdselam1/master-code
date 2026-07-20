/**
 * حواجز العالم — الحجر يصدّ.
 * 🅱️ **الوكيل ٢ يملك هذا الملف.**
 *
 * الحالة الآن: هيكل فارغ يمرّ منه كل شيء — وهو سبب شكوى «الشخصية تمرّ من الجدران».
 * المطلوب تنفيذه هنا:
 *  · مخزن حواجز بسيط (صندوق محاذٍ للمحاور + صندوق مُدار حول ص + أسطوانة).
 *  · شبكة تقسيم مكانية حتى لا نفحص كل حاجز في كل إطار.
 *  · حلّ كبسولة اللاعب مع الانزلاق على السطح، وتكرار الحلّ مرّتين أو ثلاثًا
 *    كي لا يعلق في الزوايا.
 *  · `cameraDistance` بإلقاء شعاع من العين إلى الخلف.
 *  · `clear()` عند تفريغ المنطقة — وإلّا تراكمت الحواجز عبر الدخولات.
 */

import * as THREE from 'three';
import type { Collider, SlideResult } from '../player/seams';

export interface BoxCollider {
  kind: 'box';
  /** المركز */
  cx: number; cy: number; cz: number;
  /** أنصاف الأبعاد */
  hx: number; hy: number; hz: number;
  /** الدوران حول محور ص (رادِيان) */
  rotY: number;
}

export interface CylinderCollider {
  kind: 'cylinder';
  cx: number; cy: number; cz: number;
  radius: number;
  /** نصف الارتفاع */
  hy: number;
}

export type Blocker = BoxCollider | CylinderCollider;

export class WorldColliders implements Collider {
  private readonly blockers: Blocker[] = [];

  add(b: Blocker): void {
    this.blockers.push(b);
  }

  /** يشتقّ صندوقًا من صندوق إحاطة كائن ثلاثي الأبعاد. */
  addFromObject(object: THREE.Object3D, rotY = 0): void {
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return;
    const c = box.getCenter(new THREE.Vector3());
    const s = box.getSize(new THREE.Vector3());
    this.add({
      kind: 'box',
      cx: c.x, cy: c.y, cz: c.z,
      hx: s.x * 0.5, hy: s.y * 0.5, hz: s.z * 0.5,
      rotY,
    });
  }

  clear(): void {
    this.blockers.length = 0;
  }

  get count(): number {
    return this.blockers.length;
  }

  /** قراءة فقط — للاختبارات والتصحيح البصري. */
  all(): readonly Blocker[] {
    return this.blockers;
  }

  // ⛔ غير منفَّذ بعد — يمرّ اللاعب من كل شيء. هذا ما يصلحه الوكيل ٢.
  resolveXZ(_fx: number, _fz: number, tx: number, tz: number, _radius: number, _y: number): SlideResult {
    return { x: tx, z: tz, hit: false, nx: 0, nz: 0 };
  }

  cameraDistance(_eye: THREE.Vector3, _dir: THREE.Vector3, want: number): number {
    return want;
  }
}
