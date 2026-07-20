/**
 * سطر الحوار — يلتقط إشارة `speak` ويعرضها أسفل الشاشة.
 * 🅳 الوكيل ٤
 *
 * المصدر: `world.signals` إشارة `{ s:'speak', textAr, speaker }`.
 * يبقى السطر بقدر طوله ثم يذهب — القراءة تحتاج زمنًا، والقارئ العربي
 * يقرأ نحو خمس عشرة كلمة في الثانية الواحدة… لا. ثلاث كلمات في الثانية.
 */

import { el, setShown } from './theme';

/** أقلّ مدّة عرض بالثواني، وما يُضاف لكل كلمة. */
const MIN_MS = 2200;
const PER_WORD_MS = 340;
const MAX_MS = 9000;

export interface SpeakLine {
  root: HTMLElement;
  say(textAr: string, speaker?: string): void;
  hide(): void;
  /** يُستدعى كل إطار — يعدّ الزمن الباقي للسطر المعروض. */
  update(dt: number): void;
  dispose(): void;
}

export function mountSpeakLine(host: HTMLElement): SpeakLine {
  const root = el('div', 'alw-panel alw-speak alw-hide');
  root.setAttribute('aria-live', 'polite');
  const who = el('span', 'alw-speak__who', '');
  const body = el('span', undefined, '');
  root.appendChild(who);
  root.appendChild(body);
  host.appendChild(root);

  let remaining = 0;

  const api: SpeakLine = {
    root,
    say(textAr: string, speaker?: string): void {
      const words = textAr.trim().split(/\s+/).length;
      remaining = Math.min(MAX_MS, MIN_MS + words * PER_WORD_MS) / 1000;
      who.textContent = speaker ?? '';
      who.style.display = speaker ? 'block' : 'none';
      body.textContent = textAr;
      setShown(root, true);
    },
    hide(): void {
      remaining = 0;
      setShown(root, false);
    },
    update(dt: number): void {
      if (remaining <= 0) return;
      remaining -= dt;
      if (remaining <= 0) setShown(root, false);
    },
    dispose(): void {
      root.remove();
    },
  };

  return api;
}
