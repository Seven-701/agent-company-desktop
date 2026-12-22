const {randomUUID}=require('node:crypto');
const {previewSkill,digest}=require('./directory');
const mcp=require('./mcp');
const {describe}=require('./feeds');

function publicPlugin(p){
  const {server,secret,...view}=p;
  const meta={...view,slug:p.kind==='mcp'?undefined:p.url.split('/').at(-2),type:p.kind==='mcp'?'mcp':'skill'};
  return {...view,...describe(meta),slug:meta.slug,hasToken:!!secret,localServer:server?.transport==='stdio',
    syncMode:p.syncMode||(p.origin==='github'?'notify':'manual')};
}
function createPlugins(db,storage,confirm,download,options={}){
  const pending=new Map();
  const read=id=>{
    const row=db.prepare('SELECT item FROM library WHERE id=?').get(id);
    if(row)return JSON.parse(row.item);
  };
  const get=id=>{
    const p=read(id);
    if(!p?.origin)throw Error('插件未安装或已经卸载');
    return p;
  };
  const save=p=>db.prepare('INSERT OR REPLACE INTO library VALUES (?,?)').run(p.id,JSON.stringify(p));
  const token=p=>p.secret?storage.decryptString(Buffer.from(p.secret,'base64')):'';
  function stage(items){
    if(!items.length)throw Error('没有可安装的工具');
    for(const [k,v] of pending)if(Date.now()>v.expires)pending.delete(k);
    if(pending.size>=8)pending.delete(pending.keys().next().value);
    const key=randomUUID();
    const revisions=new Map(items.map(item=>[item.id,read(item.id)?.revision]));
    pending.set(key,{items,revisions,expires:Date.now()+600000});
    return {key,items:items.map(publicPlugin)};
  }
  async function github(v){
    const item=await previewSkill(v,download);
    return item.choices?item:stage([item]);
  }
  async function inspect(v,old){
    const server=old?.server||mcp.connection(v);
    const source=server.url||server.exe;
    const details=server.url?'将向此端点发送连接请求'+(old?.secret||v.key?'和填写的令牌':'')+'。\n'+server.url:
      '将以当前 Windows 用户身份运行此程序。程序可访问本机资源，工具开关无法限制程序自身行为。\n'+server.exe+'\n'+JSON.stringify(server.args);
    if(!await confirm('连接 MCP 并读取工具清单？',details))throw Error('已取消连接');
    const key=old?token(old):server.url?v.key?.trim():'';
    if(key&&!storage.isEncryptionAvailable())throw Error('系统密钥存储不可用');
    const tools=await mcp.discover(server,key);
    const secret=key?storage.encryptString(key).toString('base64'):undefined;
    const items=tools.filter(t=>!old||t.name===old.name).map(t=>({...t,server,source,secret,
      id:'mcp-'+digest(JSON.stringify([server,t.name])),kind:'mcp',origin:'mcp',category:'MCP'}));
    return stage(items);
  }
  async function update(id){
    const old=get(id);
    const result=old.kind==='mcp'?await inspect({},old):await github(old);
    const next=result.items[0];
    if(next.id!==id)throw Error('插件来源发生变化，请单独安装');
    if(next.revision===old.revision){
      pending.delete(result.key);
      const current=get(id);
      if(current.revision===old.revision)save({...current,checked:Date.now(),updateState:'current'});
      return {current:true};
    }
    return result;
  }
  function reference(s){
    const p=get(s.marketId);
    return {id:s.id,marketId:p.id,managed:true,kind:p.kind,name:p.name,enabled:!!s.enabled,always:p.kind!=='mcp'&&!!s.always};
  }
  function mutate(id,p){
    db.exec('BEGIN IMMEDIATE');
    try{
      if(p)save(p);
      else db.prepare('DELETE FROM library WHERE id=?').run(id);
      for(const row of db.prepare('SELECT id,team FROM projects').all()){
        const t=JSON.parse(row.team);
        let changed=false;
        for(const worker of t.workers){
          worker.skills=worker.skills.flatMap(s=>{
            if(!s.managed||s.marketId!==id)return [s];
            changed=true;
            return p?[reference(s)]:[];
          });
        }
        if(changed)db.prepare('UPDATE projects SET team=? WHERE id=?').run(JSON.stringify(t),row.id);
      }
      db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e;}
  }
  function apply({key,id,syncMode}){
    const preview=pending.get(key);
    const p=preview?.items.find(i=>i.id===id);
    if(!p||Date.now()>preview.expires)throw Error('预览已失效，请重新预览');
    pending.delete(key);
    const prev=read(id);
    if(preview.revisions.get(id)!==prev?.revision)throw Error('插件版本已变化，请关闭窗口并重新查看。');
    const mode=p.origin==='github'&&['manual','notify','auto'].includes(syncMode)?syncMode:
      p.origin==='github'?prev?.syncMode||'notify':prev?.syncMode||'manual';
    mutate(id,{...p,permission:prev?.permission==='deny'?'deny':'ask',syncMode:mode,checked:Date.now(),updateState:'current'});
  }
  function permission({id,permission,syncMode,revision}){
    if(!['ask','deny','allow'].includes(permission))throw Error('无效权限');
    const p=get(id);
    if(revision!==undefined&&revision!==p.revision)throw Error('插件版本已变化，请关闭窗口并重新查看。');
    if(syncMode!==undefined){
      if(!['manual','notify','auto'].includes(syncMode)||p.server?.transport==='stdio'&&syncMode!=='manual')throw Error('不支持此同步方式');
      p.syncMode=syncMode;
    }
    save({...p,permission});
  }
  async function latest(old,endpoints=new Map(),signal){
    if(old.origin==='github'){
      const next=await previewSkill(old,download,signal);
      if(next.id!==old.id)throw Error('来源变化');
      return next;
    }
    const key=old.server.url+'|'+(old.secret||'');
    if(!endpoints.has(key))endpoints.set(key,mcp.discover(old.server,token(old),signal));
    const tool=(await endpoints.get(key)).find(t=>t.name===old.name);
    if(!tool)throw Error('工具不可用');
    return {...old,...tool};
  }
  function installFresh(p){
    const checked=Date.now();
    const saved={...p,permission:'ask',syncMode:'auto',updateState:'updated',checked,updated:checked};
    mutate(p.id,saved);
    return saved;
  }
  let scanning=false;
  async function scan(force=false){
    if(scanning||options.blocked?.())return;
    scanning=true;
    const touched=[];
    try{
      const list=db.prepare('SELECT item FROM library').all().map(r=>JSON.parse(r.item));
      const endpoints=new Map();
      for(const old of list){
        if(!old.origin||old.server?.transport==='stdio'||old.permission==='deny')continue;
        const mode=publicPlugin(old).syncMode;
        if(mode==='manual'||!force&&Date.now()-(old.checked||0)<300000)continue;
        if(options.blocked?.())break;
        let fresh,state;
        try{
          fresh=await latest(old,endpoints);
          state=fresh.revision===old.revision?'current':'available';
        }catch{state='failed';}
        if(options.blocked?.())break;
        const current=read(old.id);
        if(!current||JSON.stringify(current)!==JSON.stringify(old))continue;
        const checked=Date.now();
        if(mode==='auto'&&state==='available'){
          installFresh(fresh);
        }else save({...current,checked,updateState:state});
        touched.push(old.id);
      }
    }finally{scanning=false;}
    return touched;
  }
  function resolve(worker){
    return {...worker,skills:worker.skills.map(s=>{
      if(!s.managed)return s;
      const p=get(s.marketId);
      return {...reference(s),enabled:s.enabled&&p.permission!=='deny',description:p.description,inputSchema:p.inputSchema};
    })};
  }
  async function run(s,input,signal){
    signal.throwIfAborted();
    let p=get(s.marketId);
    if(!s.enabled||!['allow','ask'].includes(p.permission))throw Error('插件权限已禁用');
    if(p.syncMode==='auto'&&p.server?.transport!=='stdio'){
      let fresh;
      try{fresh=await latest(p,new Map(),signal);}
      catch{
        signal.throwIfAborted();
        save({...p,updateState:'failed',checked:Date.now()});
        throw Error('无法确认插件最新版本，已停止本次调用。请检查网络或切换为手动模式。');
      }
      signal.throwIfAborted();
      if(fresh.revision!==p.revision)p=installFresh(fresh);
      else save({...p,updateState:'current',checked:Date.now()});
    }
    const isMcp=p.kind==='mcp';
    const args=isMcp?mcp.argumentsFor(p,input):null;
    const detail=isMcp?'工具将接收以下参数，结果将交给员工模型。请检查敏感数据和写入操作。\n'+JSON.stringify(args,null,2):
      '将把已安装的指令交给员工模型处理。技能可能影响模型行为。\n'+p.content.slice(0,500);
    if(p.permission==='ask'&&!await confirm('允许本次使用 '+p.name+'？',(p.url||p.source)+'\n'+detail))throw Error('用户拒绝本次调用');
    signal.throwIfAborted();
    return isMcp?mcp.call(p,args,token(p),signal):p.content;
  }
  return {github,inspect,update,apply,permission,reference,resolve,run,scan,remove(id){get(id);mutate(id,null);}};
}
module.exports={createPlugins,publicPlugin};
