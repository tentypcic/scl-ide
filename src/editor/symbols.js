import { lex, Parser, languageKeywords, supportedTypes } from '../core/engine.js';
const key = (t) => t.text.replace(/^#/, '').toUpperCase();
const headers = new Set(['FUNCTION_BLOCK', 'ORGANIZATION_BLOCK', 'FUNCTION', 'TYPE', 'DATA_BLOCK']);
export function locate(drafts, current, pos) {
  const tokens = lex(drafts[current]);
  const at = tokens.find((t) => t.start <= pos && pos <= t.end && ['id', 'global'].includes(t.kind));
  if (!at) return [];
  const name = key(at),
    locations = [];
  const shared = at.kind === 'global';
  for (const [id, source] of Object.entries(drafts)) {
    if (!shared && id !== current) continue;
    let list;
    try {
      list = id === current ? tokens : lex(source);
    } catch {
      continue;
    }
    let decl;
    if (!shared) {
      try {
        decl = new Parser(source).parse(true).decls.find((d) => d.name.toUpperCase() === name)
          ?.tok.start;
      } catch {}
      if (decl === undefined) return [];
    }
    for (const [i, t] of list.entries()) {
      if (key(t) !== name || !['global', 'id'].includes(t.kind)) continue;
      const definition = shared ? headers.has(list[i - 1]?.u) : t.start === decl;
      if (
        !definition &&
        (shared
          ? t.kind !== 'global'
          : t.kind !== 'id' ||
            list[i - 1]?.text === '.' ||
            ([':=', '=>'].includes(list[i + 1]?.text) && ['(', ','].includes(list[i - 1]?.text)))
      )
        continue;
      locations.push({ ...t, id, definition, shared });
    }
  }
  return locations.sort((a, b) => Number(b.definition) - Number(a.definition));
}
export function renameSymbol(drafts, locations, next) {
  if (
    !/^[a-z_]\w*$/i.test(next) ||
    [...languageKeywords, ...supportedTypes].includes(next.toUpperCase())
  )
    throw Error('Nieprawidłowa lub zarezerwowana nazwa.');
  if (locations.filter((x) => x.definition).length !== 1)
    throw Error('Wymagana jednoznaczna deklaracja.');
  const updated = { ...drafts };
  for (const id of new Set(locations.map((x) => x.id))) {
    if (lex(drafts[id]).some((t) => ['id', 'global'].includes(t.kind) && key(t) === next.toUpperCase()))
      throw Error('Nazwa jest już zajęta.');
    for (const t of locations.filter((x) => x.id === id).sort((a, b) => b.start - a.start)) {
      const value = t.kind === 'global' ? '"' + next + '"' : (t.text.startsWith('#') ? '#' : '') + next;
      updated[id] = updated[id].slice(0, t.start) + value + updated[id].slice(t.end);
    }
  }
  return updated;
}
