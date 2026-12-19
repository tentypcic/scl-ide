import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../src/core/engine.js';
const fc = 'FUNCTION "Twice" : DINT VAR_INPUT x:DINT; END_VAR BEGIN #Twice:=#x*2; END_FUNCTION';
const fb =
  'FUNCTION_BLOCK "Count" VAR_INPUT up:DINT; END_VAR VAR_OUTPUT n:DINT; END_VAR BEGIN #n:=#n+"Twice"(x:=#up); END_FUNCTION_BLOCK';
const db =
  'DATA_BLOCK "Data" STRUCT x:DINT:=2; a:ARRAY[1..3,0..2] OF DINT; END_STRUCT; BEGIN END_DATA_BLOCK';
const typeSources = [fc, fb, db].map((source, id) => ({ source, id: String(id) }));
test('FB multi-instance state, FC return, shared DB and 2D array', () => {
  const m = compile('VAR a,b:"Count"; END_VAR BEGIN #a(up:="Data".x,n=>"Data".a[2,1]); #b(up:=1);', {
    typeSources,
  });
  m.scan();
  m.scan();
  assert.equal(m.read('"Data".a[2,1]').v, 8);
  assert.equal(m.read('#b.n').v, 4);
  assert.deepEqual(m.lastStack, ['Program', 'Count', 'Twice']);
});
test('instance DB retains output', () => {
  const m = compile('BEGIN "I"(up:=2);', {
    typeSources: [...typeSources, { source: 'DATA_BLOCK "I" "Count" BEGIN END_DATA_BLOCK' }],
  });
  m.scan();
  m.scan();
  assert.equal(m.read('"I".n').v, 8);
});
test('FC inout copies results back to caller', () => {
  const m = compile('VAR a:DINT; END_VAR BEGIN "Inc"(x:=#a);', {
    typeSources: [
      { source: 'FUNCTION "Inc":VOID VAR_IN_OUT x:DINT; END_VAR BEGIN #x:=#x+1; END_FUNCTION' },
    ],
  });
  m.scan();
  assert.equal(m.locals.a, 1);
});
test('recursive FB and FC are bounded', () => {
  assert.throws(
    () =>
      compile('VAR a:"A"; END_VAR BEGIN', {
        typeSources: [{ source: 'FUNCTION_BLOCK "A" VAR a:"A"; END_VAR BEGIN END_FUNCTION_BLOCK' }],
      }),
    /Cykliczna/,
  );
  assert.throws(
    () =>
      compile('BEGIN "R"();', {
        typeSources: [{ source: 'FUNCTION "R":VOID BEGIN "R"(); END_FUNCTION' }],
      }).scan(),
    /Rekurencja/,
  );
});
test('DB source ranges and invalid calls', () => {
  assert.throws(
    () =>
      compile('BEGIN', {
        typeSources: [
          { id: 'db', source: 'DATA_BLOCK "D" STRUCT a: BAD; END_STRUCT; BEGIN END_DATA_BLOCK' },
        ],
      }),
    (e) => e.sourceId === 'db',
  );
  assert.throws(
    () => compile('VAR a:"Count"; END_VAR BEGIN #a(bad:=1);', { typeSources }).scan(),
    /parametr/,
  );
});
test('nested instances and timer retain PLC time across parent scans', () => {
  const m = compile('VAR a:"Outer"; END_VAR BEGIN #a();', {
    typeSources: [
      ...typeSources,
      {
        source:
          'FUNCTION_BLOCK "Outer" VAR b:"Count"; t:TON_TIME; END_VAR BEGIN #b(up:=1); #t(IN:=TRUE,PT:=T#40ms); END_FUNCTION_BLOCK',
      },
    ],
  });
  for (let i = 0; i < 3; i++) m.scan();
  assert.equal(m.read('#a.b.n').v, 6);
  assert.equal(m.read('#a.t.Q').v, true);
});
test('observation cannot execute a function as a subscript', () => {
  const m = compile('BEGIN', { typeSources });
  assert.throws(() => m.read('"Data".a["Twice"(1),1]'), /indeksach/);
});
