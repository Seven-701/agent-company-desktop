const { app, BrowserWindow, nativeTheme, ipcMain, dialog, safeStorage, shell } = require('electron');
const { submission } = require('./directory');
const { openDirectory } = require('./catalog-worker');
const { createPlugins } = require('./plugins');
const {translateLabel}=require('./locale');
let english=false;
const local=text=>english?translateLabel(text):text;
const { DatabaseSync } = require('node:sqlite');
const { randomUUID: uid } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { dispatch, validate, validateProgram, findCLI, model } = require('./engine');
const { createMarket } = require('./market');
const agy = require('./antigravity');
const {localModels,apiModels,modelCatalog}=require('./models');
const localCatalog=modelCatalog(provider=>localModels(provider,findCLI));
const {createCompanies,inheritModel}=require('./companies');
const codexPool=require('./codex-stream').createCodexPool();
const {policy,draftStore}=require('./control');
let companies,notes;
const {pathsFor,backup,exportChat}=require('./workspace');
if(app.isPackaged){
  const profile=path.join(app.getPath('appData'),'Agent Company Desktop');
  fs.mkdirSync(profile,{recursive:true});
  app.setPath('userData',profile);
  app.setAppUserModelId('com.agentcompany.desktop');
}
const locations=pathsFor(app.isPackaged,app.getPath('userData'),process.resourcesPath);
const {data}=locations;
agy.setLocalBin(locations.cli);
let db, win, job, market, online, plugins, managingAgy=false, closing=false;
const one = (sql, ...args)=>db.prepare(sql).get(...args);
const all = (sql, ...args)=>db.prepare(sql).all(...args);
const exec = (sql, ...args)=>db.prepare(sql).run(...args);
const project = id => one('SELECT * FROM projects WHERE id=?',id);
const chat = id => one('SELECT * FROM chats WHERE id=?',id);

function newChat(pid) {
  const id=uid();
  exec("INSERT INTO chats VALUES(?,?,?,?,'[]')",id,pid,'新对话',Date.now());
  return id;
}

function init() {
  fs.mkdirSync(data,{recursive:true});
  db=new DatabaseSync(path.join(data,'company.sqlite'));
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,name TEXT,path TEXT,team TEXT);
    CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY,pid TEXT REFERENCES projects(id) ON DELETE CASCADE,title TEXT,updated INTEGER,messages TEXT);
    CREATE TABLE IF NOT EXISTS prefs(name TEXT PRIMARY KEY,value TEXT);`);
  notes=draftStore(db);
  market=createMarket(db,safeStorage);
  const publicOnly=app.isPackaged||process.env.AGENT_COMPANY_PRIVATE_MARKET!=='1';
  online=openDirectory(path.join(data,'market.sqlite'),publicOnly);
  plugins=createPlugins(db,safeStorage,async(message,detail)=>{
    const r=await dialog.showMessageBox(win,{type:'question',buttons:[local('允许一次'),local('取消')],defaultId:1,cancelId:1,
      message:english?message.replace(/^允许本次使用 (.*)？$/, 'Allow $1 this time?').replace('连接 MCP 并读取工具清单？','Connect to MCP and read its tool list?'):message,
      detail:english?detail.replace('工具将接收以下参数，结果将交给员工模型。请检查敏感数据和写入操作。','The tool will receive these arguments and return its output to the worker. Check for sensitive data and writes.')
      .replace('将把已安装的指令交给员工模型处理。技能可能影响模型行为。','These instructions will be sent to the worker and can affect its behavior.')
      .replace('将以当前 Windows 用户身份运行此程序。程序可访问本机资源，工具开关无法限制程序自身行为。','This program runs with your Windows permissions and can access local resources. Tool settings do not restrict the program itself.')
      .replace(/将向此端点发送连接请求(和填写的令牌)?。/,'This endpoint receives the request and any configured token.'):detail});
    return r.response===0;
  },undefined,{blocked:()=>closing||!!job});
  companies=createCompanies(db);
  if(!one('SELECT id FROM projects')){
    fs.mkdirSync(locations.initial,{recursive:true});
    companies.open('home',locations.initial,english);
  }
}

async function watchPlugins(force=false){
  if(closing||job)return;
  const changed=await plugins.scan(force);
  if(changed?.length&&!closing&&!job&&win&&!win.isDestroyed()){
    const current=one("SELECT value FROM prefs WHERE name='last'")?.value;
    if(current)win.webContents.send('progress',{type:'pluginSync',state:snapshot(current)});
  }
  return changed?.length||0;
}

function snapshot(id,appended) {
  const current=appended
    ? one('SELECT id,pid FROM chats WHERE id=?',id)
    : chat(id || one("SELECT value FROM prefs WHERE name='last'")?.value || '') ||
      one('SELECT * FROM chats ORDER BY updated DESC LIMIT 1');
  exec("INSERT OR REPLACE INTO prefs VALUES('last',?)",current.id);
  const team=JSON.parse(project(current.pid).team);
  const library=market.state();
  const denied=new Set(library.catalog.filter(i=>i.permission==='deny').map(i=>i.id));
  for(const w of team.workers)for(const s of w.skills||[])if(s.managed)s.denied=denied.has(s.marketId);
  for(const a of [team.manager,...team.workers]) {
    a.hasKey=!!a.secret;
    delete a.secret;
  }
  return {
    ...library,
    ...companies.describe(current.pid,current.id,english),
    draft:notes.get(current.id),team, pid:current.pid, cid:current.id, ...(appended?{appended}:{messages:JSON.parse(current.messages)})
  };
}

function saveTeam(id,t) {
  const prev=JSON.parse(project(id).team);
  const ids=new Set();
  const checkId = node=>{
    if (!node.id || ids.has(node.id)) throw Error('重复节点');
    ids.add(node.id);
  };
  for(const a of [t.manager,...t.workers]) {
    checkId(a);
    if(a!==t.manager&&a.provider==='inherit'){
      if(!a.name?.trim())throw Error('请输入名称');
    }else if (a !== t.manager || a.provider) validate(market.resolve(a));
    const old=[prev.manager,...prev.workers].find(v=>v.id===a.id);
    delete a.secret;
    if (a.provider==='api') {
      if(a.key) {
        if(!safeStorage.isEncryptionAvailable()) throw Error('系统密钥存储不可用');
        a.secret=safeStorage.encryptString(a.key).toString('base64');
      } else if(!a.clearKey && old?.url===a.url && old.secret) a.secret=old.secret;
    }
    delete a.key; delete a.clearKey; delete a.hasKey;
    if (a.provider!=='channel') delete a.channelId;
    if(a.memory!=null&&(typeof a.memory!=='string'||a.memory.length>4000))throw Error('记忆限 4000 字 / Memory limit 4000');
    if(a.criteria!=null&&(typeof a.criteria!=='string'||a.criteria.length>2000))throw Error('验收标准限 2000 字 / Criteria limit 2000');
    if(a.rate!==undefined&&a.rate!==''&&(!Number.isFinite(Number(a.rate))||Number(a.rate)<0||Number(a.rate)>1000000))throw Error('Invalid rate');
    if(a.skills)a.skills=a.skills.map(s=>s.managed?plugins.reference(s):s);
    for(const s of a.skills||[]) {
      checkId(s);
      if(s.managed)continue;
      if(s.kind==='mcp')throw Error('请通过市场接入 MCP');
      if(!s.name?.trim()) throw Error('请填写技能名称');
      if(s.kind==='program') validateProgram(s);
      if(s.kind==='instruction' && !s.content?.trim()) throw Error('请填写 Skill 指令');
    }
  }
  exec('UPDATE projects SET team=? WHERE id=?',JSON.stringify(t),id);
}

function askOwner(question,signal,plan){
  signal.throwIfAborted();
  const task=job,token=uid();
  if(!task||task.pending)throw Error('Decision unavailable');
  return new Promise((resolve,reject)=>{
    const finish=(err,value)=>{
      delete task.pending;
      signal.removeEventListener('abort',cancel);
      if(!win.isDestroyed())win.webContents.send('progress',{type:'resolved',token});
      if(err)reject(err);else resolve(value);
    };
    const cancel=()=>finish(signal.reason);
    task.pending={token,plan,answer:value=>finish(null,value)};
    signal.addEventListener('abort',cancel,{once:true});
    if(!win.isFocused())win.flashFrame(true);
    win.webContents.send('progress',{type:plan?'approval':'decision',token,question,plan});
  });
}

async function talk(id,text,mode,consult) {
  const current=chat(id), p=project(current.pid), team=JSON.parse(p.team);
  const company=companies.companyOf(p.id);
  team.manager=market.resolve(team.manager);
  validate(team.manager);
  team.workers=team.workers.map(plugins.resolve);
  let partner,partners;
  if(consult?.targets&&mode!=='discuss'){
    const brief=String(consult.brief||'').trim(),seen=new Set([company.id]);
    if(!brief||brief.length>4000||!Array.isArray(consult.targets)||!consult.targets.length||consult.targets.length>3)throw Error('Invalid brief or partner count');
    partners=consult.targets.map(p=>{
      const other=project(p.pid),target=companies.companyOf(other.id);
      if(seen.has(target.id))throw Error('Duplicate company');
      seen.add(target.id);
      const manager=market.resolve(JSON.parse(other.team).manager);
      validate(manager);
      return {manager:{...manager,id:'peer:'+other.id,name:target.name+' / '+manager.name},brief,
        name:target.name+' / '+other.name,goal:target.goal,org:target.id,pid:other.id,project:other.name};
    });
  }else if(consult&&mode!=='discuss'){
    const other=project(consult.pid),brief=String(consult.brief||'').trim();
    if(!other||!brief||brief.length>4000||companies.companyOf(other.id).id===company.id)throw Error('Invalid consultation');
    const target=companies.companyOf(other.id);
    const manager=market.resolve(JSON.parse(other.team).manager);
    validate(manager);
    partner={manager,brief,name:target.name+' / '+other.name,goal:target.goal,
      org:target.id,pid:other.id,project:other.name};
  }
  if(typeof text!=='string'||!text.trim()||text.length>32000) throw Error('请输入 1 至 32000 字的消息');
  if (!fs.existsSync(p.path)) throw Error('项目文件夹不存在，请重新打开项目');
  const messages=JSON.parse(current.messages);
  const row={role:'user',text,at:Date.now()};
  if(partner)row.consult={name:partner.name,brief:partner.brief,org:partner.org,pid:partner.pid,project:partner.project};
  if(partners)row.consult={brief:partners[0].brief,name:partners.map(p=>p.name).join(' · '),
    targets:partners.map(({name,org,pid,project})=>({name,org,pid,project}))};
  const title=messages.length||current.title!=='新对话'?current.title:text.replace(/\s+/g,' ').slice(0,32);
  messages.push(row);
  const save=()=>exec('UPDATE chats SET messages=?,updated=?,title=? WHERE id=?',JSON.stringify(messages),Date.now(),title,id);
  save();
  notes.clear(id);
  const reply={calls:[],role:'assistant',text:'',at:Date.now(),events:[],name:team.manager.name};
  const controller=new AbortController();
  const ctx={
    needsWork:()=>{reply.needsWork=true;},
    meter:a=>require('./tasks').meter(reply.calls,a),
    cwd:p.path, policy:locations.policy, chatId:id, codexPool, signal:controller.signal, controller,english,mode,partner,partners,
    async approvePlan(plan,signal){
      const texts=await askOwner('',signal,plan);
      const edited=plan.rows.some((r,i)=>r.task!==texts[i]);
      (reply.decisions||=[]).push({question:english?'Dispatch plan':'派活计划',
        reply:(edited?(english?'Edited and approved':'修改并批准'):(english?'Approved':'已批准'))+' · '+
          plan.rows.map((r,i)=>r.name+' — '+texts[i]).join('\n')});
      return texts;
    },
    async askOwner(question,signal){
      const value=await askOwner(question,signal);
      (reply.decisions||=[]).push({question,reply:value});
      return value;
    },
    purpose:[company.name,p.name,company.goal].filter(Boolean).join(' · '),
    resolveWorker:w=>inheritModel(market.resolve(w),team.manager),
    assignRoles(roles){
      const saved=JSON.parse(project(p.id).team);
      for(const w of saved.workers)if(roles.has(w.id))w.assignment=roles.get(w.id);
      exec('UPDATE projects SET team=? WHERE id=?',JSON.stringify(saved),p.id);
    },
    runPlugin:plugins.run,
    decrypt:value=>safeStorage.decryptString(Buffer.from(value,'base64')),
    notify(msg) {
      if((msg.type==='delta'||msg.type==='replace')&&msg.text?.trim()&&reply.firstMs==null)reply.firstMs=Date.now()-row.at;
      if(msg.type==='step') reply.events.push(msg.event);
      if(msg.type==='finish') reply.events[msg.event.index]=msg.event;
      if(!win.isDestroyed()) win.webContents.send('progress',msg);
    }
  };
  job=ctx;
  try { reply.text=await dispatch(team,messages,ctx); }
  catch(err) { reply.error=true; reply.text=ctx.signal.aborted?'已停止本次任务':err.message; }
  finally {
    if(reply.error)codexPool.clear();
    job=null;
    if(ctx.quit) setImmediate(()=>win.close());
  }
  reply.elapsed=Date.now()-row.at;
  reply.stopped=ctx.signal.aborted;
  messages.push(reply);
  save();
  return snapshot(id,[row,reply]);
}

function stop() {
  if(!job) return;
  codexPool.clear();
  job.controller.abort(Error('已停止'));
  job.terminate?.();
}

function appearance(mode) {
  return {
    backgroundColor:mode==='dark'?'#20242d':'#ffffff',
    icon:path.join(__dirname,'icon-'+mode+'.png')
  };
}

let releases, publisher=false;
const autoUpdates=()=>one("SELECT value FROM prefs WHERE name='autoUpdates'")?.value==='1';
function initUpdates(){
  if(!app.isPackaged)return;
  try{
    const config=require('yaml').parse(fs.readFileSync(path.join(process.resourcesPath,'app-update.yml'),'utf8'));
    publisher=!!config.publisherName?.length;
  }catch{}
  const updater=require('electron-updater').autoUpdater;
  releases=require('./updates').updates(updater,state=>{
    if(!closing&&!win.isDestroyed())win.webContents.send('progress',{type:'release',state:{...state,signed:publisher}});
  },file=>shell.showItemInFolder(file),publisher);
  const daily=()=>{
    if(closing||!autoUpdates())return;
    const last=Number(one("SELECT value FROM prefs WHERE name='lastUpdateCheck'")?.value||0);
    if(Date.now()-last<86400000)return;
    exec("INSERT OR REPLACE INTO prefs VALUES('lastUpdateCheck',?)",String(Date.now()));
    releases.run('check');
  };
  daily();setInterval(daily,3600000).unref();
}

async function request(action,v={}) {
  if(action==='theme'){
    if(v.mode!=='light'&&v.mode!=='dark')throw Error('Invalid theme');
    exec("INSERT OR REPLACE INTO prefs VALUES('theme',?)",v.mode);
    const {backgroundColor,icon}=appearance(v.mode);
    nativeTheme.themeSource=v.mode;
    win.setBackgroundColor(backgroundColor);
    win.setIcon(icon);
    return;
  }
  if(action==='load'&&v.language)english=v.language==='en-US';
  if(action==='stop') return stop();
  if(action==='draft'){notes.write(v.cid,v.text);return;}
  if(action==='approvePlan'){
    const p=job?.pending;
    if(!p?.plan||v.token!==p.token)throw Error('Plan expired');
    if(v.cancel){stop();return;}
    if(!Array.isArray(v.tasks)||v.tasks.length!==p.plan.rows.length||
      v.tasks.some(t=>typeof t!=='string'||!t.trim()||t.length>32000))throw Error('请填写任务 / Fill in each task');
    p.answer(v.tasks);
    return;
  }
  if(action==='decide'){
    const answer=String(v.answer||'').trim();
    if(!job?.pending||job.pending.plan||job.pending.token!==v.token||!answer||answer.length>4000)throw Error('Invalid decision');
    job.pending.answer(answer);return;
  }
  if(action==='files') {
    const base=fs.realpathSync(project(v.pid).path);
    const dir=fs.realpathSync(path.join(base,v.dir||''));
    const rel=path.relative(base,dir);
    if(rel.startsWith('..')||path.isAbsolute(rel)) throw Error('超出项目目录');
    return fs.readdirSync(dir,{withFileTypes:true})
      .filter(f=>!f.isSymbolicLink() && !['.git','node_modules','data'].includes(f.name))
      .map(f=>({name:f.name,dir:f.isDirectory()}))
      .sort((a,b)=>Number(b.dir)-Number(a.dir)||a.name.localeCompare(b.name,'zh'));
  }
  if(action==='view') {
    const t=JSON.parse(project(v.pid).team);
    t.view=v.view;
    exec('UPDATE projects SET team=? WHERE id=?',JSON.stringify(t),v.pid);
    return;
  }
  if(job) throw Error('请先停止当前任务');
  if(['load','new','team','open','delete','switchCompany','createCompany','channel'].includes(action))codexPool.clear();
  switch(action) {
    case 'controls':{
      const p=project(chat(v.cid).pid),t=JSON.parse(p.team);
      t.manager.controls=policy(v);
      exec('UPDATE projects SET team=? WHERE id=?',JSON.stringify(t),p.id);
      break;
    }
    case 'hasDraft':return !!notes.get(v.cid);
    case 'remember':{
      const p=project(chat(v.cid).pid),team=JSON.parse(p.team);
      const member=[team.manager,...team.workers].find(a=>a.id===v.member);
      if(!member||typeof v.memory!=='string'||v.memory.length>4000)throw Error('Invalid memory');
      member.memory=v.memory.trim();
      exec('UPDATE projects SET team=? WHERE id=?',JSON.stringify(team),p.id);
      break;
    }
    case 'rating':{
      const row=chat(v.cid),messages=JSON.parse(row.messages),r=messages[v.index+1];
      if(!Number.isInteger(v.index)||messages[v.index]?.at!==v.at||r?.role!=='assistant'||![0,1,2,3,4,5].includes(v.score))throw Error('Invalid rating');
      r.score=v.score;
      exec('UPDATE chats SET messages=? WHERE id=?',JSON.stringify(messages),row.id);
      return true;
    }
    case 'blueprint':{
      const bp=require('./blueprints');
      if(v.op==='current'){
        const c=companies.companyOf(v.pid);
        return bp.portable(JSON.parse(project(v.pid).team),c.name,c.goal);
      }
      const filters=[{name:'Agent Company',extensions:['json']}];
      if(v.op==='read'){
        const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters});
        if(r.canceled)return null;
        const file=r.filePaths[0];
        if(fs.statSync(file).size>262144)throw Error('模板超过 256 KB / Template too large');
        return bp.normalize(JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')));
      }
      if(v.op==='export'){
        const r=await dialog.showSaveDialog(win,{defaultPath:'Agent-Company-Team.json',filters});
        if(r.canceled)return false;
        if(path.extname(r.filePath).toLowerCase()!=='.json')throw Error('Use .json');
        fs.writeFileSync(r.filePath,JSON.stringify(bp.normalize(v.body),null,2),{flag:'wx'});
        return true;
      }
      if(v.op==='save')companies.blueprints.add(v.body);
      else if(v.op==='remove')companies.blueprints.remove(v.id);
      else throw Error('Invalid template action');
      break;
    }
    case 'resolveTask':{
      const row=chat(v.cid),messages=JSON.parse(row.messages),q=messages[v.index];
      if(!Number.isInteger(v.index)||q?.role!=='user'||q.at!==v.at)throw Error('Task changed');
      q.resolved=v.resolved===true;
      exec('UPDATE chats SET messages=? WHERE id=?',JSON.stringify(messages),row.id);
      return true;
    }
    case 'taskHistory':{
      const items=[];
      const org=companies.companyOf(v.pid).id;
      const rows=v.company?all('SELECT c.id FROM chats c JOIN membership m ON c.pid=m.pid WHERE m.org=? ORDER BY c.updated DESC',org):
        all('SELECT id FROM chats WHERE pid=? ORDER BY updated DESC',v.pid);
      for(const {id} of rows){
        const row=chat(id);
        if(row)for(const task of require('./tasks').history([row]))items.push(task);
        await new Promise(resolve=>setImmediate(resolve));
      }
      return items.sort((a,b)=>b.at-a.at);
    }
    case 'setupInfo':{
      const {cli,desktop}=agy.paths();
      const found=(await Promise.all(['codex','claude','gemini'].map(async p=>(await findCLI(p).catch(()=>null))?p:null))).filter(Boolean);
      if(cli)found.push('Antigravity');
      return {found,desktop:!!desktop,agy:!!cli};
    }
    case 'appInfo':return {version:app.getVersion(),packaged:app.isPackaged,data,auto:autoUpdates(),release:{...releases?.get(),signed:publisher}};
    case 'release':{
      if(!releases)throw Error('Installed app only');
      if(v.op==='auto')exec("INSERT OR REPLACE INTO prefs VALUES('autoUpdates',?)",v.enabled?'1':'0');
      if(v.op==='install'&&managingAgy)throw Error('CLI busy');
      const state=v.op==='auto'&&!v.enabled?releases.get():await releases.run(v.op==='auto'?'check':v.op);
      return {...state,signed:publisher};
    }
    case 'dataFolder':{
      const error=await shell.openPath(data);
      if(error)throw Error(error);
      return true;
    }
    case 'backup':
    case 'exportChat':{
      const full=action==='backup',ext=full?'sqlite':'md';
      const date=new Date().toISOString().replace(/[:.]/g,'-');
      const result=await dialog.showSaveDialog(win,{
        defaultPath:path.join(app.getPath('documents'),'Agent-Company-'+(full?'Backup-':'Chat-')+date+'.'+ext),
        filters:[{name:full?'SQLite':'Markdown',extensions:[ext]}]
      });
      if(result.canceled)return false;
      if(full){notes.flush();backup(db,result.filePath);}
      else exportChat(chat(v.cid),result.filePath,english);
      return true;
    }
    case 'reloadLanguage':setImmediate(()=>win.webContents.reload());return;
    case 'directory':return online(v);
    case 'watchPlugins':return watchPlugins(true);
    case 'smithery':return shell.openExternal('https://smithery.ai/');
    case 'registrySite':return shell.openExternal('https://registry.modelcontextprotocol.io/?q='+encodeURIComponent(String(v.name).slice(0,160)));
    case 'previewGithub':return plugins.github(v);
    case 'inspectMcp':return plugins.inspect(v);
    case 'checkPlugin':return plugins.update(v.id);
    case 'applyPlugin':plugins.apply(v);break;
    case 'setPermission':plugins.permission(v);break;
    case 'removePlugin':plugins.remove(v.id);break;
    case 'submitPlugin':return shell.openExternal(submission(v));
    case 'agyStatus':return agy.inspect();
    case 'models': {
      try{
        if(v.provider==='codex'||v.provider==='agy')return await localCatalog.get(v.provider,v.refresh);
        let a,key;
        if(v.provider==='channel'){
          a=market.resolve({name:'API',provider:'channel',channelId:v.channelId});
          validate(a);
          if(a.secret)key=safeStorage.decryptString(Buffer.from(a.secret,'base64'));
        }else if(v.provider==='api'){
          a={provider:'api',name:'API',model:'catalog',url:v.url.trim()};
          validate(a);
          const t=JSON.parse(project(v.pid).team);
          const old=[t.manager,...t.workers].find(x=>x.id===v.id&&x.provider==='api');
          key=v.key?.trim();
          if(!key&&!v.clearKey&&old?.url===a.url&&old.secret)
            key=safeStorage.decryptString(Buffer.from(old.secret,'base64'));
        }else throw Error('Unknown provider');
        return {source:'api',models:await apiModels(a,key)};
      }catch(e){
        if(v.provider==='agy'){
          const hint=!agy.paths().cli?(english?'Install the CLI in Connections → Antigravity':'请到「模型渠道 → 反重力」安装 CLI'):
            (english?'Check CLI login and network in Connections':'请在模型渠道检查 CLI 登录状态与网络');
          return {source:'error',models:[],hint};
        }
        const hint=e.message.match(/^HTTP [45]\d\d$/)?.[0];
        return {source:'error',models:[],hint};
      }
    }
    case 'pluginState':return market.state();
    case 'testAgy': {
      if(managingAgy)throw Error('正在处理 Antigravity 请求，请稍候。');
      const start=Date.now();
      const ctx={english,policy:locations.policy,signal:AbortSignal.timeout(60000),notify(){}};
      ctx.signal.addEventListener('abort',()=>ctx.terminate?.(),{once:true});
      managingAgy=true;
      try{
        const reply=await model({name:'Manager',provider:'agy',model:v.model,effortProvider:'agy',effort:v.effort},'请只回复 OK，不运行工具。',ctx);
        if(!/^ok[.!。！]?$/i.test(reply.trim()))throw Error(english?'Connected, but the reply was not OK.':'已连接，但模型没有按要求回复 OK。');
        return {elapsed:Date.now()-start};
      }finally{managingAgy=false;}
    }
    case 'agyManage': {
      localCatalog.invalidate('agy');
      if(managingAgy)throw Error('正在处理 Antigravity 请求，请稍候。');
      managingAgy=true;
      try {
        if(v.action!=='install')return await agy.account(v.action);
        if(agy.paths().cli)return await agy.inspect();
        const result=await dialog.showMessageBox(win,{type:'question',buttons:[local('安装'),local('取消')],defaultId:1,cancelId:1,
          message:english?'Install Google Antigravity CLI?':'安装 Google Antigravity CLI？',
          detail:english?'Download agy.exe from Google, verify SHA-512 and save it without changing PATH in '+path.join(data,'tools'):'从 Google 发布源下载 agy.exe 并校验 SHA-512。保存到 '+path.join(data,'tools')+'，不会修改系统 PATH。'});
        if(result.response===0){
          await agy.install({progress:info=>{
            if(!win.isDestroyed())win.webContents.send('progress',{type:'agyInstall',...info});
          }});
        }
        return await agy.inspect();
      } finally {managingAgy=false;}
    }
    case 'catalog': {
      const saved=market.skill(v);
      return {...market.state(),saved};
    }
    case 'channel': {
      const saved=market.channel(v);
      return {...market.state(),saved};
    }
    case 'detect':return Promise.all(['codex','claude','gemini'].map(async provider=>{
      try {return {provider,file:await findCLI(provider)};} catch {return {provider};}
    }));
    case 'testChannel': {
      const a=market.resolve({name:'连接测试',provider:'channel',channelId:v.id});
      await model(a,'请只回复 OK。',{signal:AbortSignal.timeout(30000),
        decrypt:value=>safeStorage.decryptString(Buffer.from(value,'base64'))});
      return true;
    }
    case 'load':return snapshot(v.cid);
    case 'send':return talk(v.cid,v.text,v.mode,v.consult);
    case 'switchCompany':return snapshot(companies.switchTo(v.org));
    case 'editCompany':companies.edit(companies.companyOf(v.pid).id,v);break;
    case 'createCompany': {
      let folder,starter;
      if(v.connection?.startsWith('shared:')){
        starter={provider:'channel',channelId:v.connection.slice(7)};
        validate(market.resolve({...starter,name:'Manager'}));
      }else if(['codex','claude','agy','gemini'].includes(v.connection))starter={provider:v.connection};
      if(v.pickFolder){
        const r=await dialog.showOpenDialog(win,{title:local('选择项目文件夹'),properties:['openDirectory','createDirectory']});
        if(r.canceled)return null;
        folder=r.filePaths[0];
      }else{
        folder=path.join(data,'workspaces',uid(),english?'Workspace':'工作区');
        fs.mkdirSync(folder,{recursive:true});
      }
      try{
        const id=companies.create(v,folder,english,starter);
        for(const w of JSON.parse(project(chat(id).pid).team).workers)
          for(const s of w.skills)market.skill({action:'install',id:s.marketId});
        return snapshot(id);
      }
      catch(e){
        if(!v.pickFolder){try{fs.rmdirSync(folder);fs.rmdirSync(path.dirname(folder));}catch{}}
        throw e;
      }
    }
    case 'team':saveTeam(v.pid,v.team);break;
    case 'new':return snapshot(newChat(v.pid));
    case 'rename':
      if(!v.name?.trim()) throw Error('请输入名称');
      exec(v.project?'UPDATE projects SET name=? WHERE id=?':'UPDATE chats SET title=? WHERE id=?',v.name.trim(),v.id);
      break;
    case 'delete': {
      const org=companies.companyOf(chat(v.cid).pid).id;
      if(v.project) {
        if(companies.projects(companies.companyOf(v.id).id).length===1)throw Error('请至少保留一个项目');
        exec('DELETE FROM projects WHERE id=?',v.id);
      } else {
        const pid=chat(v.id).pid;
        exec('DELETE FROM chats WHERE id=?',v.id);
        if(!one('SELECT id FROM chats WHERE pid=?',pid)) newChat(pid);
      }
      return snapshot(chat(v.cid)?.id||companies.switchTo(org));
    }
    case 'open': {
      const r=await dialog.showOpenDialog(win,{title:local('选择项目文件夹'),properties:['openDirectory','createDirectory']});
      if(!r.canceled)return snapshot(companies.open(companies.companyOf(v.pid).id,r.filePaths[0],english));
      break;
    }
    case 'pick': {
      const skill=v.kind==='instruction';
      const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:local(skill?'Skill 指令':'本机程序'),extensions:skill?['md','txt']:['exe']}]});
      if(r.canceled) return '';
      if(!skill) return r.filePaths[0];
      if(fs.statSync(r.filePaths[0]).size>64000) throw Error('指令文件不能超过 64 KB');
      return fs.readFileSync(r.filePaths[0],'utf8');
    }
    default:throw Error('未知操作');
  }
  return snapshot(v.cid);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',()=>{ if(win){win.restore();win.focus();} });
  app.whenReady().then(async()=>{
    init();
    const mode=one("SELECT value FROM prefs WHERE name='theme'")?.value==='dark'?'dark':'light';
    nativeTheme.themeSource=mode;
    win=new BrowserWindow({
      width:1480,height:940,minWidth:990,minHeight:650,...appearance(mode),
      webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}
    });
    win.removeMenu();
    win.webContents.session.setPermissionRequestHandler((_contents,_permission,reply)=>reply(false));
    win.webContents.session.setPermissionCheckHandler(()=>false);
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    win.webContents.on('will-navigate',e=>e.preventDefault());
    win.webContents.on('before-input-event',(e,k)=>{ if(job&&(k.key==='F5'||k.control&&k.key.toLowerCase()==='r')) e.preventDefault(); });
    ipcMain.handle('app', (e,...args)=>{
      if(e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame) throw Error('无效窗口');
      return request(...args);
    });
    win.on('close',e=>{ if(job){e.preventDefault();job.quit=true;stop();} });
    initUpdates();
    await win.loadFile(path.join(__dirname,'index.html'));
    const check=()=>watchPlugins().catch(e=>console.warn('Plugin checks:',e.message));
    setTimeout(check,2500).unref();
    setInterval(check,30000).unref();
    win.on('focus',()=>{win.flashFrame(false);check();});
  }).catch(err=>{
    dialog.showErrorBox('Agent Company','无法启动 / Startup failed\n'+err.message+'\n'+data);
    app.quit();
  });
  app.on('window-all-closed',()=>{closing=true;codexPool.clear();online?.close();notes?.flush();db?.close();app.quit();});
}
