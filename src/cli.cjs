#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const {snapshot} = require('./snapshot.cjs');
const {analyze} = require('./analyze.cjs');
const {terminal,html,safeText} = require('./report.cjs');

function run(args) {
  let cwd, report, json=false, demo=false, head=false;
  for (let i=0;i<args.length;i++) {
    const arg = args[i];
    if (arg==='--help' || arg==='-h') {
      console.log('Usage: stagedrift [--head | --demo] [--json] [--report NEW.html] [directory]\n'+
        'Default snapshot is the Git index. Exit 0 clear, 1 findings, 2 invalid input or error.');
      return 0;
    }
    if (arg==='--json') json=true;
    else if (arg==='--head') head=true;
    else if (arg==='--demo') demo=true;
    else if (arg==='--report') {
      report = args[++i];
      if (!report || !/\.html$/i.test(report)) throw Error('Specify a new .html file after --report.');
    } else if (arg.startsWith('-') || cwd) throw Error('Unexpected argument '+arg);
    else cwd=arg;
  }
  if (demo && (head||cwd)) throw Error('Use --demo without a directory or --head.');
  const result = analyze(demo ? require('../examples/demo.cjs')() : snapshot(cwd||process.cwd(),head));
  if (report) fs.writeFileSync(report,html(result),{flag:'wx',mode:0o600});
  console.log(json ? JSON.stringify(result,null,2) : terminal(result));
  return !demo && result.issues.length ? 1 : 0;
}
try { process.exitCode = run(process.argv.slice(2)); }
catch (err) { console.error('StageDrift: '+safeText(err.message)); process.exitCode = 2; }
