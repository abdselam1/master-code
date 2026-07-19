/**
 * شاشة «استيقاظ اللوح» — 🅴 الوكيل ٥
 * تظهر فورًا عند الإقلاع وتذوب حين يجهز العالم.
 */

import './loading.css';
import { t } from '../i18n';

export interface LoadingScreen {
  /** أذِب الشاشة وأزلها من الشجرة */
  done(): void;
}

export function showLoadingScreen(root: HTMLElement): LoadingScreen {
  const el = document.createElement('div');
  el.className = 'ruqam-loading';
  el.setAttribute('role', 'status');

  const inner = document.createElement('div');
  inner.className = 'ruqam-loading__inner';

  const tablet = document.createElement('div');
  tablet.className = 'ruqam-loading__tablet';
  tablet.setAttribute('aria-hidden', 'true');

  const title = document.createElement('h1');
  title.className = 'ruqam-loading__title';
  title.textContent = t('loading.title');

  const subtitle = document.createElement('div');
  subtitle.className = 'ruqam-loading__subtitle';
  subtitle.textContent = t('loading.subtitle');

  const status = document.createElement('div');
  status.className = 'ruqam-loading__status';
  status.textContent = t('loading.waking');

  inner.append(tablet, title, subtitle, status);
  el.append(inner);
  root.append(el);

  return {
    done(): void {
      el.classList.add('is-done');
      el.addEventListener('transitionend', () => el.remove(), { once: true });
      // احتياط إن كانت الحركة معطّلة (prefers-reduced-motion)
      window.setTimeout(() => el.remove(), 1200);
    },
  };
}
