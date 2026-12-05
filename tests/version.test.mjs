// بند 4: version.json = 2.3.1 (المكتبة 2.3.1 اتنشرت)، والكاش اتزوّد
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ROOT } from './helpers.mjs';

test('version.json على 2.3.1 وفيه ملاحظات', () => {
  const v = JSON.parse(fs.readFileSync(ROOT + '/version.json', 'utf8'));
  assert.equal(v.ver, '2.3.1');
  assert.ok(v.notes && v.notes.length > 10);
});
test('رقم الكاش في sw.js اتزوّد عن hrp-v27', () => {
  const n = Number(fs.readFileSync(ROOT + '/sw.js', 'utf8').match(/const CACHE = 'hrp-v(\d+)'/)[1]);
  assert.ok(n >= 28, 'hrp-v' + n);
});
