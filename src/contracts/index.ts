/**
 * ═══════════════════════════════════════════════════════════════
 *  الأَلْواح — عقود التكامل
 *  AL-ALWAH — Integration Contracts
 * ═══════════════════════════════════════════════════════════════
 *
 *  🔒 ملف مُجمَّد. لا يعدّله أي وكيل.
 *  اقتراحات التعديل تُكتب في docs/CONTRACT-CHANGES.md
 *
 *  هذا الملف هو الحدّ الوحيد بين الأنظمة الخمسة.
 *  لا استيراد مباشر عبر حدود المجلدات — فقط عبر هذه الأنواع.
 *
 *  ملاحظة على التسمية: المعرّفات مشتقة من معجم اللعبة (القسم 5 من
 *  الكتاب المرجعي) لا من مفردات السحر. Naqsh لا Spell، Kasr لا Wasm.
 */

// ─────────────────────────────────────────────
// أساسيات
// ─────────────────────────────────────────────

export interface Vec3 { x: number; y: number; z: number }

export type TongueId = 'bayan' | 'sijill' | 'jawhar' | 'salsal';

/** معرّف كَلِمة (كلمة مفتاحية / مفهوم) — مثال: 'kalima.for' */
export type KalimaId = string;

export type Layer = 1 | 2 | 3;

// ─────────────────────────────────────────────
// النَّقْش — برنامج يكتبه اللاعب
// ─────────────────────────────────────────────

export interface Naqsh {
  id: string;
  nameAr: string;
  tongueId: TongueId;
  /** النص الحقيقي — بايثون صحيحة */
  source: string;
  layer: Layer;
  authoredByPlayer: boolean;
  /** الكلمات المستخدمة — يملؤها المصرِّف */
  kalimatUsed: KalimaId[];
  /** اسم صاحبه الأصلي إن كان مستعارًا — الأمانة العلمية */
  attributedTo?: string;
  createdAt: number;
}

/** نقش محفوظ في الصندوق وقابل للتجهيز */
export interface SunduqEntry {
  naqsh: Naqsh;
  /** الوَهَج: 0..1 — يخفت بالزمن (نظام النِّسْيان) */
  glow: number;
  timesInscribed: number;
  lastInscribedAt: number;
  equippedSlot: number | null;
}

// ─────────────────────────────────────────────
// التنفيذ
// ─────────────────────────────────────────────

export interface InscribeLimits {
  ms: number;
  ops: number;
  memMb: number;
}

export interface InscribeRequest {
  naqsh: Naqsh;
  /** أسماء الأفعال المسموح استدعاؤها في هذا السياق */
  worldApi: string[];
  limits: InscribeLimits;
  snapshot: WorldSnapshot;
}

export interface InscribeResult {
  ok: boolean;
  effects: WorldEffect[];
  kasr?: Kasr;
  stdout: string[];
  durationMs: number;
  /** عدد العمليات — الأقل أقوى أثرًا (إتقان العمل) */
  opsUsed: number;
}

// ─────────────────────────────────────────────
// أثر العالم — الوكيل ٢ يُنتج، الوكيل ١ ينفّذ
// ─────────────────────────────────────────────

export type WorldEffect =
  | { t: 'place';  what: string; at: Vec3; id?: string; meta?: Record<string, unknown> }
  | { t: 'remove'; id: string }
  | { t: 'move';   id: string; to: Vec3; ms: number }
  | { t: 'open';   id: string }
  | { t: 'close';  id: string }
  | { t: 'emit';   fx: string; at: Vec3; meta?: Record<string, unknown> }
  | { t: 'strike'; targetId: string; amount: number; element?: string }
  | { t: 'mend';   targetId: string; amount: number }
  | { t: 'speak';  textAr: string; speaker?: string }
  | { t: 'light';  at: Vec3; radius: number; ms: number }
  | { t: 'shape';  kind: 'raise'|'lower'|'flatten'; at: Vec3; radius: number; amount: number };

// ─────────────────────────────────────────────
// لقطة العالم — للقراءة فقط
// ─────────────────────────────────────────────

export interface WorldEntitySnapshot {
  id: string;
  kind: string;
  at: Vec3;
  tags: string[];
  props: Record<string, string | number | boolean>;
}

export interface WorldSnapshot {
  playerAt: Vec3;
  entities: WorldEntitySnapshot[];
  gateId: string;
  tick: number;
}

// ─────────────────────────────────────────────
// الكَسْر — الخطأ المتجسّد
// ─────────────────────────────────────────────

export type KasrKind =
  | 'zayf'      // TypeError        — الزَّيْف
  | 'dawwar'    // infinite loop    — الدَّوّار
  | 'kharas'    // silent fail      — الخَرَس
  | 'nuskha'    // reference/copy   — النَّسْخة
  | 'kharij'    // IndexError       — الخارِج
  | 'bilaIsm'   // NameError        — بِلا اسم
  | 'mail'      // IndentationError — المائِل
  | 'kasr'      // SyntaxError      — الكَسْر
  | 'other';

export interface Kasr {
  kind: KasrKind;
  /** نص الخطأ الأصلي كما أخرجه اللسان */
  rawEn: string;
  lineNo?: number;
  colNo?: number;
  titleAr: string;
  explainAr: string;
  hintAr: string;
  /** الكلمة المرتبطة — لتغذية نظام النِّسْيان */
  relatedKalima?: KalimaId;
}

// ─────────────────────────────────────────────
// اللغز
// ─────────────────────────────────────────────

export interface TileDef {
  id: string;
  /** النص الذي يُدرَج عند السحب */
  emit: string;
  labelAr: string;
  kalimaId?: KalimaId;
  category: 'kalima' | 'value' | 'action' | 'name';
}

export type VerifyOutcome =
  | { pass: true; grade: 'perfect' | 'good' | 'pass'; noteAr?: string }
  | { pass: false; reasonAr: string; nudgeAr?: string };

export interface Puzzle {
  id: string;
  gateId: string;
  order: number;
  /** نص الحكاية — ممنوع أي لغة تعليمية */
  briefAr: string;
  kalimat: KalimaId[];
  layer1Tiles: TileDef[];
  layer2Template: string;
  worldApi: string[];
  limits: InscribeLimits;
  hintsAr: [string, string, string];
  /** دالة التحقق — نقية، وتختبر حالات متعددة */
  verify: (result: InscribeResult, world: WorldSnapshot) => VerifyOutcome;
}

// ─────────────────────────────────────────────
// البوابة
// ─────────────────────────────────────────────

export interface Gate {
  id: string;
  order: number;
  nameAr: string;
  regionAr: string;
  art: 'fath' | 'bina' | 'sanaa' | 'istiara' | 'tamhid';
  kalimatTaught: KalimaId[];
  puzzleIds: string[];
  guardianId: string;
  elderId: string;
  requiresGateIds: string[];
}

// ─────────────────────────────────────────────
// وصف المنطقة — للوح البناء (بيانات محضة)
// ─────────────────────────────────────────────

export interface AreaDescriptor {
  v: 1;
  code: string;
  titleAr: string;
  authorName: string;
  terrain: { seed: number; ops: WorldEffect[] };
  entities: { kind: string; at: Vec3; props?: Record<string, unknown> }[];
  /** نقش شرط الفوز — يعمل في نفس الصندوق المعزول */
  winCondition: { tongueId: TongueId; source: string };
  requiredKalimat: KalimaId[];
}

// ─────────────────────────────────────────────
// المدخلات — مجرّدة (جاهزية VR)
// ─────────────────────────────────────────────

export type InputIntent =
  | { i: 'move';       dir: Vec3 }
  | { i: 'look';       dx: number; dy: number }
  | { i: 'select';     targetId: string | null }
  | { i: 'confirm' }
  | { i: 'cancel' }
  | { i: 'openTablet' }
  | { i: 'useSlot';    slot: number }
  | { i: 'interact' };

// ─────────────────────────────────────────────
// ناقل الأحداث
// ─────────────────────────────────────────────

export type GameEvent =
  | { e: 'naqsh.start';       naqshId: string }
  | { e: 'naqsh.done';        result: InscribeResult }
  | { e: 'puzzle.opened';     puzzleId: string }
  | { e: 'puzzle.solved';     puzzleId: string; layer: Layer; tries: number; grade: string }
  | { e: 'puzzle.hint';       puzzleId: string; index: 0|1|2 }
  | { e: 'kasr.raised';       kasr: Kasr }
  | { e: 'khalal.spawned';    enemyId: string; kind: KasrKind }
  | { e: 'khalal.quenched';   enemyId: string; byKalimat: KalimaId[] }
  | { e: 'gate.opened';       gateId: string }
  | { e: 'gate.completed';    gateId: string }
  | { e: 'kalima.learned';    kalimaId: KalimaId }
  | { e: 'kalima.faded';      kalimaId: KalimaId }
  | { e: 'kalima.refreshed';  kalimaId: KalimaId }
  | { e: 'naqsh.saved';       naqshId: string }
  | { e: 'layer.promoted';    from: Layer; to: Layer }
  | { e: 'reveal.triggered' }
  | { e: 'area.published';    code: string }
  | { e: 'player.struck';     amount: number }
  | { e: 'player.dimmed' };

export interface EventBus {
  emit(ev: GameEvent): void;
  on<T extends GameEvent['e']>(
    type: T,
    fn: (ev: Extract<GameEvent, { e: T }>) => void
  ): () => void;
}

// ─────────────────────────────────────────────
// حزمة اللسان — واجهة التوسّع
// ─────────────────────────────────────────────

export interface ITonguePack {
  id: TongueId;
  nameAr: string;
  /** تحميل بيئة التنفيذ (كسول) */
  boot(): Promise<void>;
  /** تنفيذ نقش داخل صندوق معزول */
  inscribe(req: InscribeRequest): Promise<InscribeResult>;
  /** بناء النص من بلاطات الطبقة ١ */
  composeFromTiles(tiles: TileDef[]): string;
  /** ملء قالب الطبقة ٢ */
  composeFromTemplate(template: string, blanks: string[]): string;
  /** تحليل ثابت: استخراج الكلمات المستخدمة */
  analyzeKalimat(source: string): KalimaId[];
  /** ترجمة خطأ خام إلى كَسْر عربي */
  toKasr(rawError: string): Kasr;
  /** تدقيق قبل التنفيذ */
  lint(source: string, allowedApi: string[]): { ok: boolean; kasr?: Kasr };
}
