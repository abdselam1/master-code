/**
 * مفاتيح الواجهة — وحدها.
 * 🅳 الوكيل ٤
 *
 * ⚠️ توضيح لازم لقاعدة المشروع: «`KeyboardSource` هو الملف الوحيد الذي يقرأ
 * أحداث لوحة المفاتيح» قاعدةٌ عن **نيّات اللعب** (جاهزية الواقع الافتراضي).
 * هذا الملف لا يُنتج `InputIntent` قطّ، ولا يمنع السلوك الافتراضي، ولا يمسّ
 * الحركة ولا النظر ولا التفاعل. كل ما يفعله شيئان:
 *   ١) فتح لوحة الشرح وإغلاقها (H أو ؟) — وهو أمر واجهة محض.
 *   ٢) **مراقبة صامتة** لضغطة مسافة/F كي يعرف التعليمُ التدريجي أن اللاعب
 *      نفّذ الخطوة. مراقبة لا اعتراض: الحدث يمضي إلى `KeyboardSource` كما هو.
 * يوم تصل النظّارة يُحذف هذا الملف وحده ولا يتغيّر سطر في منطق اللعب.
 */

export interface HudKeyHandlers {
  /** H أو ؟ — إظهار لوحة الشرح وإخفاؤها */
  toggleHelp(): void;
  /** Escape — إغلاق ما هو مفتوح من ألواح الواجهة */
  closePanels(): void;
  /** رُصدت نيّة تفاعل (مسافة / F) — للتعليم التدريجي فقط */
  interactSeen(): void;
}

export function attachHudKeys(h: HudKeyHandlers): () => void {
  const onKeyDown = (ev: Event): void => {
    const k = ev as { code?: unknown; repeat?: unknown };
    if (k.repeat === true) return;
    const code = typeof k.code === 'string' ? k.code : '';
    switch (code) {
      case 'KeyH':
      case 'Slash':
      case 'Backquote':
        h.toggleHelp();
        break;
      case 'Escape':
        h.closePanels();
        break;
      case 'Space':
      case 'KeyF':
        h.interactSeen();
        break;
      default:
        break;
    }
  };

  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}
