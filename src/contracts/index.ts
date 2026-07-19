/**
 * ═══════════════════════════════════════════════════════════════
 *  الرُّقَم — عقود التكامل
 *  AL-RUQAM — Integration Contracts
 * ═══════════════════════════════════════════════════════════════
 *
 *  🔒 ملف مُجمَّد. لا يعدّله أي وكيل.
 *  اقتراحات التعديل تُكتب في docs/CONTRACT-CHANGES.md
 *
 *  هذا الملف هو الحدّ الوحيد بين الأنظمة الخمسة.
 *  لا استيراد مباشر عبر حدود المجلدات — فقط عبر هذه الأنواع.
 */

// ─────────────────────────────────────────────
// أساسيات
// ─────────────────────────────────────────────

export interface Vec3 { x: number; y: number; z: number }

export type TongueId = 'bayan' | 'sijill' | 'jawhar' | 'salsal';

/** معرّف رَقْم (كلمة مفتاحية / مفهوم) — مثال: 'rune.for', 'rune.if' */
export type RuneId = string;

export type Layer = 1 | 2 | 3;

// ─────────────────────────────────────────────
// الرقية — Spell
// ─────────────────────────────────────────────

export interface Spell {
  id: string;
  nameAr: string;
  tongueId: TongueId;
  /** الشيفرة النصية الحقيقية — بايثون صحيحة */
  source: string;
  layer: Layer;
  authoredByPlayer: boolean;
  /** الرُّقُم المستخدمة داخلها — يملؤها المصرِّف */
  runesUsed: RuneId[];
  createdAt: number;
}

/** رقية محفوظة في الديوان وقابلة للتجهيز */
export interface GrimoireEntry {
  spell: Spell;
  /** الوهج: 0..1 — يخفت بالزمن (نظام المراجعة) */
  glow: number;
  timesCast: number;
  lastCastAt: number;
  equippedSlot: number | null;
}

// ─────────────────────────────────────────────
// التنفيذ — Casting
// ─────────────────────────────────────────────

export interface CastLimits {
  ms: number;
  ops: number;
  memMb: number;
}

export interface CastRequest {
  spell: Spell;
  /** أسماء الأفعال المسموح استدعاؤها في هذا السياق */
  worldApi: string[];
  limits: CastLimits;
  /** لقطة العالم المتاحة للرقية للقراءة */
  snapshot: WorldSnapshot;
}

export interface CastResult {
  ok: boolean;
  effects: WorldEffect[];
  wasm?: Wasm;
  stdout: string[];
  durationMs: number;
  /** عدد العمليات المنفَّذة — لتقييم الكفاءة والمكافأة */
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
  | { t: 'damage'; targetId: string; amount: number; element?: string }
  | { t: 'heal';   targetId: string; amount: number }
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
// الوَصْم — الخطأ المتجسّد
// ─────────────────────────────────────────────

export type WasmKind =
  | 'zayf'       // TypeError        — الزَّيْف
  | 'lanihaya'   // infinite loop    — اللانهاية
  | 'kharas'     // silent fail      — الخَرَس
  | 'nuskha'     // reference/copy   — النَّسْخة
  | 'munfalit'   // IndexError       — المُنفَلِت
  | 'majhool'    // NameError        — المجهول
  | 'muzah'      // IndentationError — المُزاح
  | 'kasr'       // SyntaxError      — الكَسْر
  | 'other';

export interface Wasm {
  kind: WasmKind;
  /** نص الخطأ الأصلي كما أخرجه اللسان */
  rawEn: string;
  lineNo?: number;
  colNo?: number;
  titleAr: string;
  explainAr: string;
  hintAr: string;
  /** الرَّقْم المرتبط بالخطأ — لتغذية نظام المراجعة */
  relatedRune?: RuneId;
}

// ─────────────────────────────────────────────
// اللغز — Puzzle
// ─────────────────────────────────────────────

export interface TileDef {
  id: string;
  /** النص الذي يُدرَج في الشيفرة عند السحب */
  emit: string;
  labelAr: string;
  runeId?: RuneId;
  category: 'rune' | 'value' | 'action' | 'name';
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
  runes: RuneId[];
  layer1Tiles: TileDef[];
  layer2Template: string;
  worldApi: string[];
  limits: CastLimits;
  hintsAr: [string, string, string];
  /** دالة التحقق — نقية، بلا آثار جانبية */
  verify: (result: CastResult, world: WorldSnapshot) => VerifyOutcome;
}

// ─────────────────────────────────────────────
// البوابة والمنطقة
// ─────────────────────────────────────────────

export interface Gate {
  id: string;
  order: number;
  nameAr: string;
  regionAr: string;
  school: 'fath' | 'takwin' | 'sanaa' | 'istihdar' | 'tamhid';
  runesTaught: RuneId[];
  puzzleIds: string[];
  guardianId: string;
  bossId: string;
  requiresGateIds: string[];
}

// ─────────────────────────────────────────────
// وصف المستوى — لصانع العوالم (بيانات محضة)
// ─────────────────────────────────────────────

export interface LevelDescriptor {
  v: 1;
  code: string;              // رمز المشاركة (٦ أحرف)
  titleAr: string;
  authorName: string;
  terrain: { seed: number; ops: WorldEffect[] };
  entities: { kind: string; at: Vec3; props?: Record<string, unknown> }[];
  /** رقية شرط النصر — تعمل في نفس الصندوق المعزول */
  winCondition: { tongueId: TongueId; source: string };
  requiredRunes: RuneId[];
}

// ─────────────────────────────────────────────
// المدخلات — مجرّدة (جاهزية VR)
// ─────────────────────────────────────────────

export type InputIntent =
  | { i: 'move';    dir: Vec3 }
  | { i: 'look';    dx: number; dy: number }
  | { i: 'select';  targetId: string | null }
  | { i: 'confirm' }
  | { i: 'cancel' }
  | { i: 'openTablet' }
  | { i: 'castSlot'; slot: number }
  | { i: 'interact' };

// ─────────────────────────────────────────────
// ناقل الأحداث — الرابط الوحيد بين الأنظمة
// ─────────────────────────────────────────────

export type GameEvent =
  | { e: 'spell.cast.start';   spellId: string }
  | { e: 'spell.cast.done';    result: CastResult }
  | { e: 'puzzle.opened';      puzzleId: string }
  | { e: 'puzzle.solved';      puzzleId: string; layer: Layer; tries: number; grade: string }
  | { e: 'puzzle.hint';        puzzleId: string; index: 0|1|2 }
  | { e: 'wasm.raised';        wasm: Wasm }
  | { e: 'khalal.spawned';     enemyId: string; kind: WasmKind }
  | { e: 'khalal.defeated';    enemyId: string; byRunes: RuneId[] }
  | { e: 'gate.opened';        gateId: string }
  | { e: 'gate.completed';     gateId: string }
  | { e: 'rune.learned';       runeId: RuneId }
  | { e: 'rune.faded';         runeId: RuneId }
  | { e: 'rune.refreshed';     runeId: RuneId }
  | { e: 'spell.saved';        spellId: string }
  | { e: 'layer.promoted';     from: Layer; to: Layer }
  | { e: 'reveal.triggered' }
  | { e: 'forge.published';    code: string }
  | { e: 'player.damaged';     amount: number }
  | { e: 'player.died' };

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
  /** تنفيذ رقية داخل صندوق معزول */
  cast(req: CastRequest): Promise<CastResult>;
  /** بناء الشيفرة من بلاطات الطبقة ١ */
  composeFromTiles(tiles: TileDef[]): string;
  /** ملء قالب الطبقة ٢ */
  composeFromTemplate(template: string, blanks: string[]): string;
  /** تحليل ثابت: استخراج الرُّقُم المستخدمة */
  analyzeRunes(source: string): RuneId[];
  /** ترجمة خطأ خام إلى وَصْم عربي */
  toWasm(rawError: string): Wasm;
  /** تدقيق قبل التنفيذ — يمنع ما هو محظور */
  lint(source: string, allowedApi: string[]): { ok: boolean; wasm?: Wasm };
}
