'use strict';
// Pin the release we actually shipped. Never substitute the current code with
// an older cache name. The source tree excludes deployment configuration.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const baseline='185ebbf2b839f393752fd2fa7adc63cd752ac28a';
const tree='3ad308a84fa45570c793fd5600dc1a2d6914d66a';
const root=path.resolve(__dirname,'../..');

function deployedShell(temp,config){
 const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']});
 try{git('cat-file','-e',tree)}
 catch{
  if(!process.env.GITHUB_ACTIONS)throw Error('Missing deployed source. Run git fetch --no-tags origin '+baseline);
  // Actions checks out only the tip. Fetch just the pinned public revision.
  git('fetch','--no-tags','--depth=1','origin',baseline);
  assert.equal(git('rev-parse',baseline+'^{tree}').toString().trim(),tree);
 }
 const src=path.join(temp,'deployed-source'),dist=path.join(temp,'deployed-dist');
 fs.mkdirSync(src);
 execFileSync('tar',['-xf','-','-C',src],{input:git('archive','--format=tar',tree)});
 assert.deepEqual(fs.readFileSync(path.join(src,'package-lock.json')),fs.readFileSync(path.join(root,'package-lock.json')),
  'Install the deployed dependencies separately before changing the lockfile');
 fs.symlinkSync(path.join(root,'node_modules'),path.join(src,'node_modules'),'junction');
 const {build,PUBLIC_FILES}=require(path.join(src,'scripts/build.cjs'));
 build(dist,{production:true,config});
 // Switch bytes on the existing origin. Only the original public build is served.
 const files=new Map(PUBLIC_FILES.map(file=>[file,fs.readFileSync(path.join(dist,file))]));
 return file=>{
  if(!files.has(file))throw Error('File outside the deployed shell');
  return files.get(file);
 };
}
module.exports={deployedShell,baseline};
