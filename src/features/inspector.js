import { renderLiveControls } from './live-controls.js';
const $ = (q) => document.querySelector(q);
export function createInspector({ esc, expanded, forces, changes }) {
  function formatValue(v, t) {
    if (typeof v === 'object') return '…';
    if (t === 'TIME' || t === 'LTIME') return 'T#' + v + 'ms';
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    return String(v);
  }
  function valueControl(path, type, value) {
    const kind = type.name || type.kind;
    if (type.kind !== 'scalar')
      return `<button class="expand-button" data-expand="${esc(path)}">${expanded.has(path) ? '▾' : '▸'}</button>`;
    const lock =
      '<button class="force ' +
      (forces.has(path) ? 'forced' : '') +
      '" data-force="' +
      esc(path) +
      '" title="Utrzymaj wartość na granicy cyklu lub zwolnij">F</button>';
    const base = Number($('#radix').value);
    if (base !== 10 && typeof value === 'number' && Number.isInteger(value))
      return lock + '<code title="' + value + '">' + value.toString(base).toUpperCase() + '</code>';
    if (kind === 'BOOL')
      return (
        lock +
        `<button class="bool-toggle ${value ? 'on' : ''}" data-toggle="${esc(path)}" aria-label="Przełącz ${esc(path)}">${value ? 'TRUE' : 'FALSE'}</button>`
      );
    return (
      lock +
      `<input class="value-input" aria-label="Wartość ${esc(path)}" data-value="${esc(path)}" data-type="${esc(kind)}" value="${esc(formatValue(value, kind))}" title="Enter zatwierdza, Escape anuluje">`
    );
  }
  function renderRow(name, type, value, path, depth = 0) {
    let children = '';
    if (expanded.has(path) && depth < 4) {
      if (type.kind === 'struct') {
        children = type.fields
          .map((f) => renderRow(f.name, f.type, value[f.name], path + '.' + f.name, depth + 1))
          .join('');
      } else if (type.kind === 'timer') {
        children = ['IN', 'PT', 'Q', 'ET', ...(type.name.includes('TRIG') ? ['CLK'] : [])]
          .map((f) =>
            renderRow(
              f,
              { kind: 'scalar', name: ['IN', 'Q', 'CLK'].includes(f) ? 'BOOL' : 'TIME' },
              value[f],
              path + '.' + f,
              depth + 1,
            ),
          )
          .join('');
      } else if (type.kind === 'array') {
        const rec = (dims, v, prefix) => {
          const [lo, hi] = dims[0];
          const max = Math.min(hi, lo + 11);
          let out = '';
          for (let i = lo; i <= max; i++) {
            if (dims.length === 1) {
              const ix = [...prefix, i];
              out += renderRow(
                '[' + ix.join(',') + ']',
                type.of,
                v[i],
                path + '[' + ix.join(',') + ']',
                depth + 1,
              );
            } else out += rec(dims.slice(1), v[i], [...prefix, i]);
          }
          if (hi > max) out += '<div class="array-note">Dalsze elementy dodaj do obserwowanych.</div>';
          return out;
        };
        children = rec(type.dims, value, []);
      }
    }
    const typeLabel =
      type.udtName ||
      (type.kind === 'array'
        ? 'ARRAY [' + type.dims.map((d) => d.join('..')).join(',') + ']'
        : type.name || 'STRUCT');
    const changed = type.kind === 'scalar' && changes.has(path) && changes.get(path) !== value;
    if (type.kind === 'scalar') changes.set(path, value);
    return `<div class="var-row ${changed ? 'changed' : ''}"><div class="var-left" ${type.kind !== 'scalar' ? `data-expand="${esc(path)}"` : ''} title="${esc(path)}"><span class="var-name">${esc(name)}</span><div class="var-type">${esc(typeLabel)}</div></div><div class="var-value"><button class="watch-add" data-watch="${esc(path)}" title="Dodaj do obserwowanych" aria-label="Obserwuj ${esc(path)}">＋</button>${valueControl(path, type, value)}</div></div>${children ? '<div class="nested">' + children + '</div>' : ''}`;
  }
  function render(machine, activeInspect, watches) {
    if (!machine) return;
    if (activeInspect === 'locals' && machine.program.definitionOnly) {
      $('#variables').innerHTML =
        '<div class="empty-inspector">Definicje: ' +
        Object.keys(machine.program.types).map(esc).join(', ') +
        '.<br>Otwórz FB, FC lub OB, aby ustawić zmienne i uruchomić symulację.</div>';
      return;
    }
    if (activeInspect === 'locals') {
      const filter = $('#variableFilter').value.toLowerCase();
      let html = '';
      for (const [section, label] of [
        ['VAR_INPUT', 'WEJŚCIA'],
        ['VAR_OUTPUT', 'WYJŚCIA'],
        ['VAR_IN_OUT', 'IN_OUT · LOKALNA KOPIA'],
        ['VAR', 'PAMIĘĆ STATYCZNA'],
        ['VAR_STAT', 'PAMIĘĆ STATYCZNA'],
        ['VAR_TEMP', 'TYMCZASOWE'],
        ['VAR_CONSTANT', 'STAŁE'],
      ]) {
        const names = Object.keys(machine.locals).filter(
          (n) => machine.sections[n] === section && n.toLowerCase().includes(filter),
        );
        if (names.length) {
          html += '<div class="var-group-label">' + label + '</div>';
          html += names
            .map((n) => renderRow(n, machine.schemas[n], machine.locals[n], '#' + n))
            .join('');
        }
      }
      renderLiveControls(
        $('#variables'),
        html || '<div class="empty-inspector">Brak zmiennych. Dodaj deklaracje VAR do programu.</div>',
      );
    }
    if (activeInspect === 'watches') {
      renderLiveControls(
        $('#watches'),
        watches
          .map((w) => {
            try {
              const r = machine.resolve(machine.ref(w)),
                v = r.obj[r.key];
              return `<div class="watch-item"><div class="watch-top"><span class="watch-path">${esc(w)}</span><button class="remove-watch" data-remove="${esc(w)}" aria-label="Usuń ${esc(w)}">×</button></div><div class="watch-bottom"><span class="var-type">${esc(r.type.name || r.type.kind)}</span>${valueControl(w, r.type, v)}</div></div>`;
            } catch (e) {
              return `<div class="watch-item"><div class="watch-top"><span class="watch-path">${esc(w)}</span><button class="remove-watch" data-remove="${esc(w)}">×</button></div><span class="watch-error">${esc(e.message)}</span></div>`;
            }
          })
          .join('') || '<div class="empty-inspector">Dodaj sygnał, który chcesz śledzić.</div>',
      );
    }
    $('#watchCount').textContent = watches.length;
  }
  return { render, formatValue, valueControl };
}
