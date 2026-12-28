import {join} from 'node:path';
import {workspace, root, read} from './knolo.mjs';
import {outputs, instruction} from './evidence.mjs';
import {rules,review} from './trace.mjs';

const [file, format] = process.argv.slice(2);
if (!file || (format && format !== '--json')) {
  console.error('Usage: node src/review.mjs examples/twins.json [--json]');
  process.exitCode = 2;
} else {
  try {
    const result = review(read(file));
    const ws = workspace(), dir = join(root,'evidence');
    const pin = read(join(dir,'pin.json')), objects = read(join(dir,'objects.json'));
    const keys = new Set([...result.steps, result.shortcut].map(s => s.rule));
    const references = {};
    for (const key of keys) {
      const {verify,cite} = outputs(ws,dir,key,pin,objects[key]);
      references[key] = {query:rules[key], instruction:instruction(dir,key,objects[key]), receiptId:verify.receiptId, cite};
    }
    if (format) console.log(JSON.stringify({...result,references},null,2));
    else {
      function describe(step) {
        const destinations = step.ranges.map(([a,b]) => a === b ? `${a}` : `${a}–${b}`);
        return `${step.rule.toUpperCase()}  ${destinations.join(' or ') || 'no intact range'}`;
      }
      console.log(`Original range ${result.range.join('–')}`);
      result.steps.forEach((s,i) => console.log(`v${i+1} → v${i+2}  ${describe(s)}`));
      console.log(`Endpoints only  ${describe(result.shortcut)}`);
      const ref = references[result.final.rule];
      console.log(`\n${ref.instruction}\n\nVerified rule: ${ref.query} · ${ref.receiptId}\n${ref.cite.bundleSha256}`);
    }
  } catch (error) {
    console.error('Review stopped. '+error.message);
    process.exitCode = 1;
  }
}
