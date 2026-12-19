import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exercise, condition } from '../src/runtime/diagnostics.js';
import { validateProject } from '../src/storage/project-history.js';
import { compile } from '../src/core/engine.js';
test('only side effect free breakpoint expressions', () => {
  assert.throws(() => condition('"Inc"()'));
  assert.throws(() => condition('#x := TRUE'));
  assert.equal(compile('VAR x:INT; END_VAR BEGIN').bool(condition('#x=0')), true);
});
test('scenario limits, input changes and failures', () => {
  const plc = compile('VAR x,y:INT; END_VAR BEGIN #y:=#y+#x;');
  assert.equal(
    exercise(plc, [
      { set: { '#x': 2 }, cycles: 3, expect: { '#y': 6 } },
      { set: { '#x': 1 }, expect: { '#y': 7 } },
    ]).assertions,
    2,
  );
  assert.throws(() => exercise(plc, [{ cycles: 100001 }]), /Limit/);
  assert.throws(() => exercise(plc, [{ expect: { '#y': 0 } }]), /oczekiwano/);
});
test('invalid file session does not get imported', () => {
  const s = { watches: [], breakpoints: [], position: 0, scroll: 0, conditions: [[2, 'bad(']] };
  assert.throws(() => validateProject({ version: 3, code: '', fileSessions: { x: s } }));
});
import { demo, demoSteps } from '../src/features/examples.js';
test('example cylinder uses simulated feedback and counts one extension', () => {
  const plc = compile(demo[0][1], {
    globals: {},
    typeSources: demo.slice(1).map(([name, source]) => ({ name, source })),
  });
  assert.equal(exercise(plc, demoSteps).assertions, 3);
});
