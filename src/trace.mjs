// Anchors use zero-based, half-open coordinates internally. Public ranges are 1-based inclusive.
// The same code runs in the browser and Node. No repository or network access.
export const rules = Object.freeze({
  carry: 'unanimous destination',
  choose: 'competing destinations',
  check: 'conditional survival',
  retire: 'broken lineage',
});

function tables(a, b) {
  const m = a.length, n = b.length, w = n + 1;
  const left = new Uint16Array((m + 1) * w);
  const right = new Uint16Array(left.length);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      const p = i * w + j;
      left[p + w + 1] = a[i] === b[j] ? left[p] + 1 : Math.max(left[p + 1], left[p + w]);
    }
  }
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      const p = i * w + j;
      right[p] = a[i] === b[j] ? right[p + w + 1] + 1 : Math.max(right[p + 1], right[p + w]);
    }
  }
  // For each row, one concrete edge on a longest path suffices to witness a break.
  const drop = new Int32Array(m).fill(-1), gap = new Int32Array(m).fill(-1);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j <= n; j++) {
      const p = i * w + j;
      if (left[p] + right[p + w] === right[0]) drop[i] = j;
      if (j < n && left[p] + right[p + 1] === right[0]) gap[i] = j;
    }
  }
  return {left, right, drop, gap, w, length: right[0]};
}

function step(a, b, starts, fragment, priorLoss) {
  if (!starts.length) return {starts: [], loss: true, cause: null};
  const {left, right, drop, gap, w, length} = tables(a, b);
  const k = fragment.length;
  const copies = [];
  for (let j = 0; j + k <= b.length; j++) {
    if (fragment.every((text, d) => text === b[j + d])) copies.push(j);
  }
  const next = new Set();
  let cause = null;
  for (const i of starts) {
    for (const j of copies) {
      if (left[i * w + j] + k + right[(i + k) * w + j + k] === length) next.add(j);
    }
    for (let row = i; row < i + k && !cause; row++) {
      if (drop[row] !== -1) cause = {kind: 'omit', line: row + 1, after: drop[row]};
      else if (row > i && gap[row] !== -1) cause = {kind: 'split', before: row + 1, insert: gap[row] + 1};
    }
  }
  return {starts: [...next].sort((x, y) => x - y), loss: priorLoss || Boolean(cause), cause, length};
}

function summarize({starts, loss, cause, length}, k) {
  const rule = !starts.length ? 'retire' : loss ? 'check' : starts.length > 1 ? 'choose' : 'carry';
  return {rule, ranges: starts.map(s => [s + 1, s + k]), loss, cause, matchedLines: length ?? null};
}

function validate(versions, range) {
  if (!Array.isArray(versions) || versions.length < 2 || versions.length > 32) throw Error('Supply 2–32 versions.');
  let cells = 0, chars = 0;
  for (const [i, lines] of versions.entries()) {
    if (!Array.isArray(lines) || lines.length > 2000) throw Error('Each version must have at most 2,000 lines.');
    for (const line of lines) {
      if (typeof line !== 'string' || /[\r\n]/u.test(line)) throw Error('Expected strings without embedded line breaks.');
      chars += line.length;
    }
    if (i) cells += (1 + versions[i-1].length) * (1 + lines.length);
  }
  if (versions.length > 2) cells += (versions[0].length + 1) * (versions.at(-1).length + 1);
  if (cells > 8_000_000 || chars > 2_000_000) throw Error('History exceeds the local comparison budget. Use smaller excerpts.');
  if (!Array.isArray(range) || range.length !== 2 || !range.every(Number.isSafeInteger) ||
      range[0] < 1 || range[1] < range[0] || range[1] > versions[0].length) throw Error('Select a valid inclusive range in version 1.');
}

export function review({versions, range}) {
  validate(versions, range);
  const start = range[0] - 1, fragment = versions[0].slice(start, range[1]);
  const steps = [];
  let state = {starts: [start], loss: false};
  for (let i = 1; i < versions.length; i++) {
    state = step(versions[i-1], versions[i], state.starts, fragment, state.loss);
    steps.push(summarize(state, fragment.length));
  }
  const final = steps.at(-1);
  const shortcut = versions.length === 2 ? final : summarize(step(versions[0], versions.at(-1), [start], fragment, false), fragment.length);
  const differs = final.rule !== shortcut.rule || JSON.stringify(final.ranges) !== JSON.stringify(shortcut.ranges);
  return {range, steps, final, shortcut, differs};
}
