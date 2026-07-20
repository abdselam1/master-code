/**
 * حامل الكاميرا.
 * 🅲 **الوكيل ٣ يملك هذا الملف.**
 *
 * القواعد التي تحكم كل سطر هنا:
 *   ١) النعومة أُسّية: `1 - exp(-k·dt)`. لا `k·dt` — تلك تختلف بين ٣٠ إطارًا و١٢٠،
 *      فتصير الكاميرا لزجة على حاسوب وقافزة على آخر.
 *   ٢) لا تدخل الكاميرا في الحجر أبدًا: `Collider.cameraDistance` هو الحكم،
 *      ونتعامل مع غيابه أو إرجاعه قيمةً فاسدة بأمان.
 *   ٣) الاقتراب سريع (وإلّا رأينا داخل الجدار)، والابتعاد بطيء (وإلّا نبضت).
 *   ٤) إزاحة كتف: الشخصية ليست في وسط الشاشة تمامًا — يرى اللاعب ما أمامه.
 *   ٥) المنظور الأول بلا اهتزاز عنيف. اللاعب قد يدوخ، والدوخة لا تُغتفر.
 */

import * as THREE from 'three';
import type { CameraRig, CameraSubject, Collider } from './seams';

/** حدّ الميل — أقلّ من قائمة بقليل حتى لا تنقلب المصفوفة عند القطب. */
export const PITCH_LIMIT = Math.PI / 2 - 0.06;

/** حدود التقريب والإبعاد بالمتر. */
export const MIN_ORBIT = 2;
export const MAX_ORBIT = 9;
const ZOOM_STEP = 0.55;

/** إزاحة الكتف بالمتر — يمينًا. طفيفة عمدًا: الكثير منها يُدير الرأس. */
const SHOULDER = 0.42;
/** ارتفاع فوق العين في المنظور الثالث. */
const RISE = 0.42;
/** أدنى ارتفاع فوق الأرض حتى لا تغوص الكاميرا في الرمل. */
const FLOOR_CLEAR = 0.9;

/** كم يتّسع مجال الرؤية عند أقصى ركض (بالدرجات). */
const FOV_RUN_ADD = 6.5;
/** السرعة التي يُعدّ عندها الركض كاملًا (م/ث). */
const RUN_SPEED = 6.2;

/** قصّ زاوية الميل — مُصدَّر لأن أكثر من موضع يحتاجه، والاختبار يحرسه. */
export function clampPitch(pitch: number, limit: number = PITCH_LIMIT): number {
  if (!Number.isFinite(pitch)) return 0;
  return pitch < -limit ? -limit : pitch > limit ? limit : pitch;
}

/** نعومة مستقلّة عن معدّل الإطارات. */
export function smoothing(k: number, dt: number): number {
  if (!(dt > 0)) return 0;
  return 1 - Math.exp(-k * dt);
}

export class OrbitRig implements CameraRig {
  private collider: Collider | null = null;
  private readonly floorAt: (x: number, z: number) => number;

  /** المسافة التي يريدها اللاعب بعجلة الفأرة. */
  private zoom = 0;
  /** المسافة الفعلية بعد الحجر والتنعيم. */
  private dist = 0;
  private baseFov = 0;
  private fov = 0;
  private started = false;
  private wheelBound = false;

  /** متجهات دائمة — لا تخصيص في حلقة الإطار. */
  private readonly eye = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly back = new THREE.Vector3();
  private readonly wanted = new THREE.Vector3();
  private readonly target = new THREE.Vector3();

  constructor(floorAt: (x: number, z: number) => number) {
    this.floorAt = floorAt;
  }

  setCollider(collider: Collider | null): void {
    this.collider = collider;
  }

  /** تقريب وإبعاد — تستدعيه العجلة، وتستطيع الواجهة استدعاءه بزرّ. */
  zoomBy(delta: number): number {
    this.zoom = clampRange(this.zoom + delta, MIN_ORBIT, MAX_ORBIT);
    return this.zoom;
  }

  setZoom(v: number): number {
    this.zoom = clampRange(v, MIN_ORBIT, MAX_ORBIT);
    return this.zoom;
  }

  get orbitDistance(): number {
    return this.zoom;
  }

  drive(camera: THREE.PerspectiveCamera, s: CameraSubject, dt: number): void {
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 1 / 60;

    if (!this.started) {
      this.started = true;
      this.zoom = clampRange(s.orbit, MIN_ORBIT, MAX_ORBIT);
      this.dist = this.zoom;
      this.baseFov = camera.fov;
      this.fov = camera.fov;
      this.bindWheel();
    }

    s.eye(this.eye);
    const pitch = clampPitch(s.pitch);
    const yaw = s.yaw;
    const cp = Math.cos(pitch);
    this.dir.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
    // يمين المستوى الأفقي — لإزاحة الكتف
    this.right.set(Math.cos(yaw), 0, -Math.sin(yaw));

    this.driveFov(camera, s, step);

    if (s.view === 'first') {
      // العين نفسها. تنعيم عالٍ يمسح رجفة الأرض تحت القدم ولا يؤخّر النظر.
      camera.position.lerp(this.eye, smoothing(30, step));
      this.target.copy(this.eye).addScaledVector(this.dir, 4);
      camera.lookAt(this.target);
      return;
    }

    this.back.copy(this.dir).negate();
    let want = this.zoom;
    if (this.collider) {
      const d = this.collider.cameraDistance(this.eye, this.back, this.zoom);
      // الوكيل ٢ يملك التنفيذ — ونحن لا نثق ثقةً عمياء: null أو NaN لا تُسقط الكاميرا
      if (typeof d === 'number' && Number.isFinite(d) && d > 0) want = Math.min(d, this.zoom);
    }
    want = clampRange(want, MIN_ORBIT * 0.35, MAX_ORBIT);

    // ادخل بسرعة (وإلّا رأينا داخل الحجر)، واخرج برفق (وإلّا نبضت الكاميرا)
    const k = want < this.dist ? 26 : 5.5;
    this.dist += (want - this.dist) * smoothing(k, step);

    this.wanted.copy(this.eye)
      .addScaledVector(this.dir, -this.dist)
      .addScaledVector(this.right, SHOULDER);
    this.wanted.y += RISE;

    const floor = this.floorAt(this.wanted.x, this.wanted.z) + FLOOR_CLEAR;
    if (Number.isFinite(floor) && this.wanted.y < floor) this.wanted.y = floor;

    camera.position.lerp(this.wanted, smoothing(13, step));

    // نُزيح هدف النظر بنفس إزاحة الكتف: الاتجاه لا يتغيّر، والشخصية تنزاح عن الوسط
    this.target.copy(this.eye)
      .addScaledVector(this.dir, 2.4)
      .addScaledVector(this.right, SHOULDER);
    camera.lookAt(this.target);
  }

  /** مجال الرؤية يتّسع مع الركض وينكمش بهدوء — الانكماش أبطأ من الاتّساع. */
  private driveFov(camera: THREE.PerspectiveCamera, s: CameraSubject, dt: number): void {
    const speed = Number.isFinite(s.planarSpeed) ? s.planarSpeed : 0;
    const run = clampRange(speed / RUN_SPEED, 0, 1);
    const add = (s.view === 'first' ? FOV_RUN_ADD * 0.6 : FOV_RUN_ADD) * run * run;
    const want = this.baseFov + add;
    this.fov += (want - this.fov) * smoothing(want > this.fov ? 3.2 : 1.8, dt);
    // لا نلمس مصفوفة الإسقاط إلّا إذا تغيّر شيء يُرى فعلًا
    if (Math.abs(camera.fov - this.fov) > 0.01) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
  }

  /**
   * عجلة الفأرة. نستمع نحن لا الواجهة: العجلة شأن الكاميرا وحدها،
   * ولا عنصر DOM يُنشأ هنا — مستمع صامت على النافذة فقط.
   */
  private bindWheel(): void {
    if (this.wheelBound || typeof window === 'undefined') return;
    this.wheelBound = true;
    window.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private readonly onWheel = (ev: Event): void => {
    const d = (ev as { deltaY?: unknown }).deltaY;
    if (typeof d !== 'number' || d === 0) return;
    this.zoomBy(Math.sign(d) * ZOOM_STEP);
  };

  dispose(): void {
    if (this.wheelBound && typeof window !== 'undefined') {
      window.removeEventListener('wheel', this.onWheel);
      this.wheelBound = false;
    }
  }
}

function clampRange(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}
