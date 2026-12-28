import { test } from 'node:test';
import assert from 'node:assert/strict';
import { review } from '../src/trace.mjs';

// Enumerate subsets of indices and pair equal subsequences, without dynamic programming.
function subsets(n) {
  return Array.from({length: 2 ** n}, (_, mask) => Array.from({length: n}, (_, i) => i).filter(i => mask & (1 << i)));
}
function matchings(a, b) {
  let size = -1, keep = [];
  for (const u of subsets(a.length)) for (const v of subsets(b.length)) {
    if (u.length < size || u.length !== v.length || !u.every((i, k) => a[i] === b[v[k]])) continue;
    if (u.length > size) { size = u.length; keep = []; }
    keep.push(new Map(u.map((i, k) => [i + 1, v[k] + 1])));
  }
  return keep;
}
function lines(max) {
  const all = [[]];
  for (let n = 1; n <= max; ++n) for (let x = 0; x < 2 ** n; x++) all.push([...x.toString(2).padStart(n, '0')]);
  return all;
}
function follow(paths, pairs, width) {
  const out = new Set();
  for (const start of paths) for (const matching of pairs) {
    const dest = matching.get(start);
    let intact = dest !== undefined;
    for (let d = 1; intact && d < width; ++d) intact = matching.get(start + d) === dest + d;
    out.add(intact ? dest : null);
  }
  return out;
}
function audit(versions, maps) {
  let count = 0;
  for (let a = 1; a <= versions[0].length; ++a) for (let b = a; b <= versions[0].length; ++b) {
    const range = [a, b];
    const got = review({versions, range});
    let paths = new Set([a]);
    for (const [i, matching] of maps.entries()) {
      paths = follow(paths, matching, b - a + 1);
      const want = [...paths].filter(z => z !== null).sort((x,y) => x - y).map(x => [x, x + b - a]);
      const rule = paths.size === 1 ? (paths.has(null) ? 'retire' : 'carry') : (paths.has(null) ? 'check' : 'choose');
      const s = got.steps[i];
      if (rule !== s.rule || paths.has(null) !== s.loss || JSON.stringify(want) !== JSON.stringify(s.ranges)) {
        assert.fail(JSON.stringify({versions, range, i, want, rule, s}));
      }
    }
    ++count;
  }
  return count;
}

test('all binary histories through 4 lines for two versions and 3 lines for three', t => {
  const a4 = lines(4), a3 = lines(3);
  const pairs = a4.map(a => a4.map(b => matchings(a,b)));
  let two = 0, three = 0;
  for (const [i,a] of a4.entries()) for (const [j,b] of a4.entries()) {
    two += audit([a,b], [pairs[i][j]]);
    if (i < a3.length && j < a3.length) for (const [k,c] of a3.entries()) three += audit([a,b,c], [pairs[i][j],pairs[j][k]]);
  }
  t.diagnostic(`${two} pairs and ${three} triples with selected ranges`);
  assert.equal(two, (2 + 12 + 48 + 160) * 31);
  assert.equal(three, (2 + 12 + 48) * 225);
});
test('replacement with identical text cannot resurrect a dropped thread', () => {
  const out = review({versions:[['x'],[],['x']],range:[1,1]});
  assert.deepEqual(out.steps.map(x => x.rule), ['retire','retire']);
  assert.equal(out.shortcut.rule, 'carry');
  assert.equal(out.differs, true);
});
test('whitespace, case, empty strings and Unicode are literal', () => {
  const lines = ['','Lá', 'lá', 'la\u0301',' lá'];
  for (const [i,s] of lines.entries()) for (const [j,t] of lines.entries()) assert.equal(review({versions:[[s],[t]], range:[1,1]}).final.rule, i === j ? 'carry' : 'retire');
});
test('invalid selections and very large histories fail explicitly', () => {
  for (const range of [null,[],[1,0],[1.2,2],[0,1],[1,3],[2,1],['1',2]]) assert.throws(() => review({versions:[['a','b'],[]],range}));
  for (const versions of [[[],[]],[['a']],[[1],[]],[['one\ntwo'],[]],Array(33).fill(['a']),[Array(2001).fill(''),[]],Array(4).fill(Array(1800).fill('x'))]) assert.throws(() => review({versions,range:[1,1]}));
});
