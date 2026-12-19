export function lab({ project, id, toast }) {
  const $ = (q) => document.querySelector(q);
  let active, limit;
  const result = $('#testResult');
  const stop = () => {
    clearTimeout(limit);
    active?.terminate();
    active = null;
    $('#exercise').disabled = false;
  };
  $('#cancelTest').onclick = () => {
    stop();
    result.textContent = 'Przerwano.';
  };
  $('#exercise').onclick = () => {
    stop();
    try {
      const steps = JSON.parse($('#scenario').value);
      const worker = (active = new Worker(new URL('../workers/scan.js', import.meta.url), {
        type: 'module',
      }));
      $('#exercise').disabled = true;
      result.textContent = 'Test trwa…';
      worker.onmessage = ({ data }) => {
        if (worker !== active) return;
        result.textContent = data.error
          ? 'Błąd · ' + data.error.message
          : 'OK · cykle ' + data.total + ' · asercje ' + data.assertions;
        stop();
      };
      worker.onerror = () => {
        result.textContent = 'Błąd uruchomienia testu.';
        stop();
      };
      worker.postMessage({ project: project(), steps });
      limit = setTimeout(() => {
        stop();
        result.textContent = 'Przekroczono 15 sekund.';
      }, 15000);
    } catch (e) {
      stop();
      result.textContent = e.message;
    }
  };
  async function storage(write) {
    const key = id(),
      value = $('#scenario').value;
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('scl-scenarios', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('tests');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction('tests', write ? 'readwrite' : 'readonly'),
          store = tx.objectStore('tests');
        const op = write ? store.put(value, key) : store.get(key);
        tx.oncomplete = () => {
          if (key === id()) {
            if (!write && typeof op.result === 'string') $('#scenario').value = op.result;
            toast(
              write
                ? 'Zapisano test w przeglądarce.'
                : op.result
                  ? 'Wczytano test.'
                  : 'Brak testu dla tego pliku.',
            );
          }
          resolve();
        };
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }
  for (const name of ['saveTest', 'loadTest'])
    $('#' + name).onclick = () =>
      storage(name === 'saveTest').catch(() => toast('Magazyn testów jest niedostępny.'));
}
