'use strict';
const fs=require('node:fs');
const path=require('node:path');
function readConfig(env=process.env){
 const url=env.SUPABASE_URL,key=env.SUPABASE_PUBLISHABLE_KEY;
 if(!url&&!key)return null;
 if(!url||!key)throw Error('Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY together.');
 const parsed=new URL(url);
 if(parsed.protocol!=='https:'||!parsed.hostname.endsWith('.supabase.co')||parsed.username||parsed.password||parsed.search||parsed.hash||!['','/'].includes(parsed.pathname))throw Error('Use the HTTPS Supabase project URL.');
 if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))throw Error('Only a browser-safe sb_publishable_ key is allowed. Never use a secret/service-role key.');
 return {url:parsed.origin,publishableKey:key};
}
function localEnvironment(){
 const values={};const file=path.resolve(__dirname,'../.env.local');
 if(fs.existsSync(file))for(const line of fs.readFileSync(file,'utf8').split(/\r?\n/)){const i=line.indexOf('=');if(i>0&&!line.startsWith('#'))values[line.slice(0,i).trim()]=line.slice(i+1).trim();}
 return {...values,...process.env};
}
module.exports={readConfig,localEnvironment};
