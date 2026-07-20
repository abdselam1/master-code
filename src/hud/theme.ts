/**
 * طراز الواجهة — مخطوطة شنقيطية: ذهب خافت على أزرق ليل عميق.
 * 🅳 الوكيل ٤ — الوضوح والتعليم
 *
 * قاعدتان لا تُكسران:
 *  ١) كل لون يمرّ من `src/render/palette.ts`. لا رقم لوني مكتوب بيدٍ هنا
 *     إلّا اشتقاقًا من اللوحة (شفافيات ودرجات).
 *  ٢) `pointer-events: none` هو الأصل. لا يُستثنى إلّا زرّ يُنقر فعلًا،
 *     وإلّا سرقت الواجهةُ نقراتِ اللعب وضاع قفل المؤشّر.
 */

import { PALETTE } from '../render/palette';

/** يحوّل رقمًا لونيًا إلى `#rrggbb`. */
export function hex(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

/** يحوّل رقمًا لونيًا إلى `rgba(...)` بشفافية. */
export function rgba(n: number, a: number): string {
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export const GOLD = hex(PALETTE.glow);
export const NIGHT = hex(PALETTE.night);
export const INK = hex(PALETTE.sand);

/** خطّ عربي لائق — نسخ إن وُجد، وإلّا خطّ النظام. لا تحميل من الشبكة. */
export const FONT_AR =
  "'Noto Naskh Arabic','Amiri','Scheherazade New','Traditional Arabic','Segoe UI',Tahoma,sans-serif";

/** الأرقام العربية المشرقية — اللوحة كلّها بها، فلا تشذّ الأعداد. */
const EASTERN = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(v: string | number): string {
  return String(v).replace(/[0-9]/g, (d) => EASTERN[Number(d)] ?? d);
}

/** إنشاء عنصر بصنف ونصّ — اختصار يتكرّر في كل قطعة. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** يُظهر عنصرًا أو يُخفيه بانسياب. */
export function setShown(node: HTMLElement, shown: boolean): void {
  node.classList.toggle('alw-hide', !shown);
}

const STYLE_ID = 'alw-hud-style';

const CSS = `
.alw-root{
  position:fixed; inset:0; z-index:60;
  pointer-events:none;               /* الأصل: لا تسرق الواجهةُ نقرة واحدة */
  font-family:${FONT_AR};
  color:${INK};
  -webkit-font-smoothing:antialiased;
  text-rendering:optimizeLegibility;
}
.alw-root *{box-sizing:border-box; margin:0; font-family:inherit}

.alw-hide{opacity:0 !important; visibility:hidden !important; pointer-events:none !important}

/* ── اللوح: سطح المخطوطة ───────────────────────── */
.alw-panel{
  background:linear-gradient(180deg, ${rgba(PALETTE.night, 0.9)}, ${rgba(PALETTE.night, 0.97)});
  border:1px solid ${rgba(PALETTE.glow, 0.22)};
  border-radius:12px;
  box-shadow:0 10px 34px ${rgba(0x000000, 0.42)};
  backdrop-filter:blur(8px);
  transition:opacity .28s ease, visibility .28s;
}

/* ── الأزرار: الشيء الوحيد الذي يُنقر ───────────── */
.alw-btn{
  pointer-events:auto; cursor:pointer;
  font:inherit; font-size:15px; line-height:1.6;
  color:${GOLD};
  background:${rgba(PALETTE.glow, 0.1)};
  border:1px solid ${rgba(PALETTE.glow, 0.34)};
  border-radius:10px; padding:9px 20px;
  letter-spacing:.4px;
  transition:background .15s, border-color .15s, transform .12s;
}
.alw-btn:hover{background:${rgba(PALETTE.glow, 0.2)}; border-color:${rgba(PALETTE.glow, 0.62)}}
.alw-btn:active{transform:translateY(1px)}
.alw-btn--lg{font-size:19px; padding:13px 46px; border-radius:12px}
.alw-btn--ghost{
  font-size:13px; padding:6px 13px; color:${rgba(PALETTE.sand, 0.78)};
  background:transparent; border-color:${rgba(PALETTE.glow, 0.2)};
}

/* ── شاشة البداية ──────────────────────────────── */
.alw-start{
  position:absolute; inset:0; pointer-events:auto;
  display:flex; flex-direction:column; align-items:center; justify-content:center;
  gap:26px; padding:30px;
  /* حجاب شفيف عمدًا: القاعة تُرى من خلفه. الشاشة المعتمة كانت تُشعر اللاعب
     أنه أمام وثيقة يقرؤها لا لعبة يدخلها — وهو أصل وصفها بـ«المزعجة». */
  background:radial-gradient(120% 90% at 50% 42%, ${rgba(PALETTE.night, 0.28)} 0%, ${rgba(PALETTE.night, 0.62)} 62%, ${rgba(0x050d1c, 0.78)} 100%);
  backdrop-filter:blur(2px);
  transition:opacity .5s ease, visibility .5s;
}
.alw-start__title{
  font-size:clamp(44px, 9vw, 96px); font-weight:600; letter-spacing:.06em;
  color:${GOLD}; text-shadow:0 0 42px ${rgba(PALETTE.glow, 0.32)};
}
.alw-start__rule{
  width:min(66vw, 380px); height:1px;
  background:linear-gradient(90deg, transparent, ${rgba(PALETTE.glow, 0.55)}, transparent);
}
.alw-start__aim{
  font-size:clamp(16px, 2.4vw, 21px); line-height:2; max-width:min(88vw, 560px);
  text-align:center; color:${rgba(PALETTE.sand, 0.94)};
  /* الحجاب صار شفيفًا، فالنصّ يحمي نفسه بظلّه لا بحجابٍ معتم خلفه */
  text-shadow:0 2px 14px ${rgba(PALETTE.night, 0.95)};
}
.alw-start__foot{
  font-size:12.5px; color:${rgba(PALETTE.sand, 0.62)};
  text-shadow:0 1px 10px ${rgba(PALETTE.night, 0.95)};
}

/* ── جدول المفاتيح ─────────────────────────────── */
.alw-keys{display:flex; flex-direction:column; gap:2px}
.alw-keys__head{
  font-size:12px; letter-spacing:.14em; color:${rgba(PALETTE.glow, 0.66)};
  padding-bottom:8px; margin-bottom:4px;
  border-bottom:1px solid ${rgba(PALETTE.glow, 0.16)};
}
.alw-key-row{
  display:flex; align-items:center; justify-content:space-between; gap:16px;
  padding:7px 2px; font-size:14.5px;
  border-bottom:1px solid ${rgba(PALETTE.glow, 0.08)};
}
.alw-key-row:last-child{border-bottom:0}
.alw-kbd{display:flex; gap:5px; flex-shrink:0; direction:ltr}
.alw-kbd b{
  font-weight:500; font-size:11.5px; line-height:1.5;
  padding:3px 8px; min-width:26px; text-align:center;
  color:${GOLD}; background:${rgba(PALETTE.glow, 0.07)};
  border:1px solid ${rgba(PALETTE.glow, 0.28)}; border-radius:6px;
}
.alw-touch{display:flex; flex-direction:column; gap:11px; font-size:14.5px; line-height:1.8}
.alw-touch li{list-style:none; padding-inline-start:16px; position:relative}
.alw-touch li::before{
  content:'◆'; position:absolute; inset-inline-start:0; top:.15em;
  font-size:9px; color:${rgba(PALETTE.glow, 0.62)};
}

/* ── لوحة التحكّم الجانبية ─────────────────────── */
.alw-sheet{
  position:absolute; inset-block:0; inset-inline-end:0;
  width:min(94vw, 392px); padding:22px 20px 26px;
  display:flex; flex-direction:column; gap:16px;
  overflow-y:auto; pointer-events:auto;
  border-radius:0; border-block:0; border-inline-end:0;
}
.alw-sheet__title{font-size:19px; color:${GOLD}; letter-spacing:.03em}
.alw-sheet__row{display:flex; gap:9px; flex-wrap:wrap; margin-top:auto; padding-top:10px}

/* ── شريط الهدف ────────────────────────────────── */
.alw-goal{
  position:absolute; inset-block-start:14px; inset-inline:0;
  margin-inline:auto; width:max-content; max-width:min(80vw, 620px);
  display:flex; align-items:center; gap:11px;
  padding:8px 18px; font-size:15.5px; line-height:1.7;
}
.alw-goal__mark{color:${GOLD}; font-size:12px; opacity:.85}
.alw-goal__text{white-space:nowrap; overflow:hidden; text-overflow:ellipsis}

/* ── البوصلة: علامة اتجاه لا تحجب الوسط ────────── */
.alw-compass{
  position:absolute; inset-block-start:64px; left:50%;
  transform:translateX(-50%);
  display:flex; flex-direction:column; align-items:center; gap:2px;
  transition:opacity .3s ease, visibility .3s;
}
.alw-compass__arrow{
  font-size:20px; line-height:1; color:${GOLD};
  text-shadow:0 0 14px ${rgba(PALETTE.glow, 0.55)};
  transition:transform .08s linear;
}
.alw-compass__dist{
  font-size:12.5px; color:${rgba(PALETTE.sand, 0.82)};
  background:${rgba(PALETTE.night, 0.6)};
  border:1px solid ${rgba(PALETTE.glow, 0.16)};
  border-radius:20px; padding:1px 9px;
}

/* ── تلميح التفاعل ─────────────────────────────── */
.alw-interact{
  position:absolute; inset-block-start:60%; inset-inline:0;
  margin-inline:auto; width:max-content; max-width:80vw;
  padding:7px 16px; font-size:14.5px;
}
.alw-interact b{
  font-weight:500; font-size:11.5px; direction:ltr; display:inline-block;
  padding:2px 8px; margin-inline:4px;
  color:${GOLD}; background:${rgba(PALETTE.glow, 0.07)};
  border:1px solid ${rgba(PALETTE.glow, 0.28)}; border-radius:6px;
}

/* ── سطر الحوار ────────────────────────────────── */
.alw-speak{
  position:absolute; inset-block-end:78px; inset-inline:0;
  margin-inline:auto; width:max-content; max-width:min(88vw, 700px);
  padding:12px 22px; font-size:17.5px; line-height:2; text-align:center;
}
.alw-speak__who{
  display:block; font-size:12px; letter-spacing:.1em;
  color:${rgba(PALETTE.glow, 0.7)}; margin-bottom:3px;
}

/* ── التعليم التدريجي ──────────────────────────── */
.alw-teach{
  position:absolute; inset-block-end:22px; inset-inline-start:22px;
  width:min(90vw, 330px); padding:14px 16px 12px;
  display:flex; flex-direction:column; gap:9px;
}
.alw-teach__step{font-size:11.5px; letter-spacing:.12em; color:${rgba(PALETTE.glow, 0.68)}}
.alw-teach__text{font-size:16px; line-height:1.9}
.alw-teach__text b{
  font-weight:500; font-size:12px; direction:ltr; display:inline-block;
  padding:2px 7px; margin-inline:3px;
  color:${GOLD}; background:${rgba(PALETTE.glow, 0.07)};
  border:1px solid ${rgba(PALETTE.glow, 0.28)}; border-radius:6px;
}
.alw-teach__bar{height:2px; background:${rgba(PALETTE.glow, 0.12)}; border-radius:2px; overflow:hidden}
.alw-teach__fill{height:100%; width:0%; background:${GOLD}; transition:width .18s linear}
.alw-teach__foot{display:flex; align-items:center; justify-content:space-between; gap:10px}
.alw-teach__dots{display:flex; gap:5px}
.alw-teach__dots i{
  width:6px; height:6px; border-radius:50%;
  background:${rgba(PALETTE.glow, 0.2)}; transition:background .2s;
}
.alw-teach__dots i.on{background:${GOLD}}
.alw-teach--done .alw-teach__text{color:${GOLD}}

/* ── زرّ الشرح الدائم ──────────────────────────── */
.alw-help{
  position:absolute; inset-block-start:14px; inset-inline-start:14px;
  width:36px; height:36px; padding:0; border-radius:50%;
  font-size:17px; line-height:1; display:grid; place-items:center;
}

/* ── استئناف النظر بعد فكّ قفل المؤشّر ─────────── */
.alw-resume{
  position:absolute; inset-block-end:22px; inset-inline:0;
  margin-inline:auto; width:max-content;
  display:flex; align-items:center; gap:12px; padding:8px 10px 8px 16px;
  font-size:13.5px;
}

@media (prefers-reduced-motion: reduce){
  .alw-root *{transition-duration:.01ms !important}
}
`;

/** يحقن ورقة الطراز مرّة واحدة، ويعيد دالة تنظيف. */
export function injectStyle(): () => void {
  const existing = document.getElementById(STYLE_ID);
  if (existing) return () => {};
  const style = el('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
  return () => style.remove();
}
