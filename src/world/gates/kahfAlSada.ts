/**
 * البوابة الأولى — **بوابة الاسم** · منطقة **كهف الصَّدى**.
 * 🅰️ الوكيل ١
 *
 * القياس الحاسم: لقطة شاشة واحدة بلا واجهة تُقنع غريبًا أنها لعبة حقيقية ضخمة،
 * ويعرف من رآها أنها من **عمارة شنقيط**.
 *
 * كيف نبلغ ذلك، بندًا بندًا من دليل التوجيه الفني:
 *  · **المنظر الافتتاحي:** اللاعب يدخل فيرى البوّابة المختومة في آخر القاعة،
 *    والمئذنة المربّعة خلفها في الضباب. يعرف إلى أين يذهب قبل أن يعرف كيف.
 *  · **المقياس المهول:** أعمدة بارتفاع ١١ مترًا وبوّابة ١٤ — اللاعب نملة.
 *  · **الضباب يبتلع الأفق:** آخر القاعة يذوب، فلا حدّ للعالم.
 *  · **أعمدة الضوء:** ثلاثة شعاعات من ثقوب السقف المنهار — هي الخريطة.
 *  · **السقف المسطّح على جذوع النخل**، والحجر **مشقوق مرصوف جافًّا**.
 *  · **الرمل الزاحف:** يدخل من المدخل ويتكوّم على أطراف القاعة.
 *  · **السرد بالبيئة:** لوح مكسور عند جذع نخلة ميتة — بلا سطر حوار واحد.
 *  · **صدى ضوئي:** موجة وهج تسري في الأعمدة من أوّل القاعة إلى آخرها،
 *    ثم تعود. هي التي سمّت المكان.
 */

import * as THREE from 'three';
import { LightShaft } from '../../render/LightShaft';
import { PALETTE } from '../../render/palette';
import { makeRng } from '../../core/rng';
import type { World } from '../World';
import type { GateBuild } from './types';

// أبعاد القاعة بالأمتار — المقياس ٣–٥ أضعاف البشر
const HALL_HALF_W = 21;
const HALL_FRONT = 46;   // المدخل
const HALL_BACK = -52;   // البوّابة المختومة
const WALL_H = 17;
const ROOF_Y = 16.4;
const PILLAR_H = 11;
const PILLAR_X = 9.5;

/** مواضع الألغاز الثلاثة على محور القاعة. */
const KHATM_Z = [22, -2, -26];

/**
 * السقف باقٍ على ثلثي القاعة فقط. الثلث الأخير — حيث البوّابة المختومة —
 * انهار سقفه بالكامل، فصار الفراغ فوقه سماءً مفتوحة تظهر فيها **المئذنة
 * المربّعة** خلف البوّابة. هذه هي اللقطة التي تقول «شنقيط» بلا كلمة.
 */
const ROOF_BACK = -17;

/** معرّفات الأعمدة المنقوشة — يسري فيها الصدى الضوئي. */
const ECHO_IDS: string[] = [];

/** البيوت نصف المدفونة: [س، ع، العرض، الدوران] */
const HOUSES: Array<[number, number, number, number]> = [
  [-34, 58, 10, -0.4],
  [30, 62, 8, 0.25],
  [-52, 34, 12, 0.8],
  [46, 26, 9, -0.9],
  [-30, 82, 11, 0.15],
];

export const kahfAlSada: GateBuild = {
  id: 'gate.ism',
  nameAr: 'بوابة الاسم — كهف الصَّدى',
  // يدخل من المدخل ووجهه إلى البوّابة المختومة في آخر القاعة
  spawnAt: { x: 0, y: 0, z: 36 },
  spawnFacing: 0,
  // ضباب أخفّ ممّا يبدو صوابًا للوهلة الأولى: لا بدّ أن ينجو **ظلّ المئذنة**
  // من الغبار. الضباب يبتلع التفاصيل لا الظلال الخارجية الكبرى.
  fogDensity: 0.0082,
  haze: 1.1,
  actions: ['place', 'light', 'shape', 'open', 'emit', 'speak'],

  build(world: World): void {
    ECHO_IDS.length = 0;
    const rng = makeRng(0x5ada);
    const t = world.terrain;

    // ١) الأرض
    sculpt(world);

    // ٢) الجدران الجانبية — حجر مشقوق مرصوف جافًّا بلا ملاط
    buildSideWalls(world);

    // ٣) صفّا الأعمدة المنقوشة — العمق الذي يبتلعه الضباب
    let seed = 4200;
    for (let z = HALL_FRONT - 8; z > HALL_BACK + 10; z -= 9.5) {
      for (const side of [-1, 1]) {
        const id = `amood-${side < 0 ? 'y' : 'n'}-${Math.round(z)}`;
        world.spawn('amood', { x: side * PILLAR_X, y: 0, z }, {
          id,
          height: PILLAR_H,
          width: 2.1,
          inscribed: true,
          ownGlow: true,
          seed: seed++,
          glow: 0.5,
        });
        ECHO_IDS.push(id);
      }
    }

    // ٤) البوّابة المختومة — آخر القاعة، ١٤ مترًا
    world.spawn('bawwaba', { x: 0, y: 0, z: HALL_BACK + 4 }, { id: 'bab.ism', height: 14, seed: 7007 });
    // جدارا الصدر يحتضنان البوّابة فتبدو جزءًا من البناء لا شيئًا موضوعًا
    for (const side of [-1, 1]) {
      world.spawn('jidar', { x: side * 13.5, y: 0, z: HALL_BACK + 4 }, {
        id: `sadr-${side}`, length: 13, height: 15.5, thickness: 2.4, seed: 4400 + side,
      });
    }

    // ٥) السقف المسطّح المنهار — جذوع نخل ظاهرة وثقوب يدخل منها الضوء
    world.addDecor(buildRoof(rng));

    // ٦) أعمدة الضوء — هي الخريطة، ولا سهم ولا لافتة.
    // اثنان تحت ثقبَي السقف، والثالث عند حافّة الانهيار حيث تبدأ السماء.
    const shafts: Array<[number, number, number]> = [
      [0, 26, 1.0],
      [-3, 2, 0.9],
      [3, ROOF_BACK + 1, 1.25],
    ];
    for (const s of shafts) {
      world.addShaft(
        new LightShaft({ topRadius: 2.4, bottomRadius: 6.2, height: ROOF_Y, tilt: 0.2, intensity: s[2] }),
        { x: s[0], y: 0, z: s[1] }
      );
    }

    // ٧) مواضع الألغاز الثلاثة — أختام نائمة تحت أعمدة الضوء
    KHATM_Z.forEach((z, i) => {
      world.spawn('khatm', { x: i === 1 ? -3 : i === 2 ? 2 : 0, y: 0, z }, {
        id: `khatm-${i + 1}`, seed: 1717 + i * 31, ownGlow: true, glow: 0.55,
      });
    });

    // ٨) مصابيح على امتداد الجدارين — ضوء شحيح فيصير ثمينًا
    for (let z = HALL_FRONT - 14; z > HALL_BACK + 12; z -= 19) {
      world.spawn('misbah', { x: -HALL_HALF_W + 2.6, y: 0, z }, { id: `misbah-y-${Math.round(z)}`, seed: 4242 });
      world.spawn('misbah', { x: HALL_HALF_W - 2.6, y: 0, z: z - 9 }, { id: `misbah-n-${Math.round(z)}`, seed: 4243 });
    }

    // ٩) خارج القاعة: المئذنة المربّعة — أيقونة العالم ومرجع الاتجاه.
    // موضعها مقصود: ترتفع فوق الجدار وتُرى من ثقب السقف المنهار، فتقول
    // للناظر في لقطة واحدة إنّ هذه شنقيط، بلا كلمة واحدة.
    // بعيدة عمدًا: لا يظهر منها فوق أطلال الصدر إلا ثلثها الأعلى ببيضات
    // النعام. الرهبة تأتي من أنها **هناك**، لا من أنها قريبة.
    world.spawn('manara', { x: 17, y: 0, z: -106 }, { id: 'manara.kubra', height: 46, seed: 5150 });
    world.spawn('manara', { x: -31, y: 0, z: -88 }, { id: 'manara.sughra', height: 31, seed: 5151 });
    // أطلال بين البوّابة والمئذنة كي لا يكون البعد فراغًا
    world.spawn('bayt', { x: -13, y: 0, z: -72 }, { id: 'bayt-far-1', width: 13, depth: 11, height: 7, rotY: 0.3, seed: 8301 });
    world.spawn('bayt', { x: 26, y: 0, z: -84 }, { id: 'bayt-far-2', width: 15, depth: 12, height: 8, rotY: -0.5, seed: 8302 });
    world.spawn('jidar', { x: -2, y: 0, z: -92 }, { id: 'jidar-far', length: 26, height: 11, thickness: 2, rotY: 0.12, seed: 4600 });

    // ١٠) بيوت نصف مدفونة تلوح خلف المدخل — مدينة لا مبنى
    for (const h of HOUSES) {
      world.spawn('bayt', { x: h[0], y: 0, z: h[1] }, {
        id: `bayt-${Math.round(h[0])}-${Math.round(h[1])}`,
        width: h[2], depth: h[2] * 0.82, height: 5.6, rotY: h[3], seed: 8100 + Math.round(h[0]),
      });
    }

    // ١١) واحة المدخل: بئر ونخلتان — علامة راحة قبل الدخول
    world.spawn("bi'r", { x: 13, y: 0, z: 56 }, { id: 'bir.madkhal', seed: 6060 });
    world.spawn('shajara', { x: 17.5, y: 0, z: 59 }, { id: 'nakhla-1', height: 9.5, seed: 3311 });
    world.spawn('shajara', { x: 9.5, y: 0, z: 61 }, { id: 'nakhla-2', height: 7.8, seed: 3312 });

    // ١٢) السرد بالبيئة: لوح مكسور عند جذع نخلة ميتة
    world.addDecor(buildBrokenTablet(new THREE.Vector3(-6.5, 0.05, 33)));
    world.addDecor(buildDeadStump(new THREE.Vector3(-5.2, 0, 34.6)));

    // ١٣) حواجز المنطقة الصريحة — ما لا يصدّ من نفسه
    buildBounds(world);

    // ١٤) ركام حجارة متساقطة — القاعة منهارة لا مهجورة
    for (let i = 0; i < 26; i++) {
      const x = (rng() - 0.5) * (HALL_HALF_W * 1.75);
      const z = HALL_BACK + 6 + rng() * (HALL_FRONT - HALL_BACK - 6);
      if (Math.abs(x) < 4.5 && rng() < 0.7) continue; // اترك الممرّ سالكًا
      world.spawn('hajar', { x, y: 0, z }, {
        id: `rukam-${i}`, size: 0.9 + rng() * 2.3, seed: 900 + i, rotY: rng() * 6.28,
      });
    }

    t.flush();
  },

  restore(world: World): void {
    // الرمل يعود إلى كثبانه الأولى عند الرجوع، فيجب أن يُنحَت من جديد
    // وإلّا ابتلع الكثيبُ أرضَ القاعة وطفت الأبنية في الرمل.
    sculpt(world);
    world.terrain.flush();
    // الأختام تعود نائمة والبوّابة مختومة
    for (let i = 1; i <= KHATM_Z.length; i++) world.setGlow(`khatm-${i}`, 0.55);
    for (const id of ECHO_IDS) world.setGlow(id, 0.5);
  },

  /**
   * الصَّدى الضوئي — موجة تسري في الأعمدة من المدخل إلى البوّابة ثم تخفت.
   * ليست زينة: هي التي تخبر اللاعب أن هذا المكان **حيّ وينتظر**.
   */
  update(world: World, dt: number): void {
    echoClock += dt;
    const period = 7.5;
    const phase = (echoClock % period) / period;
    // الموجة تقطع القاعة في ثلث الدورة، ثم صمت
    const head = phase * 3.1;

    for (let i = 0; i < ECHO_IDS.length; i++) {
      const id = ECHO_IDS[i];
      if (!id) continue;
      const along = i / Math.max(1, ECHO_IDS.length - 1);
      const d = head - along;
      // نبضة ضيّقة تمرّ بالعمود ثم تتركه إلى سكونه
      const pulse = d > 0 && d < 0.34 ? Math.sin((d / 0.34) * Math.PI) : 0;
      world.setGlow(id, 0.5 + pulse * 2.4);
    }
  },
};

let echoClock = 0;

// ─────────────────────────────────────────────
// قطع المنطقة
// ─────────────────────────────────────────────

/**
 * نحت أرض المنطقة. مستقلّ عن `build` عمدًا: يُستدعى عند التركيب **وعند
 * الرجوع**، لأنّ الرجوع يعيد الرمل إلى كثبانه الأولى فيلزم نحته من جديد.
 * محدَّد تمامًا: نفس البذرة تعطي نفس الأرض في كل مرّة.
 */
function sculpt(world: World): void {
  const t = world.terrain;
  const rng = makeRng(0x5ada);

  // أرضية القاعة مستوية، والرمل يزحف عليها من الخارج
  t.levelArea(-HALL_HALF_W - 3, HALL_HALF_W + 3, HALL_BACK - 6, HALL_FRONT + 10, 0, 16);
  // كثيب يدخل من المدخل — الرمل يبتلع المدينة فعلًا.
  // مركزه خارج القاعة كي يبقى ممرّ الدخول سالكًا ويبقى المنظر الافتتاحي مفتوحًا.
  t.shape('raise', 0, HALL_FRONT + 18, 22, 5.4);
  t.shape('raise', -17, HALL_FRONT + 2, 13, 1.9);
  t.shape('raise', 16, HALL_FRONT - 2, 12, 1.4);
  // ركامات على أطراف القاعة تحت الجدران
  for (let z = HALL_BACK + 8; z < HALL_FRONT; z += 13) {
    t.shape('raise', -HALL_HALF_W + 3.5, z, 9, 1.5 + rng() * 0.9);
    t.shape('raise', HALL_HALF_W - 3.5, z + 6, 9, 1.4 + rng() * 0.9);
  }
  // انخفاض خفيف حول البوّابة — الماء والزمن حفرا هنا
  t.shape('lower', 0, HALL_BACK + 12, 16, 0.85);

  // الرمل بلغ أنصاف جدران البيوت نصف المدفونة
  for (const h of HOUSES) {
    t.shape('raise', h[0], h[1], h[2] * 0.95, 2.6);
  }
}

function buildSideWalls(world: World): void {
  const seg = 15;
  let seed = 4001;
  for (let z = HALL_BACK + 2; z < HALL_FRONT + seg; z += seg) {
    for (const side of [-1, 1]) {
      world.spawn('jidar', { x: side * HALL_HALF_W, y: 0, z }, {
        id: `jidar-${side < 0 ? 'y' : 'n'}-${Math.round(z)}`,
        length: seg + 0.6,
        height: WALL_H * (z > HALL_FRONT - seg ? 0.62 : 1),
        thickness: 2.2,
        rotY: Math.PI / 2,
        seed: seed++,
      });
    }
  }
}

/**
 * 🅱️ حواجز المنطقة — الوكيل ٢.
 *
 * أكثر بناء القاعة كيانات صلبة (`jidar` و`amood` و`bawwaba` و`bayt`) فتأخذ
 * حواجزها تلقائيًا من `World.build`. يبقى ما لا يصدّ من نفسه:
 *  · **الثغرتان** بين قائمتَي البوّابة وجدارَي الصدر — عرضهما متر ونصف،
 *    يكفيان لينسلّ منهما اللاعب إلى ما خلف البوّابة المختومة.
 *  · **جذع النخلة الميتة** — زينة بلا كيان.
 *  · **حدّ العالم**: سور غير مرئيّ حول المنطقة كلها، فلا يمشي اللاعب إلى
 *    الفراغ حيث لا أرض ولا ضباب يخفي الحافّة.
 */
function buildBounds(world: World): void {
  const c = world.colliders;
  const gateZ = HALL_BACK + 4;

  // الثغرتان عن يمين البوّابة وشمالها
  for (const side of [-1, 1]) {
    c.addBox({
      cx: side * 6.4, cy: WALL_H * 0.5, cz: gateZ,
      hx: 1.5, hy: WALL_H * 0.5, hz: 1.4,
    });
  }

  // جذع النخلة الميتة عند اللوح المكسور
  c.addCylinder({ cx: -5.2, cy: 1.1, cz: 34.6, radius: 0.45, hy: 1.15 });

  // حدّ العالم — أبعد من كل ما يُرى، وأعلى من أن يُتخطّى
  const X = 62;
  const ZN = -124;
  const ZF = 100;
  const H = 22;
  const midZ = (ZN + ZF) * 0.5;
  const halfZ = (ZF - ZN) * 0.5;
  c.addBox({ cx: -X, cy: H * 0.5, cz: midZ, hx: 1.5, hy: H * 0.5, hz: halfZ });
  c.addBox({ cx: X, cy: H * 0.5, cz: midZ, hx: 1.5, hy: H * 0.5, hz: halfZ });
  c.addBox({ cx: 0, cy: H * 0.5, cz: ZN, hx: X, hy: H * 0.5, hz: 1.5 });
  c.addBox({ cx: 0, cy: H * 0.5, cz: ZF, hx: X, hy: H * 0.5, hz: 1.5 });
}

/**
 * السقف: جذوع نخل ظاهرة تحمل ألواحًا حجرية، وقد انهار منه ثلاثة مواضع.
 * الثقوب هي التي تصنع أعمدة الضوء — العمارة هنا تخدم التوجيه لا الزينة.
 */
function buildRoof(rng: () => number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'saqf';

  const wood = new THREE.MeshStandardMaterial({
    color: PALETTE.palmWood, roughness: 0.92, metalness: 0, flatShading: true,
  });
  const slab = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.stone).multiplyScalar(0.62), roughness: 1, metalness: 0, flatShading: true,
  });

  const holes: Array<[number, number]> = [[26, 8], [2, 7.5]];
  const beamGeo = new THREE.CylinderGeometry(0.28, 0.33, HALL_HALF_W * 2 + 1.2, 7);
  beamGeo.rotateZ(Math.PI / 2);

  for (let z = ROOF_BACK; z < HALL_FRONT + 4; z += 1.9) {
    const inHole = holes.some((h) => Math.abs(z - h[0]) < h[1] * 0.5);
    if (inHole && rng() < 0.82) continue;

    const beam = new THREE.Mesh(beamGeo, wood);
    beam.position.set((rng() - 0.5) * 0.5, ROOF_Y + (rng() - 0.5) * 0.12, z);
    beam.rotation.y = (rng() - 0.5) * 0.02;
    beam.castShadow = true;
    beam.receiveShadow = true;
    g.add(beam);

    // اللوح الحجري فوق الجذوع
    if (rng() < 0.86) {
      const w = HALL_HALF_W * 2 - rng() * 5;
      const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, 1.75), slab);
      s.position.set((rng() - 0.5) * 3.4, ROOF_Y + 0.5, z);
      s.castShadow = true;
      s.receiveShadow = true;
      g.add(s);
    }
  }

  // حافّة الانهيار الكبرى: جذوع مقطوعة متدلّية حيث ينتهي السقف وتبدأ السماء
  for (let i = 0; i < 9; i++) {
    const len = 2.4 + rng() * 4.2;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.31, len, 6), wood);
    b.position.set(-HALL_HALF_W + 2 + i * 4.6 + rng() * 1.4, ROOF_Y - len * 0.4, ROOF_BACK - rng() * 1.4);
    b.rotation.set(1.15 + rng() * 0.5, rng() * 0.4 - 0.2, rng() * 0.4 - 0.2);
    b.castShadow = true;
    g.add(b);
  }

  // جذوع مكسورة متدلّية عند حواف الثقوب — الانهيار يجب أن يُرى
  for (const h of holes) {
    for (const side of [-1, 1]) {
      const len = 3 + rng() * 2.6;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, len, 6), wood);
      b.position.set(side * (2.5 + rng() * 5), ROOF_Y - len * 0.34, h[0] + (rng() - 0.5) * h[1] * 0.7);
      b.rotation.set(rng() * 0.5 - 0.25, rng() * 3, side * (0.8 + rng() * 0.5));
      b.castShadow = true;
      g.add(b);
    }
  }

  return g;
}

/** لوح مكسور — كل ما نحتاجه لنقول إن أحدًا كان هنا وفشل. */
function buildBrokenTablet(at: THREE.Vector3): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(at);
  g.name = 'lawh-maksur';

  const woodMat = new THREE.MeshStandardMaterial({
    color: PALETTE.palmWood, roughness: 0.88, metalness: 0, flatShading: true,
  });
  const inkMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(PALETTE.glow).multiplyScalar(0.5), toneMapped: false,
  });

  // نصفان متباعدان في الرمل
  const a = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.95), woodMat);
  a.position.set(0, 0.03, 0);
  a.rotation.set(0.06, 0.3, 0.12);
  a.castShadow = true;
  g.add(a);

  const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.72), woodMat);
  b.position.set(0.78, 0.02, 0.35);
  b.rotation.set(-0.1, -0.75, -0.08);
  b.castShadow = true;
  g.add(b);

  // أثر نقش باهت لم يكتمل
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.008, 0.035), inkMat);
    m.position.set(0.02, 0.062, -0.3 + i * 0.19);
    m.rotation.y = 0.3;
    g.add(m);
  }
  return g;
}

/** جذع نخلة ميتة — الواحة التي جفّت. */
function buildDeadStump(at: THREE.Vector3): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.palmWood).multiplyScalar(0.7),
    roughness: 1, metalness: 0, flatShading: true,
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 2.3, 7), mat);
  m.position.copy(at).add(new THREE.Vector3(0, 1.0, 0));
  m.rotation.set(0.16, 0, 0.11);
  m.castShadow = true;
  m.name = 'nakhla-mayta';
  return m;
}
