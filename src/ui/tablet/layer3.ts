/**
 * الطبقة ٣ — اللَّوح الفارغ (كتابة حرة) — 🅴 الوكيل ٥
 *
 * CodeMirror 6 بلوحة اللعبة: ذهبي/فيروزي على حجر داكن.
 * المحتوى LTR دائمًا داخل إطار بصري مميّز — الواجهة حوله RTL.
 * هذا الفصل إلزامي (ملف المهمة §4.1).
 */

import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { bracketMatching, indentUnit, syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { autocompletion, closeBrackets, closeBracketsKeymap, completeFromList } from '@codemirror/autocomplete';
import { tags } from '@lezer/highlight';

import type { Layer } from '@contracts';
import { INDENT, TabletModel } from './model';

/** لوحة اللوح — مشتقة من رموز التصميم (tokens.css) */
const tabletTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: 'transparent',
      color: 'var(--clr-sand-100)',
      fontSize: '15px',
      height: '100%',
    },
    '.cm-content': {
      fontFamily: 'var(--font-code)',
      caretColor: 'var(--clr-gold-300)',
      padding: 'var(--sp-3) var(--sp-2)',
      minHeight: '100%',
    },
    '.cm-cursor': { borderInlineStartColor: 'var(--clr-gold-300)', borderInlineStartWidth: '2px' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
      backgroundColor: 'rgba(227, 180, 92, 0.22)',
    },
    '.cm-activeLine': { backgroundColor: 'rgba(239, 229, 205, 0.045)' },
    '.cm-gutters': {
      backgroundColor: 'transparent',
      color: 'var(--clr-sand-700)',
      border: 'none',
      borderInlineEnd: '1px solid var(--clr-stone-line)',
      fontFamily: 'var(--font-code)',
    },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--clr-gold-400)' },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(70, 184, 173, 0.25)',
      outline: '1px solid var(--clr-turq-500)',
    },
    '.cm-tooltip': {
      backgroundColor: 'var(--clr-basalt-700)',
      border: '1px solid var(--clr-stone-line)',
      borderRadius: 'var(--radius-s)',
      fontFamily: 'var(--font-code)',
    },
    '.cm-tooltip-autocomplete ul li[aria-selected]': {
      backgroundColor: 'var(--clr-gold-700)',
      color: 'var(--clr-sand-100)',
    },
    '.cm-placeholder': { color: 'var(--clr-sand-700)', fontFamily: 'var(--font-code)' },
  },
  { dark: true }
);

/** تلوين النقش: الرُّقُم ذهب، النصوص فيروز، الأعداد رمل */
const tabletHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--clr-gold-400)', fontWeight: 'bold' },
  { tag: tags.controlKeyword, color: 'var(--clr-gold-400)', fontWeight: 'bold' },
  { tag: tags.definitionKeyword, color: 'var(--clr-gold-300)', fontWeight: 'bold' },
  { tag: tags.string, color: 'var(--clr-turq-300)' },
  { tag: tags.number, color: 'var(--clr-sand-200)' },
  { tag: tags.bool, color: 'var(--clr-gold-300)' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--clr-turq-400)' },
  { tag: tags.variableName, color: 'var(--clr-sand-100)' },
  { tag: tags.comment, color: 'var(--clr-sand-700)', fontStyle: 'italic' },
  { tag: tags.operator, color: 'var(--clr-gold-500)' },
  { tag: [tags.paren, tags.squareBracket, tags.brace], color: 'var(--clr-sand-300)' },
]);

export interface Layer3View {
  el: HTMLElement;
  editor: EditorView;
  /** أدرج نصًا عند المؤشر (شريط الرموز) */
  insert(text: string): void;
  focus(): void;
  destroy(): void;
}

export interface Layer3Options {
  model: TabletModel;
  /** أسماء أفعال العالم + رُقى الديوان — للإكمال التلقائي */
  completions(): string[];
  placeholderText: string;
  onFocusChange?(focused: boolean): void;
}

const LAYER: Layer = 3;

export function createLayer3(opts: Layer3Options): Layer3View {
  const { model } = opts;

  const frame = document.createElement('div');
  frame.className = 'tablet-editor-frame';
  // محتوى المحرر LTR — الفصل الإلزامي عن الواجهة RTL
  frame.dir = 'ltr';

  let applyingExternal = false;

  const editor = new EditorView({
    parent: frame,
    state: EditorState.create({
      doc: model.getSource(),
      extensions: [
        lineNumbers(),
        history(),
        bracketMatching(),
        closeBrackets(),
        indentUnit.of(INDENT),
        python(),
        tabletTheme,
        syntaxHighlighting(tabletHighlight),
        placeholder(opts.placeholderText),
        autocompletion({
          override: [
            (ctx) =>
              completeFromList(opts.completions().map((label) => ({ label, type: 'function' })))(ctx),
          ],
        }),
        keymap.of([indentWithTab, ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap]),
        EditorView.contentAttributes.of({ dir: 'ltr' }),
        EditorView.updateListener.of((u) => {
          if (u.docChanged && !applyingExternal) {
            model.setSource(u.state.doc.toString(), LAYER);
          }
          if (u.focusChanged) opts.onFocusChange?.(u.view.hasFocus);
        }),
      ],
    }),
  });

  const offSource = model.onSource((source, editedBy) => {
    if (editedBy === LAYER) return;
    applyingExternal = true;
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: source } });
    applyingExternal = false;
  });

  return {
    el: frame,
    editor,
    insert(text: string): void {
      if (text === '\t') {
        // مسافة النقش من شريط الرموز
        text = INDENT;
      }
      const { from, to } = editor.state.selection.main;
      editor.dispatch({
        changes: { from, to, insert: text },
        selection: { anchor: from + text.length },
      });
      editor.focus();
    },
    focus(): void {
      editor.focus();
    },
    destroy(): void {
      offSource();
      editor.destroy();
    },
  };
}
