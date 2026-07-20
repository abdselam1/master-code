/**
 * ═══════════════════════════════════════════════════════════════
 *  الرُّقَم — تنعيم حالة اللاعبين البعيدين
 *  🅴 الوكيل ٥ — ملكية حصرية: src/net/
 * ═══════════════════════════════════════════════════════════════
 *
 *  المشكلة: اللقطات تصل ١٠–٢٠ مرّة في الثانية، والعرض ٦٠ إطارًا.
 *  عرض آخر لقطة مباشرةً يعطي حركة متقطّعة.
 *
 *  الحلّ المعتمد (وهو ما تفعله كل لعبة شبكية جادّة):
 *    ١) نؤخّر العرض بمقدار `delayMs` (١٠٠ ﻡ.ث افتراضًا) عن زمن الخادم،
 *       فنملك دائمًا عيّنتين تحيطان بلحظة العرض ⇒ استيفاء لا تخمين.
 *    ٢) إن تأخّرت اللقطات (فقدان أو تعثّر) نستقرئ من آخر سرعة معروفة،
 *       ولا نتجاوز `maxExtrapolateMs` — التخمين الطويل يُنتج انزلاقًا
 *       مزعجًا أسوأ من التجمّد.
 *    ٣) الأحداث المهمّة لا تُنعَّم ولا تُخمَّن أبدًا: الخادم مرجع،
 *       وتُطبَّق مرّة واحدة بترتيبها (`AuthoritativeQueue`).
 *
 *  هذا الملف حسابي محض: لا three.js، ولا DOM، ولا مؤقّتات.
 */

import type { Vec3 } from '@contracts';
import type { MotionState, PlayerId, PlayerPose, PlayerSample } from './protocol';

// ─────────────────────────────────────────────
// الإعدادات
// ─────────────────────────────────────────────

export interface ReplicationOptions {
  /** تأخير العرض خلف زمن الخادم (ﻡ.ث). */
  delayMs?: number;
  /** أقصى استقراء بعد آخر عيّنة (ﻡ.ث). */
  maxExtrapolateMs?: number;
  /** أكبر عدد عيّنات محفوظة لكل لاعب. */
  bufferSize?: number;
}

export const REPLICATION_DEFAULT = {
  delayMs: 100,
  maxExtrapolateMs: 250,
  bufferSize: 32,
} as const;

/** ما يُعرَض فعلًا هذا الإطار. */
export interface RenderedPose extends PlayerPose {
  /** هل هذه القيمة مستقرأة (تخمين) لا مستوفاة؟ */
  mustaqra: boolean;
}

// ─────────────────────────────────────────────
// مصدّ لاعب واحد
// ─────────────────────────────────────────────

class Musaddid {
  private readonly samples: PlayerSample[] = [];
  private readonly limit: number;
  private akhirSeq = -1;

  constructor(limit: number) {
    this.limit = limit;
  }

  get size(): number {
    return this.samples.length;
  }

  /** آخر زمن خادم في المصدّ، أو `null` إن كان فارغًا. */
  get lastServerTime(): number | null {
    const last = this.samples[this.samples.length - 1];
    return last ? last.st : null;
  }

  /**
   * إدراج عيّنة. تُهمَل العيّنات المتأخّرة (seq أقدم) —
   * UDP-الطابع: الوصول غير مرتّب حقيقة واقعة لا حالة خطأ.
   */
  push(s: PlayerSample): boolean {
    if (s.seq <= this.akhirSeq) return false;
    this.akhirSeq = s.seq;

    // الإدراج المرتّب زمنيًّا (الحالة الغالبة: في الذيل مباشرة).
    let i = this.samples.length;
    while (i > 0) {
      const prev = this.samples[i - 1];
      if (prev && prev.st <= s.st) break;
      i -= 1;
    }
    this.samples.splice(i, 0, s);

    while (this.samples.length > this.limit) this.samples.shift();
    return true;
  }

  /** إسقاط ما صار أقدم من أن يُستعمل. */
  prune(before: number): void {
    // نُبقي عيّنة واحدة قبل حدّ العرض: هي طرف الاستيفاء اليساري.
    while (this.samples.length > 2) {
      const second = this.samples[1];
      if (!second || second.st > before) break;
      this.samples.shift();
    }
  }

  at(i: number): PlayerSample | undefined {
    return this.samples[i];
  }

  find(renderTime: number): { a: PlayerSample; b: PlayerSample } | null {
    for (let i = 0; i < this.samples.length - 1; i += 1) {
      const a = this.samples[i];
      const b = this.samples[i + 1];
      if (a && b && a.st <= renderTime && renderTime <= b.st) return { a, b };
    }
    return null;
  }

  /** آخر عيّنتين — لتقدير السرعة عند الاستقراء. */
  tail(): { prev: PlayerSample | undefined; last: PlayerSample | undefined } {
    return {
      prev: this.samples[this.samples.length - 2],
      last: this.samples[this.samples.length - 1],
    };
  }
}

// ─────────────────────────────────────────────
// المُنعِّم
// ─────────────────────────────────────────────

export class Replication {
  private readonly buffers = new Map<PlayerId, Musaddid>();
  private readonly delayMs: number;
  private readonly maxExtrapolateMs: number;
  private readonly bufferSize: number;

  constructor(opts: ReplicationOptions = {}) {
    this.delayMs = opts.delayMs ?? REPLICATION_DEFAULT.delayMs;
    this.maxExtrapolateMs = opts.maxExtrapolateMs ?? REPLICATION_DEFAULT.maxExtrapolateMs;
    this.bufferSize = opts.bufferSize ?? REPLICATION_DEFAULT.bufferSize;
  }

  /** المعرّفات التي نتابعها الآن. */
  get ids(): PlayerId[] {
    return Array.from(this.buffers.keys());
  }

  /** استقبال لقطة كاملة من الخادم. */
  ingest(samples: readonly PlayerSample[]): void {
    for (const s of samples) {
      let buf = this.buffers.get(s.id);
      if (!buf) {
        buf = new Musaddid(this.bufferSize);
        this.buffers.set(s.id, buf);
      }
      buf.push(s);
    }
  }

  /** لاعب غادر — يُنسى مصدّه فورًا. */
  forget(id: PlayerId): void {
    this.buffers.delete(id);
  }

  clear(): void {
    this.buffers.clear();
  }

  /**
   * الحالة المعروضة للاعب عند زمن الخادم `serverNow`.
   * يُرجع `null` إن لم نملك ما يكفي (لاعب لم تصل عنه عيّنة بعد).
   */
  sample(id: PlayerId, serverNow: number): RenderedPose | null {
    const buf = this.buffers.get(id);
    if (!buf || buf.size === 0) return null;

    const renderTime = serverNow - this.delayMs;
    buf.prune(renderTime);

    // ١) الحالة المثلى: عيّنتان تحيطان بلحظة العرض.
    const zawj = buf.find(renderTime);
    if (zawj) {
      const span = zawj.b.st - zawj.a.st;
      const t = span <= 0 ? 1 : (renderTime - zawj.a.st) / span;
      return { ...mazj(zawj.a.pose, zawj.b.pose, t), mustaqra: false };
    }

    const { prev, last } = buf.tail();
    const awwal = buf.at(0);

    // ٢) لحظة العرض قبل أوّل ما نملك (لاعب انضمّ للتوّ): نثبت على الأقدم.
    if (awwal && renderTime < awwal.st) {
      return { ...awwal.pose, mustaqra: false };
    }

    if (!last) return null;

    // ٣) لحظة العرض بعد آخر ما نملك: استقراء محدود.
    const khalf = renderTime - last.st;
    if (khalf <= 0) return { ...last.pose, mustaqra: false };

    const mahdud = Math.min(khalf, this.maxExtrapolateMs);
    if (!prev || last.st <= prev.st) {
      // لا سرعة معروفة — التجمّد أهون من التخمين الأعمى.
      return { ...last.pose, mustaqra: khalf > 0 };
    }

    const dt = last.st - prev.st;
    const vx = (last.pose.at.x - prev.pose.at.x) / dt;
    const vy = (last.pose.at.y - prev.pose.at.y) / dt;
    const vz = (last.pose.at.z - prev.pose.at.z) / dt;

    return {
      at: {
        x: last.pose.at.x + vx * mahdud,
        y: last.pose.at.y + vy * mahdud,
        z: last.pose.at.z + vz * mahdud,
      },
      yaw: last.pose.yaw,
      pitch: last.pose.pitch,
      motion: last.pose.motion,
      mustaqra: true,
    };
  }

  /** كل الحالات المعروضة هذا الإطار — ما يستهلكه العارض. */
  sampleAll(serverNow: number): Map<PlayerId, RenderedPose> {
    const out = new Map<PlayerId, RenderedPose>();
    for (const id of this.buffers.keys()) {
      const p = this.sample(id, serverNow);
      if (p) out.set(id, p);
    }
    return out;
  }
}

// ─────────────────────────────────────────────
// الاستيفاء
// ─────────────────────────────────────────────

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** استيفاء زوايا عبر أقصر قوس — يمنع الدوران الكامل عند تجاوز ±π. */
export function lerpAngle(a: number, b: number, t: number): number {
  const TAU = Math.PI * 2;
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) };
}

/** مزج حالتين. حال الحركة لا تُمزج: تُؤخذ من الأقرب زمنيًّا. */
export function mazj(a: PlayerPose, b: PlayerPose, tRaw: number): PlayerPose {
  const t = tRaw < 0 ? 0 : tRaw > 1 ? 1 : tRaw;
  const motion: MotionState = t < 0.5 ? a.motion : b.motion;
  return {
    at: lerpVec3(a.at, b.at, t),
    yaw: lerpAngle(a.yaw, b.yaw, t),
    pitch: lerpAngle(a.pitch, b.pitch, t),
    motion,
  };
}

// ─────────────────────────────────────────────
// الأحداث المهمّة — الخادم مرجع
// ─────────────────────────────────────────────

/**
 * طابور الأحداث المصدَّقة.
 *
 * القانون: العميل لا يقرّر شيئًا مهمًّا. فتح بوابة، إخماد خلل،
 * أثر نقش — كلها تصل من الخادم بمعرّف تسلسلي (`eid`)، وتُطبَّق
 * مرّة واحدة وبالترتيب. ما وصل مكرّرًا يُهمَل، وما وصل مبكّرًا
 * ينتظر سابقه بدل أن يُطبَّق خارج ترتيبه.
 */
export class AuthoritativeQueue<T> {
  private nextEid = 0;
  private bada = false;
  private readonly muajjal = new Map<number, T>();

  /** أول `eid` متوقّع. يُضبط من رسالة `welcome` أو من أوّل حدث يصل. */
  reset(firstEid: number): void {
    this.nextEid = firstEid;
    this.bada = true;
    this.muajjal.clear();
  }

  /**
   * إدراج حدث. يُرجع ما صار جاهزًا للتطبيق بالترتيب
   * (قد يكون فارغًا إن كنّا ننتظر حدثًا أسبق).
   */
  accept(eid: number, payload: T): T[] {
    // أوّل حدث يضبط نقطة البداية: الخادم قد يكون سبقنا بعمر كامل.
    if (!this.bada) {
      this.nextEid = eid;
      this.bada = true;
    }
    if (eid < this.nextEid) return []; // مكرّر أو قديم
    this.muajjal.set(eid, payload);

    const jahiz: T[] = [];
    for (;;) {
      const next = this.muajjal.get(this.nextEid);
      if (next === undefined) break;
      this.muajjal.delete(this.nextEid);
      jahiz.push(next);
      this.nextEid += 1;
    }
    return jahiz;
  }

  /** عدد الأحداث المحتجزة بانتظار سابقها. */
  get pending(): number {
    return this.muajjal.size;
  }
}
