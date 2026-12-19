import {
  createElement,
  Files,
  Search,
  History,
  BookOpen,
  SquareTerminal,
  PanelRight,
  Maximize,
  Settings,
  FileDown,
  Ellipsis,
  SplitSquareHorizontal,
  RotateCcw,
  Square,
  FolderOpen,
} from 'lucide';
import { locate, renameSymbol } from '../editor/symbols.js';
const $ = (q) => document.querySelector(q);
function icon(el, name) {
  el.setAttribute('aria-label', el.title || el.textContent.trim());
  el.replaceChildren(createElement(name, { width: 18, height: 18, 'stroke-width': 1.7 }));
}
function button(label, action) {
  const el = document.createElement('button');
  el.textContent = label;
  el.title = label;
  el.type = 'button';
  el.onclick = action;
  return el;
}
export function blockKind(source) {
  const k = source
    .match(/^\s*(FUNCTION_BLOCK|FUNCTION|ORGANIZATION_BLOCK|DATA_BLOCK|TYPE)\b/im)?.[1]
    ?.toUpperCase();
  return (
    { FUNCTION_BLOCK: 'FB', FUNCTION: 'FC', ORGANIZATION_BLOCK: 'OB', DATA_BLOCK: 'DB', TYPE: 'UDT' }[
      k
    ] || 'SCL'
  );
}
export function setupWorkbench({ get, open, go, add, rename, dirty, protect, toast, replaceFiles }) {
  const code = $('#code'),
    rail = $('.layout-tools'),
    bar = $('.topbar'),
    actions = $('.editor-actions');
  bar.querySelector('.brand-mark').textContent = 'S';
  document.body.append(rail);
  const help = $('#helpBtn');
  bar.querySelector('nav').replaceWith($('.toolbar'));
  const more = document.createElement('details');
  more.className = 'tool-menu more';
  more.innerHTML = '<summary title="Narzędzia edytora"></summary><div class="tool-popover"></div>';
  document.addEventListener('click', (e) => {
    if (!more.contains(e.target)) more.open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') more.open = false;
  });
  const tools = more.lastChild;
  tools.onclick = (e) => {
    if (e.target.closest('button')) more.open = false;
  };
  tools.append($('#inlineValuesBtn'), $('.editor-tools'), help);
  actions.append($('#exportBtn'), more);
  const search = button('Szukaj w projekcie (Ctrl+Shift+F)', () => find());
  const split = button('Drugi widok pliku', () => showSplit());
  rail.insertBefore(search, $('#toggleInspector'));
  rail.append($('#historyBtn'), $('#functionsBtn'), split);
  const settings = button('Ustawienia', () => {
    const el = $('.settings-menu');
    el.open = !el.open;
  });
  rail.append(settings);
  for (const [el, i] of [
    [search, Search],
    [$('#toggleSidebar'), Files],
    [$('#toggleInspector'), PanelRight],
    [$('#toggleBottom'), SquareTerminal],
    [$('#focusMode'), Maximize],
    [$('#historyBtn'), History],
    [$('#functionsBtn'), BookOpen],
    [settings, Settings],
    [split, SplitSquareHorizontal],
    [more.firstChild, Ellipsis],
    [$('#exportBtn'), FileDown],
    [$('#stopBtn'), Square],
    [$('#resetBtn'), RotateCcw],
    [$('#importBtn'), FolderOpen],
  ]) {
    if (el.id === 'importBtn') el.title = 'Otwórz plik';
    icon(el, i);
  }
  $('#focusMode').append(document.createElement('span'));
  $('.settings-menu summary').textContent = 'Opcje';
  settings.onclick = (e) => {
    e.stopPropagation();
    $('.settings-menu summary').click();
  };
  $('.run-controls').prepend($('#compileBtn'));
  $('.file-tab').hidden = true;
  const tabs = document.createElement('div');
  tabs.className = 'tabs2';
  $('.file-bar').prepend(tabs);
  const dialog = document.createElement('dialog');
  dialog.className = 'quick';
  dialog.innerHTML =
    '<header><strong></strong><button title="Zamknij">×</button></header><form><input aria-label="Wyszukaj" autocomplete="off"/><button>OK</button></form><section></section>';
  document.body.append(dialog);
  const input = dialog.querySelector('input'),
    results = dialog.querySelector('section');
  dialog.querySelector('button').onclick = () => dialog.close();
  function promptBox(title, value, accept, change) {
    dialog.querySelector('strong').textContent = title;
    input.value = value;
    results.replaceChildren();
    input.oninput = change || null;
    dialog.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      dialog.close();
      accept(input.value.trim());
    };
    dialog.showModal();
    input.select();
    change?.();
  }
  function find(term = code.value.slice(code.selectionStart, code.selectionEnd)) {
    const update = () => {
      results.replaceChildren();
      const q = input.value.toLowerCase();
      if (!q) return;
      const { drafts, projectFiles } = get();
      for (const [id, src] of Object.entries(drafts)) {
        let line = 0,
          offset = 0;
        for (const row of src.split('\n')) {
          line++;
          const col = row.toLowerCase().indexOf(q);
          if (col >= 0) {
            const n = line,
              pos = offset + col;
            results.append(
              button(projectFiles[id] + ' · ' + line + '   ' + row.trim().slice(0, 100), () => {
                dialog.close();
                open(id);
                go(n);
                code.setSelectionRange(pos, pos + q.length);
                code.focus();
              }),
            );
            if (results.childElementCount >= 150) return;
          }
          offset += row.length + 1;
        }
      }
    };
    promptBox('Szukaj w projekcie', term, () => results.firstChild?.click(), update);
  }
  function symbol(mode) {
    try {
      const { drafts, currentExample, projectFiles } = get();
      const refs = locate(drafts, currentExample, code.selectionStart);
      if (!refs.length) return toast('Nie znaleziono symbolu.');
      const jump = (r) => {
        open(r.id);
        go(r.line);
        code.setSelectionRange(r.start, r.end);
        code.focus();
      };
      if (mode === 'refs') {
        promptBox('Odwołania · ' + refs.length, '', () => results.firstChild?.click());
        for (const r of refs)
          results.append(
            button(
              (r.definition ? 'Definicja · ' : '') +
                projectFiles[r.id] +
                ' · ' +
                r.line +
                ' · ' +
                r.text,
              () => {
                dialog.close();
                jump(r);
              },
            ),
          );
        return;
      }
      if (!refs[0].definition) return toast('Brak deklaracji w projekcie.');
      if (mode === 'def') return jump(refs[0]);
      promptBox(
        'Zmień nazwę · ' + refs.length + ' wystąpień',
        refs[0].text.replace(/^#/, ''),
        (next) => {
          try {
            const changes = renameSymbol(drafts, refs, next);
            if (protect('Przed zmianą nazwy')) replaceFiles(changes);
          } catch (e) {
            toast(e.message);
          }
        },
      );
    } catch (e) {
      toast(e.message);
    }
  }
  const pane = document.createElement('div');
  pane.className = 'splitView';
  pane.hidden = true;
  pane.innerHTML = '<select aria-label="Plik do porównania"></select><pre></pre>';
  $('#editorBody').after(pane);
  const select = pane.firstChild;
  select.onchange = () => (pane.lastChild.textContent = get().drafts[select.value] || '');
  function showSplit() {
    pane.hidden = !pane.hidden;
    if (!pane.hidden) {
      const { projectFiles, drafts } = get();
      select.replaceChildren(...Object.keys(drafts).map((id) => new Option(projectFiles[id], id)));
      select.onchange();
    }
    window.dispatchEvent(new Event('scl-layout'));
  }
  tools.append(
    button('Szukaj w projekcie', () => find()),
    button('Definicja · F12', () => symbol('def')),
    button('Odwołania · Shift+F12', () => symbol('refs')),
    button('Zmień nazwę · F2', () => symbol('rename')),
    button('Przejdź do sekcji', () => {
      promptBox('Sekcje i regiony', '', () => {}, null);
      for (const [i, row] of code.value.split('\n').entries())
        if (/^\s*(REGION|BEGIN|VAR\w*)\b/i.test(row))
          results.append(
            button(i + 1 + '   ' + row.trim(), () => {
              dialog.close();
              go(i + 1);
            }),
          );
    }),
  );
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      find();
    }
    if (document.activeElement === code && ['F12', 'F2'].includes(e.key)) {
      e.preventDefault();
      symbol(e.key === 'F2' ? 'rename' : e.shiftKey ? 'refs' : 'def');
    }
  });
  const types = document.createElement('div');
  types.className = 'types2';
  for (const kind of ['OB', 'FB', 'FC', 'DB']) types.append(button('+ ' + kind, () => add(kind)));
  $('#newBtn').after(types);
  let order = [],
    drag;
  const changeName = (id) =>
    promptBox('Nazwa pliku', get().projectFiles[id], (name) => rename(id, name));
  function render() {
    const { drafts, projectFiles, currentExample: id } = get();
    order = order.filter((k) => Object.hasOwn(drafts, k));
    if (!order.includes(id)) order.push(id);
    tabs.replaceChildren();
    const close = (k) => {
      if (order.length < 2) return;
      order = order.filter((x) => x !== k);
      if (k === id) open(order.at(-1));
      else render();
    };
    for (const k of order) {
      const tab = document.createElement('div');
      tab.className = 'docTab' + (id === k ? ' chosen' : '');
      tab.draggable = true;
      const link = button(projectFiles[k], () => open(k));
      link.ondblclick = () => changeName(k);
      link.oncontextmenu = (e) => {
        e.preventDefault();
        promptBox('Plik · ' + projectFiles[k], '', () => {});
        results.append(
          button('Zmień nazwę', () => {
            dialog.close();
            changeName(k);
          }),
          button('Zamknij pozostałe', () => {
            dialog.close();
            order = [k];
            open(k);
            render();
          }),
          button('Porównaj obok', () => {
            dialog.close();
            pane.hidden = true;
            showSplit();
            select.value = k;
            select.onchange();
          }),
        );
      };
      tab.append(link);
      if (order.length > 1) {
        const x = button('×', () => close(k));
        x.title = 'Zamknij ' + projectFiles[k];
        tab.append(x);
      }
      tab.onauxclick = (e) => {
        if (e.button === 1) close(k);
      };
      tab.ondragstart = () => (drag = k);
      tab.ondragover = (e) => e.preventDefault();
      tab.ondrop = (e) => {
        e.preventDefault();
        if (!drag) return;
        const i = order.indexOf(k);
        order = order.filter((x) => x !== drag);
        order.splice(i, 0, drag);
        render();
      };
      tab.ondragend = () => (drag = null);
      tabs.append(tab);
    }
    tabs.querySelector('.chosen')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const groups = new Map();
    for (const b of document.querySelectorAll('.user-project-button')) {
      const k = b.dataset.project,
        kind = blockKind(drafts[k]);
      if (!groups.has(kind)) {
        const g = document.createElement('details');
        g.open = true;
        g.className = 'group';
        g.innerHTML = '<summary>' + kind + '</summary>';
        $('#userProjects').insertBefore(g, $('.trash-toolbar'));
        groups.set(kind, g);
      }
      b.textContent = projectFiles[k];
      b.oncontextmenu = (e) => {
        e.preventDefault();
        changeName(k);
      };
      groups.get(kind).append(b.parentElement);
    }
    if (!pane.hidden) select.onchange();
  }
  return {
    render,
    reset() {
      order = [];
      pane.hidden = true;
    },
  };
}
