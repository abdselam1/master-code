/**
 * مصدر مقبض الألعاب (Gamepad API).
 * 🅲 الوكيل ٣
 *
 * ⚠️ هذا **الملف الوحيد** المسموح له بقراءة `navigator.getGamepads`.
 * وكما في أخويه: كل ما يخرج منه `InputIntent` من العقود، لا أكثر.
 * لا يُسجّل مستمعًا دائمًا: الـ API استطلاعيّة، فنستطلعها في `poll` كل إطار.
 *
 * التوزيع القياسي (standard mapping):
 *   العصا اليسرى ٠/١ → الحركة
 *   العصا اليمنى ٢/٣ → النظر (يمينًا ويسارًا التفاتٌ حقيقي للبدن)
 *   ٠=A تفاعل · ١=B إلغاء · ٢=X فتح اللوح · ٣=Y تأكيد
 *   ٧=RT ركض · ٤/٥=LB/RB نقشان مُجهَّزان
 */

import type { InputIntent } from '@contracts';
import type { Binding, IntentSink } from './types';
import { clamp, deadZone } from './types';

/** المنطقة الميتة — عصيّ المقابض تسرّب قيمًا صغيرة وهي ساكنة. */
const DEAD = 0.18;
/** سرعة النظر الرأسي بالعصا: رادِيان/ثانية عند الدفع الكامل. */
const PAD_PITCH = 2.0;

export interface GamepadLike {
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
  connected?: boolean;
  mapping?: string;
}

export type GamepadProvider = () => readonly (GamepadLike | null)[];

/** ما يُبثّ عند الضغط لا عند الاستمرار — حافّة الزرّ. */
const EDGE_INTENTS: Record<number, InputIntent> = {
  0: { i: 'interact' },
  1: { i: 'cancel' },
  2: { i: 'openTablet' },
  3: { i: 'confirm' },
  4: { i: 'useSlot', slot: 1 },
  5: { i: 'useSlot', slot: 2 },
};

export const PAD_BINDINGS_AR: Binding[] = [
  { keys: ['العصا اليسرى'], labelAr: 'المشي' },
  { keys: ['العصا اليمنى'], labelAr: 'النظر والالتفات' },
  { keys: ['A'], labelAr: 'التفاعل' },
  { keys: ['B'], labelAr: 'الإلغاء' },
  { keys: ['X'], labelAr: 'فتح اللوح' },
  { keys: ['Y'], labelAr: 'التأكيد' },
  { keys: ['RT'], labelAr: 'الرَّكْض' },
  { keys: ['LB', 'RB'], labelAr: 'نقش مُجهَّز' },
];

function defaultProvider(): readonly (GamepadLike | null)[] {
  const nav = typeof navigator !== 'undefined'
    ? (navigator as unknown as { getGamepads?: () => readonly (GamepadLike | null)[] })
    : null;
  if (!nav || typeof nav.getGamepads !== 'function') return [];
  try {
    return nav.getGamepads() ?? [];
  } catch {
    return [];
  }
}

export class GamepadSource {
  private readonly sink: IntentSink;
  private readonly provider: GamepadProvider;
  private readonly pressed = new Set<number>();

  /** محور الحركة الخام — يخلطه الموجّه مع المفاتيح والعصا اللمسية. */
  move = { x: 0, z: 0 };
  /** اتّجاه الالتفات الخام (−١…+١) — يمرّ على تنعيم الموجّه كغيره. */
  turnDir = 0;
  hastened = false;
  connected = false;

  constructor(sink: IntentSink, provider: GamepadProvider = defaultProvider) {
    this.sink = sink;
    this.provider = provider;
  }

  /** لا مستمعات — الاستطلاع في `poll`. موجودة للتناظر مع بقيّة المصادر. */
  attach(): void { /* لا شيء */ }

  detach(): void {
    this.reset();
  }

  private reset(): void {
    this.move = { x: 0, z: 0 };
    this.turnDir = 0;
    this.hastened = false;
    this.connected = false;
    this.pressed.clear();
  }

  /** يُستدعى كل إطار من الموجّه. `dt` بالثواني — لأن النظر بالعصا سرعةٌ لا إزاحة. */
  poll(dt: number): void {
    const pad = this.pick();
    if (!pad) {
      if (this.connected) this.reset();
      return;
    }
    this.connected = true;

    const ax = pad.axes;
    const left = deadZone(num(ax[0]), num(ax[1]), DEAD);
    this.move = { x: left.x, z: left.y };

    const right = deadZone(num(ax[2]), num(ax[3]), DEAD);
    this.turnDir = clamp(right.x, -1, 1);
    // الرأسي وحده يمرّ كنيّة نظر — الأفقي يلتفت به البدن كلّه
    const dy = -right.y * PAD_PITCH * dt;
    if (dy !== 0) this.sink({ i: 'look', dx: 0, dy });

    const b = pad.buttons;
    this.hastened = held(b, 7) || held(b, 6);

    for (const [key, intent] of Object.entries(EDGE_INTENTS)) {
      const idx = Number(key);
      const down = held(b, idx);
      if (down && !this.pressed.has(idx)) {
        this.pressed.add(idx);
        this.sink(intent);
      } else if (!down) {
        this.pressed.delete(idx);
      }
    }
  }

  private pick(): GamepadLike | null {
    const pads = this.provider();
    for (const p of pads) {
      if (p && p.connected !== false && p.axes && typeof p.axes.length === 'number') return p;
    }
    return null;
  }
}

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

function held(buttons: GamepadLike['buttons'], i: number): boolean {
  const b = buttons?.[i];
  if (!b) return false;
  return b.pressed === true || num(b.value) > 0.55;
}
