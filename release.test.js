const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {pathsFor,backup,exportChat}=require('./workspace');
const {openDirectory}=require('./catalog-worker');
const {createIndex}=require('./indexer');
const yaml=require('yaml');

function temp(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ac-release-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100}));
  return dir;
}
test('Installed paths separate the project, profile and external CLI settings from app.asar',()=>{
  const source=path.join(os.tmpdir(),'app.asar'),profile=path.join(os.tmpdir(),'Profile'),resources=os.tmpdir();
  const installed=pathsFor(true,profile,resources,source);
  assert.equal(installed.policy,path.join(resources,'agy-chat.json'));
  assert.equal(installed.data,path.join(profile,'data'));
  assert.equal(installed.initial,path.join(profile,'Projects','Workspace'));
  assert.equal(installed.cli,path.join(profile,'data','tools','agy.exe'));
  assert.equal(pathsFor(false,profile,resources,source).data,path.join(source,'data'));
});
test('Back up an open database consistently without overwriting an earlier backup',t=>{
  const dir=temp(t),file=path.join(dir,'中文备份.sqlite');
  const db=new DatabaseSync(':memory:');
  try{
    db.exec("CREATE TABLE prefs(name TEXT); INSERT INTO prefs VALUES('主题')");
    backup(db,file);
    db.exec('DELETE FROM prefs');
    assert.throws(()=>backup(db,file));
    assert.throws(()=>backup(db,path.join(dir,'test.js')));
    const copy=new DatabaseSync(file,{readOnly:true});
    try{
      assert.equal(copy.prepare('SELECT name FROM prefs').get().name,'主题');
      assert.equal(copy.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    }finally{copy.close();}
  }finally{db.close();}
});
test('Markdown export excludes internal events, tokens, consultation briefs and metadata',t=>{
  const file=path.join(temp(t),'对话.md');
  const row={title:'项目',messages:JSON.stringify([
    {role:'user',text:'你好\n![x](https://example.org/pixel)',consult:{brief:'private'}},
    {role:'assistant',text:'回复',events:[{detail:'private'}],decisions:[{question:'何时',reply:'周二'}]}
  ]),secret:'private'};
  exportChat(row,file,false);
  const text=fs.readFileSync(file,'utf8');
  assert.match(text,/你好/);assert.match(text,/周二/);assert.match(text,/    !\[x\]/);
  assert.doesNotMatch(text,/private/);
  assert.throws(()=>exportChat(row,file,true));
});
test('Installed catalog is opt-in on a clean profile and omits the private feed',async t=>{
  const dir=temp(t);
  const worker=openDirectory(path.join(dir,'market.sqlite'),true);
  try{
    const status=await worker({op:'status'});
    assert.equal(status.auto,false);assert.equal(status.running,false);
    assert.equal(status.providers.some(p=>p.id==='company'),false);
  }finally{await worker.close();}
  const db=new DatabaseSync(':memory:');
  const seen=[];
  try{
    const index=createIndex(db,{fetchPage:async id=>{seen.push(id);return {items:[]};}},0,true);
    index.sync();
    assert.equal(seen.length,0);
    await index.request({op:'auto',value:true});
    await new Promise(ok=>setImmediate(ok));
    assert(seen.length>0);assert(!seen.includes('company'));
  }finally{db.close();}
});
test('Packaging includes runtime scripts and excludes databases, tests, credentials and dev tools',()=>{
  const config=yaml.parse(fs.readFileSync(path.join(__dirname,'electron-builder.yml'),'utf8'));
  const files=config.files.filter(f=>!f.startsWith('!'));
  assert(files.includes('workspace-ui.js')&&files.includes('workspace.js'));
  assert.equal(config.electronFuses.onlyLoadAppFromAsar,true);
  assert.equal(config.publish.repo,'agent-company-desktop');
  assert.equal('github:'+config.publish.owner+'/'+config.publish.repo,require('./package.json').repository);
  assert.match(require('./package.json').scripts.dist,/--publish never$/);
  for(const name of files){
    assert.match(name,/^[a-z0-9.-]+\.(js|json|css|html|png|svg)$/);
    assert(!name.includes('.test.')&&!name.includes('prepare-release'));
    assert(fs.existsSync(path.join(__dirname,name)));
  }
  for(const [,asset] of fs.readFileSync(path.join(__dirname,'index.html'),'utf8').matchAll(/(?:src|href)="([^"]+)"/g)){
    assert(files.includes(asset),asset);
  }
});

const {meter,history}=require('./tasks');
const {readReply}=require('./api-stream');
const {updates}=require('./updates');
test('Usage is per call, cumulative stream totals replace earlier values, unknown stays unknown',async()=>{
  const calls=[],a={name:'Worker',provider:'api',secret:'never-store'};
  const report=meter(calls,a);
  const frames=[{type:'message_start',message:{usage:{input_tokens:5,output_tokens:1}}},
    {type:'content_block_delta',delta:{type:'text_delta',text:'test'}},
    {type:'message_delta',usage:{output_tokens:8}},{type:'message_stop'}];
  const response=new Response(frames.map(row=>'data: '+JSON.stringify(row)+'\n\n').join(''),{headers:{'content-type':'text/event-stream'}});
  await readReply(response,true,null,100,false,report);
  assert.equal(calls[0].tokens,13);
  meter(calls,a)({totalTokens:33});
  meter(calls,a)();
  assert.equal(calls[1].tokens,33);
  assert.equal(calls[2].tokens,undefined);
  assert(!JSON.stringify(calls).includes('never-store'));
});
test('History tolerates older and interrupted conversations',()=>{
  const tasks=history([{id:'one',messages:JSON.stringify([{role:'user',text:'old',at:1},{role:'assistant',text:'ok'},
    {role:'user',text:'stopped',at:2},{role:'assistant',stopped:true,error:true},
    {role:'user',text:'unfinished',at:3}])}]);
  assert.deepEqual(tasks.map(t=>t.status),['interrupted','stopped','done']);
  assert.equal(tasks[0].index,4);
});
test('Software updates require a check then download. Unsigned builds only reveal the installer',async()=>{
  const opened=[];
  const u={on(){},async checkForUpdates(){return {isUpdateAvailable:true,updateInfo:{version:'2.0.0'}};},
    async downloadUpdate(){return ['setup.exe'];},quitAndInstall(){throw Error('unexpected install');}};
  const flow=updates(u,()=>{},file=>opened.push(file));
  assert.equal(u.autoInstallOnAppQuit,false);
  assert.equal(u.autoDownload,false);
  assert.equal((await flow.run('download')).status,'idle');
  assert.equal((await flow.run('check')).status,'available');
  assert.equal((await flow.run('download')).status,'ready');
  assert.equal(opened.length,0);
  await flow.run('install');
  assert.deepEqual(opened,['setup.exe']);
});
test('Only beta clients follow prereleases and they never silently install',()=>{
  for(const currentVersion of ['1.5.0-beta.1','1.5.0','1.5.1']){
    const client={currentVersion,on(){}};
    updates(client,()=>{});
    assert.equal(client.allowPrerelease,currentVersion.includes('-beta.'));
    assert.equal(client.autoInstallOnAppQuit,false);
    assert.equal(client.autoDownload,false);
    assert.equal(client.allowDowngrade,false);
  }
});
test('Private or unreachable release feeds never report the app as up to date',async()=>{
  const flow=updates({on(){},async checkForUpdates(){throw Error('private');}},()=>{});
  assert.equal((await flow.run('check')).status,'unavailable');
});
