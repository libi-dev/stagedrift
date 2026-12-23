'use strict';
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const source = /\.(?:[mc]?[jt]s|[jt]sx)$/i;
const decoder = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true});
const limit = 64 * 1024 * 1024;

function git(cwd, args, input, accepted = [0]) {
  const result = spawnSync('git', ['--no-optional-locks','-c','core.fsmonitor=false',...args], {
    cwd, input, windowsHide:true, maxBuffer:limit+2*1024*1024,
    env:{...process.env, GIT_OPTIONAL_LOCKS:'0', GIT_NO_LAZY_FETCH:'1', GIT_TERMINAL_PROMPT:'0'}
  });
  if (result.error) throw result.error;
  if (!accepted.includes(result.status))
    throw Error(result.stderr.toString().trim() || 'Cannot read Git snapshot.');
  return result.stdout;
}
function snapshot(cwd, head=false) {
  const root = decoder.decode(git(cwd,['rev-parse','--show-toplevel'])).replace(/\r?\n$/,'');
  const args = head ? ['ls-tree','-r','-z','HEAD'] : ['ls-files','--stage','-z'];
  const records = decoder.decode(git(root,args)).split('\0').filter(Boolean);
  const files = new Set(), read = new Map();
  for (const row of records) {
    const cut = row.indexOf('\t'), name = row.slice(cut+1);
    const [mode,a,b] = row.slice(0,cut).split(' ');
    if (!head && b !== '0') throw Error('Resolve merge conflicts before checking the index.');
    if (!/^100(644|755)$/.test(mode)) continue;
    files.add(name);
    if (source.test(name) || /^(ts|js)config\.json$/.test(name)) read.set(name,head ? b : a);
  }
  const sources = new Map();
  if (read.size) {
    const ids = Array.from(new Set(read.values())), request = ids.join('\n')+'\n';
    const headers = git(root,['cat-file','--batch-check'],request).toString().trim().split('\n');
    const sizes = headers.map((h,i)=>{
      const [id,type,size] = h.split(' ');
      if (id !== ids[i] || type !== 'blob' || !/^\d+$/.test(size)) throw Error('Missing Git blob. Use a complete local clone.');
      if (+size > 2*1024*1024) throw Error('Source exceeds 2 MiB in Git object '+id);
      return +size;
    });
    let bytes = 0;
    const lengths = new Map(ids.map((id,i)=>[id,sizes[i]]));
    for (const id of read.values()) bytes += lengths.get(id);
    if (bytes > limit || read.size > 20000) throw Error('Limit exceeded. Check up to 20,000 sources and 64 MiB.');
    const batch = git(root,['cat-file','--batch'],request);
    let offset = 0;
    const blobs = new Map();
    ids.forEach((id,i)=>{
      const end = batch.indexOf(10,offset);
      if (end < 0 || batch.toString('ascii',offset,end) !== id+' blob '+sizes[i]) throw Error('Invalid Git batch response.');
      const data = batch.subarray(end+1,end+1+sizes[i]);
      offset = end+sizes[i]+2;
      if (batch[offset-1] !== 10 || data.includes(0)) throw Error('Invalid source blob '+id);
      blobs.set(id,decoder.decode(data));
    });
    for (const [name,id] of read) sources.set(name,blobs.get(id));
  }
  return {files,sources,mode:head?'HEAD':'index',root};
}

// Inspect directory entries only. No reads of untracked source content.
function localMatches(root,names) {
  const present = new Map(), dirs = new Map();
  for (const name of names) {
    let dir = root;
    const parts = name.split('/');
    if (parts.some(p=>!p || p==='.' || p==='..' || /[\\:\0]/.test(p) || p.toLowerCase()==='.git')) continue;
    for (let i=0;i<parts.length;i++) {
      const part = parts[i];
      if (!dirs.has(dir)) {
        try { dirs.set(dir,new Map(fs.readdirSync(dir,{withFileTypes:true}).map(d=>[d.name,d]))); }
        catch (e) {
          if (!['ENOTDIR','ENOENT'].includes(e.code)) throw e;
          dirs.set(dir,new Map());
        }
      }
      const entry = dirs.get(dir).get(part);
      if (!entry || entry.isSymbolicLink()) break;
      if (i===parts.length-1 && entry.isFile()) present.set(name,'local-only');
      if (!entry.isDirectory()) break;
      dir = path.join(dir,part);
    }
  }
  if (present.size) {
    const ignored = git(root,['check-ignore','--no-index','--stdin','-z'],Array.from(present.keys()).join('\0')+'\0',[0,1]);
    for (const name of decoder.decode(ignored).split('\0')) if (present.has(name)) present.set(name,'ignored');
  }
  return present;
}
module.exports = {source,snapshot,localMatches};
