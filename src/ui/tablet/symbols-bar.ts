/**
 * شريط الرموز — 🅴 الوكيل ٥
 *
 * فوق لوحة مفاتيح الجوال: الرموز التي يصعب بلوغها في لوحات المفاتيح
 * العربية ( : = ( ) [ ] " والمسافة البادئة ). هذه التفصيلة الصغيرة
 * تنقذ تجربة الجوال بأكملها — لا تُهمل.
 */

import { t } from '../i18n';

export interface SymbolsBar {
  el: HTMLElement;
  setVisible(v: boolean): void;
}

const SYMBOLS: { label: string; insert: string }[] = [
  { label: '⇥', insert: '\t' }, // مسافة النقش (تتحول لأربع مسافات)
  { label: ':', insert: ':' },
  { label: '=', insert: '=' },
  { label: '(', insert: '(' },
  { label: ')', insert: ')' },
  { label: '[', insert: '[' },
  { label: ']', insert: ']' },
  { label: '"', insert: '"' },
  { label: ',', insert: ',' },
];

export function createSymbolsBar(onInsert: (text: string) => void): SymbolsBar {
  const el = document.createElement('div');
  el.className = 'tablet-symbols';
  el.setAttribute('role', 'toolbar');
  el.setAttribute('aria-label', t('tablet.indent'));
  // الرموز شيفرة — تُعرض LTR كي يطابق ترتيبها ترتيب النقش
  el.dir = 'ltr';

  for (const sym of SYMBOLS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tablet-symbols__key';
    b.textContent = sym.label;
    // منع سرقة التركيز من المحرر/الفراغ قبل الإدراج
    b.addEventListener('pointerdown', (ev) => ev.preventDefault());
    b.addEventListener('click', () => onInsert(sym.insert));
    el.append(b);
  }

  return {
    el,
    setVisible(v: boolean): void {
      el.classList.toggle('is-hidden', !v);
    },
  };
}
