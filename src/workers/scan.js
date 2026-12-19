import { compile, globalsFromJSON } from '../core/engine.js';
import { sample, exercise } from '../runtime/diagnostics.js';
let plc;
self.onmessage = ({ data }) => {
  try {
    if (data.project) {
      const { source, globals, typeSources, dt } = data.project;
      plc = compile(source, {
        globals: globalsFromJSON(globals),
        typeSources,
        dt,
        debugDirectives: true,
      });
      if (plc.program.definitionOnly) throw Error('Wybierz wykonywalny blok.');
      if (data.steps !== undefined) {
        postMessage(exercise(plc, data.steps));
        return;
      }
      Object.assign(plc, data.state);
      return;
    }
    const samples = [];
    for (const [path, value] of data.writes) plc.write(path, value);
    plc.debugEnabled = data.debug;
    for (let i = 0; i < data.count; i++) {
      for (const [path, value] of data.forces) plc.write(path, value);
      plc.scan();
      for (const [path, value] of data.forces) plc.write(path, value);
      samples.push(sample(plc, data.watches));
    }
    const { locals, globals, scans, now, lastLine, debugCompleted, lastStack } = plc;
    postMessage({
      state: { locals, globals, scans, now, lastLine, debugCompleted, lastStack },
      samples,
    });
  } catch (e) {
    postMessage({
      error: { message: e.message, line: e.line, col: e.col, sourceId: e.sourceId, range: e.range },
    });
  }
};
