const test=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {createMarket}=require('./market');
const {createPlugins}=require('./plugins');
const {previewSkill,parseLink,submission}=require('./directory');
const {dispatch}=require('./engine');
const mcp=require('./mcp');
const url='https://github.com/example/repo/tree/main/abc';
const signal=new AbortController().signal;

function fixture(t,download,confirm=async()=>true){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec('CREATE TABLE projects(id TEXT PRIMARY KEY,team TEXT)');
  const storage={isEncryptionAvailable:()=>true,encryptString:v=>Buffer.from(v),decryptString:b=>b.toString()};
  const market=createMarket(db,storage);
  const plugins=createPlugins(db,storage,confirm,download);
  return {db,market,plugins};
}
test('仅接收允许的 GitHub 链接，仓库多文件选择，拒绝非文本内容',async()=>{
  for(const bad of ['http://github.com/example/repo','https://github.com.evil.example/a/b','https://token@github.com/a/b',url+'?token=123',url+'/..','https://github.com/a/b/blob/main/x.exe'])assert.throws(()=>parseLink(bad));
  const tree=['a','b'].map(n=>({type:'blob',path:n+'/SKILL.md'}));
  const choices=await previewSkill({url:'https://github.com/a/b'},async()=>JSON.stringify({tree}));
  assert.equal(choices.choices.length,2);
  await assert.rejects(previewSkill({url},async()=>'\0'),/UTF-8/);
});
test('公开投稿只生成目标仓库的草稿，MCP 拒绝令牌链接和不安全端点',()=>{
  const v={type:'skill',name:'中文',category:'开发',description:'辅助',url,author:'A / MIT',permission:'只读'};
  const u=new URL(submission(v));
  assert.equal(u.pathname,'/Seven-701/agent-company-desktop/issues/new');
  assert.match(u.searchParams.get('body'),/中文/);
  assert.throws(()=>submission({...v,type:'mcp',url:'https://127.0.0.1/mcp'}));
  assert.throws(()=>mcp.connection({url:'https://host/mcp?token=123'}));
  assert.throws(()=>mcp.connection({url:'http://example.com/mcp'}));
});
test('预览防篡改、更新重置授权，禁用和卸载覆盖全部项目',async t=>{
  let version='第一版';
  const {db,market,plugins:p}=fixture(t,async()=>`---\nname: demo\n---\n${version}`,async()=>false);
  const {key,items:[item]}=await p.github({url});
  const {id}=item;
  assert.throws(()=>p.apply({key,id:'bad'}));
  p.apply({key,id,content:'篡改'});
  assert.throws(()=>p.apply({key,id}));
  assert.throws(()=>market.skill({action:'remove',id}));
  const slot=p.reference({id:'3',enabled:true,marketId:id});
  for(const pid of ['a','b'])db.prepare('INSERT INTO projects VALUES(?,?)').run(pid,JSON.stringify({workers:[{skills:[slot]}]}));
  await assert.rejects(p.run(slot,'',signal),/拒绝/);
  p.permission({id,permission:'allow'});
  assert.equal(await p.run(slot,'',signal),'第一版');
  assert.deepEqual(await p.update(id),{current:true});
  version='第二版';
  const next=await p.update(id);
  assert.equal(await p.run(slot,'',signal),'第一版');
  p.apply({key:next.key,id});
  const stored=market.state().catalog.find(i=>i.id===id);
  assert.equal(stored.content,'第二版');
  assert.equal(stored.permission,'ask');
  p.permission({id,permission:'deny'});
  assert.equal(p.resolve({skills:[slot]}).skills[0].enabled,false);
  await assert.rejects(p.run(slot,'',signal),/禁用/);
  p.remove(id);
  for(const row of db.prepare('SELECT team FROM projects').all())assert.deepEqual(JSON.parse(row.team).workers[0].skills,[]);
  await assert.rejects(p.run(slot,'',signal),/卸载/);
});

const tools=[{name:'echo',description:'本地回显',inputSchema:{type:'object',properties:{text:{type:'string'}},required:['text']}}];
function rpc(message,tools){
  const {method,id,params}=message;
  const result=method==='initialize'?{protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'fixture',version:'1'}}:
    method==='tools/list'?{tools}:method==='tools/call'?{content:[{type:'text',text:'收到'+params.arguments.text}]}:{};
  if(id!==undefined)return {jsonrpc:'2.0',id,result};
}
function local(id,reply){
  const code=`let buf='';process.stdin.setEncoding('utf8').on('data',s=>buf+=s).on('end',()=>console.log((${reply})(buf)))`;
  return {id,name:id,provider:'cli',exe:process.execPath,args:JSON.stringify(['-e',code])};
}
test('真实 stdio MCP 握手、列工具、校验参数，按 1 → 2 → 3 → 2 → 1 执行',async t=>{
  const {plugins:p}=fixture(t);
  const src=`require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
    const response=(${rpc})(JSON.parse(line),${JSON.stringify(tools)});
    if(response)console.log(JSON.stringify(response));
  })`;
  const v={transport:'stdio',exe:process.execPath,args:JSON.stringify(['-e',src])};
  const {key,items:[item]}=await p.inspect(v);
  assert.throws(()=>mcp.argumentsFor(item,{text:4}),/参数/);
  p.apply({key,id:item.id});
  const skill=p.reference({id:'3',marketId:item.id,enabled:true,always:true});
  assert.equal(skill.always,false);
  const manager=local('1',s=>s.includes('员工表：')?'{"tasks":[{"worker":1,"task":"回显"}]}':s);
  const worker=local('2',s=>s.includes('可用技能：')?'{"calls":[{"skill":1,"input":{"text":"中文"}}]}':s);
  const route=[];
  const result=await dispatch({manager,workers:[p.resolve({...worker,skills:[skill]})]},[{role:'user',text:'回显'}],
    {signal,cwd:__dirname,runPlugin:p.run,notify:m=>{if(m.type==='step')route.push(m.event.id);}});
  assert.deepEqual(route,['1','2','3','2','1']);
  assert.match(result,/收到中文/);
});
test('Streamable HTTP 令牌隔离，工具变化阻止调用，更新后重新询问',async t=>{
  const http=require('node:http');
  const live=structuredClone(tools);
  const requests=[];
  const server=http.createServer(async(req,res)=>{
    if(req.method!=='POST'){res.writeHead(405);return res.end();}
    if(req.headers.authorization!=='Bearer test-only'){res.writeHead(401);return res.end();}
    let body='';
    for await(const chunk of req)body+=chunk;
    const msg=JSON.parse(body);
    requests.push(msg.method);
    const response=rpc(msg,live);
    res.writeHead(response?200:202,{'content-type':'application/json'});
    res.end(response?JSON.stringify(response):'');
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>{server.closeAllConnections();server.close();});
  const {plugins:p,market}=fixture(t);
  const {items:[tool],key}=await p.inspect({url:'http://127.0.0.1:'+server.address().port+'/mcp',key:'test-only'});
  assert.equal(tool.hasToken,true);
  p.apply({id:tool.id,key});
  const installed=market.state().catalog.find(i=>i.id===tool.id);
  assert.equal(installed.secret,undefined);
  assert.equal(installed.server,undefined);
  const s=p.reference({id:'slot',marketId:tool.id,enabled:true});
  p.permission({id:tool.id,permission:'allow'});
  assert.equal(await p.run(s,{text:'测试'},signal),'收到测试');
  live[0].description='新版测试';
  await assert.rejects(p.run(s,{text:'变化'},signal));
  assert.equal(requests.filter(x=>x==='tools/call').length,1);
  const next=await p.update(tool.id);
  p.apply({id:tool.id,key:next.key});
  assert.equal(market.state().catalog.find(i=>i.id===tool.id).permission,'ask');
});
test('订阅检查只提醒，自动模式跨项目同步、重置权限并在调用前检查最新内容',async t=>{
  let text='v1',requests=0,confirms=0;
  const {db,market,plugins:p}=fixture(t,async()=>{
    requests++;if(!text)throw Error('offline');return '---\nname: '+text+'\n---\n'+text;
  },async()=>{confirms++;return true;});
  const {key,items:[item]}=await p.github({url});
  const {id}=item;
  const current=()=>market.state().catalog.find(e=>e.id===id);
  p.apply({key,id});
  const ref=p.reference({id:'3',marketId:id,enabled:true});
  db.prepare('INSERT INTO projects VALUES(?,?)').run('p',JSON.stringify({workers:[{skills:[ref]}]}));
  text='v2';await p.scan(true);
  assert.equal(current().content,'v1');assert.equal(current().updateState,'available');
  p.permission({id,permission:'allow',syncMode:'auto'});
  await p.scan(true);
  assert.equal(current().permission,'ask');
  assert.equal(JSON.parse(db.prepare('SELECT team FROM projects').get().team).workers[0].skills[0].name,'v2');
  text='v3';
  assert.equal(await p.run(ref,'',signal),'v3');assert.equal(confirms,1);
  text=null;
  await assert.rejects(p.run(ref,'',signal),/最新版本/);
  assert.equal(current().content,'v3');
  const checkpoint=requests;
  p.permission({id,permission:'deny'});
  await p.scan(true);
  await assert.rejects(p.run(ref,'',signal),/禁用/);
  assert.equal(requests,checkpoint);
});
test('插件在检查期间被卸载后不会被后台恢复',async t=>{
  let calls=0,release;
  const {market,plugins:p}=fixture(t,async()=>++calls===1?'first':new Promise(r=>{release=r;}));
  const {key,items:[{id}]}=await p.github({url});
  p.apply({key,id,syncMode:'auto'});
  const pending=p.scan(true);p.remove(id);release('next');await pending;
  assert(!market.state().installed.includes(id));
});
test('后台同步后旧窗口不能授权新版本或覆盖最新内容',async t=>{
  let body='v1';
  const {plugins:p,market}=fixture(t,async()=>body);
  const {key,items:[{id,revision}]}=await p.github({url});
  p.apply({key,id,syncMode:'auto'});
  body='v2';
  const stale=await p.update(id);
  body='v3';
  await p.scan(true);
  assert.throws(()=>p.permission({id,revision,permission:'allow'}),/版本已变化/);
  assert.throws(()=>p.apply({id,key:stale.key}),/版本已变化/);
  const current=market.state().catalog.find(i=>i.id===id);
  assert.equal(current.content,'v3');
  assert.equal(current.permission,'ask');
});
