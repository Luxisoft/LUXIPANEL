import {createHash} from 'node:crypto';import {verify} from './check-backend-release.mjs';
import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {execFileSync} from 'node:child_process';import {checkSource,assertContracts,policy} from './check-backend-release.mjs';
test('refuses a build inside live runtime before any compilation',()=>assert.throws(()=>checkSource(policy.runtime),/runtime_forbidden/));
test('rejects missing provider/resource contracts even if server could return 200',()=>{const root=mkdtempSync(join(tmpdir(),'release-contract-'));try{for(const [file,patterns] of Object.entries(policy.contracts)){mkdirSync(join(root,file,'..'),{recursive:true});writeFileSync(join(root,file),patterns.join('\n'));}assert.doesNotThrow(()=>assertContracts(root));const file=Object.keys(policy.contracts)[0];writeFileSync(join(root,file),'healthy');assert.throws(()=>assertContracts(root),/required_contract_missing/);}finally{rmSync(root,{recursive:true});}});
test('rejects uncommitted changes in source',()=>{const root=mkdtempSync(join(tmpdir(),'release-source-'));try{execFileSync('git',['init',root],{stdio:'ignore'});mkdirSync(join(root,...policy.component.split('/')),{recursive:true});writeFileSync(join(root,'dirty'),'unpublished');assert.throws(()=>checkSource(join(root,policy.component)),/dirty_source/);}finally{rmSync(root,{recursive:true});}});
test('detects changed artifact bytes before activation',()=>{const root=mkdtempSync(join(tmpdir(),'release-artifact-'));try{const files={};for(const [file,patterns] of Object.entries(policy.contracts)){mkdirSync(join(root,file,'..'),{recursive:true});const bytes=patterns.join('\n');writeFileSync(join(root,file),bytes);files[file]=createHash('sha256').update(bytes).digest('hex');}const artifactHash=createHash('sha256').update(JSON.stringify(files)).digest('hex');writeFileSync(join(root,'.backend-release.json'),JSON.stringify({repository:policy.repo,branch:policy.branch,files,artifactHash}));assert.doesNotThrow(()=>verify(root));writeFileSync(join(root,Object.keys(files)[0]),'tampered');assert.throws(()=>verify(root),/artifact_mismatch/);}finally{rmSync(root,{recursive:true});}});
import {checkCiSource} from './check-backend-release.mjs';
const ciRepo=(origin)=>{const root=mkdtempSync(join(tmpdir(),'release-ci-'));const g=(...a)=>execFileSync('git',['-C',root,'-c','user.name=ci','-c','user.email=ci@example.invalid',...a],{stdio:'ignore'});g('init','-q');mkdirSync(join(root,...policy.component.split('/')),{recursive:true});writeFileSync(join(root,policy.component,'source.ts'),'export {}\n');g('add','.');g('commit','-qm','source');g('remote','add','origin',origin);return {root,cwd:join(root,policy.component)};};
const ciEnv={GITHUB_ACTIONS:'true',GITHUB_REPOSITORY:policy.repo,GITHUB_BASE_REF:'main'};
test('accepts the workflow checkout of this repository in GitHub Actions and marks it as ci',()=>{const {root,cwd}=ciRepo('https://github.com/'+policy.repo);try{assert.deepEqual({...checkCiSource(cwd,ciEnv),commit:'-'},{commit:'-',repository:policy.repo,branch:'main',ci:true});}finally{rmSync(root,{recursive:true});}});
test('keeps the strict server check for the same workflow checkout',()=>{const {root,cwd}=ciRepo('https://github.com/'+policy.repo);try{assert.throws(()=>checkSource(cwd),/wrong_repository/);}finally{rmSync(root,{recursive:true});}});
test('refuses the ci check outside GitHub Actions, for another repository or a dirty tree',()=>{const {root,cwd}=ciRepo('https://github.com/'+policy.repo+'.git');try{assert.throws(()=>checkCiSource(cwd,{...ciEnv,GITHUB_ACTIONS:undefined}),/ci_only/);assert.throws(()=>checkCiSource(cwd,{...ciEnv,GITHUB_REPOSITORY:'someone/fork'}),/wrong_repository/);writeFileSync(join(root,'dirty'),'x');assert.throws(()=>checkCiSource(cwd,ciEnv),/dirty_source/);}finally{rmSync(root,{recursive:true});}});
test('refuses the ci check inside the live runtime',()=>assert.throws(()=>checkCiSource(policy.runtime,ciEnv),/runtime_forbidden/));
test('never activates an artifact built in GitHub Actions',()=>{const root=mkdtempSync(join(tmpdir(),'release-ci-artifact-'));try{const files={};const artifactHash=createHash('sha256').update(JSON.stringify(files)).digest('hex');writeFileSync(join(root,'.backend-release.json'),JSON.stringify({repository:policy.repo,branch:policy.branch,ci:true,files,artifactHash}));assert.throws(()=>verify(root),/manifest_origin/);}finally{rmSync(root,{recursive:true});}});

test('a deploy records the installed commit and keeps the rest of the state',async()=>{
 const {recordInstallation}=await import('./record-installation.mjs');
 const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'lxp-record-')),file=path.join(root,'.releases/state.json');
 try{
  recordInstallation(root,{branch:'developer',commit:'a'.repeat(40)});
  const previous={branch:'developer',commit:'b'.repeat(40),path:'/old'};
  fs.writeFileSync(file,JSON.stringify({installed:{tag:'v1.0.0',commit:'a'.repeat(40),modules:[{id:'demo'}]},previous}));
  recordInstallation(root,{branch:'developer',commit:'c'.repeat(40)});
  assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),{installed:{branch:'developer',commit:'c'.repeat(40),path:root,modules:[{id:'demo'}]},previous});
  fs.writeFileSync(file,'{broken');
  assert.throws(()=>recordInstallation(root,{branch:'developer',commit:'d'.repeat(40)}));
  assert.equal(fs.readFileSync(file,'utf8'),'{broken');
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
