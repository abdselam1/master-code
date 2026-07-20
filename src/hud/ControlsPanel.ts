/**
 * لوحة التحكّم — جدول المفاتيح، أو تعليمات اللمس على الجوال.
 * 🅳 الوكيل ٤
 *
 * تُبنى القطعة الداخلية (`buildKeysView`) مرّتين: مرّة داخل شاشة البداية،
 * ومرّة في اللوح الجانبي الذي يُستدعى بمفتاح H. نصٌّ واحد لا نسختان.
 */

import { el, setShown } from './theme';
import { TOUCH_HINTS, type BindingRow } from './bindings';

/**
 * يبني جدول المفاتيح أو قائمة اللمس.
 * الاكتشاف باللمس لا بعرض الشاشة — حاسوب لوحيّ عريض يستحقّ تعليمات اللمس،
 * وهاتف موصول بلوحة مفاتيح يستحقّ الجدول.
 */
export function buildKeysView(rows: BindingRow[], touch: boolean): HTMLElement {
  const box = el('div', 'alw-keys');

  const head = el('div', 'alw-keys__head', touch ? 'اللمس' : 'المفاتيح');
  box.appendChild(head);

  if (touch) {
    const list = el('ul', 'alw-touch');
    for (const hint of TOUCH_HINTS) {
      const li = el('li');
      // النجمتان في النصّ تعنيان تشديدًا — نحوّلهما إلى ذهب بلا HTML خام
      const parts = hint.split('**');
      parts.forEach((part, i) => {
        if (i % 2 === 1) {
          const b = el('span', undefined, part);
          b.style.color = 'inherit';
          b.style.fontWeight = '600';
          li.appendChild(b);
        } else {
          li.appendChild(document.createTextNode(part));
        }
      });
      list.appendChild(li);
    }
    box.appendChild(list);
    return box;
  }

  for (const row of rows) {
    const line = el('div', 'alw-key-row');
    line.appendChild(el('span', undefined, row.labelAr));
    const keys = el('span', 'alw-kbd');
    for (const k of row.keys) keys.appendChild(el('b', undefined, k));
    line.appendChild(keys);
    box.appendChild(line);
  }
  return box;
}

export interface ControlsPanel {
  root: HTMLElement;
  open(): void;
  close(): void;
  toggle(): void;
  readonly isOpen: boolean;
  /** يعيد بناء الجدول — بعد أن يصل `bindings()` من الوكيل ٣ مثلًا */
  refresh(rows: BindingRow[], touch: boolean): void;
  dispose(): void;
}

export interface ControlsPanelOpts {
  rows: BindingRow[];
  touch: boolean;
  /** يُستدعى عند الفتح — لتحرير قفل المؤشّر وإلّا لم يُنقر شيء */
  onOpen(): void;
  /** يُستدعى عند الإغلاق — لاستئناف النظر */
  onClose(): void;
  /** زرّ «أعِد التعليم» */
  onReplayTeaching(): void;
}

export function mountControlsPanel(host: HTMLElement, opts: ControlsPanelOpts): ControlsPanel {
  const root = el('aside', 'alw-panel alw-sheet alw-hide');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'لوحة التحكّم');

  root.appendChild(el('h2', 'alw-sheet__title', 'كيف تلعب'));

  const lead = el(
    'p',
    undefined,
    'أنت النَّاقِش. تمشي في القاعة، وتُوقظ الأختام النائمة، فتُفتح البوّابة المختومة.'
  );
  lead.style.cssText = 'font-size:14.5px;line-height:1.95;opacity:.86';
  root.appendChild(lead);

  let keysView = buildKeysView(opts.rows, opts.touch);
  root.appendChild(keysView);

  const foot = el('div', 'alw-sheet__row');

  const replay = el('button', 'alw-btn alw-btn--ghost', 'أعِد التعليم');
  replay.type = 'button';
  replay.addEventListener('click', (ev) => {
    ev.stopPropagation();
    opts.onReplayTeaching();
    api.close();
  });

  const close = el('button', 'alw-btn', 'أغلِق');
  close.type = 'button';
  close.addEventListener('click', (ev) => {
    ev.stopPropagation();
    api.close();
  });

  foot.appendChild(close);
  foot.appendChild(replay);
  root.appendChild(foot);

  // اللوحة لا تُمرّر نقراتها إلى المشهد
  const swallow = (ev: Event): void => ev.stopPropagation();
  root.addEventListener('pointerdown', swallow);

  let open = false;

  const api: ControlsPanel = {
    root,
    get isOpen(): boolean {
      return open;
    },
    open(): void {
      if (open) return;
      open = true;
      setShown(root, true);
      opts.onOpen();
    },
    close(): void {
      if (!open) return;
      open = false;
      setShown(root, false);
      opts.onClose();
    },
    toggle(): void {
      if (open) api.close();
      else api.open();
    },
    refresh(rows: BindingRow[], touch: boolean): void {
      const next = buildKeysView(rows, touch);
      keysView.replaceWith(next);
      keysView = next;
    },
    dispose(): void {
      root.removeEventListener('pointerdown', swallow);
      root.remove();
    },
  };

  host.appendChild(root);
  return api;
}
