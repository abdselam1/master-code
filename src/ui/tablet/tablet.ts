/**
 * اللَّوح — 🅴 الوكيل ٥ — أهم واجهة في اللعبة.
 *
 * ليس نافذة برمجية: لوح حجري قديم يرتفع من الأرض بحركة سلسة،
 * حوافه منقوشة وخلفيته شبه شفافة — العالم يبقى مرئيًا خلفه
 * ليرى اللاعب أثر رقيته وهو يكتب.
 *
 * ثلاث طبقات فوق نموذج واحد (`TabletModel`) — التبديل بلا فقدان.
 */

import type { Layer, Puzzle, Spell, TongueId } from '@contracts';
import { t } from '../i18n';
import { TabletModel } from './model';
import { createLayer1, type Layer1View } from './layer1';
import { createLayer2, type Layer2View } from './layer2';
import { createLayer3, type Layer3View } from './layer3';
import { createSymbolsBar } from './symbols-bar';
import './tablet.css';

export interface TabletOptions {
  puzzle: Puzzle;
  tongueId: TongueId;
  /** الرُّقُم المستخدمة — يحسبها اللسان (analyzeRunes) */
  analyzeRunes(source: string): string[];
  /** أسماء الإكمال التلقائي: أفعال العالم + رُقى الديوان */
  completions(): string[];
  onCastRequested(spell: Spell): void;
  onSaveRequested(spell: Spell): void;
  /** يُعلم الصدفة أن التركيز داخل حقل كتابة (لتعطيل اختصارات اللعب) */
  onEditingFocusChange(focused: boolean): void;
  onTilePlaced?(): void;
  onTileRejected?(): void;
  /** يُستدعى عند كل تعديل للحل (لإخفاء الوَصْم عند الإصلاح) */
  onSourceChanged?(): void;
}

export interface Tablet {
  el: HTMLElement;
  open(): void;
  close(): void;
  isOpen(): boolean;
  getLayer(): Layer;
  setLayer(layer: Layer): void;
  getSource(): string;
  buildSpell(): Spell;
  /** جسم اللوح — تعلّق عليه بطاقة الوَصْم (المهمة ٣) */
  body: HTMLElement;
  /** عنصر السطر المرئي في الطبقة الحالية — لشقّه عند الوَصْم */
  lineElement(lineNo: number): HTMLElement | null;
  setBusy(busy: boolean): void;
  destroy(): void;
}

const LAYERS: { layer: Layer; icon: string; key: string }[] = [
  { layer: 1, icon: '▦', key: 'tablet.layer1' },
  { layer: 2, icon: '▤', key: 'tablet.layer2' },
  { layer: 3, icon: '✎', key: 'tablet.layer3' },
];

let spellCounter = 0;

export function createTablet(opts: TabletOptions): Tablet {
  const { puzzle } = opts;
  const model = new TabletModel();

  // ── الهيكل ──────────────────────────────────────────────
  const el = document.createElement('section');
  el.className = 'tablet';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', t('tablet.title'));

  const slab = document.createElement('div');
  slab.className = 'tablet__slab';
  el.append(slab);

  // الرأس: عنوان + مفاتيح الطبقات + إغلاق
  const header = document.createElement('header');
  header.className = 'tablet__header';

  const title = document.createElement('h2');
  title.className = 'tablet__title';
  title.textContent = t('tablet.title');

  const layerNav = document.createElement('div');
  layerNav.className = 'tablet__layers';
  layerNav.setAttribute('role', 'tablist');

  const layerBtns = new Map<Layer, HTMLButtonElement>();
  for (const def of LAYERS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tablet__layerbtn';
    b.setAttribute('role', 'tab');
    b.title = t(def.key);
    const icon = document.createElement('span');
    icon.className = 'tablet__layericon';
    icon.textContent = def.icon;
    const label = document.createElement('span');
    label.className = 'tablet__layerlabel';
    label.textContent = t(def.key);
    b.append(icon, label);
    b.addEventListener('click', () => setLayer(def.layer));
    layerBtns.set(def.layer, b);
    layerNav.append(b);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'tablet__close';
  closeBtn.textContent = '✕';
  closeBtn.title = t('tablet.close');
  closeBtn.setAttribute('aria-label', t('tablet.close'));
  closeBtn.addEventListener('click', () => close());

  header.append(title, layerNav, closeBtn);

  // الحكاية
  const brief = document.createElement('p');
  brief.className = 'tablet__brief';
  brief.textContent = puzzle.briefAr;

  // الجسم: مناظر الطبقات
  const body = document.createElement('div');
  body.className = 'tablet__body';

  const l1: Layer1View = createLayer1({
    model,
    tiles: puzzle.layer1Tiles,
    ...(opts.onTilePlaced ? { onTilePlaced: opts.onTilePlaced } : {}),
    ...(opts.onTileRejected ? { onTileRejected: opts.onTileRejected } : {}),
  });
  const l2: Layer2View = createLayer2({
    model,
    template: puzzle.layer2Template,
    onFocusChange: (f) => opts.onEditingFocusChange(f),
  });
  const l3: Layer3View = createLayer3({
    model,
    completions: opts.completions,
    placeholderText: t('tablet.emptyLayer1'),
    onFocusChange: (f) => opts.onEditingFocusChange(f),
  });
  body.append(l1.el, l2.el, l3.el);

  // شريط النص الحي — الشيفرة الحقيقية دائمًا (جسر الترقّي كله)
  const liveWrap = document.createElement('div');
  liveWrap.className = 'tablet__live';
  const liveLabel = document.createElement('span');
  liveLabel.className = 'tablet__livelabel';
  liveLabel.textContent = t('tablet.liveSource');
  const liveCode = document.createElement('pre');
  liveCode.className = 'tablet__livecode';
  liveCode.dir = 'ltr';
  liveWrap.append(liveLabel, liveCode);

  // شريط الرموز (فوق لوحة مفاتيح الجوال)
  const symbols = createSymbolsBar((text) => {
    if (model.getLayer() === 3) l3.insert(text);
    else if (model.getLayer() === 2) l2.insert(text === '\t' ? '    ' : text);
  });

  // القدم: زر النقش الكبير
  const footer = document.createElement('footer');
  footer.className = 'tablet__footer';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'tablet__save';
  saveBtn.textContent = t('tablet.saveSpell');
  saveBtn.addEventListener('click', () => opts.onSaveRequested(buildSpell()));

  const castBtn = document.createElement('button');
  castBtn.type = 'button';
  castBtn.className = 'tablet__cast';
  castBtn.textContent = t('tablet.cast');
  castBtn.addEventListener('click', () => opts.onCastRequested(buildSpell()));

  footer.append(saveBtn, castBtn);
  slab.append(header, brief, body, liveWrap, symbols.el, footer);

  // ── السلوك ──────────────────────────────────────────────

  let openState = false;

  function refreshLive(): void {
    liveCode.textContent = model.getSource();
  }

  function setLayer(layer: Layer): void {
    model.setLayer(layer);
  }

  function applyLayer(layer: Layer): void {
    l1.el.classList.toggle('is-hidden', layer !== 1);
    l2.el.classList.toggle('is-hidden', layer !== 2);
    l3.el.classList.toggle('is-hidden', layer !== 3);
    for (const [ly, b] of layerBtns) {
      b.classList.toggle('is-active', ly === layer);
      b.setAttribute('aria-selected', String(ly === layer));
    }
    // الطبقة ٣ هي النص نفسه — الشريط الحي يخدم ١ و٢
    liveWrap.classList.toggle('is-hidden', layer === 3);
    if (layer === 3) window.setTimeout(() => l3.focus(), 50);
  }

  function buildSpell(): Spell {
    const source = model.getSource();
    spellCounter++;
    return {
      id: `spell.${Date.now()}.${spellCounter}`,
      nameAr: t('tablet.spellNameDefault'),
      tongueId: opts.tongueId,
      source,
      layer: model.getLayer(),
      authoredByPlayer: true,
      runesUsed: opts.analyzeRunes(source),
      createdAt: Date.now(),
    };
  }

  function open(): void {
    if (openState) return;
    openState = true;
    el.classList.add('is-open');
  }

  function close(): void {
    if (!openState) return;
    openState = false;
    el.classList.remove('is-open');
    opts.onEditingFocusChange(false);
  }

  model.onSource(() => {
    refreshLive();
    opts.onSourceChanged?.();
  });
  model.onLayer((layer) => applyLayer(layer));
  applyLayer(model.getLayer());
  refreshLive();

  return {
    el,
    open,
    close,
    isOpen: () => openState,
    getLayer: () => model.getLayer(),
    setLayer,
    getSource: () => model.getSource(),
    buildSpell,
    body,
    lineElement(lineNo: number): HTMLElement | null {
      const layer = model.getLayer();
      if (layer === 3) {
        return (l3.el.querySelectorAll('.cm-line')[lineNo - 1] as HTMLElement | undefined) ?? null;
      }
      if (layer === 1) {
        return (
          (l1.el.querySelectorAll('.tablet-layer1__row')[lineNo - 1] as HTMLElement | undefined) ??
          null
        );
      }
      return null; // الطبقة ٢: القالب كتلة واحدة — البطاقة تكفي
    },
    setBusy(busy: boolean): void {
      castBtn.disabled = busy;
      castBtn.textContent = busy ? t('tablet.casting') : t('tablet.cast');
    },
    destroy(): void {
      l1.destroy();
      l2.destroy();
      l3.destroy();
      el.remove();
    },
  };
}
