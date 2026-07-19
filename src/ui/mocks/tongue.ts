/**
 * ⚠️ بذرة وهمية — لسان بَيان مؤقت.
 *
 * التنفيذ الحقيقي (Pyodide في Worker) ملك الوكيل ٢ (`src/tongues/bayan/`).
 * هذه محاكاة سطحية تكفي لتجربة اللوح كاملة: كتابة ← خطأ ← فهم ← إصلاح.
 * تُستبدل عند التسليم (docs/REQUESTS.md بند 3) — الواجهة مطابقة لعقد
 * `ITonguePack` حرفيًا، فالاستبدال لا يمسّ اللوح.
 */

import type {
  CastRequest,
  CastResult,
  ITonguePack,
  RuneId,
  TileDef,
  Wasm,
  WasmKind,
  WorldEffect,
} from '@contracts';
import { t } from '../i18n';

const RUNE_OF_KEYWORD: Record<string, RuneId> = {
  for: 'rune.for',
  while: 'rune.while',
  if: 'rune.if',
  elif: 'rune.elif',
  else: 'rune.else',
  def: 'rune.def',
  return: 'rune.return',
  class: 'rune.class',
  import: 'rune.import',
  try: 'rune.try',
  except: 'rune.except',
  range: 'rune.range',
  print: 'rune.print',
};

const PY_KEYWORDS = new Set([
  ...Object.keys(RUNE_OF_KEYWORD),
  'in', 'and', 'or', 'not', 'True', 'False', 'None', 'break', 'continue', 'pass',
]);

const BUILTINS = new Set(['print', 'range', 'len', 'int', 'str', 'abs']);

function mkWasm(kind: WasmKind, rawEn: string, lineNo?: number): Wasm {
  const k = kind === 'kasr' || kind === 'majhool' || kind === 'muzah' ? kind : 'other';
  const wasm: Wasm = {
    kind,
    rawEn,
    titleAr: t(`mock.wasm.${k}.title`),
    explainAr: t(`mock.wasm.${k}.explain`),
    hintAr: t(`mock.wasm.${k}.hint`),
  };
  if (lineNo !== undefined) wasm.lineNo = lineNo;
  return wasm;
}

/** أسماء (هوية بايثون تقبل الحروف العربية) */
const IDENT = /[\p{L}_][\p{L}\p{Mn}\p{Nd}_]*/gu;

function checkBrackets(source: string): number | null {
  const open: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  const lines = source.split('\n');
  const stack: string[] = [];
  let inStr: string | null = null;
  for (let ln = 0; ln < lines.length; ln++) {
    const line = lines[ln] ?? '';
    for (const ch of line) {
      if (inStr) {
        if (ch === inStr) inStr = null;
        continue;
      }
      if (ch === '"' || ch === "'") inStr = ch;
      else if (ch === '(' || ch === '[' || ch === '{') stack.push(ch);
      else if (ch === ')' || ch === ']' || ch === '}') {
        if (stack.pop() !== open[ch]) return ln + 1;
      }
    }
    inStr = null;
  }
  return stack.length > 0 ? lines.length : null;
}

function checkIndent(source: string): number | null {
  const lines = source.split('\n');
  let prevIndent = 0;
  let prevOpensBlock = false;
  for (let ln = 0; ln < lines.length; ln++) {
    const line = lines[ln] ?? '';
    if (line.trim() === '') continue;
    const lead = (line.match(/^ */) ?? [''])[0].length;
    if (lead % 4 !== 0) return ln + 1;
    const indent = lead / 4;
    if (prevOpensBlock ? indent !== prevIndent + 1 : indent > prevIndent) return ln + 1;
    prevIndent = indent;
    prevOpensBlock = line.trimEnd().endsWith(':');
  }
  return null;
}

function stripStrings(line: string): string {
  return line.replace(/"[^"]*"|'[^']*'/g, '""');
}

function checkNames(source: string, worldApi: string[]): { name: string; lineNo: number } | null {
  const known = new Set<string>([...BUILTINS, ...worldApi]);
  const lines = source.split('\n');
  for (let ln = 0; ln < lines.length; ln++) {
    const line = stripStrings(lines[ln] ?? '');
    // ما يُسمّى في هذا السطر يصبح معروفًا (التسمية وعدّاد الطواف والصنعة)
    const assign = line.match(/^\s*([\p{L}_][\p{L}\p{Mn}\p{Nd}_]*)\s*=(?!=)/u);
    if (assign?.[1]) known.add(assign[1]);
    const loopVar = line.match(/\bfor\s+([\p{L}_][\p{L}\p{Mn}\p{Nd}_]*)\s+in\b/u);
    if (loopVar?.[1]) known.add(loopVar[1]);
    const defName = line.match(/\bdef\s+([\p{L}_][\p{L}\p{Mn}\p{Nd}_]*)/u);
    if (defName?.[1]) known.add(defName[1]);
    for (const m of line.matchAll(IDENT)) {
      const name = m[0];
      if (PY_KEYWORDS.has(name) || known.has(name)) continue;
      return { name, lineNo: ln + 1 };
    }
  }
  return null;
}

/** محاكاة آثار سطحية: طواف المدى يكرّر أفعال جسده */
function simulateEffects(source: string, worldApi: string[]): { effects: WorldEffect[]; stdout: string[]; ops: number } {
  const effects: WorldEffect[] = [];
  const stdout: string[] = [];
  let ops = 0;
  const lines = source.split('\n');
  let repeat = 1;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const indented = rawLine.startsWith(' ');
    const rangeMatch = line.match(/\bfor\s+.+\bin\s+range\((\d+)\)/u);
    if (rangeMatch?.[1]) {
      repeat = Math.min(Number(rangeMatch[1]), 200);
      continue;
    }
    if (!indented) repeat = 1;
    const times = indented ? repeat : 1;
    const printMatch = line.match(/^print\((.*)\)\s*$/u);
    if (printMatch) {
      const arg = (printMatch[1] ?? '').replace(/^["']|["']$/g, '');
      for (let i = 0; i < times; i++) stdout.push(arg);
      ops += times;
      continue;
    }
    for (const verb of worldApi) {
      if (line.startsWith(`${verb}(`)) {
        for (let i = 0; i < times; i++) {
          effects.push({ t: 'place', what: 'stone', at: { x: i, y: 0, z: 0 } });
        }
        ops += times;
      }
    }
  }
  return { effects, stdout, ops };
}

export function createMockBayanTongue(): ITonguePack {
  return {
    id: 'bayan',
    nameAr: t('loading.title'), // غير معروض — يُستبدل مع اللسان الحقيقي

    async boot(): Promise<void> {
      /* اللسان الحقيقي يحمّل Pyodide كسولًا هنا */
    },

    async cast(req: CastRequest): Promise<CastResult> {
      const t0 = performance.now();
      const src = req.spell.source;
      const fail = (wasm: Wasm): CastResult => ({
        ok: false,
        effects: [],
        wasm,
        stdout: [],
        durationMs: performance.now() - t0,
        opsUsed: 0,
      });

      const brLine = checkBrackets(src);
      if (brLine !== null) return fail(mkWasm('kasr', 'SyntaxError: unexpected EOF while parsing', brLine));
      const indLine = checkIndent(src);
      if (indLine !== null) return fail(mkWasm('muzah', 'IndentationError: unexpected indent', indLine));
      const unknown = checkNames(src, req.worldApi);
      if (unknown) {
        return fail(mkWasm('majhool', `NameError: name '${unknown.name}' is not defined`, unknown.lineNo));
      }

      const sim = simulateEffects(src, req.worldApi);
      return {
        ok: true,
        effects: sim.effects,
        stdout: sim.stdout,
        durationMs: performance.now() - t0,
        opsUsed: sim.ops,
      };
    },

    composeFromTiles(tiles: TileDef[]): string {
      return tiles.map((td) => td.emit).join('');
    },

    composeFromTemplate(template: string, blanks: string[]): string {
      let i = 0;
      return template.replace(/___/g, () => blanks[i++] ?? '___');
    },

    analyzeRunes(source: string): RuneId[] {
      const found = new Set<RuneId>();
      const clean = source.split('\n').map(stripStrings).join('\n');
      for (const [kw, rune] of Object.entries(RUNE_OF_KEYWORD)) {
        if (new RegExp(`\\b${kw}\\b`, 'u').test(clean)) found.add(rune);
      }
      if (/(?<![=!<>])=(?!=)/.test(clean)) found.add('rune.assign');
      return [...found];
    },

    toWasm(rawError: string): Wasm {
      const kind: WasmKind = rawError.includes('NameError')
        ? 'majhool'
        : rawError.includes('IndentationError')
          ? 'muzah'
          : rawError.includes('SyntaxError')
            ? 'kasr'
            : 'other';
      return mkWasm(kind, rawError);
    },

    lint(source: string, _allowedApi: string[]): { ok: boolean; wasm?: Wasm } {
      const brLine = checkBrackets(source);
      if (brLine !== null) {
        return { ok: false, wasm: mkWasm('kasr', 'SyntaxError: unbalanced brackets', brLine) };
      }
      return { ok: true };
    },
  };
}
