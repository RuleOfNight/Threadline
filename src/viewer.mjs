import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {read, root} from './knolo.mjs';
import {rules} from './trace.mjs';
import {instruction} from './evidence.mjs';
const text = file => readFileSync(join(root,file),'utf8').replaceAll('\r\n','\n');
const dir = join(root,'evidence'), pin = read(join(dir,'pin.json'));
const objects = read(join(dir,'objects.json'));
const evidence = {}, examples = {};
for (const key of Object.keys(rules)) {
  evidence[key] = {
    id:read(join(dir,key+'.verify.json')).receiptId,
    digest:read(join(dir,key+'.cite.json')).bundleSha256,
    instruction:instruction(dir,key,objects[key]),
  };
}
for (const name of ['twins','shift','revert']) examples[name] = read(join(root,'examples',name+'.json'));
const js = [text('src/trace.mjs').replace(/^export /gm,''),
  `const {pin,evidence,examples} = ${JSON.stringify({pin,evidence,examples}).replaceAll('<','\\u003c')};`,
  text('viewer/page.js')].join('\n');
const html = text('viewer/template.html').replace('/* STYLES */',()=>text('viewer/style.css')).replace('/* GENERATED */',()=>js);
const target = join(root,'Threadline.html');
if (process.argv.includes('--check')) {
  if (text('Threadline.html') !== html) throw Error('Regenerate the viewer with npm run viewer');
} else writeFileSync(target,html);
