/**
 * تركيب الواجهة — 🅴 الوكيل ٥
 * يجمع مكوّنات الواجهة ويربطها بناقل الأحداث وموزّع النوايا.
 */

import type { EventBus } from '@contracts';
import type { IntentDispatcher } from './input/intents';

export interface InterfaceContext {
  root: HTMLElement;
  bus: EventBus;
  intents: IntentDispatcher;
}

export function mountInterface(ctx: InterfaceContext): void {
  // المهمة ٢: اللوح — يُركَّب هنا
  // المهمة ٣: الوَصْم والديوان — يُركَّبان هنا
  void ctx;
}
