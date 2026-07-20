/**
 * تلميح التفاعل — يظهر حين تقترب، ويختفي حين تبتعد.
 * 🅳 الوكيل ٤
 *
 * موضعه تحت وسط الشاشة لا فيه: العين تجده بلا أن يحجب المشهد.
 * على الجوال يصير زرًّا يُلمَس، لأنّ «اضغط مسافة» لا معنى لها بلا لوحة مفاتيح.
 */

import { el, setShown } from './theme';

export interface InteractPrompt {
  root: HTMLElement;
  /** يعرض التلميح لشيء باسمه، أو يخفيه بتمرير `null`. */
  showFor(labelAr: string | null): void;
  dispose(): void;
}

export interface InteractPromptOpts {
  touch: boolean;
  /** اسم مفتاح التفاعل كما يُطبع — من `bindings()` إن توفّرت */
  keyLabel: string;
  /** على الجوال: نُقر التلميح فصار نيّة تفاعل */
  onTap(): void;
}

export function mountInteractPrompt(host: HTMLElement, opts: InteractPromptOpts): InteractPrompt {
  const root = el('div', 'alw-panel alw-interact alw-hide');
  const before = el('span', undefined, opts.touch ? 'اِنقُر لتتفاعل مع ' : 'اضغط ');
  const key = el('b', undefined, opts.keyLabel);
  const after = el('span', undefined, '');

  root.appendChild(before);
  if (!opts.touch) root.appendChild(key);
  root.appendChild(after);

  if (opts.touch) {
    root.style.pointerEvents = 'auto';
    root.style.cursor = 'pointer';
    root.addEventListener('click', (ev) => {
      ev.stopPropagation();
      opts.onTap();
    });
  }

  host.appendChild(root);

  let current: string | null = null;

  return {
    root,
    showFor(labelAr: string | null): void {
      if (labelAr === current) return;
      current = labelAr;
      if (labelAr === null) {
        setShown(root, false);
        return;
      }
      after.textContent = opts.touch ? labelAr : ` لتتفاعل مع ${labelAr}`;
      setShown(root, true);
    },
    dispose(): void {
      root.remove();
    },
  };
}
