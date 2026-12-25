import {readFileSync,renameSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
// The panel compares GitHub branches with `installed.commit`; a deploy that does not
// record it keeps announcing changes that are already running.
export function recordInstallation(root,{branch,commit}){
 const file=join(root,'.releases','state.json');let state={};
 try{state=JSON.parse(readFileSync(file,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;mkdirSync(join(root,'.releases'),{recursive:true,mode:0o700});}
 // `previous` belongs to the release manager: it points to a directory it can restore.
 const next={...state,installed:{branch,commit,path:root,modules:state.installed?.modules??[]}};
 const temporary=file+'.'+process.pid;
 writeFileSync(temporary,JSON.stringify(next,null,2)+'\n',{mode:0o600});renameSync(temporary,file);
}
