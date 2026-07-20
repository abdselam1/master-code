/**
 * حواجز العالم — الحجر يصدّ.
 * 🅱️ **الوكيل ٢ يملك هذا الملف.**
 *
 * ما ينفَّذ هنا:
 *  · مخزن حواجز (صندوق محاذٍ للمحاور + صندوق مُدار حول ص + أسطوانة).
 *  · شبكة تقسيم مكانية بخليّة ٤ أمتار حتى لا نفحص كل حاجز في كل إطار.
 *  · حلّ كبسولة اللاعب مع **الانزلاق** على السطح، وتكرار الحلّ ثلاثًا
 *    كي لا يعلق في الزوايا بين حاجزين.
 *  · تقطيع الخطوة الطويلة إلى قِطَع أقصر من نصف القطر — فلا ينفذ من جدار رقيق
 *    إذا طال الإطار أو أسرع الركض.
 *  · `cameraDistance` بإلقاء شعاع من العين إلى الخلف.
 *  · `standHeight` للأسطح التي يُمشى عليها (الجسر).
 *  · `clear()` عند تفريغ المنطقة — وإلّا تراكمت الحواجز عبر الدخولات.
 */

import * as THREE from 'three';
import type { Collider, SlideResult } from '../player/seams';

/** ضلع خليّة الشبكة المكانية بالأمتار. */
const CELL = 4;
/** ما ارتفع عن قدم اللاعب بأقلّ من هذا يُتخطّى: درج وعتبة وركام منخفض. */
const STEP_UP = 0.4;
/** طول اللاعب — ما علا رأسَه لا يصدّه. */
const PLAYER_HEIGHT = 1.8;
/** هامش الكاميرا عن الحجر. */
const CAM_MARGIN = 0.3;
/** كم مرّة يُعاد الحلّ في الخطوة الواحدة (الزوايا تحتاج أكثر من مرّة). */
const SOLVE_PASSES = 3;

interface BlockerBase {
  /** معرّف الكيان صاحب الحاجز — لإزالته أو تحريكه معه. */
  id?: string;
  /** سطح يُمشى عليه لا يصدّ (الجسر): يُقرأ في `standHeight` لا في `resolveXZ`. */
  walkable?: boolean;
  /** الخلايا التي أُدرج فيها — داخليّ، لا يُكتب من خارج هذا الملف. */
  cells?: string[];
}

export interface BoxCollider extends BlockerBase {
  kind: 'box';
  /** المركز */
  cx: number; cy: number; cz: number;
  /** أنصاف الأبعاد */
  hx: number; hy: number; hz: number;
  /** الدوران حول محور ص (رادِيان) */
  rotY: number;
}

export interface CylinderCollider extends BlockerBase {
  kind: 'cylinder';
  cx: number; cy: number; cz: number;
  radius: number;
  /** نصف الارتفاع */
  hy: number;
}

export type Blocker = BoxCollider | CylinderCollider;

export class WorldColliders implements Collider {
  private readonly blockers: Blocker[] = [];
  private readonly byId = new Map<string, Blocker[]>();
  private readonly grid = new Map<string, Blocker[]>();
  /** يُعاد استعماله كل استعلام — لا تخصيص في الحلقة الساخنة. */
  private readonly scratch: Blocker[] = [];
  private readonly seen = new Set<Blocker>();

  add(b: Blocker): Blocker {
    this.blockers.push(b);
    if (b.id !== undefined) {
      const list = this.byId.get(b.id);
      if (list) list.push(b);
      else this.byId.set(b.id, [b]);
    }
    this.index(b);
    return b;
  }

  /** صندوق محاذٍ أو مُدار — الطريق القصير الذي تستعمله المناطق. */
  addBox(o: {
    cx: number; cy: number; cz: number;
    hx: number; hy: number; hz: number;
    rotY?: number; id?: string; walkable?: boolean;
  }): Blocker {
    return this.add({
      kind: 'box',
      cx: o.cx, cy: o.cy, cz: o.cz,
      hx: Math.abs(o.hx), hy: Math.abs(o.hy), hz: Math.abs(o.hz),
      rotY: o.rotY ?? 0,
      id: o.id,
      walkable: o.walkable,
    });
  }

  addCylinder(o: {
    cx: number; cy: number; cz: number;
    radius: number; hy: number; id?: string; walkable?: boolean;
  }): Blocker {
    return this.add({
      kind: 'cylinder',
      cx: o.cx, cy: o.cy, cz: o.cz,
      radius: Math.abs(o.radius), hy: Math.abs(o.hy),
      id: o.id, walkable: o.walkable,
    });
  }

  /** يشتقّ صندوقًا من صندوق إحاطة كائن ثلاثي الأبعاد. */
  addFromObject(object: THREE.Object3D, rotY = 0, id?: string): void {
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return;
    const c = box.getCenter(new THREE.Vector3());
    const s = box.getSize(new THREE.Vector3());
    this.add({
      kind: 'box',
      cx: c.x, cy: c.y, cz: c.z,
      hx: s.x * 0.5, hy: s.y * 0.5, hz: s.z * 0.5,
      rotY,
      id,
    });
  }

  /** يزيل كل حواجز كيان. يُستدعى مع `hardRemove`. */
  remove(id: string): void {
    const list = this.byId.get(id);
    if (!list) return;
    for (const b of list) {
      this.unindex(b);
      const i = this.blockers.indexOf(b);
      if (i >= 0) this.blockers.splice(i, 1);
    }
    this.byId.delete(id);
  }

  /**
   * ينقل حواجز كيان إلى قاعدة جديدة. `baseY` أرضيّة الكيان لا مركزه:
   * الارتفاع يبقى كما هو ويُعاد حساب المركز منه.
   */
  moveTo(id: string, x: number, baseY: number, z: number): void {
    const list = this.byId.get(id);
    if (!list) return;
    for (const b of list) {
      this.unindex(b);
      b.cx = x;
      b.cz = z;
      b.cy = baseY + b.hy;
      this.index(b);
    }
  }

  clear(): void {
    this.blockers.length = 0;
    this.byId.clear();
    this.grid.clear();
  }

  get count(): number {
    return this.blockers.length;
  }

  /** قراءة فقط — للاختبارات والتصحيح البصري. */
  all(): readonly Blocker[] {
    return this.blockers;
  }

  // ── الشبكة المكانية ─────────────────────────────

  /** صندوق الإحاطة الأفقي للحاجز في فضاء العالم (بعد الدوران). */
  private extentXZ(b: Blocker): { ex: number; ez: number } {
    if (b.kind === 'cylinder') return { ex: b.radius, ez: b.radius };
    const c = Math.abs(Math.cos(b.rotY));
    const s = Math.abs(Math.sin(b.rotY));
    return { ex: b.hx * c + b.hz * s, ez: b.hx * s + b.hz * c };
  }

  private index(b: Blocker): void {
    const { ex, ez } = this.extentXZ(b);
    const x0 = Math.floor((b.cx - ex) / CELL);
    const x1 = Math.floor((b.cx + ex) / CELL);
    const z0 = Math.floor((b.cz - ez) / CELL);
    const z1 = Math.floor((b.cz + ez) / CELL);
    const cells: string[] = [];
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const key = ix + ',' + iz;
        const cell = this.grid.get(key);
        if (cell) cell.push(b);
        else this.grid.set(key, [b]);
        cells.push(key);
      }
    }
    b.cells = cells;
  }

  private unindex(b: Blocker): void {
    if (!b.cells) return;
    for (const key of b.cells) {
      const cell = this.grid.get(key);
      if (!cell) continue;
      const i = cell.indexOf(b);
      if (i >= 0) cell.splice(i, 1);
      if (cell.length === 0) this.grid.delete(key);
    }
    b.cells = undefined;
  }

  /** كل حاجز قد يمسّ دائرة (x,z,r). يُعاد نفس المصفوفة كل مرّة. */
  private query(x: number, z: number, r: number): Blocker[] {
    const out = this.scratch;
    out.length = 0;
    this.seen.clear();
    const x0 = Math.floor((x - r) / CELL);
    const x1 = Math.floor((x + r) / CELL);
    const z0 = Math.floor((z - r) / CELL);
    const z1 = Math.floor((z + r) / CELL);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const cell = this.grid.get(ix + ',' + iz);
        if (!cell) continue;
        for (const b of cell) {
          if (this.seen.has(b)) continue;
          this.seen.add(b);
          out.push(b);
        }
      }
    }
    return out;
  }

  // ── حلّ الحركة ─────────────────────────────

  /** هل يصدّ هذا الحاجز لاعبًا قدمه عند `y`؟ */
  private blocks(b: Blocker, y: number): boolean {
    if (b.walkable) return false;
    const top = b.cy + b.hy;
    const bottom = b.cy - b.hy;
    // عتبة أو درج: ما ارتفع عن القدم بأقلّ من ٠٫٤ م يُتخطّى ولا يصدّ
    if (top <= y + STEP_UP) return false;
    // ما علا فوق الرأس لا يصدّ
    if (bottom >= y + PLAYER_HEIGHT) return false;
    return true;
  }

  resolveXZ(fx: number, fz: number, tx: number, tz: number, radius: number, y: number): SlideResult {
    const dx = tx - fx;
    const dz = tz - fz;
    const dist = Math.hypot(dx, dz);

    // تقطيع الخطوة: لا نقفز أبعد من نصف قطر اللاعب في المرّة الواحدة،
    // وإلّا نفذ من جدار رقيق حين يطول الإطار.
    const stride = Math.max(0.08, radius * 0.75);
    const steps = Math.max(1, Math.min(16, Math.ceil(dist / stride)));

    let x = fx;
    let z = fz;
    let hit = false;
    let nx = 0;
    let nz = 0;

    for (let s = 0; s < steps; s++) {
      x += dx / steps;
      z += dz / steps;

      // `query` يعيد استعمال مصفوفته — ولا استعلام آخر داخل حلقة الحلّ
      const cands = this.query(x, z, radius + CELL * 0.5);
      if (cands.length === 0) continue;

      for (let pass = 0; pass < SOLVE_PASSES; pass++) {
        let pushed = false;
        for (const b of cands) {
          if (!this.blocks(b, y)) continue;
          const p = pushOut(b, x, z, radius);
          if (!p) continue;
          x = p.x;
          z = p.z;
          nx += p.nx;
          nz += p.nz;
          hit = true;
          pushed = true;
        }
        if (!pushed) break;
      }
    }

    if (hit) {
      const len = Math.hypot(nx, nz);
      if (len > 1e-6) {
        nx /= len;
        nz /= len;
      } else {
        // زاوية متقابلة ألغت طبيعيّيها — خُذ اتجاه الرجوع
        const back = Math.hypot(dx, dz);
        nx = back > 1e-6 ? -dx / back : 0;
        nz = back > 1e-6 ? -dz / back : 1;
      }
    }

    return { x, z, hit, nx, nz };
  }

  // ── الكاميرا ─────────────────────────────

  cameraDistance(eye: THREE.Vector3, dir: THREE.Vector3, want: number): number {
    if (want <= 0) return want;
    const dx = dir.x;
    const dy = dir.y;
    const dz = dir.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return want;
    const ux = dx / len;
    const uy = dy / len;
    const uz = dz / len;

    // مرشّحون على امتداد الشعاع: عيّنات كل نصف خليّة تكفي لمدار ٥ أمتار
    const samples = Math.max(2, Math.ceil(want / (CELL * 0.5)) + 1);
    const cands: Blocker[] = [];
    const seen = new Set<Blocker>();
    for (let i = 0; i <= samples; i++) {
      const t = (want * i) / samples;
      const near = this.query(eye.x + ux * t, eye.z + uz * t, CELL * 0.5);
      for (const b of near) {
        if (seen.has(b)) continue;
        seen.add(b);
        cands.push(b);
      }
    }

    let best = want;
    for (const b of cands) {
      const t = rayHit(b, eye.x, eye.y, eye.z, ux, uy, uz, want);
      if (t !== null && t < best) best = t;
    }
    if (best >= want) return want;
    return Math.max(0.35, best - CAM_MARGIN);
  }

  // ── الوقوف ─────────────────────────────

  standHeight(x: number, z: number, y: number): number | null {
    const near = this.query(x, z, 0.6);
    let best: number | null = null;
    for (const b of near) {
      if (!b.walkable) continue;
      if (!insideXZ(b, x, z)) continue;
      const top = b.cy + b.hy;
      // لا يقف على سطح أعلى من خطوته، ولا على سطح تحت قدميه بأكثر من مترين
      if (top > y + STEP_UP + 0.2) continue;
      if (top < y - 2) continue;
      if (best === null || top > best) best = top;
    }
    return best;
  }
}

// ─────────────────────────────────────────────
// الهندسة المحضة — دوالّ بلا حالة، يسهل اختبارها
// ─────────────────────────────────────────────

/** من فضاء العالم إلى فضاء الصندوق المحلّي (دوران حول ص فقط). */
function toLocal(b: BoxCollider, x: number, z: number): { x: number; z: number } {
  const px = x - b.cx;
  const pz = z - b.cz;
  if (b.rotY === 0) return { x: px, z: pz };
  const c = Math.cos(b.rotY);
  const s = Math.sin(b.rotY);
  return { x: px * c - pz * s, z: px * s + pz * c };
}

/** من فضاء الصندوق المحلّي إلى العالم. */
function toWorldDir(rotY: number, x: number, z: number): { x: number; z: number } {
  if (rotY === 0) return { x, z };
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return { x: x * c + z * s, z: -x * s + z * c };
}

/** هل النقطة داخل بصمة الحاجز الأفقية؟ */
export function insideXZ(b: Blocker, x: number, z: number): boolean {
  if (b.kind === 'cylinder') {
    return Math.hypot(x - b.cx, z - b.cz) <= b.radius;
  }
  const l = toLocal(b, x, z);
  return Math.abs(l.x) <= b.hx && Math.abs(l.z) <= b.hz;
}

export interface PushResult {
  x: number; z: number;
  /** طبيعي السطح مُوحَّد */
  nx: number; nz: number;
}

/**
 * يدفع دائرة اللاعب خارج الحاجز على أقصر طريق.
 * يعيد `null` إن لم يكن هناك تداخل — وهي الحالة الغالبة، فلتكن رخيصة.
 */
export function pushOut(b: Blocker, x: number, z: number, radius: number): PushResult | null {
  if (b.kind === 'cylinder') {
    const dx = x - b.cx;
    const dz = z - b.cz;
    const need = b.radius + radius;
    const d2 = dx * dx + dz * dz;
    if (d2 >= need * need) return null;
    const d = Math.sqrt(d2);
    if (d < 1e-6) {
      // في المركز تمامًا: ادفع في اتجاه ثابت بدل قسمة على صفر
      return { x: b.cx + need, z: b.cz, nx: 1, nz: 0 };
    }
    const nx = dx / d;
    const nz = dz / d;
    return { x: b.cx + nx * need, z: b.cz + nz * need, nx, nz };
  }

  const l = toLocal(b, x, z);
  const qx = Math.max(-b.hx, Math.min(b.hx, l.x));
  const qz = Math.max(-b.hz, Math.min(b.hz, l.z));
  const dx = l.x - qx;
  const dz = l.z - qz;
  const d2 = dx * dx + dz * dz;

  if (d2 > radius * radius) return null;

  let lx: number;
  let lz: number;
  let lnx: number;
  let lnz: number;

  if (d2 > 1e-12) {
    // خارج الصندوق وقريب منه: ادفع على طبيعي أقرب نقطة (يشمل الأركان)
    const d = Math.sqrt(d2);
    lnx = dx / d;
    lnz = dz / d;
    lx = qx + lnx * radius;
    lz = qz + lnz * radius;
  } else {
    // المركز داخل الصندوق: اخرج من أقرب وجه — أقلّ اختراق
    const px = b.hx - Math.abs(l.x);
    const pz = b.hz - Math.abs(l.z);
    if (px < pz) {
      const sign = l.x >= 0 ? 1 : -1;
      lnx = sign;
      lnz = 0;
      lx = sign * (b.hx + radius);
      lz = l.z;
    } else {
      const sign = l.z >= 0 ? 1 : -1;
      lnx = 0;
      lnz = sign;
      lx = l.x;
      lz = sign * (b.hz + radius);
    }
  }

  const w = toWorldDir(b.rotY, lx, lz);
  const n = toWorldDir(b.rotY, lnx, lnz);
  return { x: b.cx + w.x, z: b.cz + w.z, nx: n.x, nz: n.z };
}

/**
 * تقاطع شعاع مع حاجز. يعيد المسافة أو `null`.
 * الاتجاه مُوحَّد، و`max` أبعد ما يهمّنا.
 */
export function rayHit(
  b: Blocker,
  ox: number, oy: number, oz: number,
  ux: number, uy: number, uz: number,
  max: number
): number | null {
  const top = b.cy + b.hy;
  const bottom = b.cy - b.hy;

  // شريحة الارتفاع مشتركة بين النوعين
  let tMin = 0;
  let tMax = max;
  if (Math.abs(uy) < 1e-9) {
    if (oy < bottom || oy > top) return null;
  } else {
    let t0 = (bottom - oy) / uy;
    let t1 = (top - oy) / uy;
    if (t0 > t1) { const tmp = t0; t0 = t1; t1 = tmp; }
    tMin = Math.max(tMin, t0);
    tMax = Math.min(tMax, t1);
    if (tMin > tMax) return null;
  }

  if (b.kind === 'cylinder') {
    const dx = ox - b.cx;
    const dz = oz - b.cz;
    const a = ux * ux + uz * uz;
    if (a < 1e-9) {
      // شعاع عمودي: يصيب إن كان داخل الدائرة
      return dx * dx + dz * dz <= b.radius * b.radius ? tMin : null;
    }
    const bq = 2 * (dx * ux + dz * uz);
    const cq = dx * dx + dz * dz - b.radius * b.radius;
    const disc = bq * bq - 4 * a * cq;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    const t0 = (-bq - sq) / (2 * a);
    const t1 = (-bq + sq) / (2 * a);
    const enter = Math.max(tMin, Math.min(t0, t1));
    const exit = Math.min(tMax, Math.max(t0, t1));
    if (enter > exit || exit < 0) return null;
    return Math.max(0, enter);
  }

  // صندوق: حوّل الشعاع إلى الفضاء المحلّي ثم اختبر الشرائح
  const l = toLocal(b, ox, oz);
  const ld = b.rotY === 0
    ? { x: ux, z: uz }
    : (() => {
        const c = Math.cos(b.rotY);
        const s = Math.sin(b.rotY);
        return { x: ux * c - uz * s, z: ux * s + uz * c };
      })();

  const axes: Array<[number, number, number]> = [
    [l.x, ld.x, b.hx],
    [l.z, ld.z, b.hz],
  ];
  for (const [o, d, h] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (o < -h || o > h) return null;
      continue;
    }
    let t0 = (-h - o) / d;
    let t1 = (h - o) / d;
    if (t0 > t1) { const tmp = t0; t0 = t1; t1 = tmp; }
    tMin = Math.max(tMin, t0);
    tMax = Math.min(tMax, t1);
    if (tMin > tMax) return null;
  }
  if (tMax < 0) return null;
  return Math.max(0, tMin);
}
