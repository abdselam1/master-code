/**
 * عرض الوَصْم — 🅴 الوكيل ٥
 *
 * لا صندوق خطأ أحمر. السطر المُصاب يتشقّق بصريًا، ويصعد الوَصْم
 * من الشق كبطاقة: العنوان، الشرح، ثم زر «تلميح» — التلميح لا يظهر
 * تلقائيًا أبدًا (احترم ذكاء اللاعب).
 */

import type { Wasm } from '@contracts';
import { nf, t } from '../i18n';
import './wasm.css';

export interface WasmDisplay {
  /** أظهر وَصْمًا فوق جسم اللوح — يشقّ السطر المصاب إن عُرف */
  show(wasm: Wasm, hintAr?: string): void;
  hide(): void;
  destroy(): void;
}

export interface WasmDisplayOptions {
  /** الحاوية التي تصعد منها البطاقة (جسم اللوح) */
  host: HTMLElement;
  /** أعِد عنصر السطر المُصاب (لشقّه بصريًا) — أو null */
  lineElementFor(lineNo: number): HTMLElement | null;
  onHintRevealed?(): void;
  onDismissed?(): void;
}

export function createWasmDisplay(opts: WasmDisplayOptions): WasmDisplay {
  let card: HTMLElement | null = null;
  let crackedLine: HTMLElement | null = null;

  function hide(): void {
    card?.remove();
    card = null;
    crackedLine?.classList.remove('wasm-cracked-line');
    crackedLine = null;
  }

  function show(wasm: Wasm, hintAr?: string): void {
    hide();

    // شقّ السطر المصاب
    if (wasm.lineNo !== undefined) {
      crackedLine = opts.lineElementFor(wasm.lineNo);
      crackedLine?.classList.add('wasm-cracked-line');
    }

    card = document.createElement('aside');
    card.className = 'wasm-card';
    card.setAttribute('role', 'alert');

    const crack = document.createElement('div');
    crack.className = 'wasm-card__crack';
    crack.setAttribute('aria-hidden', 'true');

    const title = document.createElement('h3');
    title.className = 'wasm-card__title';
    title.textContent = wasm.titleAr;

    const meta = document.createElement('div');
    meta.className = 'wasm-card__meta';
    if (wasm.lineNo !== undefined) {
      meta.textContent = `${t('wasm.line')} ${nf(wasm.lineNo)}`;
    }

    const explain = document.createElement('p');
    explain.className = 'wasm-card__explain';
    explain.textContent = wasm.explainAr;

    // النص الخام الأصلي — بذرة الإنجليزية تُطبع في الذهن بالتكرار البصري
    const raw = document.createElement('code');
    raw.className = 'wasm-card__raw';
    raw.dir = 'ltr';
    raw.textContent = wasm.rawEn;

    const actions = document.createElement('div');
    actions.className = 'wasm-card__actions';

    const hintText = hintAr ?? wasm.hintAr;
    const hintBtn = document.createElement('button');
    hintBtn.type = 'button';
    hintBtn.className = 'wasm-card__hintbtn';
    hintBtn.textContent = t('wasm.hint');
    const hintP = document.createElement('p');
    hintP.className = 'wasm-card__hint is-hidden';
    hintP.textContent = hintText;
    hintBtn.addEventListener('click', () => {
      hintP.classList.remove('is-hidden');
      hintBtn.classList.add('is-hidden');
      opts.onHintRevealed?.();
    });

    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.className = 'wasm-card__dismiss';
    dismissBtn.textContent = t('wasm.dismiss');
    dismissBtn.addEventListener('click', () => {
      hide();
      opts.onDismissed?.();
    });

    actions.append(hintBtn, dismissBtn);
    card.append(crack, title, meta, explain, raw, hintP, actions);
    opts.host.append(card);
  }

  return {
    show,
    hide,
    destroy(): void {
      hide();
    },
  };
}
