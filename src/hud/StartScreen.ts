/**
 * شاشة البداية — أوّل ما يراه اللاعب، وآخر عذر له في ألّا يفهم.
 * 🅳 الوكيل ٤
 *
 * ثلاثة أشياء لا رابع لها: اسم اللعبة، وجملة تقول ما الهدف، وزرّ يبدأ.
 * وزرّ «ابدأ» هو ما يطلب قفل المؤشّر — لأن اللاعب لا يعرف من تلقاء نفسه
 * أنّ عليه أن ينقر الشاشة كي ينظر، وهذه كانت أوّل عقبة اصطدم بها.
 */

import { el, setShown } from './theme';
import type { BindingRow } from './bindings';
import { buildKeysView } from './ControlsPanel';

export interface StartScreen {
  root: HTMLElement;
  readonly isOpen: boolean;
  dismiss(): void;
  dispose(): void;
}

export interface StartScreenOpts {
  rows: BindingRow[];
  touch: boolean;
  /** رأى اللاعب هذه الشاشة من قبل — يتغيّر نصّ الزرّ */
  returning: boolean;
  /** نُقر «ابدأ»: يطلب قفل المؤشّر ويشغّل التعليم */
  onStart(): void;
}

/** الهدف في جملة واحدة. لا فقرة ولا حكاية — جملة. */
const AIM =
  'في آخر هذه القاعة بوّابةٌ مختومة، وعلى الطريق إليها ثلاثةُ أختامٍ نائمة: أيقِظها تُفتَح لك.';

export function mountStartScreen(host: HTMLElement, opts: StartScreenOpts): StartScreen {
  const root = el('div', 'alw-start');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'شاشة البداية');

  root.appendChild(el('h1', 'alw-start__title', 'الأَلْواح'));
  root.appendChild(el('div', 'alw-start__rule'));
  root.appendChild(el('p', 'alw-start__aim', AIM));

  const keys = el('div', 'alw-panel alw-start__keys');
  keys.appendChild(buildKeysView(opts.rows, opts.touch));
  root.appendChild(keys);

  const btn = el('button', 'alw-btn alw-btn--lg', opts.returning ? 'تابِع' : 'ابدأ');
  btn.type = 'button';
  root.appendChild(btn);

  root.appendChild(
    el(
      'p',
      'alw-start__foot',
      opts.touch
        ? 'الشاشة تُدار باللمس. المسّ «ابدأ» لتدخل.'
        : 'بنقرك «ابدأ» يلتقط المؤشّرُ نظرَك. اضغط Esc متى شئت لتحرّره، وH للشرح.'
    )
  );

  let open = true;

  const api: StartScreen = {
    root,
    get isOpen(): boolean {
      return open;
    },
    dismiss(): void {
      if (!open) return;
      open = false;
      setShown(root, false);
      // تُنزَع من الشجرة بعد الانسياب كي لا تبقى طبقةٌ تبتلع النقرات
      window.setTimeout(() => {
        root.style.display = 'none';
      }, 520);
    },
    dispose(): void {
      root.remove();
    },
  };

  btn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    api.dismiss();
    opts.onStart();
  });
  root.addEventListener('pointerdown', (ev) => ev.stopPropagation());

  host.appendChild(root);
  return api;
}
