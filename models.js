const path=require('node:path');
const os=require('node:os');
const fs=require('node:fs/promises');
const {spawn,execFile}=require('node:child_process');
const {createInterface}=require('node:readline');
const agy=require('./antigravity');

const levels=['none','minimal','low','medium','high','xhigh','max','ultra','persistent'];
const allowed={
  codex:levels,claude:['low','medium','high','xhigh','max'],
  agy:['none','low','medium','high','xhigh','max'],api:['none','minimal','low','medium','high','xhigh']
};
function effortFor(a){
  // Old forms saved a hidden Codex field for every provider. Only opt in on other providers.
  if(a.provider!=='codex'&&a.effortProvider!==a.provider)return;
  if(!a.provider)return;
  if(!a.effort)return a.provider==='codex'?'low':undefined;
  if(a.effort==='default'||(a.provider==='codex'&&a.effort==='legacy'))return;
  if(!Object.hasOwn(allowed,a.provider)||!allowed[a.provider].includes(a.effort))throw Error('Unsupported reasoning effort');
  if(a.provider==='agy'){
    const suffix=a.model?.match(/-(none|low|medium|high|xhigh|max)$/)?.[1];
    if(suffix&&suffix!==a.effort)throw Error('Model and effort do not match');
    if(suffix)return;
  }
  if(a.provider==='api'&&a.protocol==='anthropic')return;
  return a.effort;
}
function headersFor(a,key){
  const h={'Content-Type':'application/json'};
  if(a.protocol==='anthropic'){
    h['anthropic-version']='2023-06-01';
    if(key)h['x-api-key']=key;
  }else if(key)h.Authorization='Bearer '+key;
  return h;
}
function normalize(rows,provider){
  const models=new Map();
  for(const r of rows){
    const id=r?.model||r?.slug||r?.id;
    if(typeof id!=='string'||!id.trim()||id.length>250||r.hidden||r.visibility==='hide')continue;
    const name=String(r.displayName||r.display_name||r.name||id).slice(0,150);
    const raw=r.supportedReasoningEfforts||r.supported_reasoning_levels||[];
    const options=Array.isArray(raw)?raw.map(e=>e?.reasoningEffort||e?.effort||e):[];
    const efforts=(allowed[provider]||[]).filter(e=>options.includes(e));
    models.set(id,{id,name,efforts,isDefault:!!r.isDefault});
  }
  if(!models.size)throw Error('Empty model list');
  return [...models.values()];
}

function listCodex(file,start=spawn){
  return new Promise((resolve,reject)=>{
    const child=start('chcp 65001 >nul && "%AGENT_COMPANY_CLI%" app-server --listen stdio://',[],
      {shell:true,windowsHide:true,cwd:os.tmpdir(),env:{...process.env,AGENT_COMPANY_CLI:file}});
    let done=false,id=1;
    const rows=[],seen=new Set();
    const timer=setTimeout(()=>finish(Error('Model list timed out')),15000);
    function finish(error,models){
      if(done)return;
      done=true;clearTimeout(timer);child.stdin.end();
      setTimeout(()=>{
        if(child.pid&&child.exitCode===null)execFile(path.join(process.env.SystemRoot,'System32','taskkill.exe'),
          ['/pid',String(child.pid),'/T','/F'],{windowsHide:true,timeout:7000},()=>{});
      },1000).unref();
      if(error)reject(error);else resolve(models);
    }
    child.on('error',finish);
    child.stdin.on('error',finish);
    child.stderr.resume();
    child.once('close',()=>finish(Error('Codex exited')));
    const send=(method,params,id)=>child.stdin.write(JSON.stringify({method,params,id})+'\n');
    createInterface({input:child.stdout,crlfDelay:Infinity}).on('line',line=>{
      if(done)return;
      let msg;
      try{msg=JSON.parse(line);}catch{return;}
      if(msg?.id!==id||msg.method)return;
      if(msg.error)return finish(Error('Codex model/list unavailable'));
      if(id===1)send('initialized');
      else{
        if(!Array.isArray(msg.result?.data))return finish(Error('Invalid model list'));
        rows.push(...msg.result.data);
        if(!msg.result.nextCursor){
          try{finish(null,normalize(rows,'codex'));}catch(e){finish(e);}
          return;
        }
        if(seen.has(msg.result.nextCursor))return finish(Error('Repeated cursor'));
        seen.add(msg.result.nextCursor);
      }
      send('model/list',{limit:100,cursor:id===1?null:msg.result.nextCursor,includeHidden:false},++id);
    });
    send('initialize',{clientInfo:{name:'agent_company',version:require('./package.json').version}},id);
  });
}

async function apiModels(a,key,fetcher=fetch){
  const url=new URL(a.url);
  if(!/\/(chat\/completions|messages)\/?$/.test(url.pathname))throw Error('Expected /chat/completions or /messages');
  url.pathname=url.pathname.replace(/\/(chat\/completions|messages)\/?$/,'/models');
  url.search='';url.hash='';
  const signal=AbortSignal.timeout(16000),rows=[],seen=new Set();
  for(;;){
    const response=await fetcher(url.href,{headers:headersFor(a,key),signal,redirect:'error'});
    if(!response.ok)throw Error('HTTP '+response.status);
    const page=await response.json();
    if(!Array.isArray(page?.data))throw Error('Invalid model list');
    rows.push(...page.data);
    if(!page.has_more||!page.last_id||seen.has(page.last_id))break;
    seen.add(page.last_id);url.searchParams.set('after_id',page.last_id);
  }
  return normalize(rows,'api');
}

async function localModels(provider,findCLI){
  if(provider==='agy')return {source:'cli',models:normalize(await agy.account('models'),'agy')};
  if(provider==='codex'){
    try{return {source:'cli',models:await listCodex(await findCLI('codex'))};}
    catch{
      const file=path.join(process.env.CODEX_HOME||path.join(os.homedir(),'.codex'),'models_cache.json');
      const cache=JSON.parse(await fs.readFile(file,'utf8'));
      return {source:'cache',models:normalize(cache.models,'codex')};
    }
  }
  throw Error('Unknown provider');
}
// Only local CLI metadata is shared. Don't cache failed lookups or API keys.
function modelCatalog(load,now=Date.now){
  const entries=new Map();
  return {
    get(provider,refresh=false){
      const existing=entries.get(provider);
      if(existing&&(existing.loading||(!refresh&&existing.until>now())))return existing.result;
      const entry={loading:true};
      entries.set(provider,entry);
      entry.result=Promise.resolve().then(()=>load(provider)).then(result=>{
        entry.loading=false;
        entry.until=now()+(result.source==='cli'&&result.models.length?60000:0);
        return result;
      },error=>{
        if(entries.get(provider)===entry)entries.delete(provider);
        throw error;
      });
      return entry.result;
    },
    invalidate(provider){entries.delete(provider);}
  };
}
module.exports={modelCatalog,localModels,apiModels,effortFor,headersFor,listCodex,normalize};
