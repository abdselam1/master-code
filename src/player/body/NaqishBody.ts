/**
 * هيئة النَّاقِش.
 * 🅰️ **الوكيل ١ يملك هذا الملف** (ومجلّد `src/player/body/` كلّه).
 *
 * بدن آدمي إجرائيّ بالكامل — لا ملفّ نموذج ولا أصل ثقيل. هذا الملف منسّق:
 *   · النِّسَب  → `proportions.ts`
 *   · الهيكل   → `skeleton.ts`
 *   · اللباس   → `garment.ts`
 *   · المشية   → `gait.ts`
 *   · القماش   → `cloth.ts`
 *
 * الضوابط التي لا تتغيّر:
 *  · درّاعة شنقيطية واسعة تخفي القوام، ولثام يغطّي الوجه.
 *  · **بلا ملامح وجه** — لا عينان ولا فم ولا أنف.
 *  · المقياس واقعي: الطول ١٫٧٥ م، وارتفاع العين ١٫٦ م.
 */

import * as THREE from 'three';
import { PALETTE } from '../../render/palette';
import type { BodyState, PlayerBody } from '../seams';
import { attachClothShader, makeClothUniforms, type ClothStrand, type ClothUniforms } from './cloth';
import { Gait, type SideAngles } from './gait';
import { buildGarment } from './garment';
import { P, TRI_BUDGET } from './proportions';
import { buildSkeleton, type BodyMaterials, type Rig, type SideJoints } from './skeleton';

const EYE_HEIGHT = P.eye;

/** كم من تمايل المشي يصل إلى الكاميرا. أعلى من هذا يُدوِّخ في المنظور الأول. */
const EYE_BOB_SHARE = 0.34;

export class NaqishBody implements PlayerBody {
  readonly object = new THREE.Group();

  /** عدد مثلّثات الهيئة كلّها — للتحقّق من الميزانية */
  readonly triangles: number;

  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];

  private readonly rig: Rig;
  private readonly tail: ClothStrand;
  private readonly gait = new Gait();
  private readonly u: ClothUniforms;

  /** ارتفاع العين المُنعَّم — مخمّد بشدّة عمّا يفعله الحوض */
  private eyeY = EYE_HEIGHT;

  constructor() {
    this.object.name = 'naqish';

    const sand = new THREE.Color(PALETTE.sand);

    // درّاعة فاتحة: رمل مُبيَّض. مادّة واحدة لكل القماش — أقلّ ما يمكن من الحالات.
    const cloth = new THREE.MeshStandardMaterial({
      color: sand.clone().lerp(new THREE.Color(0xffffff), 0.3),
      roughness: 0.95,
      metalness: 0,
      // التموّج يقع على القمم في الشادر، و`flatShading` يشتقّ الطبيعيّات من
      // الموضع المُزاح — فيصحّ الضوء على الطيّات بلا إعادة حساب طبيعيّات.
      flatShading: true,
      // الدرّاعة والكمّان والذيل أسطح مفتوحة — تُرى من وجهيها
      side: THREE.DoubleSide,
    });
    this.u = makeClothUniforms();
    attachClothShader(cloth, this.u);

    // ما تحت الدرّاعة: سروال وأطراف — أغمق، فتقرأ العين الطبقات
    const under = new THREE.MeshStandardMaterial({
      color: new THREE.Color(PALETTE.sandShadow).multiplyScalar(0.92),
      roughness: 1,
      metalness: 0,
      flatShading: true,
    });

    // ظلّ ما تحت اللثام. **لا ملامح** — عتمة خالصة.
    const shade = new THREE.MeshStandardMaterial({
      color: new THREE.Color(PALETTE.stoneShadow).multiplyScalar(0.55),
      roughness: 1,
      metalness: 0,
      flatShading: true,
    });

    const skin = new THREE.MeshStandardMaterial({
      color: new THREE.Color(PALETTE.palmWood).lerp(sand, 0.35),
      roughness: 0.9,
      metalness: 0,
      flatShading: true,
    });

    this.materials.push(cloth, under, shade, skin);

    const mats: BodyMaterials = { cloth, under, shade, skin };
    const bones = buildSkeleton(this.object, mats);
    this.rig = bones.rig;
    this.geometries.push(...bones.geometries);

    const dress = buildGarment(this.rig, cloth, shade);
    this.tail = dress.tail;
    this.geometries.push(...dress.geometries);

    this.triangles = Math.round(bones.triangles + dress.triangles);
    if (this.triangles > TRI_BUDGET && import.meta.env.DEV) {
      console.warn(`[naqish] تجاوزت ميزانية المثلّثات: ${this.triangles} / ${TRI_BUDGET}`);
    }

    // وضعية أولى معقولة قبل أوّل إطار — لئلّا يظهر مصلوب الذراعين للحظة
    this.update(
      {
        speed: 0,
        maxSpeed: 3.4,
        hastened: false,
        forward: 0,
        strafe: 0,
        turnRate: 0,
        grounded: true,
        clock: 0,
      },
      1 / 60
    );
  }

  update(state: BodyState, dt: number): void {
    const pose = this.gait.update(state, dt);
    const r = this.rig;

    // ── الحوض: مصدر كل شيء ─────────────────
    r.pelvis.position.y = P.hipY + pose.bobY;
    r.pelvis.rotation.set(0, pose.pelvisYaw, pose.pelvisRoll);

    // ── الجذع ينحني ويميل ──────────────────
    // الميل موزَّع على فقرتين: أسفل الظهر يأخذ أكثره والصدر يُتمّه
    r.torso.rotation.set(pose.lean * 0.55, 0, pose.bank * 0.5);
    r.chest.rotation.set(pose.lean * 0.45, pose.chestYaw, pose.chestRoll + pose.bank * 0.5);

    // ── الأطراف ────────────────────────────
    applySide(r.left, pose.left, pose.hipSplay, pose.armSplay);
    applySide(r.right, pose.right, pose.hipSplay, pose.armSplay);

    // ── الرأس يستقرّ ───────────────────────
    r.neck.rotation.set(pose.headPitch * 0.4, pose.headYaw * 0.35, 0);
    r.head.rotation.set(pose.headPitch * 0.6, pose.headYaw * 0.65, -pose.bank * 0.3);

    // ── النَّفَس ────────────────────────────
    const b = pose.breath;
    r.ribs.scale.set(1 + b * 0.022, 1 + b * 0.014, 0.82 * (1 + b * 0.03));

    // ── القماش ─────────────────────────────
    this.u.uTime.value = state.clock;
    this.u.uSway.value = pose.sway;
    this.u.uPhase.value = pose.phase;
    // الاندفاع يجرّ الذيل خلف صاحبه: الأمام +Z، فالجرّ سالب
    const drag = -Math.min(0.16, state.speed * 0.028);
    this.u.uDrag.value += (drag - this.u.uDrag.value) * Math.min(1, 5 * dt);

    // ذيل اللثام يتأخّر عن الرأس — أرخص أثر وأقواه في الإحساس بالحياة
    this.tail.update(dt, pose.drive, -state.speed * 0.16);

    // ── العين ──────────────────────────────
    // تخميد مشدّد: المنظور الأول يستعمل هذا الرقم، فلا يُهَزّ الرأس هزًّا
    const target = EYE_HEIGHT + pose.bobY * EYE_BOB_SHARE;
    this.eyeY += (target - this.eyeY) * Math.min(1, 11 * dt);
  }

  eyeHeight(): number {
    return this.eyeY;
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
    this.object.clear();
  }
}

/** يضع زوايا جانب واحد على مفاصله. الفتح الجانبي يتبع إشارة الجانب. */
function applySide(j: SideJoints, a: SideAngles, hipSplay: number, armSplay: number): void {
  j.hip.rotation.set(a.hip, 0, j.sign * hipSplay);
  j.knee.rotation.x = a.knee;
  j.ankle.rotation.x = a.ankle;

  j.shoulder.rotation.set(a.shoulder, 0, j.sign * armSplay);
  j.elbow.rotation.x = a.elbow;
  // الكفّ يتبع الساعد بميل خفيف — لا يُقفَل مستقيمًا
  j.wrist.rotation.x = -a.elbow * 0.3;
}

export { EYE_HEIGHT };
