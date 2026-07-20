/**
 * ═══════════════════════════════════════════════════════════════
 *  الرُّقَم — خادم وهمي في الذاكرة
 *  🅴 الوكيل ٥ — ملكية حصرية: src/net/
 * ═══════════════════════════════════════════════════════════════
 *
 *  ليس خادمًا حقيقيًّا ولا يُنشر. غرضه واحد: أن يعمل كل ما فوق
 *  طبقة النقل اليوم، بلا بنية تحتية ولا تكلفة، وأن تُختبر
 *  `Session` و`Replication` اختبارًا حقيقيًّا لا وهميًّا.
 *
 *  حين يُكتب الخادم الحقيقي، يكون هذا الملف مواصفةً تنفيذية له:
 *  نفس الرسائل، نفس الترتيب، نفس القواعد.
 */

import type { LoopbackHandler } from './Transport';
import {
  NET_V,
  type ClientMessage,
  type PlayerId,
  type PlayerInfo,
  type PlayerPose,
  type PlayerSample,
  type RoomId,
  type ServerMessage,
} from './protocol';

interface Muttasil {
  info: PlayerInfo;
  room: RoomId;
  radd: (s: ServerMessage) => void;
  pose: PlayerPose | null;
  seq: number;
}

export interface MockServerOptions {
  now?: () => number;
  tickHz?: number;
  /** سقف اللاعبين في الغرفة الواحدة. */
  maxPerRoom?: number;
}

export class MockServer {
  private readonly muttasilun = new Map<PlayerId, Muttasil>();
  private readonly now: () => number;
  private readonly tickHz: number;
  private readonly maxPerRoom: number;
  private nextNum = 0;
  private nextEid = 0;

  constructor(opts: MockServerOptions = {}) {
    this.now = opts.now ?? (() => Date.now());
    this.tickHz = opts.tickHz ?? 15;
    this.maxPerRoom = opts.maxPerRoom ?? 16;
  }

  get count(): number {
    return this.muttasilun.size;
  }

  /**
   * معالج لاتصال واحد. كل عميل يأخذ معالجًا خاصًّا به
   * تمامًا كما يأخذ مقبسًا خاصًّا على خادم حقيقي.
   */
  connection(): LoopbackHandler {
    let id: PlayerId | null = null;

    return (m: ClientMessage, radd: (s: ServerMessage) => void): void => {
      switch (m.t) {
        case 'join': {
          const fiGhurfa = this.ahlAlGhurfa(m.room);
          if (fiGhurfa.length >= this.maxPerRoom) {
            radd({ v: NET_V, t: 'radd', code: 'ghurfa' });
            return;
          }
          const nameAr = m.nameAr.trim().slice(0, 24);
          if (nameAr.length === 0) {
            radd({ v: NET_V, t: 'radd', code: 'ism' });
            return;
          }

          // الاستئناف: نقبل المعرّف السابق ما لم يكن مشغولًا.
          const mustaanaf = m.resume && !this.muttasilun.has(m.resume) ? m.resume : null;
          this.nextNum += 1;
          id = mustaanaf ?? `l${this.nextNum}`;

          const info: PlayerInfo = { id, nameAr, joinedAt: this.now() };
          this.muttasilun.set(id, { info, room: m.room, radd, pose: null, seq: -1 });

          radd({
            v: NET_V,
            t: 'welcome',
            selfId: id,
            room: m.room,
            peers: fiGhurfa.map((c) => c.info),
            st: this.now(),
            tickHz: this.tickHz,
          });
          this.bathth(m.room, id, { v: NET_V, t: 'peerJoin', peer: info });
          return;
        }

        case 'leave': {
          if (id === null) return;
          this.afsil(id, 'left');
          id = null;
          return;
        }

        case 'pose': {
          if (id === null) return;
          const c = this.muttasilun.get(id);
          if (!c || m.seq <= c.seq) return; // رسالة متأخّرة
          c.seq = m.seq;
          c.pose = m.pose;
          return;
        }

        case 'act': {
          if (id === null) return;
          const c = this.muttasilun.get(id);
          if (!c) return;
          // خادم حقيقي يصدّق هنا. الوهمي يقبل ثم يبثّ للجميع
          // بمعرّف تسلسلي — الترتيب مضمون، وهو ما يهمّ الاختبار.
          this.nextEid += 1;
          const ev: ServerMessage = {
            v: NET_V,
            t: 'world',
            ev: m.act,
            st: this.now(),
            eid: this.nextEid,
          };
          this.bathth(c.room, null, ev);
          return;
        }

        case 'ping': {
          radd({ v: NET_V, t: 'pong', c: m.c, ct: m.ct, st: this.now() });
          return;
        }
      }
    };
  }

  /**
   * نبضة الخادم: تُرسل لكل لاعب لقطةَ حالات من سواه.
   * في خادم حقيقي تُستدعى `tickHz` مرّة في الثانية.
   */
  tick(): void {
    const st = this.now();
    for (const [id, c] of this.muttasilun) {
      const samples: PlayerSample[] = [];
      for (const [oid, o] of this.muttasilun) {
        if (oid === id || o.room !== c.room || !o.pose) continue;
        samples.push({ id: oid, pose: o.pose, seq: o.seq, st });
      }
      if (samples.length > 0) c.radd({ v: NET_V, t: 'snapshot', st, samples });
    }
  }

  /** قطع لاعب — يستعمله الاختبار لمحاكاة انقطاع. */
  afsil(id: PlayerId, reason: 'left' | 'timeout' | 'kicked'): void {
    const c = this.muttasilun.get(id);
    if (!c) return;
    this.muttasilun.delete(id);
    this.bathth(c.room, null, { v: NET_V, t: 'peerLeave', id, reason });
  }

  private ahlAlGhurfa(room: RoomId): Muttasil[] {
    return Array.from(this.muttasilun.values()).filter((c) => c.room === room);
  }

  /** بثّ لكل من في الغرفة عدا `illa`. */
  private bathth(room: RoomId, illa: PlayerId | null, s: ServerMessage): void {
    for (const [oid, c] of this.muttasilun) {
      if (c.room !== room || oid === illa) continue;
      c.radd(s);
    }
  }
}
