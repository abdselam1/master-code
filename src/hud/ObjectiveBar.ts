/**
 * شريط الهدف — سطرٌ واحد أعلى الشاشة، ظاهر دائمًا.
 * 🅳 الوكيل ٤
 *
 * إن نسي اللاعبُ كلَّ شيء آخر فهذا السطر يكفيه ليعرف ماذا يفعل الآن.
 * لا يحجب الوسط، ولا يُنقر، ولا يتحرّك.
 */

import { el, setShown } from './theme';

export interface ObjectiveBar {
  root: HTMLElement;
  set(textAr: string): void;
  show(shown: boolean): void;
  dispose(): void;
}

export function mountObjectiveBar(host: HTMLElement): ObjectiveBar {
  const root = el('div', 'alw-panel alw-goal alw-hide');
  root.setAttribute('aria-live', 'polite');
  root.appendChild(el('span', 'alw-goal__mark', '◆'));
  const text = el('span', 'alw-goal__text', '');
  root.appendChild(text);
  host.appendChild(root);

  let current = '';

  return {
    root,
    set(textAr: string): void {
      if (textAr === current) return;
      current = textAr;
      text.textContent = textAr;
      // ومضة ذهبية خفيفة تقول: تغيّر الهدف
      root.animate(
        [{ opacity: 0.35, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }],
        { duration: 380, easing: 'ease-out' }
      );
    },
    show(shown: boolean): void {
      setShown(root, shown);
    },
    dispose(): void {
      root.remove();
    },
  };
}
