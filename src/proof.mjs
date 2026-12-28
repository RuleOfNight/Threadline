import {copyFileSync, mkdirSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {rules} from './trace.mjs';
import {build, cli, workspace, root, search, read, save} from './knolo.mjs';
import {outputs,validateHit,instruction} from './evidence.mjs';

const mode = process.argv[2];
assert.ok(['make','check','replay'].includes(mode), 'Expected make, check or replay');
const ws = workspace();
const shipped = join(root,'evidence');
const path = (dir,key,suffix) => join(dir,`${key}.${suffix}.json`);
const keys = Object.keys(rules);
function checkExisting() {
  const pin = read(join(shipped,'pin.json'));
  const objects = read(join(shipped,'objects.json'));
  for (const key of keys) {
    const result = outputs(ws,shipped,key,pin,objects[key]);
    instruction(shipped,key,objects[key]);
    for (const what of ['verify','cite']) assert.deepEqual(result[what], read(path(shipped,key,what)));
    console.log(`Verified ${key} with ${result.verify.receiptId} and ${result.cite.bundleSha256}`);
  }
  return {pin,objects};
}
async function reproduce() {
  const pack = build(ws);
  const {pin, image, policy} = pack;
  const out = join(ws.dir,'proof');
  mkdirSync(out);
  save(join(out,'pin.json'),pin);
  copyFileSync(image,join(out,'skills.v5'));
  copyFileSync(policy,join(out,'policy.json'));
  const {config,results} = await search(ws,pack,rules);
  const objects = {};
  for (const key of keys) {
    const hit = validateHit(key,results[key],pin);
    objects[key] = hit.objectId;
    cli(ws,'receipt','export',hit.receiptId,'--config',config,'--redact','--out',path(out,key,'bundle'));
    const {verify,cite} = outputs(ws,out,key,pin,hit.objectId);
    save(path(out,key,'verify'),verify);
    save(path(out,key,'cite'),cite);
    console.log(`MCP ${key} matched ${hit.excerpt.split('\n')[0]} and replayed ${hit.receiptId}`);
  }
  assert.equal(new Set(Object.values(objects)).size,keys.length);
  save(join(out,'objects.json'),objects);
  if (mode === 'make') {
    mkdirSync(shipped,{recursive:true});
    for (const file of readdirSync(out)) copyFileSync(join(out,file),join(shipped,file));
    console.log('Wrote evidence',pin);
  } else {
    for (const file of ['objects.json','policy.json','pin.json','skills.v5']) {
      assert.ok(readFileSync(join(shipped,file)).equals(readFileSync(join(out,file))),file+' differs from rebuild');
    }
    console.log('Rebuilt identical bytes, policy, object IDs and pin.');
  }
}
if (mode !== 'make') checkExisting();
if (mode !== 'check') await reproduce();
