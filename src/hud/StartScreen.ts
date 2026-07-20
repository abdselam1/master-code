/**
 * شاشة البداية — أوّل ما يراه اللاعب، وآخر عذر له في ألّا يفهم.
 * 🅳 الوكيل ٤
 *
 * ثلاثة أشياء لا رابع لها: اسم اللعبة، وجملة تقول ما الهدف، وزرّ يبدأ.
 * وزرّ «ابدأ» هو ما يطلب قفل المؤشّر — لأن اللاعب لا يعرف من تلقاء نفسه
 * أنّ عليه أن ينقر الشاشة كي ينظر، وهذه كانت أوّل عقبة اصطدم بها.
 *
 * ⚠️ كانت هذه الشاشة تعرض **جدول المفاتيح كلَّه** (خمسة عشر صفًّا) فوق حجابٍ
 * معتم، فوصفها اللاعب بأنها «مزعجة جدًّا». والعلاج ليس زرَّ تخطٍّ — الزرّ
 * يُخفي العرَض ويُبقي العلّة. العلاج أن يزول سببُ الإزعاج:
 *   · لا جدول هنا. التعليم التدريجي يعلّم المفتاح **حين يُحتاج إليه**،
 *     في العالم لا في لوح نصّي، ومفتاح H يعرض الجدول كاملًا وقت يشاء.
 *   · الحجاب شفيف: يرى اللاعب القاعة من خلفه، فيعرف أنه في لعبة لا في وثيقة.
 *   · نقرةٌ في أي موضع تبدأ، لا في الزرّ وحده.
 */

import { el, setShown } from './theme';
import type { BindingRow } from './bindings';

export interface StartScreen {
  root: HTMLElement;
  readonly isOpen: boolean;
  dismiss(): void;
  dispose(): void;
}

export interface StartScreenOpts {
  /** لم تعد تُعرض هنا — يعرضها لوح H. أُبقيت كي لا يتغيّر نداء التركيب. */
  rows?: BindingRow[];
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

  const btn = el('button', 'alw-btn alw-btn--lg', opts.returning ? 'تابِع' : 'ابدأ');
  btn.type = 'button';
  root.appendChild(btn);

  root.appendChild(
    el(
      'p',
      'alw-start__foot',
      opts.touch
        ? 'تُدار باللمس: عصا المشي يسارًا، والنظر يمينًا.'
        : 'المفاتيح تُشرَح لك أوّلًا بأوّل. وللجدول كاملًا: H في أي وقت.'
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

  const start = (ev: Event): void => {
    ev.stopPropagation();
    if (!open) return;
    api.dismiss();
    opts.onStart();
  };

  // نقرةٌ في أي موضع تبدأ — لا في الزرّ وحده. الزرّ يبقى لأنه يقول ما يحدث،
  // ولأنه ما يصل إليه من يتنقّل بلوحة المفاتيح.
  btn.addEventListener('click', start);
  root.addEventListener('pointerdown', start);

  host.appendChild(root);
  return api;
}
