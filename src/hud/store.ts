/**
 * حفظ تقدّم الواجهة في `localStorage` تحت `alwah.hud`.
 * 🅳 الوكيل ٤
 *
 * لا يُحفظ هنا شيء من حالة اللعب — فقط ما رآه اللاعب من الشروح،
 * كي لا يُعاد عليه التعليم في كل مرّة يفتح فيها اللعبة.
 * كل قراءة وكتابة محاطة بحماية: متصفّح يمنع التخزين لا يكسر اللعبة.
 */

const KEY = 'alwah.hud';

export interface HudState {
  v: 1;
  /** أنهى التعليم التدريجي (أو تخطّاه) */
  taught: boolean;
  /** رأى شاشة البداية مرّة على الأقل */
  started: boolean;
}

const DEFAULT: HudState = { v: 1, taught: false, started: false };

export function loadHudState(): HudState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT };
    const o = parsed as Partial<HudState>;
    return {
      v: 1,
      taught: o.taught === true,
      started: o.started === true,
    };
  } catch {
    return { ...DEFAULT };
  }
}

export function saveHudState(patch: Partial<Omit<HudState, 'v'>>): HudState {
  const next: HudState = { ...loadHudState(), ...patch, v: 1 };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // متصفّح في وضع خاصّ أو تخزين ممتلئ — نتجاهل بصمت، الواجهة تعمل بلا حفظ
  }
  return next;
}

/** يمحو الحفظ — يستدعيه زرّ «أعِد التعليم». */
export function clearHudState(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* لا شيء */
  }
}
