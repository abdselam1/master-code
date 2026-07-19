/**
 * ⚠️ بذرة وهمية — بديل مؤقت عن `src/i18n/` (ملك الوكيل ٣).
 *
 * النص العربي في ملكية الوكيل ٥ محصور في مجلد `src/ui/mocks/` وحده،
 * وهذا الملف هو قاموس النصوص. عند تسليم الوكيل ٣ وحدة i18n الحقيقية،
 * يُحذف ويُستبدل الاستيراد في `src/ui/i18n.ts` — لا تغيير في أي ملف آخر.
 *
 * المفاتيح ذات البادئة `mock.` نصوص بيانات وهمية (وَصْم/لغز) يملكها
 * فعليًا الوكيلان ٢ و٣ وتزول مع البذور.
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

  // ── بذور وهمية: وَصْم اللسان (يملكها الوكيل ٢) ──
  'mock.wasm.kasr.title': 'الكَسْر شقَّ نقشك',
  'mock.wasm.kasr.explain': 'في النقش رمز مكسور — قوس فُتح ولم يُغلق، أو علامة في غير موضعها.',
  'mock.wasm.kasr.hint': 'عُدَّ الأقواس: لكل فاتحٍ مُغلِق.',
  'mock.wasm.majhool.title': 'المجهول يسكن لوحك',
  'mock.wasm.majhool.explain': 'ناديتَ اسمًا لم يُسمَّ بعد، واللوح لا يستجيب لمن لا اسم له.',
  'mock.wasm.majhool.hint': 'سمِّ الاسم برَقْم التسمية قبل أن تناديه.',
  'mock.wasm.muzah.title': 'المُزاح أخرج سطرك عن صفّه',
  'mock.wasm.muzah.explain': 'النقش يتراصّ صفوفًا، وكل صف يُزاح بأربع مسافات سواء.',
  'mock.wasm.muzah.hint': 'أعد السطر إلى صفّه بمسافة النقش.',
  'mock.wasm.other.title': 'خَلَل غامض في النقش',
  'mock.wasm.other.explain': 'شيء في الرقية لم يستقم، ولم يُبِن الوَصْم عن اسمه بعد.',
  'mock.wasm.other.hint': 'انقش سطرًا سطرًا وراقب أين ينكسر.',

  // ── بذور وهمية: لغز الجسر (يملكها الوكيل ٣) ──
  'mock.puzzle.brief':
    'هاوية تشقّ الدرب — اثنتا عشرة خطوة من فراغ. لا يعبرها إلا جسر يُنقَش حجرًا إثر حجر.',
  'mock.puzzle.hint1': 'الجسر لا يُبنى حجرًا واحدًا. ثمة رَقْم يُعيد الفعل مرارًا.',
  'mock.puzzle.hint2': 'رَقْم الطَّواف يمضي في المدى: من الصفر إلى ما قبل النهاية.',
  'mock.puzzle.hint3': 'انقش: لكلِّ i في المدى ١٢، ضع حجرًا عند i.',
  'mock.tile.for': 'رَقْم الطَّواف — لكلِّ i في المدى',
  'mock.tile.twelve': '١٢',
  'mock.tile.closeColon': 'أغلِق وامضِ',
  'mock.tile.placeStone': 'ضع حجرًا',
  'mock.tile.i': 'i',
  'mock.tile.close': 'أغلِق',
  'mock.tile.print': 'رَقْم الإفصاح',
  'mock.spell.bridge': 'رقية الجسر',
};
