'use strict';
const ts = require('typescript');
const posix = require('node:path').posix;
const {source,localMatches} = require('./snapshot.cjs');
const fold = name => name.normalize('NFC').toLowerCase();
const extensions = ['.ts','.tsx','.js','.jsx','.mts','.mjs','.cts','.cjs','.json','.d.ts'];

function imports(file,code) {
  const ast = ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true);
  const refs = [];
  function walk(n) {
    let spec;
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) spec = n.moduleSpecifier;
    else if (ts.isImportTypeNode(n) && ts.isLiteralTypeNode(n.argument))
      spec = n.argument.literal;
    else if (ts.isImportEqualsDeclaration(n) && ts.isExternalModuleReference(n.moduleReference))
      spec = n.moduleReference.expression;
    else if (ts.isCallExpression(n) && (n.expression.kind===ts.SyntaxKind.ImportKeyword ||
            (ts.isIdentifier(n.expression) && n.expression.text==='require'))) spec = n.arguments[0];
    if (spec && ts.isStringLiteralLike(spec)) {
      const {line,character} = ast.getLineAndCharacterOfPosition(spec.getStart(ast));
      refs.push({file,line:line+1,column:character+1,spec:spec.text});
    }
    ts.forEachChild(n,walk);
  }
  walk(ast);
  return refs;
}
function aliases(sources,notes) {
  const name = ['tsconfig.json','jsconfig.json'].find(f=>sources.has(f));
  if (!name) return [];
  const {config,error} = ts.parseConfigFileTextToJson(name,sources.get(name));
  if (error || !config) throw Error('Cannot parse '+name);
  if (config.extends) notes.push('Inherited compiler options are not loaded.');
  const {baseUrl='.',paths={}} = config.compilerOptions || {};
  const list = [];
  for (const [key,values] of Object.entries(paths)) {
    if (key==='*') {
      notes.push('Skipped catch-all paths rule to avoid treating packages as local files.');
      continue;
    }
    if (typeof baseUrl!=='string' || !Array.isArray(values) || !values.length || key.split('*').length>2 ||
        values.some(v=>typeof v!=='string' || v.split('*').length>2)) {
      notes.push('Skipped unsupported alias '+key);
      continue;
    }
    const [before,after] = key.split('*');
    list.push({before,after,values,baseUrl});
  }
  return list.sort((a,b)=>Number(a.after!==undefined)-Number(b.after!==undefined) || b.before.length-a.before.length);
}
function resolveBases(ref,rules) {
  const spec = ref.spec.split('?')[0];
  if (/^\.\.?(\/|$)/.test(spec)) return [posix.join(posix.dirname(ref.file),spec)];
  for (const {before,after,values,baseUrl} of rules) {
    if (after===undefined ? spec!==before :
        !(spec.startsWith(before) && spec.endsWith(after) && spec.length>=before.length+after.length)) continue;
    const match = after===undefined ? '' : spec.slice(before.length,spec.length-after.length);
    return values.map(v=>posix.join(baseUrl,v.replace('*',()=>match)));
  }
  return [];
}
function candidates(base) {
  const path = base.replace(/\/$/,'');
  if (posix.isAbsolute(path) || /^(\.\.(\/|$)|[a-z]:)/i.test(path) || /[\\\0]/.test(path)) return [];
  const result = [path];
  const subs = {'.js':['.ts','.tsx','.d.ts','.jsx'],'.jsx':['.tsx','.d.ts'],'.cjs':['.cts','.d.cts'],'.mjs':['.mts','.d.mts']};
  const ext = posix.extname(path);
  for (const suffix of subs[ext] || []) result.push(path.slice(0,-ext.length)+suffix);
  for (const suffix of extensions) result.push(path+suffix,posix.join(path,'index'+suffix));
  return result;
}

function analyze(snap) {
  const {files,sources,root,mode} = snap;
  const notes = [], rules = aliases(sources,notes), issues = [], pending = [];
  const lower = new Map(), seen = new Map(), reported = new Set();
  let scanned = 0, checked = 0, skipped = 0;
  for (const file of files) {
    lower.set(fold(file),file);
    let prefix = '';
    for (const part of file.split('/')) {
      prefix += (prefix?'/':'')+part;
      const key = fold(prefix), other = seen.get(key);
      if (other && other!==prefix && !reported.has(prefix)) {
        issues.push({kind:'collision',file:prefix,target:other});
        reported.add(prefix);
        break;
      }
      seen.set(key,prefix);
    }
  }
  for (const [file,code] of sources) {
    if (!source.test(file)) continue;
    scanned++;
    for (const ref of imports(file,code)) {
      const choices = resolveBases(ref,rules).flatMap(candidates);
      if (!choices.length) { skipped++; continue; }
      checked++;
      if (choices.some(p=>files.has(p))) continue;
      const near = choices.find(p=>lower.has(fold(p)));
      if (near) issues.push({...ref,kind:'case',target:lower.get(fold(near))});
      else pending.push({ref,choices});
    }
  }
  const local = root ? localMatches(root,new Set(pending.flatMap(p=>p.choices))) : snap.local || new Map();
  for (const {ref,choices} of pending) {
    const match = choices.find(p=>local.has(p));
    issues.push({...ref,kind:local.get(match)||'missing',target:match||choices[0]});
  }
  issues.sort((a,b)=>a.file.localeCompare(b.file,'en') || (a.line||0)-(b.line||0));
  return {mode,scanned,checked,skipped,issues,notes};
}
module.exports = {analyze,imports,candidates};
