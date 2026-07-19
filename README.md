<div dir="rtl">

# الرُّقَم — مخطوطات الأفعى

> عالم سحري ثلاثي الأبعاد تُبنى فيه الأشياء بالكلمة المنقوشة.
> اللاعب يظن أنه يتعلّم رُقًى قديمة. الحقيقة تنكشف لاحقًا.

**الرسالة:** أن يخرج الجيل العربي القادم وهو يعرف كيف يفكّر الحاسوب — دون أن يشعر يومًا أنه يدرس.

---

## ابدأ من هنا

| الملف | لمن |
|---|---|
| [`docs/00-GAME-BIBLE.md`](docs/00-GAME-BIBLE.md) | **الجميع** — المرجع المشترك. اقرأه كاملًا أولًا. |
| [`src/contracts/index.ts`](src/contracts/index.ts) | **الجميع** — الحدّ الوحيد بين الأنظمة. مُجمَّد. |
| [`docs/agents/AGENT-1-WORLD.md`](docs/agents/AGENT-1-WORLD.md) | 🅰️ العالم والمحرك ثلاثي الأبعاد |
| [`docs/agents/AGENT-2-TONGUE.md`](docs/agents/AGENT-2-TONGUE.md) | 🅱️ اللِّسان والتنفيذ ونظام الرُّقى |
| [`docs/agents/AGENT-3-CURRICULUM.md`](docs/agents/AGENT-3-CURRICULUM.md) | 🅲 المنهج والسرد والعربية |
| [`docs/agents/AGENT-4-COMBAT.md`](docs/agents/AGENT-4-COMBAT.md) | 🅳 القتال والتقدّم والمراجعة |
| [`docs/agents/AGENT-5-INTERFACE.md`](docs/agents/AGENT-5-INTERFACE.md) | 🅴 الواجهة والصوت والتجميع |

---

## المكدّس

TypeScript · Vite · Three.js · Rapier · Pyodide (في Web Worker) · CodeMirror 6 · Howler · WebXR · IndexedDB
**كله مجاني ومفتوح المصدر. النشر على GitHub Pages بصفر تكلفة.**

---

## القوانين السبعة

1. اللاعب لا يعرف أنه يتعلّم.
2. الصياغة النحوية حقيقية — ما يكتبه يعمل في أي حاسوب.
3. كل رقية تُغيّر العالم فعليًا.
4. الخطأ ليس عقابًا، بل وحش يُفهَم ليُهزَم.
5. ثلاث طبقات دائمًا: سحب · ملء فراغ · كتابة حرة.
6. لا حائط — لا انسداد أبدًا.
7. الأصالة العربية ليست زينة.

---

## قواعد التعاون

- فرع لكل وكيل: `agent/1-world` … `agent/5-interface`
- لا تعديل خارج مجلداتك. الطلبات في [`docs/REQUESTS.md`](docs/REQUESTS.md).
- `src/contracts/` مُجمَّد — الاقتراحات في [`docs/CONTRACT-CHANGES.md`](docs/CONTRACT-CHANGES.md).
- لا تنتظر أحدًا: ابنِ ببيانات وهمية واستبدلها عند الدمج.
- حدّث `docs/STATUS-agent-N.md` بعد كل جلسة.

</div>
