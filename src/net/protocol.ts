/**
 * ═══════════════════════════════════════════════════════════════
 *  الرُّقَم — بروتوكول الشبكة
 *  🅴 الوكيل ٥ — ملكية حصرية: src/net/
 * ═══════════════════════════════════════════════════════════════
 *
 *  هذا الملف يصف ما يُقال على السلك، لا أكثر. لا منطق لعبة فيه،
 *  ولا استيراد من أي مجلد سوى العقود المجمَّدة.
 *
 *  قاعدة النسخة: كل رسالة تحمل `v`. الخادم يرفض ما لا يعرف نسخته
 *  بدل أن يخمّن. تُرفع `NET_V` عند أي تغيير كاسر في شكل الرسائل،
 *  وتُوثَّق التغييرات في ذيل هذا الملف.
 */

import type { KasrKind, Vec3, WorldEffect } from '@contracts';

// ─────────────────────────────────────────────
// النسخة والمعرّفات
// ─────────────────────────────────────────────

/** نسخة البروتوكول. تُرفع عند أي تغيير كاسر. */
export const NET_V = 1;
export type NetVersion = typeof NET_V;

export type PlayerId = string;
export type RoomId = string;

/** رقم تسلسلي متزايد لرسائل الحالة — يكشف الرسائل المتأخّرة. */
export type Seq = number;

// ─────────────────────────────────────────────
// حال اللاعب
// ─────────────────────────────────────────────

/** حال الحركة — مفردات اللعبة لا مفردات المحرّك. */
export type MotionState =
  | 'sakin'   // ساكن
  | 'mashy'   // ماشٍ
  | 'jary'    // يجري
  | 'qafz'    // قافز
  | 'suqut'   // ساقط
  | 'naqsh';  // ينقش على اللوح

export interface PlayerPose {
  at: Vec3;
  /** الدوران الأفقي بالراديان */
  yaw: number;
  /** الميل الرأسي بالراديان */
  pitch: number;
  motion: MotionState;
}

export interface PlayerInfo {
  id: PlayerId;
  /** اسم يختاره اللاعب — نصّ عرض فقط، لا يُوثق به */
  nameAr: string;
  /** زمن الخادم لحظة الانضمام */
  joinedAt: number;
}

/** عيّنة حالة لاعب مختومة بزمن الخادم — وحدة عمل `Replication`. */
export interface PlayerSample {
  id: PlayerId;
  pose: PlayerPose;
  seq: Seq;
  /** زمن الخادم (ﻡ.ث) الذي تُنسب إليه هذه العيّنة */
  st: number;
}

// ─────────────────────────────────────────────
// أحداث العالم — الخادم مرجع
// ─────────────────────────────────────────────

/**
 * ما يُبثّ للجميع بعد أن يصدّق عليه الخادم.
 * `athar` هو المسار الوحيد لتغيير العالم: لا عميل يغيّر عالم غيره.
 */
export type NetWorldEvent =
  | { k: 'athar';    effects: WorldEffect[]; by?: PlayerId }
  | { k: 'gate';     gateId: string; state: 'opened' | 'completed' }
  | { k: 'khalal';   enemyId: string; kind: KasrKind; at: Vec3; state: 'spawned' | 'quenched'; by?: PlayerId }
  | { k: 'qawl';     textAr: string; speaker?: string };

// ─────────────────────────────────────────────
// رسائل العميل ← الخادم
// ─────────────────────────────────────────────

export type ClientMessage =
  /** طلب دخول غرفة. `resume` معرّف جلسة سابقة لاستئنافها بعد انقطاع. */
  | { v: NetVersion; t: 'join';  room: RoomId; nameAr: string; resume?: PlayerId }
  | { v: NetVersion; t: 'leave' }
  /** حالة اللاعب المحلّي — تُرسل بمعدّل ثابت، تُسقَط عند التخمة */
  | { v: NetVersion; t: 'pose';  pose: PlayerPose; seq: Seq; ct: number }
  /** طلب أثر على العالم. الخادم يصدّق ثم يبثّ `athar`، أو يردّ `radd`. */
  | { v: NetVersion; t: 'act';   act: NetWorldEvent; nonce: string }
  /** مزامنة الوقت: `ct` زمن العميل عند الإرسال */
  | { v: NetVersion; t: 'ping';  c: Seq; ct: number };

// ─────────────────────────────────────────────
// رسائل الخادم ← العميل
// ─────────────────────────────────────────────

export type DenyCode =
  | 'nuskha'    // نسخة بروتوكول غير مدعومة
  | 'ghurfa'    // الغرفة ممتلئة أو غير موجودة
  | 'ism'       // اسم مرفوض
  | 'tuxma'     // تخمة رسائل
  | 'majhul';   // سبب غير مصنّف

export type ServerMessage =
  /** أول ما يصل بعد `join`: هويّتك ومن معك ووقت الخادم */
  | { v: NetVersion; t: 'welcome'; selfId: PlayerId; room: RoomId; peers: PlayerInfo[]; st: number; tickHz: number }
  | { v: NetVersion; t: 'peerJoin';  peer: PlayerInfo }
  | { v: NetVersion; t: 'peerLeave'; id: PlayerId; reason: 'left' | 'timeout' | 'kicked' }
  /** لقطة دوريّة لحالات كل من سواك */
  | { v: NetVersion; t: 'snapshot'; st: number; samples: PlayerSample[] }
  /** حدث عالم مصدَّق عليه — يُطبَّق بلا نقاش */
  | { v: NetVersion; t: 'world'; ev: NetWorldEvent; st: number; eid: Seq }
  | { v: NetVersion; t: 'pong'; c: Seq; ct: number; st: number }
  | { v: NetVersion; t: 'radd'; code: DenyCode; nonce?: string };

export type NetMessage = ClientMessage | ServerMessage;

// ─────────────────────────────────────────────
// تصديق الرسائل الواردة
// ─────────────────────────────────────────────
//
// كل ما يصل من السلك مجهول النسب. لا نثق بشكله قبل فحصه.

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isStr = (x: unknown): x is string => typeof x === 'string';

const MOTIONS: readonly string[] = ['sakin', 'mashy', 'jary', 'qafz', 'suqut', 'naqsh'];

export function isVec3(x: unknown): x is Vec3 {
  return isObj(x) && isNum(x.x) && isNum(x.y) && isNum(x.z);
}

export function isPlayerPose(x: unknown): x is PlayerPose {
  return (
    isObj(x) &&
    isVec3(x.at) &&
    isNum(x.yaw) &&
    isNum(x.pitch) &&
    isStr(x.motion) &&
    MOTIONS.includes(x.motion)
  );
}

export function isPlayerSample(x: unknown): x is PlayerSample {
  return isObj(x) && isStr(x.id) && isPlayerPose(x.pose) && isNum(x.seq) && isNum(x.st);
}

export function isNetWorldEvent(x: unknown): x is NetWorldEvent {
  if (!isObj(x) || !isStr(x.k)) return false;
  switch (x.k) {
    case 'athar':
      return Array.isArray(x.effects) && x.effects.every((e) => isObj(e) && isStr(e.t));
    case 'gate':
      return isStr(x.gateId) && (x.state === 'opened' || x.state === 'completed');
    case 'khalal':
      return (
        isStr(x.enemyId) &&
        isStr(x.kind) &&
        isVec3(x.at) &&
        (x.state === 'spawned' || x.state === 'quenched')
      );
    case 'qawl':
      return isStr(x.textAr);
    default:
      return false;
  }
}

/** فحص الغلاف المشترك: كائن، نسخة مطابقة، ووسم نصّي. */
function hasEnvelope(x: unknown): x is Record<string, unknown> & { v: number; t: string } {
  return isObj(x) && x.v === NET_V && isStr(x.t);
}

export function isClientMessage(x: unknown): x is ClientMessage {
  if (!hasEnvelope(x)) return false;
  switch (x.t) {
    case 'join':
      return isStr(x.room) && isStr(x.nameAr) && (x.resume === undefined || isStr(x.resume));
    case 'leave':
      return true;
    case 'pose':
      return isPlayerPose(x.pose) && isNum(x.seq) && isNum(x.ct);
    case 'act':
      return isNetWorldEvent(x.act) && isStr(x.nonce);
    case 'ping':
      return isNum(x.c) && isNum(x.ct);
    default:
      return false;
  }
}

export function isServerMessage(x: unknown): x is ServerMessage {
  if (!hasEnvelope(x)) return false;
  switch (x.t) {
    case 'welcome':
      return (
        isStr(x.selfId) &&
        isStr(x.room) &&
        Array.isArray(x.peers) &&
        x.peers.every((p) => isObj(p) && isStr(p.id) && isStr(p.nameAr) && isNum(p.joinedAt)) &&
        isNum(x.st) &&
        isNum(x.tickHz)
      );
    case 'peerJoin':
      return isObj(x.peer) && isStr(x.peer.id) && isStr(x.peer.nameAr) && isNum(x.peer.joinedAt);
    case 'peerLeave':
      return isStr(x.id) && (x.reason === 'left' || x.reason === 'timeout' || x.reason === 'kicked');
    case 'snapshot':
      return isNum(x.st) && Array.isArray(x.samples) && x.samples.every(isPlayerSample);
    case 'world':
      return isNetWorldEvent(x.ev) && isNum(x.st) && isNum(x.eid);
    case 'pong':
      return isNum(x.c) && isNum(x.ct) && isNum(x.st);
    case 'radd':
      return isStr(x.code);
    default:
      return false;
  }
}

// ─────────────────────────────────────────────
// الترميز
// ─────────────────────────────────────────────
//
// JSON اليوم لوضوحه أثناء التطوير. الانتقال إلى ترميز ثنائي لاحقًا
// لا يمسّ شيئًا خارج هاتين الدالّتين.

export function encodeNet(msg: NetMessage): string {
  return JSON.stringify(msg);
}

/** يفكّ ويصدّق. يُرجع `null` بدل أن يرمي — الشبكة ليست مكانًا للاستثناءات. */
export function decodeServerMessage(raw: unknown): ServerMessage | null {
  const parsed = parseRaw(raw);
  return parsed !== null && isServerMessage(parsed) ? parsed : null;
}

export function decodeClientMessage(raw: unknown): ClientMessage | null {
  const parsed = parseRaw(raw);
  return parsed !== null && isClientMessage(parsed) ? parsed : null;
}

function parseRaw(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────
// بنّاؤون مختصرون — يضمنون `v` الصحيحة دائمًا
// ─────────────────────────────────────────────

export const msg = {
  join: (room: RoomId, nameAr: string, resume?: PlayerId): ClientMessage =>
    resume === undefined
      ? { v: NET_V, t: 'join', room, nameAr }
      : { v: NET_V, t: 'join', room, nameAr, resume },
  leave: (): ClientMessage => ({ v: NET_V, t: 'leave' }),
  pose: (pose: PlayerPose, seq: Seq, ct: number): ClientMessage =>
    ({ v: NET_V, t: 'pose', pose, seq, ct }),
  act: (act: NetWorldEvent, nonce: string): ClientMessage =>
    ({ v: NET_V, t: 'act', act, nonce }),
  ping: (c: Seq, ct: number): ClientMessage => ({ v: NET_V, t: 'ping', c, ct }),
} as const;

// ─────────────────────────────────────────────
// سِجِلّ النسخ
// ─────────────────────────────────────────────
//
//  v1 — النسخة الأولى: انضمام، مغادرة، حالة لاعب، أحداث عالم،
//       مزامنة وقت. لم تُنشر بعد على خادم حقيقي.
