// The UI owns the last acknowledged scan. A pause discards unfinished work.
// Apply edits made while a batch was running to its preview and next batch.
export function background(machine, project, commit, fail) {
  const worker = new Worker(new URL('../workers/scan.js', import.meta.url), { type: 'module' });
  let pending = false,
    queued = 0,
    writes = [],
    closed = false;
  const { locals, globals, scans, now } = machine;
  const original = machine.write;
  machine.write = function (path, value) {
    original.call(machine, path, value);
    writes.push([path, value]);
  };
  worker.onerror = (e) => {
    if (!closed) fail(new Error(e.message || 'Nie można uruchomić symulacji w tle.'));
  };
  worker.onmessage = ({ data }) => {
    if (closed) return;
    pending = false;
    if (data.error) return fail(data.error);
    Object.assign(machine, data.state);
    try {
      for (const [path, value] of writes) original.call(machine, path, value);
      commit(data.samples);
    } catch (e) {
      fail(e);
    }
  };
  worker.postMessage({ project, state: { locals, globals, scans, now } });
  return {
    advance(n, watches, forces) {
      queued = Math.min(250, queued + n);
      if (pending || !queued) return;
      pending = true;
      const count = Math.min(queued, 20);
      queued -= count;
      worker.postMessage({ count, watches, forces, writes, debug: machine.debugEnabled });
      writes = [];
    },
    close() {
      closed = true;
      worker.terminate();
      machine.write = original;
    },
  };
}
