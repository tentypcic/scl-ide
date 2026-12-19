import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js';
import 'monaco-editor/esm/vs/editor/contrib/find/browser/findController.js';
import 'monaco-editor/esm/vs/editor/contrib/multicursor/browser/multicursor.js';
import 'monaco-editor/esm/vs/editor/contrib/hover/browser/hoverContribution.js';
import 'monaco-editor/esm/vs/editor/contrib/folding/browser/folding.js';
import 'monaco-editor/esm/vs/editor/contrib/suggest/browser/suggestController.js';
import 'monaco-editor/esm/vs/editor/contrib/snippet/browser/snippetController2.js';
import 'monaco-editor/esm/vs/editor/contrib/format/browser/formatActions.js';
import 'monaco-editor/esm/vs/editor/contrib/bracketMatching/browser/bracketMatching.js';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker.js?worker';
import { collectSymbols, suggestions, signatures } from './assist-core.js';
import { formatSCL } from './formatter.js';
import { languageKeywords, supportedTypes } from '../core/engine.js';
self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
monaco.languages.register({ id: 'scl' });
monaco.languages.setMonarchTokensProvider('scl', {
  ignoreCase: true,
  keywords: languageKeywords,
  types: supportedTypes,
  tokenizer: {
    root: [
      [/\/\/.*/, 'comment'],
      [/\(\*/, 'comment', '@comment'],
      [/'([^']|'')*'/, 'string'],
      [/"[^"]*"/, 'type.identifier'],
      [/#\w+/, 'variable'],
      [/[a-z_]\w*/i, { cases: { '@keywords': 'keyword', '@types': 'type', '@default': 'identifier' } }],
      [/\d+(\.\d+)?/, 'number'],
    ],
    comment: [
      [/\*\)/, 'comment', '@pop'],
      [/./, 'comment'],
    ],
  },
});
monaco.languages.setLanguageConfiguration('scl', {
  comments: { lineComment: '//', blockComment: ['(*', '*)'] },
  brackets: [
    ['(', ')'],
    ['[', ']'],
  ],
  folding: {
    markers: {
      start: /^\s*(REGION|IF|CASE|FOR|WHILE|VAR\w*)\b/i,
      end: /^\s*END_(REGION|IF|CASE|FOR|WHILE|VAR)\b/i,
    },
  },
});
monaco.languages.registerDocumentFormattingEditProvider('scl', {
  provideDocumentFormattingEdits: (model) => [
    { range: model.getFullModelRange(), text: formatSCL(model.getValue()) },
  ],
});
monaco.languages.registerHoverProvider('scl', {
  provideHover(model, pos) {
    const name = model.getWordAtPosition(pos)?.word;
    const sig = signatures[name?.toUpperCase()];
    return sig ? { contents: [{ value: String(sig) }] } : null;
  },
});
export function studio({ source, breaks, apply, typeSources, globals }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'monacoShell';
  dialog.innerHTML =
    '<header><strong>SCL · Monaco</strong><span>Ctrl+F · Ctrl+H · Ctrl+Space</span><button>Formatuj</button><button>Odrzuć</button><button>Zastosuj</button></header><div class="surface"></div>';
  document.body.append(dialog);
  dialog.showModal();
  const host = dialog.querySelector('.surface');
  const editor = monaco.editor.create(host, {
    value: source,
    language: 'scl',
    theme: document.documentElement.dataset.theme === 'light' ? 'vs' : 'vs-dark',
    automaticLayout: true,
    fontSize: 15,
    glyphMargin: true,
    tabSize: 4,
    insertSpaces: true,
    minimap: { enabled: true },
    scrollBeyondLastLine: false,
  });
  const model = editor.getModel();
  const provider = monaco.languages.registerCompletionItemProvider('scl', {
    triggerCharacters: ['#', '.', '"'],
    provideCompletionItems(m, pos) {
      const src = m.getValue(),
        offset = m.getOffsetAt(pos),
        result = suggestions(src, offset, collectSymbols(src, null, globals, typeSources), {
          manual: true,
        });
      if (!result) return { suggestions: [] };
      const range = monaco.Range.fromPositions(m.getPositionAt(result.start), pos);
      return {
        suggestions: result.items.map((i) => ({
          label: i.label,
          detail: i.detail,
          insertText: i.insert || i.label,
          kind: monaco.languages.CompletionItemKind.Text,
          range,
          insertTextRules: i.snippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : 0,
        })),
      };
    },
  });
  const markers = editor.createDecorationsCollection();
  function paint(lines) {
    markers.set(
      lines.map((n) => ({
        range: new monaco.Range(n, 1, n, 1),
        options: { glyphMarginClassName: 'breakDot' },
      })),
    );
  }
  paint(breaks);
  const lines = () => markers.getRanges().map((r) => r.startLineNumber);
  editor.onMouseDown((e) => {
    if (e.target.type !== monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN) return;
    const n = e.target.position?.lineNumber;
    if (n) paint(lines().includes(n) ? lines().filter((x) => x !== n) : [...lines(), n]);
  });
  const worker = new Worker(new URL('../workers/analysis.js', import.meta.url), { type: 'module' });
  let timer;
  const validate = () => {
    clearTimeout(timer);
    timer = setTimeout(
      () =>
        worker.postMessage({
          version: model.getVersionId(),
          source: model.getValue(),
          typeSources,
          globals,
        }),
      350,
    );
  };
  worker.onmessage = ({ data }) => {
    if (data.version !== model.getVersionId()) return;
    monaco.editor.setModelMarkers(
      model,
      'scl',
      data.message
        ? [
            {
              severity: monaco.MarkerSeverity.Error,
              message: data.message,
              startLineNumber: data.id ? 1 : data.line,
              startColumn: data.id ? 1 : data.column,
              endLineNumber: data.id ? 1 : data.line,
              endColumn: data.id ? 2 : data.column + 1,
            },
          ]
        : [],
    );
  };
  model.onDidChangeContent(validate);
  validate();
  const [format, cancel, accept] = dialog.querySelectorAll('button');
  format.onclick = () => editor.getAction('editor.action.formatDocument')?.run();
  cancel.onclick = () => dialog.close();
  accept.onclick = () => {
    if (apply(model.getValue(), lines())) dialog.close();
  };
  dialog.oncancel = (e) => {
    if (model.getValue() !== source) e.preventDefault();
  };
  dialog.onclose = () => {
    clearTimeout(timer);
    worker.terminate();
    provider.dispose();
    editor.dispose();
    model.dispose();
    dialog.remove();
  };
  editor.focus();
}
