/**
 * النَّاقِش — حركة اللاعب.
 * 🅰️ الوكيل ١ (منسّق فقط)
 *
 * ⚠️ **هذا الملف مجمّد.** لا يعدّله وكيل. صار منسّقًا رفيعًا يجمع ثلاث قطع
 * يملك كلَّ واحدة منها وكيلٌ في ملفّها:
 *   · الهيئة   → `src/player/body/NaqishBody.ts`   (الوكيل ١)
 *   · الاصطدام → `src/world/Colliders.ts`          (الوكيل ٢)
 *   · الكاميرا → `src/player/CameraRig.ts`         (الوكيل ٣)
 * العقود بينها في `src/player/seams.ts`.
 *
 * المقياس واقعي: وحدة = متر، وارتفاع العين ١٫٦ — شرط جاهزية الواقع الافتراضي.
 */

import * as THREE from 'three';
import type { InputIntent, Vec3 } from '@contracts';
import type { Terrain } from '../world/Terrain';
import { NaqishBody, EYE_HEIGHT } from './body/NaqishBody';
import { OrbitRig } from './CameraRig';
import type { CameraRig, CameraSubject, Collider, PlayerBody } from './seams';

const WALK_SPEED = 3.4;
const ACCEL = 14;
const PITCH_LIMIT = Math.PI / 2 - 0.06;
/** نصف قطر كبسولة اللاعب بالمتر */
const BODY_RADIUS = 0.34;

export type ViewMode = 'third' | 'first';

export class Scribe implements CameraSubject {
  readonly object = new THREE.Group();
  readonly position = new THREE.Vector3(0, 0, 0);

  yaw = 0;
  pitch = -0.06;
  view: ViewMode = 'third';

  /** مسافة الكاميرا في المنظور الثالث */
  orbit = 5.4;

  /** التفاف البدن بالمفاتيح (رادِيان/ثانية) — يضعه موجّه المدخلات */
  turnInput = 0;
  /** هل يركض؟ يضعه موجّه المدخلات */
  hastened = false;

  readonly body: PlayerBody;
  readonly rig: CameraRig;

  private collider: Collider | null = null;
  private readonly velocity = new THREE.Vector3();
  private readonly wish = new THREE.Vector3();
  private readonly terrain: Terrain;
  private bob = 0;
  private lastFootstep = 0;
  private clock = 0;

  /** يُستدعى عند كل خطوة قدم — يلتقطه العالم ليطلب صوتًا. */
  onFootstep: ((at: THREE.Vector3) => void) | null = null;
  /** يُستدعى حين يصطدم البدن بحجر — للصوت والغبار. */
  onBump: ((at: THREE.Vector3, nx: number, nz: number) => void) | null = null;

  constructor(terrain: Terrain) {
    this.terrain = terrain;
    this.body = new NaqishBody();
    this.rig = new OrbitRig((x, z) => this.terrain.heightAt(x, z));
    this.object.name = 'naqish';
    this.object.add(this.body.object);
  }

  /** يربط حاجز العالم. يستدعيه `World` بعد تركيب المنطقة. */
  setCollider(collider: Collider | null): void {
    this.collider = collider;
    this.rig.setCollider(collider);
  }

  get planarSpeed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  // ── النيّات ─────────────────────────────

  applyIntent(intent: InputIntent): void {
    switch (intent.i) {
      case 'move':
        this.wish.set(intent.dir.x, 0, intent.dir.z);
        break;
      case 'look':
        this.yaw += intent.dx;
        this.pitch = THREE.MathUtils.clamp(this.pitch + intent.dy, -PITCH_LIMIT, PITCH_LIMIT);
        break;
      default:
        break;
    }
  }

  toggleView(): void {
    this.view = this.view === 'third' ? 'first' : 'third';
    this.body.object.visible = this.view === 'third';
  }

  teleport(at: Vec3, facing = 0): void {
    this.position.set(at.x, this.terrain.heightAt(at.x, at.z), at.z);
    this.velocity.set(0, 0, 0);
    this.yaw = facing;
  }

  // ── الخطوة الثابتة ─────────────────────────────

  step(dt: number): void {
    this.clock += dt;

    // الالتفات بالمفاتيح يدير زاوية النظر نفسها — فيعمل بلا فأرة ولا قفل مؤشّر
    if (this.turnInput !== 0) this.yaw += this.turnInput * dt;

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const fx = -sin;
    const fz = -cos;
    const rx = cos;
    const rz = -sin;

    const speedCap = WALK_SPEED * (this.hastened ? 1.85 : 1);
    const target = new THREE.Vector3(
      (fx * -this.wish.z + rx * this.wish.x) * speedCap,
      0,
      (fz * -this.wish.z + rz * this.wish.x) * speedCap
    );

    this.velocity.lerp(target, Math.min(1, ACCEL * dt));
    if (this.velocity.lengthSq() < 1e-5) this.velocity.set(0, 0, 0);

    // الحركة المرجوّة ثم حلّها ضد الحجر — الحجر يصدّ، واللاعب ينزلق عليه
    const wantX = this.position.x + this.velocity.x * dt;
    const wantZ = this.position.z + this.velocity.z * dt;

    if (this.collider) {
      const r = this.collider.resolveXZ(
        this.position.x, this.position.z, wantX, wantZ, BODY_RADIUS, this.position.y
      );
      if (r.hit) {
        // امتصاص المركّبة العمودية على السطح حتى لا يرتدّ ولا يهتزّ
        const dot = this.velocity.x * r.nx + this.velocity.z * r.nz;
        if (dot < 0) {
          this.velocity.x -= r.nx * dot;
          this.velocity.z -= r.nz * dot;
        }
        this.onBump?.(this.position, r.nx, r.nz);
      }
      this.position.x = r.x;
      this.position.z = r.z;
    } else {
      this.position.x = wantX;
      this.position.z = wantZ;
    }

    const ground = this.collider?.standHeight?.(this.position.x, this.position.z, this.position.y)
      ?? this.terrain.heightAt(this.position.x, this.position.z);
    this.position.y += (ground - this.position.y) * Math.min(1, 12 * dt);

    // البدن يلتفت إلى وجهة السير، فإن وقف التفت إلى وجهة النظر
    const speed = this.planarSpeed;
    const facing = speed > 0.25 ? Math.atan2(this.velocity.x, this.velocity.z) : this.yaw + Math.PI;
    const cur = this.object.rotation.y;
    let diff = facing - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turnLerp = Math.min(1, (speed > 0.25 ? 9 : 5) * dt);
    this.object.rotation.y = cur + diff * turnLerp;
    const turnRate = dt > 0 ? (diff * turnLerp) / dt : 0;

    if (speed > 0.25) {
      this.bob += speed * dt;
      if (this.bob - this.lastFootstep > 1.05) {
        this.lastFootstep = this.bob;
        this.onFootstep?.(this.position);
      }
    }

    this.object.position.copy(this.position);

    // الهيئة تُحرَّك بعد الموضع — لا قرار فيها، كلّه مشتقّ
    this.body.update({
      speed,
      maxSpeed: WALK_SPEED,
      hastened: this.hastened,
      forward: -this.wish.z,
      strafe: this.wish.x,
      turnRate,
      grounded: true,
      clock: this.clock,
    }, dt);
  }

  /** موضع العين — نقطة التصوير في المنظور الأول ومركز المدار في الثالث. */
  eye(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(this.position.x, this.position.y + this.body.eyeHeight(), this.position.z);
  }

  /** يضع الكاميرا. الكاميرا لا تحسب شيئًا بنفسها — الحامل يقودها. */
  driveCamera(camera: THREE.PerspectiveCamera, dt: number): void {
    this.rig.drive(camera, this, dt);
  }

  dispose(): void {
    this.body.dispose();
  }
}

export { EYE_HEIGHT, BODY_RADIUS };
