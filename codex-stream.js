const {spawn,execFile}=require('node:child_process');
const path=require('node:path');
const {createInterface}=require('node:readline');
const KILL=path.join(process.env.SystemRoot||'C:\\Windows','System32','taskkill.exe');

// Only idle processes are cached. A process handles one request at a time,
// always in a new ephemeral, read-only thread. Never pool external consultations.
function createCodexPool(ttl=60000){
  const idle=new Set();
  function discard(server){
    clearTimeout(server.timer);
    idle.delete(server);
    server.close();
  }
  return {
    take(key){
      for(const server of idle){
        if(server.closed||server.key!==key){discard(server);continue;}
        clearTimeout(server.timer);
        idle.delete(server);
        return server;
      }
    },
    release(server){
      if(server.closed)return;
      if(idle.size>=2)discard(idle.values().next().value);
      idle.add(server);
      server.timer=setTimeout(()=>discard(server),ttl);
      server.timer.unref();
    },
    clear(){for(const server of idle)discard(server);}
  };
}

function openServer(start,key,ctx){
  const child=start('chcp 65001 >nul && "%AGENT_COMPANY_CLI%" app-server --listen stdio://',[],{
    shell:true,cwd:ctx.cwd,windowsHide:true,env:{...process.env,AGENT_COMPANY_CLI:ctx.paths.codex}
  });
  let diag='',closed=false;
  function kill(){
    if(child.pid&&child.exitCode===null)execFile(KILL,['/pid',String(child.pid),'/T','/F'],{windowsHide:true,timeout:10000},()=>{});
  }
  const server={
    key,ready:false,next:1,
    get closed(){return closed||child.stdin.destroyed||child.exitCode!=null;},
    write(msg){child.stdin.write(JSON.stringify(msg)+'\n');},
    close(force=false){
      if(closed)return;
      closed=true;
      child.stdin.end();
      if(force)kill();
      else setTimeout(kill,3000).unref();
    }
  };
  function fail(err){
    if(server.fail)server.fail(err);
    else server.close(true);
  }
  child.on('error',fail);
  child.stdin.on('error',fail);
  child.stdout.on('error',fail);
  child.stderr.setEncoding('utf8').on('data',s=>{diag=(diag+s).slice(-480);});
  child.once('close',()=>fail(Error(diag||'Codex session closed unexpectedly')));
  createInterface({input:child.stdout,crlfDelay:Infinity}).on('line',line=>{
    if(closed)return;
    let msg;
    try{msg=JSON.parse(line);}catch{return;}
    if(msg.method&&msg.id!=null){
      server.write({id:msg.id,error:{code:-32601,message:'Unsupported request'}});
      return;
    }
    server.receive?.(msg);
  });
  return server;
}

function streamCodex(config,input,ctx,emit,start=spawn,reportUsage){
  ctx.signal.throwIfAborted();
  const effort=require('./models').effortFor({...config,provider:'codex'});
  const key=JSON.stringify([ctx.chatId,ctx.cwd,ctx.paths.codex]);
  const pool=ctx.chatId?ctx.codexPool:null;
  return new Promise((resolve,reject)=>{
    const server=pool?.take(key) || openServer(start,key,ctx);
    let sent=false,done=false,answer='',partial='',thread,timer,aborted=false;
    const initId=server.next++,threadId=server.next++,turnId=server.next++;
    const chunks=new Map(),phases=new Map();
    function post(method,params,id){
      server.write({id,method,params});
    }
    function finish(error){
      if(done)return;
      done=true;
      clearTimeout(timer);
      ctx.signal.removeEventListener('abort',cancel);
      ctx.terminate=null;
      server.receive=server.fail=null;
      if(error){
        server.close(true);
        if(!sent&&!aborted)error.beforeTurn=true;
        reject(error);
        return;
      }
      if(pool){
        post('thread/unsubscribe',{threadId:thread},server.next++);
        pool.release(server);
      }else server.close();
      resolve(answer.trim());
    }
    function cancel(){
      aborted=true;
      finish(ctx.signal.reason||Error('已停止'));
    }
    ctx.terminate=cancel;
    ctx.signal.addEventListener('abort',cancel,{once:true});
    timer=setTimeout(()=>finish(Error('Codex initialization timed out')),12000);
    server.fail=finish;
    function begin(){
      post('thread/start',{cwd:ctx.cwd,ephemeral:true,approvalPolicy:'never',sandbox:'read-only',
        ...(config.model?{model:config.model}:{})},threadId);
    }
    function publish(text){
      if(text===partial)return;
      if(text.startsWith(partial))emit?.(text.slice(partial.length));
      else if(emit)ctx.notify({type:'replace',text});
      partial=text;
    }
    server.receive=({id,method,params:p,result:r,error})=>{
      // Late replies (including unsubscribe acknowledgements) belong to an earlier turn.
      if(id!=null&&id!==initId&&id!==threadId&&id!==turnId)return;
      if(error)return finish(Error(error.message||'Codex request failed'));
      if(id===initId){
        server.ready=true;
        post('initialized');
        begin();
      }else if(id===threadId){
        if(!r?.thread?.id||r.sandbox?.type!=='readOnly')return finish(Error('Codex read-only session unavailable'));
        thread=r.thread.id;
        clearTimeout(timer);
        sent=true;
        post('turn/start',{threadId:thread,input:[{type:'text',text:input}],...(effort?{effort}:{})},turnId);
      }
      if(!p||!thread||p.threadId!==thread)return;
      if(method==='thread/tokenUsage/updated')reportUsage?.(p.tokenUsage?.total);
      if(method==='item/started'&&p.item?.type==='agentMessage')phases.set(p.item.id,p.item.phase);
      if(method==='item/agentMessage/delta'&&typeof p.delta==='string'){
        const text=(chunks.get(p.itemId)||'')+p.delta;
        if(text.length>524288)return finish(Error('输出过长'));
        chunks.set(p.itemId,text);
        if(phases.get(p.itemId)!=='commentary')publish(text);
      }
      if(method==='item/completed'&&p.item?.type==='agentMessage'&&p.item.phase!=='commentary'){
        answer=p.item.text||chunks.get(p.item.id)||'';
        if(answer.length>524288)return finish(Error('输出过长'));
        publish(answer);
      }
      if(method==='turn/completed'){
        if(p.turn?.status!=='completed')return finish(Error(p.turn?.error?.message||'Codex turn failed'));
        if(!answer.trim())return finish(Error('Codex returned no final answer'));
        finish();
      }
    };
    if(server.ready)begin();
    else post('initialize',{clientInfo:{name:'agent_company',title:'Agent Company',version:require('./package.json').version}},initId);
  });
}
module.exports={streamCodex,createCodexPool};
