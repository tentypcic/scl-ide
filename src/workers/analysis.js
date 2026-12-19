import { compile, globalsFromJSON } from '../core/engine.js';
self.onmessage = ({ data: { version, source, typeSources, globals } }) => {
  try {
    compile(source, { typeSources, globals: globalsFromJSON(globals), debugDirectives: true });
    postMessage({ version });
  } catch (e) {
    postMessage({ version, message: e.message, line: e.line || 1, column: e.col || 1, id: e.sourceId });
  }
};
