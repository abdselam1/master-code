/**
 * النَّاقِش — حركة اللاعب والكاميرا.
 * 🅰️ الوكيل ١
 *
 * المقياس واقعي: وحدة = متر، وارتفاع العين ١٫٦ — شرط جاهزية الواقع الافتراضي.
 * المنظور الثالث افتراضيًا مع تبديل للأول (وهو الوضع الإجباري في النظّارة).
 *
 * الهيئة: **ملامح وجه غير مفصّلة** — درّاعة شنقيطية واسعة ولثام.
 * ضابط شرعي وفنّي معًا (الكتاب المرجعي §3، التوجيه الفني §5).
 */

import * as THREE from 'three';
import type { InputIntent, Vec3 } from '@contracts';
import { PALETTE } from '../render/palette';
import type { Terrain } from '../world/Terrain';

const EYE_HEIGHT = 1.6;
const WALK_SPEED = 3.4;
const ACCEL = 14;
const PITCH_LIMIT = Math.PI / 2 - 0.06;

export type ViewMode = 'third' | 'first';

export class Scribe {
  readonly object = new THREE.Group();
  readonly position = new THREE.Vector3(0, 0, 0);

  yaw = 0;
  pitch = -0.06;
  view: ViewMode = 'third';

  /** مسافة الكاميرا في المنظور الثالث */
  orbit = 5.4;

  private readonly velocity = new THREE.Vector3();
  private readonly wish = new THREE.Vector3();
  private readonly terrain: Terrain;
  private bob = 0;
  private lastFootstep = 0;

  /** يُستدعى عند كل خطوة قدم — يلتقطه العالم ليطلب صوتًا. */
  onFootstep: ((at: THREE.Vector3) => void) | null = null;

  constructor(terrain: Terrain) {
    this.terrain = terrain;
    this.object.name = 'naqish';
    this.buildBody();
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
    this.object.visible = this.view === 'third';
  }

  teleport(at: Vec3, facing = 0): void {
    this.position.set(at.x, this.terrain.heightAt(at.x, at.z), at.z);
    this.velocity.set(0, 0, 0);
    this.yaw = facing;
  }

  // ── الخطوة الثابتة ─────────────────────────────

  step(dt: number): void {
    // الاتجاه محسوب من زاوية النظر — الأمام دائمًا حيث ينظر
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const fx = -sin;
    const fz = -cos;
    const rx = cos;
    const rz = -sin;

    const target = new THREE.Vector3(
      (fx * -this.wish.z + rx * this.wish.x) * WALK_SPEED,
      0,
      (fz * -this.wish.z + rz * this.wish.x) * WALK_SPEED
    );

    this.velocity.lerp(target, Math.min(1, ACCEL * dt));
    if (this.velocity.lengthSq() < 1e-5) this.velocity.set(0, 0, 0);

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    const ground = this.terrain.heightAt(this.position.x, this.position.z);
    this.position.y += (ground - this.position.y) * Math.min(1, 12 * dt);

    // البدن يلتفت إلى وجهة السير لا إلى وجهة النظر — أكثر ثقلًا وواقعية
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed > 0.25) {
      const facing = Math.atan2(this.velocity.x, this.velocity.z);
      const cur = this.object.rotation.y;
      let diff = facing - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.object.rotation.y = cur + diff * Math.min(1, 9 * dt);

      this.bob += speed * dt;
      if (this.bob - this.lastFootstep > 1.05) {
        this.lastFootstep = this.bob;
        this.onFootstep?.(this.position);
      }
    }

    this.object.position.copy(this.position);
  }

  /** موضع العين — نقطة التصوير في المنظور الأول ومركز المدار في الثالث. */
  eye(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(this.position.x, this.position.y + EYE_HEIGHT, this.position.z);
  }

  /** يضع الكاميرا. الكاميرا لا تحسب شيئًا بنفسها — النَّاقِش يقودها. */
  driveCamera(camera: THREE.PerspectiveCamera, dt: number): void {
    const eye = this.eye();
    const dir = new THREE.Vector3(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch)
    );

    if (this.view === 'first') {
      camera.position.lerp(eye, Math.min(1, 22 * dt));
      camera.lookAt(eye.clone().add(dir));
      return;
    }

    const wanted = eye.clone().addScaledVector(dir, -this.orbit).add(new THREE.Vector3(0, 0.55, 0));
    // لا تدخل الكاميرا في الرمل أبدًا
    const floor = this.terrain.heightAt(wanted.x, wanted.z) + 0.9;
    if (wanted.y < floor) wanted.y = floor;

    camera.position.lerp(wanted, Math.min(1, 11 * dt));
    camera.lookAt(eye.clone().addScaledVector(dir, 2.2));
  }

  // ── الهيئة ─────────────────────────────

  /**
   * درّاعة واسعة تخفي القوام، ولثام يغطّي الوجه.
   * لا ملامح — ظلّ خارجي مهيب فقط.
   */
  private buildBody(): void {
    const cloth = new THREE.MeshStandardMaterial({
      color: new THREE.Color(PALETTE.sand).lerp(new THREE.Color(0xffffff), 0.28),
      roughness: 0.95,
      metalness: 0,
      flatShading: true,
    });
    const dark = new THREE.MeshStandardMaterial({
      color: new THREE.Color(PALETTE.stoneShadow).multiplyScalar(0.85),
      roughness: 1,
      metalness: 0,
      flatShading: true,
    });

    // الدرّاعة: مخروط مقطوع واسع من الأسفل
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.62, 1.36, 9, 1), cloth);
    robe.position.y = 0.68;
    robe.castShadow = true;
    this.object.add(robe);

    // الكتفان والذراعان تحت القماش — كتلة واحدة
    const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.34, 9), cloth);
    shoulders.position.y = 1.42;
    shoulders.castShadow = true;
    this.object.add(shoulders);

    // الرأس: كتلة مظلّلة بلا ملامح، يلفّها اللثام
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), dark);
    head.position.y = 1.66;
    head.castShadow = true;
    this.object.add(head);

    const turban = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.075, 6, 12), cloth);
    turban.rotation.x = Math.PI / 2;
    turban.position.y = 1.72;
    turban.castShadow = true;
    this.object.add(turban);

    // ذيل اللثام — قماش طويل ممتاز بصريًا في الريح
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.03), cloth);
    tail.position.set(0.1, 1.36, 0.16);
    tail.rotation.z = 0.18;
    tail.castShadow = true;
    this.object.add(tail);
  }

  dispose(): void {
    this.object.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
  }
}

export { EYE_HEIGHT };
