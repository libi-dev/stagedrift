'use strict';
const hints = {
  'case':['Wrong case','Match the import to the spelling recorded in Git, including each directory.'],
  'collision':['Case collision','Choose distinct names for these two paths on case-insensitive disks.'],
  'missing':['Missing target','Check for a moved module, a stale import or an asset generated during the build.'],
  'ignored':['Ignored file','The local file matches an ignore rule. Check the build step and keep secrets out of Git.'],
  'local-only':['Local only','The file exists on disk but is absent from this snapshot. Check staged deletions and untracked files.']
};
const location = i => i.file+(i.line ? ':'+i.line+':'+i.column : '');
const safeText = value => String(value).replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,
  c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const esc = v=>safeText(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function terminal(r) {
  const lines = ['StageDrift / '+r.mode+'   '+r.scanned+' files   '+r.checked+' imports checked   '+r.issues.length+' findings'];
  for (const i of r.issues) {
    lines.push('',safeText(location(i))+'   ['+i.kind+'] '+safeText(i.spec||'')+' → '+safeText(i.target),'  '+hints[i.kind][1]);
  }
  for (const note of r.notes) lines.push(safeText(note));
  lines.push('',r.skipped+' external or unsupported literal imports skipped.');
  return lines.join('\n');
}
function html(r) {
  const choices = Object.entries(hints).map(([k,[v]])=>{
    const count = r.issues.filter(i=>i.kind===k).length;
    return count ? '<option value="'+k+'">'+v+' ('+count+')</option>' : '';
  }).join('');
  const rows = r.issues.map(i=>'<article data-kind="'+i.kind+'"><div><b>'+hints[i.kind][0]+'</b></div>'+
    '<div><strong>'+esc(location(i))+'</strong><p><code>'+esc(i.spec||i.file)+'</code> <span>→</span> <code>'+esc(i.target)+
    '</code></p><small>'+hints[i.kind][1]+'</small></div></article>').join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>StageDrift · Import report</title>
<meta name="description" content="Catch missing imports and filename case mismatches before Linux CI fails. Check staged JavaScript and TypeScript against the Git index or HEAD.">
<style>
*{box-sizing:border-box}body{background:#101721;color:#ecf3ff;margin:0;font:15px/1.48 system-ui,sans-serif}
main{width:min(1060px,92%);margin:auto}header,nav,section{display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap}
header{padding:28px 0 24px;border-bottom:1px solid #2e3a4b;color:#9fbbdc}
header strong{display:flex;gap:10px;align-items:center;color:#f6f8fc;font-size:21px;letter-spacing:-.6px}
svg{background:#9dedce;border-radius:8px;padding:6px}section{padding:32px 0}h1{font-size:clamp(24px,4vw,38px);letter-spacing:-1px;margin:0 0 6px}
small,footer{font:14px/1.55 system-ui;color:#aabaCF}section div+div{display:flex;gap:25px}em{display:block;color:#9dedce;font:600 26px monospace}
nav{gap:9px;justify-content:flex-start;margin-bottom:12px}input,select{max-width:100%;background:#172230;border:1px solid #35465d;color:inherit;font:inherit;padding:9px 14px;border-radius:7px}
input{width:310px}input::placeholder{color:#adbad0}output{margin-left:auto;color:#aabacf}
article{display:grid;grid-template-columns:165px 1fr;gap:10px;padding:21px 25px;background:#192432;border:1px solid #303e50;margin-top:9px;border-radius:10px;overflow-wrap:anywhere}
article[hidden]{display:none}b{display:inline-block;padding:4px 10px;background:#462f36;font-size:13px;color:#ffb2ac;border-radius:6px}
[data-kind=case] b{background:#453a2c;color:#ffcd82}[data-kind=ignored] b,[data-kind=local-only] b{background:#253957;color:#a8caff}
article strong,code{font:600 15px/1.5 ui-monospace,Consolas,monospace}p{margin:5px 0}code{font-weight:400;color:#bbcff1}span{color:#9dedce;padding:0 8px}
footer{padding:18px 0 35px} @media(max-width:640px){article{grid-template-columns:1fr;padding:16px}input{width:100%}section{padding:22px 0}}
</style></head><body><main>
<header><strong><svg width="35" height="35" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5v14M5 13h7l6-7m-6 0h6v6" stroke="#142135" fill="none" stroke-width="2.5"/></svg>StageDrift</strong>Git snapshot / `+esc(r.mode)+`</header>
<section><div><h1>`+r.issues.length+` import finding`+(r.issues.length===1?'':'s')+`</h1>
<small>Local JS and TS imports checked against Git paths</small></div><div><small><em>`+r.scanned+`</em>Files read</small><small><em>`+r.checked+`</em>Checked</small><small><em>`+r.skipped+`</em>Skipped</small></div></section>
<nav><input type="search" id="q" aria-label="Search by path" placeholder="Search paths and imports"><select id="filter" aria-label="Finding type"><option value="">All findings</option>`+choices+`</select><output id="count"></output></nav>
`+rows+`<footer>Skipped counts include external and unsupported literal imports. `+r.notes.map(esc).join(' ')+`</footer></main>
<script>
const q=document.querySelector('#q'), kind=document.querySelector('#filter'), nodes=document.querySelectorAll('article');
function update(){
 let count=0;
 for(const node of nodes){
  node.hidden=Boolean((kind.value && node.dataset.kind!==kind.value) || !node.innerText.toLowerCase().includes(q.value.toLowerCase()));
  if(!node.hidden)count++;
 }
 document.querySelector('output').textContent=count+' of '+nodes.length+' shown';
}
q.oninput=kind.onchange=update;update();
</script></body></html>`;
}
module.exports = {terminal,html,safeText};
