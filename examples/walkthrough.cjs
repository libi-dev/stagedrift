'use strict';
// Build the offline walkthrough from the same analyzer and renderer as the CLI.
const fs = require('node:fs');
const path = require('node:path');
const {analyze} = require('../src/analyze.cjs');
const {html} = require('../src/report.cjs');
const makeDemo = require('./demo.cjs');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const initial = makeDemo();
const app = 'src/App.tsx';
const before = initial.sources.get(app);
const after = before.replace('@/ui/navbar','@/ui/Navbar');
function scan(staged) {
  const snapshot = makeDemo();
  snapshot.sources.set(app,staged);
  const result = analyze(snapshot);
  const issue = result.issues.find(i=>i.file===app);
  return {issue,remaining:result.issues.length};
}
const states = [[before,before],[after,before],[after,after]].map(([editor,index])=>({
  editor:editor.split('\n')[1], index:index.split('\n')[1], ...scan(index)
}));
if (states[0].issue?.kind!=='case' || states[1].issue?.kind!=='case' || states[2].issue)
  throw Error('The fixture no longer demonstrates a staged case mismatch.');
const walk = read('examples/walkthrough.html').replace('/*SCANS*/',()=>JSON.stringify(states).replaceAll('<','\\u003c'));
const document = html(analyze(initial)).replace('<body>',()=>'<body class="walking">'+walk);
fs.writeFileSync(path.join(root,'docs/demo.html'),document+'\n<!--\n'+read('LICENSE')+'\n-->\n');
