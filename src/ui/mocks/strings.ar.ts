/**
 * ⚠️ بذرة وهمية — بديل مؤقت عن `src/i18n/` (ملك الوكيل ٣).
 *
 * هذا هو **الملف الوحيد** في ملكية الوكيل ٥ الذي يحوي نصًا عربيًا.
 * عند تسليم الوكيل ٣ وحدة i18n الحقيقية، يُحذف هذا الملف ويُستبدل
 * الاستيراد في `src/ui/i18n.ts` — لا تغيير في أي ملف آخر.
 *
 * الطلب مسجّل في docs/REQUESTS.md.
 */

export const MOCK_STRINGS_AR: Record<string, string> = {
  // شاشة التحميل
  'loading.title': 'الرُّقَم',
  'loading.subtitle': 'مخطوطات الأفعى',
  'loading.waking': 'استيقاظ اللَّوح…',

  // اللوح
  'tablet.title': 'اللَّوح',
  'tablet.cast': 'انقُش',
  'tablet.casting': 'يُنقَش…',
  'tablet.close': 'أغلِق اللوح',
  'tablet.layer1': 'نَقْش بالرُّقُم',
  'tablet.layer2': 'نَقْش ناقص',
  'tablet.layer3': 'اللَّوح الفارغ',
  'tablet.liveSource': 'ما يُنقَش على اللوح',
  'tablet.tilesTray': 'الرُّقُم المتاحة',
  'tablet.tileRemove': 'انزع البلاطة',
  'tablet.blankHint': 'المس الفراغ لتملأه',
  'tablet.blankFree': 'نَقْش حر…',
  'tablet.emptyLayer1': 'اسحب الرُّقُم إلى اللوح',
  'tablet.saveSpell': 'احفظ في الدِّيوان',
  'tablet.spellName': 'اسم الرقية',
  'tablet.spellNameDefault': 'رقية بلا اسم',
  'tablet.indent': 'مسافة النقش',
  'tablet.newLine': 'سطر جديد',

  // الوَصْم
  'wasm.hint': 'تلميح',
  'wasm.line': 'السطر',
  'wasm.dismiss': 'فهمت',

  // الديوان
  'grimoire.title': 'الدِّيوان',
  'grimoire.open': 'افتح الديوان',
  'grimoire.close': 'أغلِق الديوان',
  'grimoire.empty': 'رفّك خالٍ بعد. انقُش رقيتك الأولى.',
  'grimoire.equip': 'جهِّز',
  'grimoire.unequip': 'انزع',
  'grimoire.slot': 'خانة',
  'grimoire.timesCast': 'مرات النقش',
  'grimoire.saved': 'حُفظت في الديوان',

  // عام
  'common.confirm': 'أمضِ',
  'common.cancel': 'ارجع',
};
