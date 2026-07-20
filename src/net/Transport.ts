/**
 * ═══════════════════════════════════════════════════════════════
 *  الرُّقَم — طبقة النقل
 *  🅴 الوكيل ٥ — ملكية حصرية: src/net/
 * ═══════════════════════════════════════════════════════════════
 *
 *  واجهة واحدة مجرّدة، وتنفيذان:
 *    • LoopbackTransport  — يعمل الآن، بلا خادم، للاختبار المحلّي.
 *    • WebSocketTransport — جاهز، لا يُستعمل حتى يوجد خادم.
 *
 *  لا يعرف هذا الملف شيئًا عن اللعبة: يمرّر رسائل البروتوكول فحسب.
 */

import { Mursil, type Unsubscribe } from './emitter';
import {
  decodeServerMessage,
  encodeNet,
  type ClientMessage,
  type ServerMessage,
} from './protocol';

export type { Unsubscribe };

// ─────────────────────────────────────────────
// الواجهة
// ─────────────────────────────────────────────

export type TransportState =
  | 'sakin'      // لم يُفتح بعد
  | 'yattasil'   // يتّصل
  | 'maftuh'     // مفتوح
  | 'mughlaq';   // مغلق

export interface TransportEvents {
  /** فُتحت القناة */
  open: void;
  /** رسالة خادم مصدَّقة */
  message: ServerMessage;
  /** رسالة وردت وفشل تصديقها — للتشخيص لا للمنطق */
  invalid: unknown;
  close: { code: number; reasonAr: string; clean: boolean };
  error: Error;
  state: TransportState;
}

export interface Transport {
  readonly state: TransportState;
  connect(): Promise<void>;
  send(m: ClientMessage): void;
  on<K extends keyof TransportEvents>(
    type: K,
    fn: (payload: TransportEvents[K]) => void
  ): Unsubscribe;
  close(code?: number, reasonAr?: string): void;
}

// ─────────────────────────────────────────────
// LoopbackTransport — خادم في الذاكرة
// ─────────────────────────────────────────────

/**
 * دالّة تلعب دور الخادم: تتلقّى رسالة عميل، وتردّ عبر `radd`
 * صفرًا أو أكثر من رسائل الخادم. متزامنة أو غير متزامنة.
 */
export type LoopbackHandler = (
  m: ClientMessage,
  radd: (s: ServerMessage) => void
) => void | Promise<void>;

export interface LoopbackOptions {
  /** تأخير مصطنع بالاتجاه الواحد (ﻡ.ث). صفر = فوري (حتمي، مناسب للاختبار). */
  latencyMs?: number;
  /** نسبة فقدان الرسائل 0..1 — لمحاكاة شبكة رديئة. */
  lossRate?: number;
  /** مصدر عشوائية قابل للحقن — الاختبارات تحقن مولّدًا حتميًّا. */
  rand?: () => number;
}

/**
 * نقل بلا شبكة. يوصّل العميل بمنطق خادم يعمل في نفس الصفحة.
 * فائدته اليوم: تجربة كل ما فوقه (`Session` و`Replication`) بلا بنية تحتية.
 */
export class LoopbackTransport implements Transport {
  private readonly bus = new Mursil<TransportEvents>();
  private readonly handler: LoopbackHandler;
  private readonly latencyMs: number;
  private readonly lossRate: number;
  private readonly rand: () => number;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private _state: TransportState = 'sakin';

  constructor(handler: LoopbackHandler, opts: LoopbackOptions = {}) {
    this.handler = handler;
    this.latencyMs = opts.latencyMs ?? 0;
    this.lossRate = opts.lossRate ?? 0;
    this.rand = opts.rand ?? Math.random;
  }

  get state(): TransportState {
    return this._state;
  }

  connect(): Promise<void> {
    if (this._state === 'maftuh') return Promise.resolve();
    this.setState('yattasil');
    return new Promise((resolve) => {
      this.after(() => {
        this.setState('maftuh');
        this.bus.emit('open', undefined);
        resolve();
      });
    });
  }

  send(m: ClientMessage): void {
    if (this._state !== 'maftuh') {
      this.bus.emit('error', new Error('إرسال على قناة غير مفتوحة'));
      return;
    }
    if (this.yasqut()) return;
    // نمرّ عبر الترميز وفكّه عمدًا: يكشف ما لا يمكن تسلسله مبكرًا.
    const wire = encodeNet(m);
    this.after(() => {
      void Promise.resolve(
        this.handler(JSON.parse(wire) as ClientMessage, (s) => this.tasallum(s))
      ).catch((err: unknown) => {
        this.bus.emit('error', err instanceof Error ? err : new Error(String(err)));
      });
    });
  }

  on<K extends keyof TransportEvents>(
    type: K,
    fn: (payload: TransportEvents[K]) => void
  ): Unsubscribe {
    return this.bus.on(type, fn);
  }

  close(code = 1000, reasonAr = 'إغلاق عادي'): void {
    if (this._state === 'mughlaq') return;
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.setState('mughlaq');
    this.bus.emit('close', { code, reasonAr, clean: true });
    this.bus.clear();
  }

  /** استلام رسالة خادم — مسار الردّ. */
  private tasallum(s: ServerMessage): void {
    if (this.yasqut()) return;
    const wire = encodeNet(s);
    this.after(() => {
      if (this._state !== 'maftuh') return;
      const decoded = decodeServerMessage(wire);
      if (decoded) this.bus.emit('message', decoded);
      else this.bus.emit('invalid', wire);
    });
  }

  private yasqut(): boolean {
    return this.lossRate > 0 && this.rand() < this.lossRate;
  }

  /** تنفيذ بعد التأخير المصطنع. صفر ⇒ مهمّة دقيقة (حتمي في الاختبار). */
  private after(fn: () => void): void {
    if (this.latencyMs <= 0) {
      queueMicrotask(fn);
      return;
    }
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, this.latencyMs);
    this.timers.add(t);
  }

  private setState(s: TransportState): void {
    this._state = s;
    this.bus.emit('state', s);
  }
}

// ─────────────────────────────────────────────
// WebSocketTransport — جاهز، غير مستعمل بعد
// ─────────────────────────────────────────────

export interface WebSocketOptions {
  /** مهلة فتح الاتصال (ﻡ.ث) */
  openTimeoutMs?: number;
  protocols?: string | string[];
}

/**
 * نقل حقيقي عبر WebSocket.
 * لا يعيد الاتصال بنفسه — إعادة الاتصال مسؤولية `Session`،
 * لأن استئناف الجلسة قرار لعبة لا قرار نقل.
 */
export class WebSocketTransport implements Transport {
  private readonly bus = new Mursil<TransportEvents>();
  private readonly url: string;
  private readonly opts: WebSocketOptions;
  private ws: WebSocket | null = null;
  private _state: TransportState = 'sakin';
  /** ما أُرسل قبل اكتمال الفتح — يُصرَّف فور الفتح. */
  private readonly tabur: string[] = [];

  constructor(url: string, opts: WebSocketOptions = {}) {
    this.url = url;
    this.opts = opts;
  }

  get state(): TransportState {
    return this._state;
  }

  connect(): Promise<void> {
    if (this._state === 'maftuh') return Promise.resolve();
    if (typeof WebSocket === 'undefined') {
      return Promise.reject(new Error('لا دعم لـ WebSocket في هذه البيئة'));
    }

    this.setState('yattasil');
    const ws = new WebSocket(this.url, this.opts.protocols);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;

    return new Promise<void>((resolve, reject) => {
      const muhla = this.opts.openTimeoutMs ?? 10_000;
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error('انتهت مهلة الاتصال'));
      }, muhla);

      ws.onopen = () => {
        clearTimeout(timer);
        this.setState('maftuh');
        while (this.tabur.length > 0) {
          const wire = this.tabur.shift();
          if (wire !== undefined) ws.send(wire);
        }
        this.bus.emit('open', undefined);
        resolve();
      };

      ws.onerror = () => {
        // المتصفّح لا يكشف تفاصيل الخطأ لأسباب أمنية.
        this.bus.emit('error', new Error('خطأ في قناة الاتصال'));
      };

      ws.onclose = (ev) => {
        clearTimeout(timer);
        const kanMaftuh = this._state === 'maftuh';
        this.setState('mughlaq');
        this.ws = null;
        this.bus.emit('close', {
          code: ev.code,
          reasonAr: ev.reason || 'انقطع الاتصال',
          clean: ev.wasClean,
        });
        if (!kanMaftuh) reject(new Error('أُغلقت القناة قبل أن تُفتح'));
      };

      ws.onmessage = (ev) => {
        const decoded = decodeServerMessage(
          typeof ev.data === 'string' ? ev.data : String(ev.data)
        );
        if (decoded) this.bus.emit('message', decoded);
        else this.bus.emit('invalid', ev.data);
      };
    });
  }

  send(m: ClientMessage): void {
    const wire = encodeNet(m);
    if (this.ws && this._state === 'maftuh') {
      this.ws.send(wire);
      return;
    }
    if (this._state === 'yattasil') {
      // طابور محدود: لا نراكم حالات قديمة بلا سقف.
      if (this.tabur.length < 64) this.tabur.push(wire);
      return;
    }
    this.bus.emit('error', new Error('إرسال على قناة مغلقة'));
  }

  on<K extends keyof TransportEvents>(
    type: K,
    fn: (payload: TransportEvents[K]) => void
  ): Unsubscribe {
    return this.bus.on(type, fn);
  }

  close(code = 1000, reasonAr = 'إغلاق عادي'): void {
    this.tabur.length = 0;
    if (this.ws) this.ws.close(code, reasonAr);
    else if (this._state !== 'mughlaq') {
      this.setState('mughlaq');
      this.bus.emit('close', { code, reasonAr, clean: true });
    }
  }

  private setState(s: TransportState): void {
    this._state = s;
    this.bus.emit('state', s);
  }
}
