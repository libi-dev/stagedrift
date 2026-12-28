'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync, spawnSync} = require('node:child_process');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const {analyze,imports} = require('../src/analyze.cjs');
const {snapshot} = require('../src/snapshot.cjs');
const {html} = require('../src/report.cjs');
const demo = require('../examples/demo.cjs');

test('AST finds literal imports without scanning prose',()=>{
  const refs=imports('app.tsx',[
    '// import "./wrong";',
    'const x = "require(1234)";',
    'import foo = require("./a");',
    'export {b} from "./b";',
    'const c=import("./c");',
    'const d=require(`./d`);',
    'const e=import("./e/"+name);'
  ].join('\n'));
  assert.deepEqual(refs.map(r=>r.spec),['./a','./b','./c','./d']);
  assert.equal(refs[0].line,3);
});
test('aliases, index modules, emitted extensions and assets',()=>{
  const sources = new Map([
    ['tsconfig.json','{/*ok*/"compilerOptions":{"baseUrl":"src","paths":{"@/*":["*"],"@/lib/*":["utils/*"],"logo":["logo.svg"]}}}'],
    ['src/app.ts','import "@/lib/User.js"; import "./ui"; import "./mod.mjs"; import "logo"; import "./icon.png?raw"; import "lodash";']
  ]);
  const files = new Set([...sources.keys(),'src/ui/index.tsx','src/utils/User.ts','src/mod.mts','src/logo.svg','src/icon.png']);
  const result = analyze({sources,files});
  assert.deepEqual(result.issues,[]);
  assert.equal(result.checked,5);
  assert.equal(result.skipped,1);
});
test('catch-all rules leave external packages alone and emit a note',()=>{
  const sources = new Map([['tsconfig.json','{"compilerOptions":{"paths":{"*":["src/*"]}}}'],
    ['src/app.ts','import "lodash";']]);
  const result = analyze({sources,files:new Set(sources.keys())});
  assert.equal(result.skipped,1);
  assert.equal(result.issues.length,0);
  assert.match(result.notes[0],/catch-all/);
});
test('case collisions include directories and unicode',()=>{
  const files = new Set(['app/UI/Nav.ts','app/ui/Main.ts','résumé.ts','re\u0301sume\u0301.ts']);
  const {issues} = analyze({sources:new Map(),files});
  assert.deepEqual(issues.map(i=>i.kind),['collision','collision']);
});
test('report escapes path and specifier text',()=>{
  const example=demo();
  const r=analyze(example);
  assert.deepEqual(r.issues.map(i=>i.kind).sort(),['case','ignored','local-only','missing']);
  r.issues[0].file='<svg onload=alert(1)>';
  r.issues[0].spec='</script><script>bad()</script>';
  assert.doesNotMatch(html(r),/<svg onload|<script>bad/);
});
function repo(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(),'stage drift '));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const git = (...args)=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@localhost','-c','commit.gpgSign=false',...args],{cwd,windowsHide:true});
  const write = (f,s)=>fs.writeFileSync(path.join(cwd,f),s);
  git('init','-q');
  const run = (...args)=>spawnSync(process.execPath,[path.resolve(__dirname,'../src/cli.cjs'),...args],{cwd,encoding:'utf8',windowsHide:true});
  return {git,write,cwd,run};
}
test('Git index and HEAD differ. Unstaged repairs do not hide the error',t=>{
  const {git,write,cwd,run}=repo(t);
  write('main.ts','import "./Thing";');
  write('Thing.ts','export const id=1;');
  git('add','.');
  git('commit','-qm','clean');
  write('main.ts','import "./thing";');
  git('add','main.ts');
  write('main.ts','import "./Thing";');
  const status = git('status','--porcelain');
  const idx = analyze(snapshot(cwd));
  assert.equal(idx.issues[0].target,'Thing.ts');
  assert.equal(idx.issues[0].kind,'case');
  assert.deepEqual(analyze(snapshot(cwd,true)).issues,[]);
  assert.deepEqual(status,git('status','--porcelain'));
  const result = run('--json','--report','report.html');
  assert.equal(result.status,1,result.stderr);
  assert.equal(JSON.parse(result.stdout).issues[0].kind,'case');
  assert.equal(run('--head').status,0);
  assert.equal(run('--report','report.html').status,2);
});
test('keeps ignored and local files out of results except for their path',t=>{
  const {git,write,cwd}=repo(t);
  write('.gitignore','config.ts\n');
  write('config.ts','SECRET_CONTENT');
  write('user image.svg','example');
  write('main.ts','import "./config"; import "./user image.svg"; import "./absent";');
  git('add','main.ts','.gitignore');
  const result = analyze(snapshot(cwd));
  assert.deepEqual(result.issues.map(i=>i.kind),['ignored','local-only','missing']);
  assert.doesNotMatch(JSON.stringify(result),/SECRET_CONTENT/);
});
test('type queries use the same path checks as runtime imports',()=>{
  const sources = new Map([['app.ts', 'type A = import("./types").A;\ntype B = typeof import("./Extra");']]);
  const files = new Set(['app.ts','types.d.ts','extra.ts']);
  const result = analyze({sources,files});
  assert.equal(result.checked,2);
  assert.deepEqual(result.issues.map(i=>[i.kind,i.target,i.line]),[['case','extra.ts',2]]);
});
test('a staged deletion can break an importer that did not change',t=>{
  const {git,write,cwd,run}=repo(t);
  write('entry.ts','export * from "./shared";');
  write('shared.ts','export const name="shared";');
  git('add','entry.ts','shared.ts');
  git('commit','-qm','base');
  git('rm','--cached','shared.ts');
  const result=analyze(snapshot(cwd));
  assert.equal(result.issues[0].kind,'local-only');
  assert.equal(result.issues[0].file,'entry.ts');
  assert.equal(run('--head').status,0);
  assert.equal(run().status,1);
});
test('a nested invocation sees the staged config and ignores an unstaged alias change',t=>{
  const {git,write,cwd}=repo(t);
  const sub=path.join(cwd,'source folder');
  fs.mkdirSync(sub);
  write('tsconfig.json','{"compilerOptions":{"paths":{"@/*":["source folder/*"]}}}');
  write('source folder/page.ts','import "@/widget";');
  write('source folder/Widget.ts','export {};');
  git('add','.');
  write('tsconfig.json','{}');
  const r=analyze(snapshot(sub));
  assert.equal(r.issues[0].kind,'case');
  assert.equal(r.issues[0].target,'source folder/Widget.ts');
});
test('demo and invalid CLI invocations use predictable exit codes',t=>{
  const {run}=repo(t);
  const d=run('--demo','--json');
  assert.equal(d.status,0);
  assert.equal(JSON.parse(d.stdout).issues.length,4);
  assert.equal(run('--demo','--head').status,2);
  assert.equal(run('--report','foo.txt').status,2);
  assert.equal(run('--unknown').status,2);
});
