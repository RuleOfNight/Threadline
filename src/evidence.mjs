import {openKnowledgeImageV5} from '@knolo/core';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {rules} from './trace.mjs';
import {cli, read} from './knolo.mjs';

export function digest(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}
export function validateHit(key, result, pin) {
  assert.equal(result.hits.length, 1);
  assert.equal(result.receipts.length, 1);
  const [hit] = result.hits;
  assert.equal(hit.imageId,'skills');
  assert.equal(hit.match,'all');
  assert.equal(hit.excerpt.split('\n')[0], `source: rules/${key}/SKILL.md`);
  assert.equal(hit.stateRoot,pin.stateRoot);
  assert.equal(hit.receiptId, result.receipts[0].receiptId);
  assert.match(hit.receiptId,/^qr_[a-f0-9]{24}$/);
  return hit;
}
export function validateBundle(key, bundle, pin, objectId) {
  const r = bundle.receipt;
  assert.equal(r.query, rules[key], 'Wrong rule for this action');
  assert.deepEqual(bundle.redacted,{caller:true});
  assert.ok(!Object.hasOwn(r,'caller'));
  assert.equal(r.imageId, 'skills');
  assert.equal(r.match, 'all');
  assert.equal(r.byteSha256, pin.sha256);
  assert.equal(r.stateRoot, pin.stateRoot);
  assert.equal(r.hitCount,1);
  assert.deepEqual(r.queryResult.hits,[{objectId,kind:'chunk'}]);
  assert.equal(r.returned.length,1);
  assert.equal(r.returned[0].objectId,objectId);
}
export function outputs(ws,dir,key,pin,objectId) {
  const file = join(dir,key+'.bundle.json');
  const image = join(dir,'skills.v5');
  assert.equal(digest(image),pin.sha256);
  const bundle = read(file);
  validateBundle(key,bundle,pin,objectId);
  const request = verb => JSON.parse(cli(ws,'receipt',verb,file,'--pack',image));
  const verify = request('verify'), cite = request('cite');
  assert.equal(verify.ok,true);
  assert.equal(verify.integrity,'record-and-replay');
  assert.equal(verify.redactedCaller,true);
  assert.equal(verify.decision,'allow');
  assert.equal(verify.receiptId,bundle.receipt.receiptId);
  assert.equal(verify.stateRoot,pin.stateRoot);
  assert.equal(verify.byteSha256,pin.sha256);
  assert.equal(cite.version,'knolo-verified-answer-v1');
  assert.equal(cite.bundleSha256,'sha256-'+digest(file));
  assert.deepEqual(cite.pack,{byteSha256:pin.sha256,stateRoot:pin.stateRoot});
  return {verify,cite};
}

export function instruction(dir,key,objectId) {
  const image = openKnowledgeImageV5(readFileSync(join(dir,'skills.v5')));
  const obj = image.getObject(objectId);
  const path = `rules/${key}/SKILL.md`;
  assert.equal(obj.meta.path,path);
  const text = new TextDecoder('utf-8',{fatal:true}).decode(obj.bytes);
  const note = readFileSync(join(dir,'..',path),'utf8').replaceAll('\r\n','\n').trim();
  assert.equal(text,`source: ${path}\nlocator: ${obj.meta.locator}\n\n${note}`);
  return text.split('\n\n')[2];
}
