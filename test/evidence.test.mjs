import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {read, root} from '../src/knolo.mjs';
import {validateBundle, digest, instruction} from '../src/evidence.mjs';
import {review, rules} from '../src/trace.mjs';
const dir = join(root,'evidence');
const pin = read(join(dir,'pin.json'));
const objects = read(join(dir,'objects.json'));
const keys = Object.keys(rules);
test('receipts must match the intended rule, even if another rule also verifies', () => {
  assert.equal(digest(join(dir,'skills.v5')),pin.sha256);
  for (const key of keys) {
    const file = join(dir,key+'.bundle.json');
    const bundle = read(file);
    const cite = read(join(dir,key+'.cite.json'));
    assert.equal(cite.bundleSha256,'sha256-'+digest(file));
    validateBundle(key,bundle,pin,objects[key]);
    assert.ok(instruction(dir,key,objects[key]).length>50);
    for (const other of keys.filter(k => k !== key)) {
      assert.throws(() => validateBundle(other,bundle,pin,objects[other]), /Wrong rule/);
      assert.throws(() => validateBundle(key,bundle,pin,objects[other]));
    }
  }
});
test('example decisions and concrete break witnesses', () => {
  const demo = name => review(read(join(root,'examples',name+'.json')));
  const twins = demo('twins');
  assert.deepEqual(twins.steps.map(s=>s.rule), ['choose','check']);
  assert.equal(twins.steps[1].cause.kind,'omit');
  assert.equal(twins.shortcut.rule,'carry');
  const revert = demo('revert');
  assert.deepEqual(revert.steps[0].cause,{kind:'split',before:3,insert:3});
  assert.equal(revert.final.rule,'retire');
  assert.equal(revert.differs,true);
  const shift = demo('shift');
  assert.deepEqual(shift.final.ranges,[[4,5]]);
  assert.equal(shift.differs,false);
});
