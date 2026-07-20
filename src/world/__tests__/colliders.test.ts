/**
 * اختبارات الحواجز — 🅱️ الوكيل ٢.
 *
 * الشكوى التي وُلد منها هذا الملف: «الشخصية تمرّ من الجدران».
 * فالمقياس هنا واحد: **لا نفاذ، ولا علوق.**
 */

import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WorldColliders } from '../Colliders';

/** نصف قطر كبسولة اللاعب كما في `Scribe` — لا يُقرأ من هناك كي يبقى الملف مجمّدًا. */
const R = 0.34;

/** يمشي مسارًا كخطوات إطارات حقيقية (٦٠ في الثانية) ويعيد آخر موضع. */
function walk(
  c: WorldColliders,
  from: { x: number; z: number },
  to: { x: number; z: number },
  y = 0,
  frames = 120
): { x: number; z: number; hits: number } {
  let x = from.x;
  let z = from.z;
  let hits = 0;
  const dx = (to.x - from.x) / frames;
  const dz = (to.z - from.z) / frames;
  for (let i = 0; i < frames; i++) {
    const r = c.resolveXZ(x, z, x + dx, z + dz, R, y);
    x = r.x;
    z = r.z;
    if (r.hit) hits++;
  }
  return { x, z, hits };
}

describe('WorldColliders — النفاذ', () => {
  it('لا يمرّ اللاعب من صندوق', () => {
    const c = new WorldColliders();
    // جدار من ع=−١ إلى ع=+١، عريض على س
    c.addBox({ cx: 0, cy: 2, cz: 0, hx: 6, hy: 2, hz: 1 });

    const end = walk(c, { x: 0, z: -4 }, { x: 0, z: 4 });

    expect(end.hits).toBeGreaterThan(0);
    // بقي أمام الجدار بمقدار نصف قطره
    expect(end.z).toBeLessThanOrEqual(-1 - R + 1e-3);
    expect(end.z).toBeGreaterThan(-2);
  });

  it('لا يمرّ من صندوق مُدار حول ص', () => {
    const c = new WorldColliders();
    c.addBox({ cx: 0, cy: 2, cz: 0, hx: 8, hy: 2, hz: 0.6, rotY: Math.PI / 4 });

    // يقترب عموديًّا على الجدار المائل
    const n = { x: Math.SQRT1_2, z: Math.SQRT1_2 };
    const end = walk(c, { x: -n.x * 4, z: -n.z * 4 }, { x: n.x * 4, z: n.z * 4 });

    // المسافة على طبيعي الجدار لا تقلّ عن السُّمك + نصف القطر
    const along = end.x * n.x + end.z * n.z;
    expect(along).toBeLessThanOrEqual(-(0.6 + R) + 1e-3);
    expect(end.hits).toBeGreaterThan(0);
  });

  it('لا يمرّ من أسطوانة', () => {
    const c = new WorldColliders();
    c.addCylinder({ cx: 0, cy: 2, cz: 0, radius: 1.2, hy: 2 });

    const end = walk(c, { x: 0, z: -4 }, { x: 0, z: 4 });
    expect(Math.hypot(end.x, end.z)).toBeGreaterThanOrEqual(1.2 + R - 1e-3);
  });

  it('لا ينفذ من جدار رقيق حتى بخطوة واحدة طويلة (إطار متعثّر)', () => {
    const c = new WorldColliders();
    c.addBox({ cx: 0, cy: 2, cz: 0, hx: 6, hy: 2, hz: 0.25 });

    // قفزة ٣ أمتار في خطوة واحدة — ما كان ينفذ لولا تقطيع الخطوة
    const r = c.resolveXZ(0, -1.5, 0, 1.5, R, 0);
    expect(r.hit).toBe(true);
    expect(r.z).toBeLessThan(0);
  });
});

describe('WorldColliders — الانزلاق', () => {
  it('ينزلق على جدار مائل بدل أن يقف', () => {
    const c = new WorldColliders();
    const a = Math.PI / 4;
    c.addBox({ cx: 0, cy: 2, cz: 0, hx: 8, hy: 2, hz: 0.6, rotY: a });

    // طبيعي الجدار في العالم، ومماسّه
    const nx = Math.sin(a);
    const nz = Math.cos(a);
    const tx = Math.cos(a);
    const tz = -Math.sin(a);

    // يبدأ ملاصقًا للجدار ويدفع نحوه بزاوية
    const start = { x: -nx * (0.6 + R), z: -nz * (0.6 + R) };
    const r = c.resolveXZ(start.x, start.z, start.x + 1, start.z, R, 0);

    expect(r.hit).toBe(true);
    // ما زال خارج الجدار
    const along = r.x * nx + r.z * nz;
    expect(along).toBeLessThanOrEqual(-(0.6 + R) + 1e-3);
    // وقد تحرّك على المماسّ حركة معتبرة — هذا هو الانزلاق
    const slid = (r.x - start.x) * tx + (r.z - start.z) * tz;
    expect(Math.abs(slid)).toBeGreaterThan(0.4);
    // الطبيعي المُعاد مُوحَّد ويشير إلى جهة اللاعب
    expect(Math.hypot(r.nx, r.nz)).toBeCloseTo(1, 5);
    expect(r.nx * nx + r.nz * nz).toBeLessThan(-0.9);
  });

  it('ينزلق على وجه محاذٍ فيبقى تقدّمه الجانبي كاملًا', () => {
    const c = new WorldColliders();
    c.addBox({ cx: 0, cy: 2, cz: 0, hx: 6, hy: 2, hz: 1 });

    const r = c.resolveXZ(0, -1.4, 0.5, -1.1, R, 0);
    expect(r.hit).toBe(true);
    expect(r.x).toBeCloseTo(0.5, 2);
    expect(r.z).toBeCloseTo(-1 - R, 2);
    expect(r.nz).toBeCloseTo(-1, 2);
  });
});

describe('WorldColliders — الزوايا', () => {
  it('لا يعلق في زاوية بين حاجزين', () => {
    const c = new WorldColliders();
    // جدار على س (يحدّ من الجنوب) وجدار على ع (يحدّ من الغرب)
    c.addBox({ cx: 0, cy: 2, cz: -1, hx: 6, hy: 2, hz: 1 });
    c.addBox({ cx: -1, cy: 2, cz: 0, hx: 1, hy: 2, hz: 6 });

    const end = walk(c, { x: 2.5, z: 2.5 }, { x: -3, z: -3 });

    // خرج من الاثنين معًا ولم يُدفَع إلى داخل أحدهما
    expect(end.z).toBeGreaterThanOrEqual(R - 1e-2);
    expect(end.x).toBeGreaterThanOrEqual(R - 1e-2);
    expect(Number.isFinite(end.x)).toBe(true);
    expect(Number.isFinite(end.z)).toBe(true);

    // ومستقرّ: إعادة الحلّ من موضعه لا تحرّكه ولا تُرجّه
    const again = c.resolveXZ(end.x, end.z, end.x - 0.01, end.z - 0.01, R, 0);
    expect(Math.hypot(again.x - end.x, again.z - end.z)).toBeLessThan(0.05);
  });

  it('لا يهتزّ بين حاجزين متقابلين ضيّقين', () => {
    const c = new WorldColliders();
    c.addBox({ cx: 0, cy: 2, cz: -0.8, hx: 6, hy: 2, hz: 0.5 });
    c.addBox({ cx: 0, cy: 2, cz: 0.8, hx: 6, hy: 2, hz: 0.5 });

    // الممرّ بين الجدارين عرضه ٠٫٦ م وهو أضيق من قُطر اللاعب: يبقى محبوسًا
    // في وسطه بلا ارتداد ولا قيم غير عددية.
    let x = 0;
    let z = 0;
    for (let i = 0; i < 30; i++) {
      const r = c.resolveXZ(x, z, x + 0.05, z + 0.05, R, 0);
      x = r.x;
      z = r.z;
    }
    expect(Number.isFinite(x)).toBe(true);
    expect(Number.isFinite(z)).toBe(true);
    expect(Math.abs(z)).toBeLessThan(0.5);
  });
});

describe('WorldColliders — الارتفاع', () => {
  it('يتخطّى عتبة منخفضة دون أن تصدّه', () => {
    const c = new WorldColliders();
    // عتبة أعلاها ٠٫٣ م — أقلّ من حدّ التخطّي ٠٫٤
    c.addBox({ cx: 0, cy: 0.15, cz: 0, hx: 6, hy: 0.15, hz: 1 });

    const end = walk(c, { x: 0, z: -3 }, { x: 0, z: 3 });
    expect(end.hits).toBe(0);
    expect(end.z).toBeCloseTo(3, 5);
  });

  it('يصدّه ما ارتفع فوق حدّ الخطوة', () => {
    const c = new WorldColliders();
    // أعلاها ٠٫٩ م
    c.addBox({ cx: 0, cy: 0.45, cz: 0, hx: 6, hy: 0.45, hz: 1 });

    const end = walk(c, { x: 0, z: -3 }, { x: 0, z: 3 });
    expect(end.hits).toBeGreaterThan(0);
    expect(end.z).toBeLessThan(-1);
  });

  it('لا يصدّه ما علا فوق رأسه', () => {
    const c = new WorldColliders();
    // عارضة أسفلها ٣ أمتار
    c.addBox({ cx: 0, cy: 3.5, cz: 0, hx: 6, hy: 0.5, hz: 1 });

    const end = walk(c, { x: 0, z: -3 }, { x: 0, z: 3 });
    expect(end.hits).toBe(0);
    expect(end.z).toBeCloseTo(3, 5);
  });
});

describe('WorldColliders — الكاميرا والوقوف', () => {
  it('تقف الكاميرا قبل الجدار بهامش', () => {
    const c = new WorldColliders();
    c.addBox({ cx: 0, cy: 2, cz: 3, hx: 6, hy: 2, hz: 0.5 });

    const eye = new THREE.Vector3(0, 1.6, 0);
    const dir = new THREE.Vector3(0, 0, 1);
    expect(c.cameraDistance(eye, dir, 5.4)).toBeCloseTo(2.5 - 0.3, 3);
  });

  it('تعود المسافة المطلوبة إن كان الطريق خاليًا', () => {
    const c = new WorldColliders();
    c.addBox({ cx: 40, cy: 2, cz: 3, hx: 2, hy: 2, hz: 0.5 });
    const eye = new THREE.Vector3(0, 1.6, 0);
    expect(c.cameraDistance(eye, new THREE.Vector3(0, 0, 1), 5.4)).toBe(5.4);
  });

  it('يقف على سطح يُمشى عليه ولا يصدّه', () => {
    const c = new WorldColliders();
    c.addBox({ cx: 0, cy: 0.2, cz: 0, hx: 2, hy: 0.2, hz: 2, walkable: true });

    expect(c.standHeight(0, 0, 0)).toBeCloseTo(0.4, 5);
    expect(c.standHeight(9, 9, 0)).toBeNull();
    // ولا يصدّ المرور
    const r = c.resolveXZ(0, -3, 0, 0, R, 0);
    expect(r.hit).toBe(false);
  });

  it('لا يقف على ما ليس بسطح مَمشيّ', () => {
    const c = new WorldColliders();
    c.addBox({ cx: 0, cy: 0.2, cz: 0, hx: 2, hy: 0.2, hz: 2 });
    expect(c.standHeight(0, 0, 0)).toBeNull();
  });
});

describe('WorldColliders — المخزن', () => {
  it('يفرّغ كل شيء ولا يتراكم عبر الدخولات', () => {
    const c = new WorldColliders();
    for (let entry = 0; entry < 50; entry++) {
      for (let i = 0; i < 20; i++) {
        c.addBox({ cx: i * 3, cy: 2, cz: 0, hx: 1, hy: 2, hz: 1, id: `w-${i}` });
      }
      expect(c.count).toBe(20);
      c.clear();
      expect(c.count).toBe(0);
    }
    const r = c.resolveXZ(0, -3, 0, 3, R, 0);
    expect(r.hit).toBe(false);
  });

  it('يزيل حاجز الكيان بمعرّفه', () => {
    const c = new WorldColliders();
    c.addBox({ cx: 0, cy: 2, cz: 0, hx: 2, hy: 2, hz: 1, id: 'hajar-1' });
    expect(c.resolveXZ(0, -3, 0, 3, R, 0).hit).toBe(true);
    c.remove('hajar-1');
    expect(c.count).toBe(0);
    expect(c.resolveXZ(0, -3, 0, 3, R, 0).hit).toBe(false);
  });

  it('ينقل الحاجز مع الكيان', () => {
    const c = new WorldColliders();
    c.addBox({ cx: 0, cy: 2, cz: 0, hx: 2, hy: 2, hz: 1, id: 'hajar-1' });
    c.moveTo('hajar-1', 30, 0, 30);

    // خلا الطريق القديم
    expect(c.resolveXZ(0, -3, 0, 3, R, 0).hit).toBe(false);
    // وصدّ في الموضع الجديد
    expect(c.resolveXZ(30, 27, 30, 33, R, 0).hit).toBe(true);
  });
});
