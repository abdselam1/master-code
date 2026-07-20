/**
 * ═══════════════════════════════════════════════════════════════
 *  الرُّقَم — إدارة الجلسة
 *  🅴 الوكيل ٥ — ملكية حصرية: src/net/
 * ═══════════════════════════════════════════════════════════════
 *
 *  ما يفعله هذا الملف:
 *    • يمسك هويّة اللاعب (معرّف يبقى بين الزيارات) واسم العرض.
 *    • يدخل غرفة ويحفظ قائمة الحاضرين.
 *    • يعيد الاتصال بتراجع أُسّي مع رجرجة، ويستأنف الجلسة بنفس المعرّف.
 *    • يقدّر فرق الساعة مع الخادم (مزامنة الوقت) وزمن الذهاب والإياب.
 *
 *  ما لا يفعله: لا يعرف شيئًا عن `World` ولا عن اللاعب المحلّي.
 *  من يربطه بهما هو ملف التركيب (`src/main.ts`) لاحقًا — انظر README.
 */

import { Mursil, type Unsubscribe } from './emitter';
import type { Transport } from './Transport';
import {
  msg,
  type DenyCode,
  type NetWorldEvent,
  type PlayerId,
  type PlayerInfo,
  type PlayerPose,
  type PlayerSample,
  type RoomId,
  type ServerMessage,
} from './protocol';

// ─────────────────────────────────────────────
// الحال والأحداث
// ─────────────────────────────────────────────

export type SessionPhase =
  | 'sakin'      // لم يبدأ
  | 'yadkhul'    // يتّصل ويطلب الدخول
  | 'dakhil'     // داخل الغرفة
  | 'yaud'       // انقطع، ينتظر إعادة المحاولة
  | 'kharij';    // خرج نهائيًّا

export interface SessionEvents {
  phase: SessionPhase;
  /** اكتمل الدخول: هويّتك وقائمة من معك */
  ready: { selfId: PlayerId; room: RoomId; peers: PlayerInfo[] };
  /** تغيّرت قائمة الحاضرين (دخول أو خروج) */
  roster: PlayerInfo[];
  /** لقطة حالات — تُمرَّر إلى `Replication` */
  samples: { samples: PlayerSample[]; st: number };
  /** حدث عالم مصدَّق من الخادم */
  world: { ev: NetWorldEvent; st: number; eid: number };
  /** رفض الخادم شيئًا */
  denied: { code: DenyCode; nonce?: string };
  /** تحدّثت مزامنة الوقت */
  clock: { offsetMs: number; rttMs: number };
  error: Error;
}

// ─────────────────────────────────────────────
// الخيارات
// ─────────────────────────────────────────────

/** أصغر ما نحتاجه من التخزين — يسهّل الاختبار وتفادي بيئات بلا `localStorage`. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ReconnectPolicy {
  /** أول انتظار (ﻡ.ث) */
  baseMs: number;
  /** سقف الانتظار (ﻡ.ث) */
  maxMs: number;
  /** أقصى عدد محاولات قبل الاستسلام. `Infinity` مسموح. */
  maxAttempts: number;
  /** نسبة الرجرجة 0..1 — تمنع اندفاع كل اللاعبين في اللحظة نفسها. */
  jitter: number;
}

export const RECONNECT_DEFAULT: ReconnectPolicy = {
  baseMs: 500,
  maxMs: 15_000,
  maxAttempts: 8,
  jitter: 0.3,
};

export interface SessionOptions {
  /** مصنع نقل: كل محاولة اتصال تحتاج نقلًا جديدًا (القديم لا يُفتح مرّتين). */
  createTransport: () => Transport;
  room: RoomId;
  nameAr: string;
  reconnect?: Partial<ReconnectPolicy>;
  /** معدّل إرسال حالة اللاعب المحلّي (مرّة/ثانية) */
  poseHz?: number;
  /** كل كم ﻡ.ث نزن الساعة */
  pingEveryMs?: number;
  /** ساعة قابلة للحقن — الاختبارات تحقن ساعة وهمية */
  now?: () => number;
  /** مؤقّتات قابلة للحقن */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  /** تخزين الهويّة. `null` يعطّل الحفظ (وضع الضيف). */
  storage?: StorageLike | null;
  rand?: () => number;
}

const MIFTAH_HUWIYYA = 'alruqam.net.huwiyya';

// ─────────────────────────────────────────────
// الجلسة
// ─────────────────────────────────────────────

export class Session {
  private readonly bus = new Mursil<SessionEvents>();
  private readonly opts: SessionOptions;
  private readonly policy: ReconnectPolicy;
  private readonly now: () => number;
  private readonly rand: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (h: unknown) => void;
  private readonly storage: StorageLike | null;

  private transport: Transport | null = null;
  private unsubs: Unsubscribe[] = [];
  private _phase: SessionPhase = 'sakin';

  private _selfId: PlayerId | null = null;
  private readonly _peers = new Map<PlayerId, PlayerInfo>();

  private muhawalat = 0;
  private mawqit: unknown = null;

  /** ترقيم رسائل الحالة الصادرة */
  private seq = 0;
  private akhirIrsalPose = 0;
  private readonly poseEveryMs: number;

  /** مزامنة الوقت */
  private pingSeq = 0;
  private _offsetMs = 0;
  private _rttMs = 0;
  private mawqitNabd: unknown = null;

  constructor(opts: SessionOptions) {
    this.opts = opts;
    this.policy = { ...RECONNECT_DEFAULT, ...(opts.reconnect ?? {}) };
    this.now = opts.now ?? (() => Date.now());
    this.rand = opts.rand ?? Math.random;
    this.setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = opts.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
    this.storage = opts.storage === undefined ? defaultStorage() : opts.storage;
    this.poseEveryMs = 1000 / Math.max(1, opts.poseHz ?? 15);
  }

  // ── قراءات ──

  get phase(): SessionPhase {
    return this._phase;
  }

  get selfId(): PlayerId | null {
    return this._selfId;
  }

  /** قائمة الحاضرين — نسخة، لا مرجع داخلي. */
  get peers(): PlayerInfo[] {
    return Array.from(this._peers.values());
  }

  /** فرق ساعة الخادم عن ساعتنا (ﻡ.ث). */
  get offsetMs(): number {
    return this._offsetMs;
  }

  get rttMs(): number {
    return this._rttMs;
  }

  /** زمن الخادم التقديري الآن — هو المرجع الزمني لكل ما يُعرض. */
  serverNow(): number {
    return this.now() + this._offsetMs;
  }

  on<K extends keyof SessionEvents>(
    type: K,
    fn: (payload: SessionEvents[K]) => void
  ): Unsubscribe {
    return this.bus.on(type, fn);
  }

  // ── دورة الحياة ──

  async join(): Promise<void> {
    if (this._phase === 'dakhil' || this._phase === 'yadkhul') return;
    this.setPhase('yadkhul');
    await this.iftah();
  }

  /** خروج مقصود: لا إعادة اتصال بعده. */
  leave(): void {
    this.cancelTimers();
    if (this.transport && this.transport.state === 'maftuh') {
      this.transport.send(msg.leave());
    }
    this.faskh();
    this._peers.clear();
    this.setPhase('kharij');
  }

  // ── إرسال ──

  /**
   * حالة اللاعب المحلّي. تُستدعى كل إطار بلا حرج:
   * الخنق داخلي، وما زاد عن المعدّل يُهمَل بصمت.
   */
  sendPose(pose: PlayerPose): void {
    if (this._phase !== 'dakhil' || !this.transport) return;
    const t = this.now();
    if (t - this.akhirIrsalPose < this.poseEveryMs) return;
    this.akhirIrsalPose = t;
    this.seq += 1;
    this.transport.send(msg.pose(pose, this.seq, t));
  }

  /**
   * طلب أثر على العالم. لا يُطبَّق محليًّا هنا: ننتظر تصديق الخادم
   * ثم يصل عبر حدث `world`. (الخادم مرجع — القانون في README.)
   * يُرجع الـ nonce ليتمكّن النداء من ربط الرفض بطلبه.
   */
  requestAct(ev: NetWorldEvent): string | null {
    if (this._phase !== 'dakhil' || !this.transport) return null;
    const nonce = `${this._selfId ?? 'x'}:${this.now().toString(36)}:${Math.floor(
      this.rand() * 1e6
    ).toString(36)}`;
    this.transport.send(msg.act(ev, nonce));
    return nonce;
  }

  // ── الداخل ──

  private async iftah(): Promise<void> {
    this.faskh();
    const tr = this.opts.createTransport();
    this.transport = tr;

    this.unsubs.push(
      tr.on('message', (m) => this.istaqbil(m)),
      tr.on('close', () => this.inqita()),
      tr.on('error', (e) => this.bus.emit('error', e))
    );

    try {
      await tr.connect();
    } catch (err) {
      this.bus.emit('error', err instanceof Error ? err : new Error(String(err)));
      this.inqita();
      return;
    }

    const resume = this.huwiyyaMahfuza();
    tr.send(resume === null ? msg.join(this.opts.room, this.opts.nameAr)
                            : msg.join(this.opts.room, this.opts.nameAr, resume));
  }

  private istaqbil(m: ServerMessage): void {
    switch (m.t) {
      case 'welcome': {
        this.muhawalat = 0;
        this._selfId = m.selfId;
        this.ihfazHuwiyya(m.selfId);
        this._peers.clear();
        for (const p of m.peers) this._peers.set(p.id, p);
        // أول تقدير للساعة قبل أن يصل أول نبض.
        this._offsetMs = m.st - this.now();
        this.setPhase('dakhil');
        this.bus.emit('ready', { selfId: m.selfId, room: m.room, peers: this.peers });
        this.bus.emit('roster', this.peers);
        this.badaNabd();
        break;
      }
      case 'peerJoin':
        this._peers.set(m.peer.id, m.peer);
        this.bus.emit('roster', this.peers);
        break;
      case 'peerLeave':
        if (this._peers.delete(m.id)) this.bus.emit('roster', this.peers);
        break;
      case 'snapshot':
        this.bus.emit('samples', { samples: m.samples, st: m.st });
        break;
      case 'world':
        this.bus.emit('world', { ev: m.ev, st: m.st, eid: m.eid });
        break;
      case 'pong': {
        const t = this.now();
        const rtt = t - m.ct;
        // تقدير كلاسيكي: زمن الخادم يقابل منتصف الرحلة.
        const offset = m.st + rtt / 2 - t;
        // تنعيم خفيف: قفزة واحدة رديئة لا تهزّ الساعة كلها.
        this._rttMs = this._rttMs === 0 ? rtt : this._rttMs * 0.8 + rtt * 0.2;
        this._offsetMs = this._offsetMs === 0 ? offset : this._offsetMs * 0.8 + offset * 0.2;
        this.bus.emit('clock', { offsetMs: this._offsetMs, rttMs: this._rttMs });
        break;
      }
      case 'radd':
        this.bus.emit('denied', m.nonce === undefined ? { code: m.code } : { code: m.code, nonce: m.nonce });
        break;
    }
  }

  /** انقطع الاتصال دون قصد — نجدول محاولة جديدة. */
  private inqita(): void {
    if (this._phase === 'kharij') return;
    this.faskh();
    this.cancelNabd();

    if (this.muhawalat >= this.policy.maxAttempts) {
      this.setPhase('kharij');
      this.bus.emit('error', new Error('تعذّر الوصول إلى الخادم بعد محاولات متكرّرة'));
      return;
    }

    this.setPhase('yaud');
    const intizar = this.muddatIntizar(this.muhawalat);
    this.muhawalat += 1;
    this.mawqit = this.setTimer(() => {
      this.mawqit = null;
      if (this._phase !== 'yaud') return;
      this.setPhase('yadkhul');
      void this.iftah();
    }, intizar);
  }

  /** تراجع أُسّي مع رجرجة: base·2^n مقصوصًا على maxMs. */
  private muddatIntizar(n: number): number {
    const uss = Math.min(this.policy.maxMs, this.policy.baseMs * 2 ** n);
    const rajraja = 1 + (this.rand() * 2 - 1) * this.policy.jitter;
    return Math.max(0, Math.round(uss * rajraja));
  }

  private badaNabd(): void {
    this.cancelNabd();
    const kull = this.opts.pingEveryMs ?? 4000;
    const dawra = (): void => {
      if (this._phase !== 'dakhil' || !this.transport) return;
      this.pingSeq += 1;
      this.transport.send(msg.ping(this.pingSeq, this.now()));
      this.mawqitNabd = this.setTimer(dawra, kull);
    };
    this.mawqitNabd = this.setTimer(dawra, kull);
  }

  private cancelNabd(): void {
    if (this.mawqitNabd !== null) {
      this.clearTimer(this.mawqitNabd);
      this.mawqitNabd = null;
    }
  }

  private cancelTimers(): void {
    this.cancelNabd();
    if (this.mawqit !== null) {
      this.clearTimer(this.mawqit);
      this.mawqit = null;
    }
  }

  /** فكّ الارتباط بالنقل الحالي بلا تسريب مستمعين. */
  private faskh(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    if (this.transport) {
      const tr = this.transport;
      this.transport = null;
      if (tr.state !== 'mughlaq') tr.close();
    }
  }

  private setPhase(p: SessionPhase): void {
    if (this._phase === p) return;
    this._phase = p;
    this.bus.emit('phase', p);
  }

  private huwiyyaMahfuza(): PlayerId | null {
    if (!this.storage) return null;
    try {
      return this.storage.getItem(MIFTAH_HUWIYYA);
    } catch {
      return null;
    }
  }

  private ihfazHuwiyya(id: PlayerId): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(MIFTAH_HUWIYYA, id);
    } catch {
      // تخزين ممتلئ أو محظور (تصفّح خاص) — لا يمنع اللعب.
    }
  }
}

/** `localStorage` إن وُجد. بيئة الاختبار (node) لا تملكه. */
function defaultStorage(): StorageLike | null {
  try {
    const g = globalThis as { localStorage?: StorageLike };
    return g.localStorage ?? null;
  } catch {
    return null;
  }
}
