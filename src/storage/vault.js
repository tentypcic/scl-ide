import { validateProject, revisionId } from './project-history.js';

// Independent named local copies. Restore passes through the normal project
// checkpoint, validation and conflict checks before switching the workspace.
async function transaction(mode, operation) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('scl-ide-projects', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('projects', { keyPath: 'id' });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', mode);
      const action = operation(tx.objectStore('projects'));
      tx.oncomplete = () => resolve(action.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export function setupVault({ project, restore, pause, toast }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'quick vault';
  dialog.innerHTML =
    '<header><strong>Projekty w tej przeglądarce</strong><button title="Zamknij">×</button></header><form><input maxlength="90" required aria-label="Nazwa kopii"/><button>Zapisz kopię</button></form><p>Kopie lokalne · bez historii i testów. Kliknij nazwę, aby wczytać. Bieżący projekt trafi do historii.</p><section></section>';
  document.body.append(dialog);
  const input = dialog.querySelector('input'),
    section = dialog.querySelector('section');
  dialog.querySelector('button').onclick = () => dialog.close();
  const showError = (e) => {
    dialog.close();
    toast(e.message || 'Nie można otworzyć bazy projektów.');
  };
  async function list() {
    const items = await transaction('readonly', (store) => store.getAll());
    section.replaceChildren();
    for (const item of items.sort((a, b) => b.created - a.created)) {
      const el = document.createElement('button');
      el.textContent = item.label + ' · ' + new Date(item.created).toLocaleString('pl-PL');
      el.onclick = () => {
        try {
          validateProject(item.project);
          restore(item);
          dialog.close();
        } catch (e) {
          showError(e);
        }
      };
      section.append(el);
    }
  }
  dialog.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const label = input.value.trim();
      if (!label) return;
      await transaction('readwrite', (store) =>
        store.add({ id: revisionId(), created: Date.now(), label, project: validateProject(project()) }),
      );
      await list();
    } catch (e) {
      showError(e);
    }
  };
  document.querySelector('#localProjects').onclick = () => {
    pause(false);
    input.value = project().filename;
    dialog.showModal();
    list().catch(showError);
  };
}
