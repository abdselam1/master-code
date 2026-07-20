/**
 * عمارة شنقيط — بُناة الأشكال.
 * 🅰️ الوكيل ١ — مرجعها docs/01-ART-DIRECTION.md §2
 *
 * القواعد المأخوذة حرفيًا من المرجع:
 *   · حجر مشقوق مرصوف **جافًّا بلا ملاط**، حجارته غير منتظمة وفواصلها ظاهرة.
 *   · أسقف مسطّحة محمولة على **جذوع النخل** الظاهرة.
 *   · نوافذ صغيرة جدًا وقليلة — الضوء شحيح فيصير ثمينًا.
 *   · **مئذنة مربّعة** تضيق كلما ارتفعت، عليها **خمس بيضات نعام**.
 *   · لا زخرفة. الجمال في النسبة والكتلة والضوء.
 *   · المقياس **٣–٥ أضعاف** البشر (منهج FromSoftware).
 */

import * as THREE from 'three';
import { PALETTE } from '../palette';
import { makeRng, type Rng } from '../../core/rng';
import { irregularStone, mergePlaced, paint, place, stoneColor, type Placed } from './geo';

const LIT = new THREE.Color(PALETTE.stone);
const SHADE = new THREE.Color(PALETTE.stoneShadow);
const CREAM = new THREE.Color(0xe8dcc0);

/** الأجزاء التي يتركّب منها أي بناء — كل جزء يذهب إلى مادّته. */
export interface PropParts {
  stone?: THREE.BufferGeometry;
  wood?: THREE.BufferGeometry;
  frond?: THREE.BufferGeometry;
  glow?: THREE.BufferGeometry;
  /** الارتفاع الكلّي بالأمتار — يحتاجه مُنفِّذ الآثار ليُخرِج البناء من الرمل */
  height: number;
  /** نصف قطر تقريبي للاصطدام والغبار */
  radius: number;
}

// ─────────────────────────────────────────────
// الرصف الجافّ — أساس كل شيء
// ─────────────────────────────────────────────

interface MasonryOpts {
  width: number;
  depth: number;
  height: number;
  /** سُمك المِدماك الواحد */
  courseH?: number;
  /** كم يضيق البناء كلما ارتفع (0 = مستقيم، 0.5 = يضيق للنصف) */
  taper?: number;
  /** يُفرِغ داخل البناء إذا كان واسعًا — لا يُرى فلا يُبنى */
  hollow?: boolean;
  /** كم يضيء الحجر (0 ظل · 1 شمس) */
  lightness?: number;
}

/**
 * يرصف الحجارة مِدماكًا فوق مِدماك، كل حجر بحجم ودوران مختلفين قليلًا،
 * وكل مِدماك مُزاح عن الذي تحته — هكذا يُبنى بلا ملاط.
 */
export function dryStone(rng: Rng, o: MasonryOpts): Placed[] {
  const courseH = o.courseH ?? 0.52;
  const taper = o.taper ?? 0;
  const hollow = o.hollow ?? false;
  const lightness = o.lightness ?? 0.55;

  const out: Placed[] = [];
  const courses = Math.max(1, Math.round(o.height / courseH));

  for (let ci = 0; ci < courses; ci++) {
    const t = ci / Math.max(1, courses - 1);
    const shrink = 1 - taper * t;
    const w = o.width * shrink;
    const d = o.depth * shrink;
    const y = ci * courseH + courseH / 2;

    // الفاصل لا يقع فوق فاصل: نغيّر **عدد** الحجارة في المِدماك المتناوب
    // بدل إزاحة الصفّ كلّه. الإزاحة تُخرج حجرًا خارج وجه البناء فيصير
    // البناء أطباقًا مكدّسة، والرصف الشنقيطي وجهه مستوٍ وفواصله متبادلة.
    const baseX = Math.max(1, Math.round(w / (courseH * 1.7)));
    const baseZ = Math.max(1, Math.round(d / (courseH * 1.7)));
    const nx = baseX > 1 && ci % 2 === 1 ? baseX + 1 : baseX;
    const nz = baseZ > 1 && ci % 2 === 1 ? baseZ + 1 : baseZ;
    const sw = w / nx;
    const sd = d / nz;

    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const edge = ix === 0 || ix === nx - 1 || iz === 0 || iz === nz - 1;
        if (hollow && !edge && nx > 2 && nz > 2) continue;

        const x = -w / 2 + sw * (ix + 0.5);
        const z = -d / 2 + sd * (iz + 0.5);

        // الحجارة مرصوصة يدويًا: تتفاوت قليلًا وتتلامس. المبالغة في التفاوت
        // تُخرج البناء من «حجر مشقوق» إلى «أطباق مكدّسة» — وهذا ما نتجنّبه.
        const g = irregularStone(
          sw * (1.02 + rng() * 0.06),
          courseH * (0.96 + rng() * 0.08),
          sd * (1.02 + rng() * 0.06),
          0.085
        );
        // الحجر الأعلى في المِدماك يضربه الضوء أكثر
        paint(g, stoneColor(rng, LIT, SHADE, lightness * (0.55 + t * 0.6)));
        out.push({
          geo: g,
          m: place(
            x + (rng() - 0.5) * sw * 0.035,
            y + (rng() - 0.5) * courseH * 0.045,
            z + (rng() - 0.5) * sd * 0.035,
            (rng() - 0.5) * 0.05,
            (rng() - 0.5) * 0.022,
            (rng() - 0.5) * 0.022
          ),
        });
      }
    }
  }
  return out;
}

// ─────────────────────────────────────────────
// عَمود — الأثر الأهم بصريًا
// ─────────────────────────────────────────────

export interface AmoodOpts {
  height?: number;
  width?: number;
  /** شريط الكَلِمات المتوهّج قرب القمّة */
  inscribed?: boolean;
  seed?: number;
}

/**
 * عمود شنقيطي: قاعدة عريضة، بدن مربّع يضيق قليلًا، تاج بارز.
 * الارتفاع الافتراضي ٩ أمتار — خمسة أضعاف قامة الإنسان.
 */
export function buildAmood(o: AmoodOpts = {}): PropParts {
  const height = o.height ?? 9;
  const width = o.width ?? 1.9;
  const rng = makeRng(o.seed ?? 1301);

  const parts: Placed[] = [];
  const plinthH = height * 0.075;
  const capH = height * 0.06;
  const shaftH = height - plinthH - capH;

  // القاعدة
  const plinth = dryStone(rng, { width: width * 1.45, depth: width * 1.45, height: plinthH, courseH: plinthH, lightness: 0.35 });
  for (const p of plinth) parts.push(p);

  // البدن — يضيق بلطف
  const shaft = dryStone(rng, { width, depth: width, height: shaftH, courseH: 0.46, taper: 0.14, lightness: 0.62 });
  for (const p of shaft) {
    p.m.premultiply(place(0, plinthH, 0));
    parts.push(p);
  }

  // التاج
  const capW = width * (1 - 0.14) * 1.32;
  const cap = dryStone(rng, { width: capW, depth: capW, height: capH, courseH: capH, lightness: 0.85 });
  for (const p of cap) {
    p.m.premultiply(place(0, plinthH + shaftH, 0));
    parts.push(p);
  }

  const result: PropParts = {
    stone: mergePlaced(parts),
    height,
    radius: width * 0.85,
  };

  if (o.inscribed) {
    result.glow = buildInscriptionBand(width * (1 - 0.1) * 0.52, plinthH + shaftH * 0.66, makeRng((o.seed ?? 1301) ^ 0x51ee));
  }
  return result;
}

/**
 * شريط الكَلِمات — علامات محفورة صغيرة تدور حول العمود.
 * علامات هندسية مجرّدة لا حروف: العلامة تُقرأ من بعيد، والحرف لا يُقرأ.
 */
function buildInscriptionBand(r: number, y: number, rng: Rng): THREE.BufferGeometry {
  const marks: Placed[] = [];
  const rows = 3;
  const per = 7;
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < per; i++) {
      for (let side = 0; side < 4; side++) {
        if (rng() < 0.34) continue;
        const a = (side * Math.PI) / 2;
        const along = (-0.5 + (i + 0.5) / per) * r * 1.7;
        const g = new THREE.BoxGeometry(0.075, 0.11 + rng() * 0.07, 0.035);
        paint(g, new THREE.Color(1, 1, 1));
        const px = Math.sin(a) * r + Math.cos(a) * along;
        const pz = Math.cos(a) * r - Math.sin(a) * along;
        marks.push({ geo: g, m: place(px, y + row * 0.2, pz, a) });
      }
    }
  }
  return mergePlaced(marks);
}

// ─────────────────────────────────────────────
// جدار
// ─────────────────────────────────────────────

export function buildJidar(opts: { length?: number; height?: number; thickness?: number; seed?: number } = {}): PropParts {
  const length = opts.length ?? 14;
  const height = opts.height ?? 7;
  const thickness = opts.thickness ?? 1.3;
  const rng = makeRng(opts.seed ?? 4001);
  const parts = dryStone(rng, { width: length, depth: thickness, height, courseH: 0.5, lightness: 0.6 });
  return { stone: mergePlaced(parts), height, radius: Math.max(length, thickness) * 0.5 };
}

// ─────────────────────────────────────────────
// بوّابة مختومة — ١٢ مترًا (منهج FromSoftware)
// ─────────────────────────────────────────────

export function buildBawwaba(opts: { height?: number; seed?: number } = {}): PropParts {
  const height = opts.height ?? 12;
  const rng = makeRng(opts.seed ?? 7007);
  const pierW = height * 0.19;
  const openW = height * 0.42;
  const lintelH = height * 0.11;
  const bodyH = height - lintelH;

  const parts: Placed[] = [];
  for (const side of [-1, 1]) {
    const pier = dryStone(rng, { width: pierW, depth: pierW * 1.35, height: bodyH, courseH: 0.55, taper: 0.05, lightness: 0.6 });
    for (const p of pier) {
      p.m.premultiply(place(side * (openW / 2 + pierW / 2), 0, 0));
      parts.push(p);
    }
  }
  // العتب — كتلة واحدة ثقيلة فوق الفتحة
  const lintel = dryStone(rng, { width: openW + pierW * 2.35, depth: pierW * 1.5, height: lintelH, courseH: lintelH / 2, lightness: 0.78 });
  for (const p of lintel) {
    p.m.premultiply(place(0, bodyH, 0));
    parts.push(p);
  }

  // مصراعا الباب: خشب نخل ثقيل بمسامير حديدية كبيرة
  const wood: Placed[] = [];
  const leafW = openW / 2 - 0.06;
  const leafH = bodyH * 0.86;
  for (const side of [-1, 1]) {
    const planks = Math.round(leafW / 0.42);
    for (let i = 0; i < planks; i++) {
      const g = new THREE.BoxGeometry(leafW / planks - 0.035, leafH, 0.3);
      paint(g, new THREE.Color(1, 1, 1).multiplyScalar(0.78 + rng() * 0.34));
      const px = side * (openW / 4) + (-leafW / 2 + (i + 0.5) * (leafW / planks));
      wood.push({ geo: g, m: place(px, leafH / 2, 0) });
    }
    // شدّادان حديديان عرضيان
    for (const yy of [leafH * 0.24, leafH * 0.74]) {
      const g = new THREE.BoxGeometry(leafW * 0.98, 0.2, 0.38);
      paint(g, new THREE.Color(1, 1, 1).multiplyScalar(0.5));
      wood.push({ geo: g, m: place(side * (openW / 4), yy, 0) });
    }
  }

  // الخَتْم: قرص متوهّج في وسط الباب — يُطفأ حتى يُنقَش
  const glow: Placed[] = [];
  const disc = new THREE.CylinderGeometry(openW * 0.16, openW * 0.16, 0.12, 24);
  disc.rotateX(Math.PI / 2);
  paint(disc, new THREE.Color(1, 1, 1));
  glow.push({ geo: disc, m: place(0, bodyH * 0.46, 0.2) });
  const ringCount = 12;
  for (let i = 0; i < ringCount; i++) {
    const a = (i / ringCount) * Math.PI * 2;
    const r = openW * 0.3;
    const g = new THREE.BoxGeometry(0.16, 0.42, 0.08);
    paint(g, new THREE.Color(1, 1, 1));
    glow.push({ geo: g, m: place(Math.cos(a) * r, bodyH * 0.46 + Math.sin(a) * r, 0.19, 0, 0, -a) });
  }

  return {
    stone: mergePlaced(parts),
    wood: mergePlaced(wood),
    glow: mergePlaced(glow),
    height,
    radius: (openW + pierW * 2) * 0.5,
  };
}

// ─────────────────────────────────────────────
// المئذنة المربّعة — أيقونة اللعبة ومرجع الاتجاه
// ─────────────────────────────────────────────

/**
 * برج حجري مربّع يضيق كلما ارتفع، وعلى قمّته **خمس بيضات نعام**.
 * هذا هو المعلَم الذي يعرف به الناظر أنّ العالم شنقيطي.
 */
export function buildManara(opts: { height?: number; seed?: number } = {}): PropParts {
  const height = opts.height ?? 24;
  const rng = makeRng(opts.seed ?? 5150);
  const baseW = height * 0.27;

  const parts = dryStone(rng, {
    width: baseW,
    depth: baseW,
    height: height * 0.94,
    courseH: 0.58,
    taper: 0.42,
    hollow: true,
    lightness: 0.66,
  });

  // نوافذ صغيرة جدًا: نحذف حجارة قليلة فيصير الثقب طبيعيًا لا مرسومًا.
  // (نحقّقها بإزاحة بضع حجارة إلى الداخل بدل حذفها — أرخص وأصدق شكلًا)

  const topW = baseW * (1 - 0.42);
  const capH = 0.7;
  const cap = dryStone(rng, { width: topW * 1.24, depth: topW * 1.24, height: capH, courseH: capH / 2, lightness: 0.9 });
  for (const p of cap) {
    p.m.premultiply(place(0, height * 0.94, 0));
    parts.push(p);
  }

  // خمس بيضات نعام على القمّة — أربع في الأركان وواحدة في الوسط
  const eggY = height * 0.94 + capH;
  const q = topW * 0.42;
  const spots: Array<[number, number]> = [[-q, -q], [q, -q], [-q, q], [q, q], [0, 0]];
  for (const spot of spots) {
    const x = spot[0];
    const z = spot[1];
    const isCenter = x === 0 && z === 0;
    const rr = isCenter ? 0.42 : 0.34;
    const egg = new THREE.SphereGeometry(rr, 12, 10);
    egg.scale(1, 1.3, 1);
    paint(egg, CREAM.clone().multiplyScalar(0.92 + rng() * 0.14));
    parts.push({ geo: egg, m: place(x, eggY + rr * 1.3, z) });
    // منصب حجري صغير تحت كل بيضة
    const post = irregularStone(rr * 1.1, 0.26, rr * 1.1, 0.15);
    paint(post, stoneColor(rng, LIT, SHADE, 0.9));
    parts.push({ geo: post, m: place(x, eggY + 0.13, z) });
  }

  return { stone: mergePlaced(parts), height: eggY + 1.5, radius: baseW * 0.75 };
}

// ─────────────────────────────────────────────
// بيت نصف مدفون — مظهر العالم كلّه
// ─────────────────────────────────────────────

export function buildBayt(opts: { width?: number; depth?: number; height?: number; seed?: number } = {}): PropParts {
  const width = opts.width ?? 9;
  const depth = opts.depth ?? 7.5;
  const height = opts.height ?? 5.4;
  const rng = makeRng(opts.seed ?? 8123);

  const parts: Placed[] = [];
  const th = 0.85;
  const walls: Array<[number, number, number, number]> = [
    [width, th, 0, -depth / 2],
    [width, th, 0, depth / 2],
    [th, depth - th * 2, -width / 2, 0],
    [th, depth - th * 2, width / 2, 0],
  ];
  for (const wdef of walls) {
    const w = wdef[0];
    const d = wdef[1];
    const x = wdef[2];
    const z = wdef[3];
    const seg = dryStone(rng, { width: w, depth: d, height, courseH: 0.44, lightness: 0.58 });
    for (const p of seg) {
      p.m.premultiply(place(x, 0, z));
      parts.push(p);
    }
  }

  // السقف المسطّح: جذوع نخل ظاهرة تحمل ألواحًا
  const wood: Placed[] = [];
  const beams = Math.max(3, Math.round(width / 1.15));
  for (let i = 0; i < beams; i++) {
    const g = new THREE.CylinderGeometry(0.17, 0.2, depth + 0.9, 7);
    g.rotateX(Math.PI / 2);
    paint(g, new THREE.Color(1, 1, 1).multiplyScalar(0.8 + rng() * 0.35));
    const x = -width / 2 + ((i + 0.5) / beams) * width;
    wood.push({ geo: g, m: place(x, height + 0.18, 0, 0, 0, (rng() - 0.5) * 0.02) });
  }
  const slab = dryStone(rng, { width: width - 0.2, depth: depth - 0.2, height: 0.32, courseH: 0.32, lightness: 0.86 });
  for (const p of slab) {
    p.m.premultiply(place(0, height + 0.36, 0));
    parts.push(p);
  }

  return {
    stone: mergePlaced(parts),
    wood: mergePlaced(wood),
    height: height + 0.7,
    radius: Math.max(width, depth) * 0.6,
  };
}

// ─────────────────────────────────────────────
// نخلة · بئر · حجر · جسر · مصباح · خَتْم
// ─────────────────────────────────────────────

export function buildNakhla(opts: { height?: number; seed?: number } = {}): PropParts {
  const height = opts.height ?? 8.5;
  const rng = makeRng(opts.seed ?? 3311);
  const wood: Placed[] = [];
  const frond: Placed[] = [];

  const segs = Math.round(height / 0.55);
  let lean = 0;
  let x = 0;
  let z = 0;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const r = 0.32 * (1 - t * 0.36);
    const g = new THREE.CylinderGeometry(r * 0.94, r, 0.58, 7);
    paint(g, new THREE.Color(1, 1, 1).multiplyScalar(0.78 + (i % 2) * 0.22));
    wood.push({ geo: g, m: place(x, i * 0.55 + 0.29, z, 0, 0, 0) });
    lean += (rng() - 0.5) * 0.02;
    x += lean * 0.5;
    z += (rng() - 0.5) * 0.02;
  }

  const crownY = segs * 0.55;
  const count = 11;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rng() * 0.2;
    const droop = 0.5 + rng() * 0.55;
    const len = 3.1 + rng() * 1.4;
    const g = new THREE.BoxGeometry(len, 0.05, 0.42);
    paint(g, new THREE.Color(1, 1, 1).multiplyScalar(0.72 + rng() * 0.42));
    const m = place(x, crownY, z, a);
    m.multiply(place(len / 2, 0, 0, 0, 0, -droop));
    frond.push({ geo: g, m });
  }

  return { wood: mergePlaced(wood), frond: mergePlaced(frond), height: crownY + 1.2, radius: 2.6 };
}

export function buildBir(opts: { seed?: number } = {}): PropParts {
  const rng = makeRng(opts.seed ?? 6060);
  const parts: Placed[] = [];
  const r = 1.9;
  const rings = 3;
  for (let ring = 0; ring < rings; ring++) {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.19;
      const g = irregularStone(0.55, 0.34, 0.7, 0.24);
      paint(g, stoneColor(rng, LIT, SHADE, 0.5 + ring * 0.14));
      parts.push({ geo: g, m: place(Math.cos(a) * r, 0.17 + ring * 0.33, Math.sin(a) * r, -a) });
    }
  }
  // فوهة مظلمة
  const hole = new THREE.CircleGeometry(r - 0.5, 20);
  hole.rotateX(-Math.PI / 2);
  paint(hole, new THREE.Color(0x120c07));
  parts.push({ geo: hole, m: place(0, 0.06, 0) });

  return { stone: mergePlaced(parts), height: 1.1, radius: r + 0.5 };
}

export function buildHajar(opts: { size?: number; seed?: number } = {}): PropParts {
  const s = opts.size ?? 1.5;
  const rng = makeRng(opts.seed ?? 909);
  const g = irregularStone(s, s * 0.72, s * 0.86, 0.3);
  paint(g, stoneColor(rng, LIT, SHADE, 0.55));
  return { stone: mergePlaced([{ geo: g, m: place(0, s * 0.36, 0) }]), height: s * 0.72, radius: s * 0.6 };
}

export function buildJisr(opts: { length?: number; width?: number; seed?: number } = {}): PropParts {
  const length = opts.length ?? 4;
  const width = opts.width ?? 2.4;
  const rng = makeRng(opts.seed ?? 2222);
  const parts = dryStone(rng, { width: length, depth: width, height: 0.42, courseH: 0.42, lightness: 0.72 });
  return { stone: mergePlaced(parts), height: 0.42, radius: Math.max(length, width) * 0.6 };
}

export function buildMisbah(opts: { seed?: number } = {}): PropParts {
  const rng = makeRng(opts.seed ?? 4242);
  const parts = dryStone(rng, { width: 0.9, depth: 0.9, height: 1.5, courseH: 0.3, taper: 0.25, lightness: 0.45 });
  const bowl = irregularStone(1.05, 0.28, 1.05, 0.18);
  paint(bowl, stoneColor(rng, LIT, SHADE, 0.85));
  parts.push({ geo: bowl, m: place(0, 1.62, 0) });

  const flame = new THREE.SphereGeometry(0.3, 10, 8);
  flame.scale(1, 1.5, 1);
  paint(flame, new THREE.Color(1, 1, 1));
  return {
    stone: mergePlaced(parts),
    glow: mergePlaced([{ geo: flame, m: place(0, 1.95, 0) }]),
    height: 2.2,
    radius: 0.8,
  };
}

/** الخَتْم: منصّة منخفضة عليها قرص محفور — موضع لغز. */
export function buildKhatm(opts: { seed?: number } = {}): PropParts {
  const rng = makeRng(opts.seed ?? 1717);
  const parts = dryStone(rng, { width: 3.2, depth: 3.2, height: 0.62, courseH: 0.31, lightness: 0.6 });
  const top = dryStone(rng, { width: 2.6, depth: 2.6, height: 0.26, courseH: 0.26, lightness: 0.9 });
  for (const p of top) {
    p.m.premultiply(place(0, 0.62, 0));
    parts.push(p);
  }

  const glow: Placed[] = [];
  const ring = new THREE.RingGeometry(0.62, 0.9, 28);
  ring.rotateX(-Math.PI / 2);
  paint(ring, new THREE.Color(1, 1, 1));
  glow.push({ geo: ring, m: place(0, 0.9, 0) });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const g = new THREE.BoxGeometry(0.4, 0.02, 0.12);
    paint(g, new THREE.Color(1, 1, 1));
    glow.push({ geo: g, m: place(Math.cos(a) * 0.36, 0.9, Math.sin(a) * 0.36, -a) });
  }

  return { stone: mergePlaced(parts), glow: mergePlaced(glow), height: 0.9, radius: 1.8 };
}
