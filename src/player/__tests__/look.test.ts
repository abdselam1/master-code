/**
 * اختبارات التحكّم والكاميرا.
 * 🅲 الوكيل ٣
 *
 * ثلاثة أشياء لا يُسمح لها أن تنكسر بعد شكوى «لا أستطيع الالتفات»:
 *   ١) محور الالتفات يعمل بلا فأرة، ويتسارع ويتباطأ ولا يقفز.
 *   ٢) الحسّاسية تتراكم ضربًا لا جمعًا، ولها حدود.
 *   ٣) زاوية الميل لا تتجاوز حدّها فتنقلب الكاميرا.
 */

import { describe, expect, it, beforeEach } from 'vitest';
import type { InputIntent } from '@contracts';
import { InputRouter } from '../input/InputRouter';
import { clampPitch, PITCH_LIMIT } from '../CameraRig';
import type { EventTargetLike } from '../input/types';
import { deadZone, smoothing } from '../input/types';
import { GamepadSource, type GamepadLike } from '../input/GamepadSource';

/** هدف أحداث مزيّف — يغني عن نافذة حقيقية. */
class FakeTarget implements EventTargetLike {
  private readonly map = new Map<string, ((ev: Event) => void)[]>();
  addEventListener(type: string, h: (ev: Event) => void): void {
    const list = this.map.get(type) ?? [];
    list.push(h);
    this.map.set(type, list);
  }
  removeEventListener(type: string, h: (ev: Event) => void): void {
    const list = this.map.get(type);
    if (!list) return;
    const i = list.indexOf(h);
    if (i >= 0) list.splice(i, 1);
  }
  fire(type: string, ev: Record<string, unknown>): void {
    for (const h of this.map.get(type) ?? []) h(ev as unknown as Event);
  }
  key(down: boolean, code: string): void {
    this.fire(down ? 'keydown' : 'keyup', { code, repeat: false, preventDefault: () => {} });
  }
}

function makeRouter(): { router: InputRouter; keys: FakeTarget; seen: InputIntent[] } {
  const keys = new FakeTarget();
  const seen: InputIntent[] = [];
  const router = new InputRouter(null, (i) => seen.push(i), { keyTarget: keys });
  router.attach();
  router.setSensitivity(1);
  router.setInvertY(false);
  return { router, keys, seen };
}

/** يُشغّل عددًا من الإطارات بخطوة ثابتة. */
function frames(router: InputRouter, n: number, dt = 1 / 60): void {
  for (let i = 0; i < n; i++) router.update(dt);
}

function looks(seen: InputIntent[]): { dx: number; dy: number } {
  let dx = 0;
  let dy = 0;
  for (const i of seen) if (i.i === 'look') { dx += i.dx; dy += i.dy; }
  return { dx, dy };
}

describe('محور الالتفات', () => {
  let ctx: ReturnType<typeof makeRouter>;
  beforeEach(() => { ctx = makeRouter(); });

  it('صفر ما لم يُضغط شيء', () => {
    frames(ctx.router, 10);
    expect(ctx.router.turnAxis).toBe(0);
  });

  it('يعمل بلا قفل مؤشّر ولا فأرة أصلًا', () => {
    expect(ctx.router.looking).toBe(false);
    ctx.keys.key(true, 'ArrowRight');
    frames(ctx.router, 30);
    expect(ctx.router.looking).toBe(false);
    expect(Math.abs(ctx.router.turnAxis)).toBeGreaterThan(0.5);
  });

  it('يمينًا سالب ويسارًا موجب — اصطلاح yaw في المشهد', () => {
    ctx.keys.key(true, 'ArrowRight');
    frames(ctx.router, 40);
    const rightward = ctx.router.turnAxis;
    expect(rightward).toBeLessThan(0);

    ctx.keys.key(false, 'ArrowRight');
    frames(ctx.router, 60);
    ctx.keys.key(true, 'ArrowLeft');
    frames(ctx.router, 40);
    expect(ctx.router.turnAxis).toBeGreaterThan(0);
  });

  it('Q وE تفعلان فعل السهمين', () => {
    ctx.keys.key(true, 'KeyE');
    frames(ctx.router, 40);
    expect(ctx.router.turnAxis).toBeLessThan(0);
    ctx.keys.key(false, 'KeyE');
    frames(ctx.router, 60);
    ctx.keys.key(true, 'KeyQ');
    frames(ctx.router, 40);
    expect(ctx.router.turnAxis).toBeGreaterThan(0);
  });

  it('يتسارع ولا يقفز إلى أقصاه في إطار واحد', () => {
    ctx.keys.key(true, 'ArrowRight');
    ctx.router.update(1 / 60);
    const first = Math.abs(ctx.router.turnAxis);
    frames(ctx.router, 3);
    const later = Math.abs(ctx.router.turnAxis);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(0.6);
    expect(later).toBeGreaterThan(first);
  });

  it('يتباطأ إلى السكون بعد رفع المفتاح', () => {
    ctx.keys.key(true, 'ArrowRight');
    frames(ctx.router, 60);
    const held = Math.abs(ctx.router.turnAxis);
    ctx.keys.key(false, 'ArrowRight');
    ctx.router.update(1 / 60);
    const justAfter = Math.abs(ctx.router.turnAxis);
    expect(justAfter).toBeLessThan(held);
    expect(justAfter).toBeGreaterThan(0); // لا وقوف فجائي
    frames(ctx.router, 120);
    expect(ctx.router.turnAxis).toBe(0);
  });

  it('لا يختلف الالتفات باختلاف معدّل الإطارات', () => {
    const a = makeRouter();
    a.keys.key(true, 'ArrowRight');
    frames(a.router, 60, 1 / 60);

    const b = makeRouter();
    b.keys.key(true, 'ArrowRight');
    frames(b.router, 30, 1 / 30);

    expect(Math.abs(a.router.turnAxis - b.router.turnAxis)).toBeLessThan(0.02);
  });

  it('السهمان لا يُنتجان حركة جانبية', () => {
    ctx.keys.key(true, 'ArrowRight');
    frames(ctx.router, 5);
    const move = ctx.seen.filter((i): i is Extract<InputIntent, { i: 'move' }> => i.i === 'move');
    expect(move.length).toBeGreaterThan(0);
    for (const m of move) expect(Math.abs(m.dir.x)).toBe(0);
  });
});

describe('تراكم الحسّاسية', () => {
  it('يضرب الإزاحة ضربًا خطّيًّا', () => {
    const one = makeRouter();
    one.router.setSensitivity(1);
    for (let i = 0; i < 10; i++) one.router.feedLook(0.01, 0.002);

    const two = makeRouter();
    two.router.setSensitivity(2);
    for (let i = 0; i < 10; i++) two.router.feedLook(0.01, 0.002);

    const a = looks(one.seen);
    const b = looks(two.seen);
    expect(b.dx).toBeCloseTo(a.dx * 2, 10);
    expect(b.dy).toBeCloseTo(a.dy * 2, 10);
    expect(a.dx).toBeCloseTo(0.1, 10);
  });

  it('يقصّ القيم الشاذّة على الحدود ولا يقبل NaN', () => {
    const { router } = makeRouter();
    expect(router.setSensitivity(999)).toBe(InputRouter.sensitivityRange.max);
    expect(router.setSensitivity(-4)).toBe(InputRouter.sensitivityRange.min);
    expect(router.setSensitivity(Number.NaN)).toBe(InputRouter.sensitivityRange.def);
  });

  it('عكس المحور الرأسي يقلب dy وحده', () => {
    const { router, seen } = makeRouter();
    router.setInvertY(true);
    router.feedLook(0.5, 0.25);
    const l = looks(seen);
    expect(l.dx).toBeCloseTo(0.5, 10);
    expect(l.dy).toBeCloseTo(-0.25, 10);
  });

  it('لا يبثّ نيّة نظر صفريّة', () => {
    const { router, seen } = makeRouter();
    router.feedLook(0, 0);
    expect(seen.filter((i) => i.i === 'look')).toHaveLength(0);
  });
});

describe('حدّ زاوية الميل', () => {
  it('لا يتجاوز الحدّ صعودًا ولا نزولًا', () => {
    expect(clampPitch(10)).toBeCloseTo(PITCH_LIMIT, 10);
    expect(clampPitch(-10)).toBeCloseTo(-PITCH_LIMIT, 10);
    expect(clampPitch(0.3)).toBeCloseTo(0.3, 10);
  });

  it('الحدّ دون القائمة — وإلّا انقلبت المصفوفة عند القطب', () => {
    expect(PITCH_LIMIT).toBeLessThan(Math.PI / 2);
  });

  it('يردّ القيم الفاسدة إلى الصفر', () => {
    expect(clampPitch(Number.NaN)).toBe(0);
    expect(clampPitch(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('التراكم المتكرّر يستقرّ عند الحدّ لا يتخطّاه', () => {
    let p = 0;
    for (let i = 0; i < 500; i++) p = clampPitch(p + 0.05);
    expect(p).toBeCloseTo(PITCH_LIMIT, 10);
  });
});

describe('المنطقة الميتة والنعومة', () => {
  it('تبتلع الرجفة وتُبقي المدى كاملًا', () => {
    expect(deadZone(0.1, 0, 0.16)).toEqual({ x: 0, y: 0 });
    const edge = deadZone(1, 0, 0.16);
    expect(edge.x).toBeCloseTo(1, 6);
    const mid = deadZone(0.58, 0, 0.16);
    expect(mid.x).toBeGreaterThan(0);
    expect(mid.x).toBeLessThan(0.58);
  });

  it('النعومة أُسّية: نصفان بنصف الخطوة ≈ خطوة كاملة', () => {
    const full = smoothing(10, 0.1);
    const half = smoothing(10, 0.05);
    const twice = 1 - (1 - half) * (1 - half);
    expect(twice).toBeCloseTo(full, 12);
    expect(smoothing(10, 0)).toBe(0);
  });
});

describe('مقبض الألعاب', () => {
  function pad(axes: number[], buttons: number[] = []): GamepadLike {
    return {
      axes,
      buttons: Array.from({ length: 8 }, (_, i) => ({ pressed: buttons.includes(i), value: buttons.includes(i) ? 1 : 0 })),
      connected: true,
    };
  }

  it('العصا اليسرى حركة واليمنى نظر والزرّ A تفاعل', () => {
    const seen: InputIntent[] = [];
    const src = new GamepadSource((i) => seen.push(i), () => [pad([0.9, -0.9, 0.8, 0.5], [0])]);
    src.poll(1 / 60);
    expect(src.move.x).toBeGreaterThan(0.5);
    expect(src.move.z).toBeLessThan(-0.5);
    expect(src.turnDir).toBeGreaterThan(0.5);
    expect(seen.some((i) => i.i === 'interact')).toBe(true);
    expect(seen.some((i) => i.i === 'look')).toBe(true);
  });

  it('الزرّ يُبثّ مرّة واحدة عند الضغط لا كل إطار', () => {
    const seen: InputIntent[] = [];
    const src = new GamepadSource((i) => seen.push(i), () => [pad([0, 0, 0, 0], [0])]);
    src.poll(1 / 60);
    src.poll(1 / 60);
    src.poll(1 / 60);
    expect(seen.filter((i) => i.i === 'interact')).toHaveLength(1);
  });

  it('RT ركض، والمنطقة الميتة تبتلع تسرّب العصا', () => {
    const src = new GamepadSource(() => {}, () => [pad([0.05, -0.04, 0.03, 0.02], [7])]);
    src.poll(1 / 60);
    expect(src.hastened).toBe(true);
    expect(src.move).toEqual({ x: 0, z: 0 });
    expect(src.turnDir).toBe(0);
  });

  it('بلا مقبض لا شيء ولا انفجار', () => {
    const src = new GamepadSource(() => {}, () => []);
    src.poll(1 / 60);
    expect(src.connected).toBe(false);
    expect(src.move).toEqual({ x: 0, z: 0 });
  });
});

describe('تلميح التحكّم', () => {
  it('بيانات محضة بالعربية، وفيها الالتفات', () => {
    const { router } = makeRouter();
    const b = router.bindings();
    expect(b.length).toBeGreaterThan(5);
    for (const one of b) {
      expect(Array.isArray(one.keys)).toBe(true);
      expect(one.keys.length).toBeGreaterThan(0);
      expect(one.labelAr.length).toBeGreaterThan(0);
      expect(/<[a-z]/i.test(one.labelAr)).toBe(false);
    }
    expect(b.some((x) => x.labelAr.includes('الالتفات'))).toBe(true);
  });
});
