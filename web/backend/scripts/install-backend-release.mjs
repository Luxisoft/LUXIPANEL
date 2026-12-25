import {checkSource,verify,policy} from './check-backend-release.mjs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {cpSync,renameSync,existsSync,readFileSync} from 'node:fs';
import {probeRelease} from './release-probe.mjs';
import {recordInstallation} from './record-installation.mjs';
const source=checkSource();const built=verify('dist');
if(source.commit!==built.commit)throw Error('release_commit_mismatch');
// Official redeploy never writes a build into live dist. Lock is held by npm redeploy.
const runtime=policy.runtime,stamp=Date.now()+'-'+process.pid,next=runtime+'/dist.next-'+stamp,previous=runtime+'/dist.prev-'+stamp;
// Local loopback probe, no provider credentials (the Luxisoft provider link was retired on 2026-11-26).
const expectedVersion=JSON.parse(readFileSync('dist/package.json','utf8')).version;
// Refuse to restart while a CLI task is running; authenticated CLI sessions on disk are preserved.
try{execFileSync('pgrep',['-u',String(process.getuid()),'-f','codex exec|claude.*--print'],{stdio:'ignore'});throw Error('active_cli_tasks_retry_deploy_later');}catch(error){if(!error.status)throw error;}
await probeRelease();checkSource();cpSync('dist',next,{recursive:true});verify(next);
const restart=()=>execFileSync('node',[runtime+'/scripts/on-demand/restart-app.mjs','luxipanel-backend'],{stdio:'inherit'});
let swapped=false;
try{renameSync(runtime+'/dist',previous);renameSync(next,runtime+'/dist');swapped=true;restart();verify(runtime+'/dist');await probeRelease({expectedVersion});}
catch(error){if(existsSync(previous)){if(existsSync(runtime+'/dist'))renameSync(runtime+'/dist',next+'.failed');renameSync(previous,runtime+'/dist');restart();}throw error;}
// The release is already live: failing to record it must not undo it.
try{recordInstallation(resolve(runtime,'../..'),source);}catch(error){console.error('installation_record_failed',error.message);}
console.log(JSON.stringify({commit:source.commit,artifactHash:built.artifactHash,backup:previous}));
