import { languageKeywords, supportedTypes } from '../core/language-catalog.js';
export function highlightMarkup(text, editorFolding, esc) {
  let result = '',
    last = 0,
    sourceLine = 1;
  const visible = editorFolding ? new Set(editorFolding.rows.map((r) => r.line)) : null;
  const emit = (chunk, cls) => {
    const pieces = chunk.split('\n');
    for (let i = 0; i < pieces.length; i++) {
      if (!visible || visible.has(sourceLine))
        result += cls ? '<span class="tok-' + cls + '">' + esc(pieces[i]) + '</span>' : esc(pieces[i]);
      if (i < pieces.length - 1) {
        if (!visible || visible.has(sourceLine)) result += '\n';
        sourceLine++;
      }
    }
  };
  const re =
    /(\/\*[\s\S]*?\*\/|\(\*[\s\S]*?\*\)|\/\/[^\n]*|"(?:[^"]|"")*"|'(?:[^']|'')*'|\b(?:LTIME|TIME|LT|T)#[+-]?(?:\d+(?:\.\d+)?(?:ms|us|ns|d|h|m|s))+|#[\w\u00c0-\u024f]+|\b[A-Za-z_][\w]*\b|\b\d+(?:\.\d+)?)/gi;
  const kw = new Set(languageKeywords),
    types = new Set(supportedTypes);
  for (const m of text.matchAll(re)) {
    emit(text.slice(last, m.index));
    let t = m[0],
      cls =
        t.startsWith('//') || t.startsWith('/*') || t.startsWith('(*')
          ? 'comment'
          : t[0] === '"' || t[0] === "'"
            ? 'string'
            : t[0] === '#'
              ? 'local'
              : /^(LTIME|TIME|LT|T)#/i.test(t)
                ? 'time'
                : /^\d/.test(t)
                  ? 'number'
                  : kw.has(t.toUpperCase())
                    ? 'keyword'
                    : types.has(t.toUpperCase())
                      ? 'type'
                      : null;
    emit(t, /^\/\/\s*@debug\b/i.test(t) ? 'debug-directive' : cls);
    last = m.index + t.length;
  }
  emit(text.slice(last));
  return result;
}
