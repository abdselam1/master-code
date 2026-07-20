/**
 * الهيكل — مجموعات متداخلة، كل مجموعة مفصل بمحور دوران صحيح.
 * 🅰️ الوكيل ١
 *
 * الترتيب:
 *   الجذر
 *    └ الحوض ── الورك ── الركبة ── الكاحل   (يمين/يسار)
 *        └ أسفل الظهر
 *             └ الصدر ── الكتف ── المرفق ── الرسغ  (يمين/يسار)
 *                  └ الرقبة ── الرأس
 *
 * كل مفصل مجموعة فارغة في **موضع المفصل**، واللحم مُزاح تحتها.
 * فائدة ذلك: الدوران يقع على المفصل لا على مركز الكتلة — وهذا الفرق
 * بين ذراع تتأرجح وذراع تنزلق.
 *
 * اليسار في +X، لأن الأمام +Z.
 */

import * as THREE from 'three';
import { P } from './proportions';

/** مفاصل جانب واحد. */
export interface SideJoints {
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  /** +١ لليسار، −١ لليمين — لإشارات الفتح الجانبي */
  sign: number;
}

/** مقابض المفاصل التي تحرّكها المشية. */
export interface Rig {
  pelvis: THREE.Group;
  torso: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  left: SideJoints;
  right: SideJoints;
  /** قفص الصدر — يتمدّد مع النفَس */
  ribs: THREE.Mesh;
}

export interface BuildResult {
  rig: Rig;
  /** كل الأشكال المُنشأة — للإتلاف */
  geometries: THREE.BufferGeometry[];
  /** عدد المثلّثات المبنيّة، للتحقّق من الميزانية */
  triangles: number;
}

/** مواد البدن — يصنعها `NaqishBody` ويمرّرها. */
export interface BodyMaterials {
  /** الدرّاعة والعمامة واللثام */
  cloth: THREE.MeshStandardMaterial;
  /** السروال والأطراف تحت الثوب */
  under: THREE.MeshStandardMaterial;
  /** الظلّ تحت اللثام — لا ملامح فيه */
  shade: THREE.MeshStandardMaterial;
  /** الجلد المكشوف: الكفّان فقط */
  skin: THREE.MeshStandardMaterial;
}

/** يعدّ الأشكال ويحتفظ بها لإتلافها لاحقًا. */
export class GeoLedger {
  readonly list: THREE.BufferGeometry[] = [];
  triangles = 0;

  keep<T extends THREE.BufferGeometry>(g: T): T {
    this.list.push(g);
    const idx = g.getIndex();
    const count = idx ? idx.count : g.getAttribute('position').count;
    this.triangles += count / 3;
    return g;
  }
}

/** يبني الهيكل كلّه تحت `root` ويعيد مقابضه. */
export function buildSkeleton(root: THREE.Object3D, m: BodyMaterials): BuildResult {
  const led = new GeoLedger();

  /** عضو متدلٍّ: أسطوانة تبدأ من المفصل وتنزل بطول `len`. */
  const limb = (
    parent: THREE.Object3D,
    len: number,
    rTop: number,
    rBot: number,
    mat: THREE.MeshStandardMaterial,
    shadow = false
  ): void => {
    const mesh = new THREE.Mesh(
      led.keep(new THREE.CylinderGeometry(rTop, rBot, len, 7, 1, false)),
      mat
    );
    mesh.position.y = -len / 2;
    mesh.castShadow = shadow;
    parent.add(mesh);
  };

  const joint = (parent: THREE.Object3D, x: number, y: number, z: number, name: string) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  // ── الحوض ─────────────────────────────────
  const pelvis = joint(root, 0, P.hipY, 0, 'pelvis');
  const pelvisMesh = new THREE.Mesh(
    led.keep(new THREE.CylinderGeometry(0.15, 0.155, 0.2, 8, 1)),
    m.under
  );
  pelvisMesh.position.y = 0.02;
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // ── الجذع ─────────────────────────────────
  const torso = joint(pelvis, 0, P.torsoOff, 0, 'torso');
  const belly = new THREE.Mesh(
    led.keep(new THREE.CylinderGeometry(0.16, 0.145, 0.3, 8, 1)),
    m.under
  );
  belly.position.y = 0.15;
  torso.add(belly);

  const chest = joint(torso, 0, P.chestOff, 0, 'chest');
  const ribs = new THREE.Mesh(
    led.keep(new THREE.CylinderGeometry(0.185, 0.17, 0.26, 8, 1)),
    m.under
  );
  ribs.position.y = 0.06;
  ribs.castShadow = true;
  ribs.scale.z = 0.82; // القفص أعرض ممّا هو عميق
  chest.add(ribs);

  const chestY = P.hipY + P.torsoOff + P.chestOff;

  // ── الرقبة والرأس ─────────────────────────
  const neck = joint(chest, 0, P.neckY - chestY, 0, 'neck');
  const neckMesh = new THREE.Mesh(
    led.keep(new THREE.CylinderGeometry(0.052, 0.062, 0.1, 6, 1)),
    m.shade
  );
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = joint(neck, 0, P.headY - P.neckY, 0, 'head');
  // الجمجمة: كتلة داكنة. **لا ملامح** — لا عين ولا فم ولا أنف.
  const skull = new THREE.Mesh(led.keep(new THREE.SphereGeometry(P.headR, 10, 8)), m.shade);
  skull.scale.set(1, 1.08, 0.94);
  skull.castShadow = true;
  head.add(skull);

  /** يبني جانبًا كاملًا: ساقًا وذراعًا. */
  const buildSide = (sign: number, tag: string): SideJoints => {
    // الساق
    // الورك في مستوى مبدأ الحوض تمامًا — عليه يقوم حساب زرع القدم في `gait`
    const hip = joint(pelvis, sign * P.hipHalf, 0, 0, `hip${tag}`);
    limb(hip, P.thigh, 0.085, 0.07, m.under, true);

    const knee = joint(hip, 0, -P.thigh, 0, `knee${tag}`);
    limb(knee, P.shin, 0.068, 0.048, m.under);

    const ankle = joint(knee, 0, -P.shin, 0, `ankle${tag}`);
    // القدم: نعل مسطّح ممتدّ إلى الأمام (+Z)، باطنه على الأرض
    const foot = new THREE.Mesh(
      led.keep(new THREE.BoxGeometry(P.footWide, P.footThick, P.footLen)),
      m.shade
    );
    foot.position.set(0, -P.ankleY + P.footThick * 0.5, P.footLen * 0.22);
    foot.castShadow = true;
    ankle.add(foot);

    // الذراع
    const shoulder = joint(chest, sign * P.shoulderHalf, P.shoulderY - chestY, 0, `shoulder${tag}`);
    limb(shoulder, P.upperArm, 0.062, 0.05, m.under);

    const elbow = joint(shoulder, 0, -P.upperArm, 0, `elbow${tag}`);
    limb(elbow, P.foreArm, 0.048, 0.04, m.under);

    const wrist = joint(elbow, 0, -P.foreArm, 0, `wrist${tag}`);
    const hand = new THREE.Mesh(led.keep(new THREE.BoxGeometry(0.052, P.hand, 0.085)), m.skin);
    hand.position.y = -P.hand * 0.5;
    wrist.add(hand);

    return { hip, knee, ankle, shoulder, elbow, wrist, sign };
  };

  const left = buildSide(1, 'L');
  const right = buildSide(-1, 'R');

  return {
    rig: { pelvis, torso, chest, neck, head, left, right, ribs },
    geometries: led.list,
    triangles: led.triangles,
  };
}
