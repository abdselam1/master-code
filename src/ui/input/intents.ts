/**
 * موزّع المدخلات — 🅴 الوكيل ٥
 *
 * قاعدة جاهزية VR (القسم ١٦ من الكتاب): لا منطق لعب يعتمد على الفأرة
 * أو المفاتيح مباشرة. كل تفاعل ذي معنى لُعبي يتحول هنا إلى `InputIntent`
 * مجرّد، والأنظمة تستمع للنوايا لا للأجهزة.
 *
 * لاحقًا يضيف `src/xr/` مصدرًا ثالثًا (أيدي VR) يصبّ في نفس القناة.
 */

import type { InputIntent } from '@contracts';

export type IntentHandler = (intent: InputIntent) => void;

export interface IntentDispatcher {
  /** أرسل نيّة — تستدعيها الواجهة (أزرار/لمس) ومصادر الأجهزة */
  dispatch(intent: InputIntent): void;
  /** استمع للنوايا. يعيد دالة إلغاء. */
  onIntent(fn: IntentHandler): () => void;
  /** فعّل/عطّل مصدر لوحة المفاتيح (يُعطَّل أثناء الكتابة في اللوح) */
  setKeyboardCaptureEnabled(enabled: boolean): void;
}

export function createIntentDispatcher(): IntentDispatcher {
  const listeners = new Set<IntentHandler>();
  let keyboardEnabled = true;

  function dispatch(intent: InputIntent): void {
    for (const fn of [...listeners]) fn(intent);
  }

  /** خريطة لوحة المفاتيح → نوايا (مصدر واحد من عدة مصادر ممكنة) */
  function onKeyDown(ev: KeyboardEvent): void {
    // Ctrl+Enter = «أمضِ» — يعمل حتى أثناء الكتابة (زر النقش)
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      dispatch({ i: 'confirm' });
      return;
    }
    if (!keyboardEnabled) return;
    switch (ev.code) {
      case 'KeyT':
        dispatch({ i: 'openTablet' });
        break;
      case 'Escape':
        dispatch({ i: 'cancel' });
        break;
      case 'KeyE':
        dispatch({ i: 'interact' });
        break;
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
      case 'Digit4':
      case 'Digit5':
      case 'Digit6':
        dispatch({ i: 'castSlot', slot: Number(ev.code.slice(-1)) - 1 });
        break;
    }
  }

  window.addEventListener('keydown', onKeyDown);

  return {
    dispatch,
    onIntent(fn: IntentHandler): () => void {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setKeyboardCaptureEnabled(enabled: boolean): void {
      keyboardEnabled = enabled;
    },
  };
}
