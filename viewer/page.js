const $ = id => document.getElementById(id);
function element(tag, text, style) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (style) node.className = style;
  return node;
}
const labels = {twins:'Duplicate a call',revert:'Split a block',shift:'Move intact'};
const titles = {check:'One possible line. Did the original survive?',choose:'The selection survived in more than one possible place.',carry:'Every matching agrees on the new location.',retire:'No intact path remains. Keep the comment open.'};
let selected = 'twins', current = examples.twins;
function locations(ranges) {
  if (!ranges.length) return 'No intact range';
  const first = ranges.slice(0,4).map(([a,b]) => a === b ? `${a}` : `${a}–${b}`);
  return 'L' + first.join(' or L') + (ranges.length>4 ? ` +${ranges.length-4} more` : '');
}
function show() {
  const report = review(current);
  const full = $('middle').checked;
  const outcome = full ? report.final : report.shortcut;
  const other = full ? report.shortcut : report.final;
  const key = outcome.rule, proof = evidence[key];
  $('topic').textContent = 'Review on v1 · '+locations([current.range]);
  $('versions').replaceChildren();
  for (const [i,lines] of current.versions.entries()) {
    const skip = i===1 && !full;
    const step = i===0 ? {rule:'source',ranges:[current.range]} : i===1 ? report.steps[0] : outcome;
    const card = element('div',undefined,`card ${step.rule}`+(skip?' off':''));
    const caption = element('div',['Original','Intermediate','Latest'][i],'caption');
    caption.append(element('i',`v${i+1}`));
    const listing = element('div',undefined,'lines');
    if (!lines.length) listing.append(element('div','   (empty file)','line'));
    for (const [j,line] of lines.entries()) {
      const marked = !skip && step.ranges.some(([a,b]) => j+1>=a && j+1<=b);
      const split = !skip && step.cause?.kind==='split' && step.cause.insert===j+1;
      const row = element('div',undefined,'line'+(marked?' selected':split?' split selected':''));
      row.append(element('span',String(j+1)),document.createTextNode(line));
      listing.append(row);
    }
    const tail = element('div',undefined,'tail');
    if (skip) tail.textContent='Skipped';
    else tail.append(element('span',i===0?'SELECTED':step.rule.toUpperCase(),'badge'), locations(step.ranges));
    card.append(caption,listing,tail);
    $('versions').append(card);
  }
  const text = element('div');
  const witness = full ? report.steps.findIndex(s => s.cause) : (outcome.cause ? 0 : -1);
  const title = key === 'check' && (outcome.ranges.length !== 1 || current.range[0] !== current.range[1]) ? 'The original selection may have been lost.' : titles[key];
  text.append(element('h2',title));
  if (witness>=0) {
    const cause = (full ? report.steps[witness] : outcome).cause;
    const v = full ? witness+2 : 3;
    const phrase = cause.kind === 'split' ? `A matching can insert v${v} line ${cause.insert} inside the selected block.` : `A matching can omit v${full?v-1:1} line ${cause.line} on the way to v${v}.`;
    text.append(element('p',phrase));
  }
  text.append(element('p',proof.instruction));
  const aside = element('div',undefined,'aside '+other.rule);
  aside.append(element('small',full?'Endpoints only':'With middle revision'),element('span',other.rule.toUpperCase(),'badge'),element('b',locations(other.ranges)));
  $('result').className='verdict '+key;
  $('result').replaceChildren(text,aside);
  $('proofbody').replaceChildren(element('p','This page displays a recorded citation. The receipt checks rule retrieval only. Run npm run replay for live verification.'),element('pre',`Query  ${rules[key]}\nReceipt  ${proof.id}\nBundle  ${proof.digest}\nImage  ${pin.sha256}\nState  ${pin.stateRoot}`));
  for (const el of $('cases').children) el.setAttribute('aria-pressed',String(el.dataset.key===selected));
}
function edit(open) {
  $('editor').hidden = !open;
  $('edit').setAttribute('aria-expanded',String(open));
  $('problem').textContent='';
  if (!open) return;
  $('lo').value = current.range[0]; $('hi').value = current.range[1];
  $('fields').replaceChildren();
  current.versions.forEach((lines,i) => {
    const label = element('label',`Version ${i+1}`);
    const area = element('textarea');
    area.value = lines.join('\n'); area.spellcheck = false; area.maxLength=60000;
    label.append(area); $('fields').append(label);
  });
  $('fields').querySelector('textarea').focus();
}
for (const [key,name] of Object.entries(labels)) {
  const button = element('button',name);
  button.dataset.key = key;
  button.onclick = () => {
    selected = key; current = examples[key]; $('middle').checked = true;
    edit(false); show();
  };
  $('cases').append(button);
}
$('middle').onchange = show;
$('edit').onclick = () => edit($('editor').hidden);
$('cancel').onclick = () => edit(false);
$('editor').onsubmit = e => {
  e.preventDefault();
  const versions = [...$('fields').querySelectorAll('textarea')].map(a => a.value ? a.value.split('\n') : []);
  const input = {versions,range:[$('lo').valueAsNumber,$('hi').valueAsNumber]};
  try { review(input); } catch (err) { $('problem').textContent = err.message; return; }
  current = input; selected = null; $('middle').checked = true; edit(false); show();
};
show();
