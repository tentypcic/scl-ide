import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locate, renameSymbol } from '../src/editor/symbols.js';
test('rename project DB references and skip comments', () => {
  const drafts = {
    a: 'DATA_BLOCK "Proc" STRUCT x:INT;END_STRUCT; BEGIN END_DATA_BLOCK',
    b: 'BEGIN "Proc".x:=1; // "Proc"',
  };
  const refs = locate(drafts, 'b', 8);
  assert.equal(refs.length, 2);
  const result = renameSymbol(drafts, refs, 'Motor');
  assert.match(result.a, /"Motor"/);
  assert.equal(result.b, 'BEGIN "Motor".x:=1; // "Proc"');
});
test('local refs skip strings, members and other programs', () => {
  const drafts = { a: 'VAR x, y:INT; END_VAR BEGIN #x:=#x+1; // #x', b: 'BEGIN #x:=1;' };
  const refs = locate(drafts, 'a', 5);
  assert.equal(refs.length, 3);
  assert.throws(() => renameSymbol(drafts, refs, 'y'));
  assert.equal(renameSymbol(drafts, refs, 'k').b, drafts.b);
});
