import {spawn, execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {rules} from './trace.mjs';

export const root = resolve(import.meta.dirname, '..');
export const read = file => JSON.parse(readFileSync(file, 'utf8'));
export const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const bins = join(root, 'node_modules/@knolo');
const cliPath = join(bins, 'cli/bin/knolo.mjs');
const boxPath = join(bins, 'box/bin/knolo-box.mjs');
const mcpPath = join(bins, 'mcp/bin/knolo-mcp.mjs');

export function workspace() {
  const work = join(root, '.work');
  mkdirSync(work, {recursive:true});
  const dir = mkdtempSync(join(work, 'proof-'));
  const env = {HOME:dir, USERPROFILE:dir, GROK_HOME:dir, TMP:dir, TEMP:dir};
  for (const k of ['SystemRoot','WINDIR','PATH','LANG']) if (process.env[k]) env[k] = process.env[k];
  return {dir, opts:{env, cwd:dir, windowsHide:true, timeout:30000}};
}

function run(ws, program, args) {
  return execFileSync(process.execPath, [program, ...args], {...ws.opts, encoding:'utf8', stdio:['ignore','pipe','pipe']});
}
export const cli = (ws,...args) => run(ws, cliPath, args);

export function build(ws) {
  const {dir} = ws;
  const output = join(dir,'built'), staging = join(dir,'shared'), config = join(dir,'box.json');
  const skills = join(dir,'rules');
  for (const key of Object.keys(rules)) {
    const file = join('rules',key,'SKILL.md');
    mkdirSync(join(skills,key),{recursive:true});
    writeFileSync(join(dir,file),readFileSync(join(root,file),'utf8').replaceAll('\r\n','\n'));
  }
  save(config,{output,grokHome:dir,scopes:{skills:{roots:[skills]},files:{roots:[]},memory:{roots:[]},transcripts:{roots:[]}}});
  run(ws,boxPath,['build','--config',config]);
  run(ws,boxPath,['export','--config',config,'--out',staging,'--license','Apache-2.0']);
  const {scopes} = read(join(output,'pins.json'));
  assert.deepEqual(Object.keys(scopes),['skills']);
  const {sha256,stateRoot} = scopes.skills;
  const image = join(staging,'skills.v5');
  assert.deepEqual(readFileSync(image),readFileSync(join(output,'skills.v5')));
  return {image, policy:join(output,'policy.json'), pin:{sha256,stateRoot}};
}
export async function search(ws, {image, pin, policy}, queries) {
  const config = join(ws.dir, 'mount.json');
  const audit = join(ws.dir, 'audit');
  mkdirSync(audit);
  cli(ws,'mount','add',`sha256:${pin.sha256}`,'--path',image,'--policy',policy,'--config',config,
    '--id','skills','--agent','threadline','--audit-dir',audit);
  const proc = spawn(process.execPath,[mcpPath,'--config',config],{...ws.opts, stdio:['pipe','pipe','inherit']});
  const exited = once(proc,'close');
  const lines = createInterface({input:proc.stdout,crlfDelay:Infinity})[Symbol.asyncIterator]();
  const send = message => proc.stdin.write(JSON.stringify({jsonrpc:'2.0', ...message}) + '\n');
  let sequence = 0;
  async function rpc(method,params) {
    const id = ++sequence;
    send({id,method,params});
    for (;;) {
      const {done,value} = await lines.next();
      if (done) throw Error(`Server closed before ${method}`);
      const reply = JSON.parse(value);
      if (reply.id === undefined) continue;
      assert.equal(reply.id,id);
      if (reply.error) throw Error(reply.error.message);
      if (reply.result.isError) throw Error(reply.result.content[0].text);
      return reply.result;
    }
  }
  const results = {};
  try {
    await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'threadline',version:'1.0.0'}});
    send({method:'notifications/initialized'});
    for (const [key,query] of Object.entries(queries)) {
      const result = await rpc('tools/call',{name:'knolo_search',arguments:{query,imageIds:['skills'],limit:4}});
      results[key] = result.structuredContent ?? JSON.parse(result.content[0].text);
    }
  } finally {
    proc.stdin.end();
    const [status] = await exited;
    if (status !== 0) throw Error(`Server exited with status ${status}`);
  }
  return {config, results};
}
