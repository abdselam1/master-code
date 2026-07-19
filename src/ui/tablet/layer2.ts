/**
 * الطبقة ٢ — نَقْش ناقص (فراغات محفورة متوهّجة) — 🅴 الوكيل ٥
 *
 * القالب من اللغز (`layer2Template`)، والفراغات بعلامة `___`.
 * عند الدخول نحاول مطابقة الحل الحالي مع القالب لملء الفراغات؛
 * إن لم يطابق لا نكتب فوق النموذج — لا فقدان أبدًا.
 */

import type { Layer } from '@contracts';
import { t } from '../i18n';
import { TabletModel } from './model';

const LAYER: Layer = 2;
const BLANK = '___';

export interface Layer2View {
  el: HTMLElement;
  /** أدرج نصًا في الفراغ النشط (شريط الرموز) */
  insert(text: string): void;
  destroy(): void;
}

export interface Layer2Options {
  model: TabletModel;
  template: string;
  onFocusChange?(focused: boolean): void;
}

/** حاول استخراج قيم الفراغات من نص مطابق للقالب */
function matchBlanks(template: string, source: string): string[] | null {
  const pattern = template
    .split(BLANK)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('([\\s\\S]+?)');
  const m = source.match(new RegExp(`^${pattern}$`, 'u'));
  return m ? m.slice(1) : null;
}

export function createLayer2(opts: Layer2Options): Layer2View {
  const { model, template } = opts;
  const segments = template.split(BLANK);
  const blankCount = segments.length - 1;
  const values: string[] = Array.from({ length: blankCount }, () => '');

  const el = document.createElement('div');
  el.className = 'tablet-layer2';

  const hint = document.createElement('div');
  hint.className = 'tablet-layer2__hint';
  hint.textContent = t('tablet.blankHint');

  const frame = document.createElement('div');
  frame.className = 'tablet-editor-frame tablet-layer2__frame';
  frame.dir = 'ltr'; // القالب شيفرة — LTR داخل الإطار المميّز

  const pre = document.createElement('pre');
  pre.className = 'tablet-layer2__code';
  frame.append(pre);
  el.append(hint, frame);

  const inputs: HTMLInputElement[] = [];
  let activeBlank = 0;
  let suppress = false;

  function compose(): string {
    let out = '';
    segments.forEach((seg, i) => {
      out += seg;
      if (i < blankCount) out += values[i] !== '' ? values[i] : BLANK;
    });
    return out;
  }

  function commit(): void {
    suppress = true;
    model.setSource(compose(), LAYER);
    suppress = false;
  }

  function resize(input: HTMLInputElement): void {
    input.style.inlineSize = `${Math.max(input.value.length + 1, 3)}ch`;
  }

  function render(): void {
    pre.replaceChildren();
    inputs.length = 0;
    segments.forEach((seg, i) => {
      pre.append(document.createTextNode(seg));
      if (i < blankCount) {
        const input = document.createElement('input');
        input.type = 'text';
        input.dir = 'ltr';
        input.className = 'tablet-layer2__blank';
        input.value = values[i] ?? '';
        input.placeholder = t('tablet.blankFree');
        input.autocapitalize = 'off';
        input.autocomplete = 'off';
        input.spellcheck = false;
        resize(input);
        input.addEventListener('focus', () => {
          activeBlank = i;
          opts.onFocusChange?.(true);
        });
        input.addEventListener('blur', () => opts.onFocusChange?.(false));
        input.addEventListener('input', () => {
          values[i] = input.value;
          resize(input);
          commit();
        });
        inputs.push(input);
        pre.append(input);
      }
    });
  }

  function syncFromModel(): void {
    const matched = matchBlanks(template, model.getSource());
    if (matched) {
      matched.forEach((v, i) => {
        values[i] = v === BLANK ? '' : v;
      });
    }
    // إن لم يطابق: تبقى الفراغات كما هي ولا نلمس النموذج — لا فقدان
    render();
  }

  const offSource = model.onSource((_src, editedBy) => {
    if (suppress || editedBy === LAYER) return;
    syncFromModel();
  });

  syncFromModel();

  return {
    el,
    insert(text: string): void {
      const input = inputs[activeBlank];
      if (!input) return;
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? start;
      input.value = input.value.slice(0, start) + text + input.value.slice(end);
      input.setSelectionRange(start + text.length, start + text.length);
      values[activeBlank] = input.value;
      resize(input);
      commit();
      input.focus();
    },
    destroy(): void {
      offSource();
    },
  };
}
