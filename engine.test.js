const test = require('node:test');
const assert = require('node:assert/strict');
const {dispatch, validate} = require('./engine');

// 用本机 Node 子进程代替模型，测试 stdin、stdout 和调度，不联网。
function local(id, fn) {
  const src = `let buf='';process.stdin.setEncoding('utf8').on('data',s=>buf+=s).on('end',()=>console.log((${fn})(buf.trim())))`;
  return {id,name:id,provider:'cli',exe:process.execPath,args:JSON.stringify(['-e',src])};
}
function task(team, text='你好，Agent Company！') {
  const logs=[];
  const ctx={
    signal:new AbortController().signal,
    cwd:__dirname,
    notify:msg=>logs.push(msg)
  };
  const result=dispatch(team,[{role:'user',text}],ctx);
  return {result, logs, route:()=>logs.filter(l=>l.type==='step').map(l=>l.event.id)};
}
const manager=local('1',input=>input.includes('\n员工表：')?
  '{"tasks":[{"worker":1,"task":"处理文本"}]}':input);
const worker=local('2',input=>input.includes('\n可用技能：')?
  '{"calls":[{"skill":1,"input":"中文 & | %PATH%"}]}':input);

test('总管直接答复，特殊字符按纯文本传递',async()=>{
  const run=task({manager,workers:[]},'中文 & | %PATH%');
  assert.match(await run.result,/中文 & \| %PATH%/);
  assert.deepEqual(run.route(),['1']);
});

test('插件进程真实收到 UTF-8 输入，结果通过员工回传总管',async()=>{
  const tool={...local('3',input=>'已处理-'+input),kind:'program',enabled:true};
  const run=task({manager,workers:[{...worker,skills:[tool]}]});
  assert.match(await run.result,/已处理-中文 & \| %PATH%/);
  assert.deepEqual(run.route(),['1','2','3','2','1']);
  assert.equal(run.logs.filter(l=>l.type==='finish'&&l.event.state==='done').length,5);
});

test('禁用的技能不会执行',async()=>{
  const run=task({manager,workers:[{...worker,skills:[{id:'3',enabled:false}]}]});
  await run.result;
  assert.deepEqual(run.route(),['1','2','1']);
});

test('员工选择未挂载的技能时中断，不伪造成功',async()=>{
  const bad=local('2',()=>'{"calls":[{"skill":99,"input":"x"}]}');
  const run=task({manager,workers:[{...bad,skills:[{id:'3',enabled:true,kind:'time'}]}]});
  await assert.rejects(run.result,/无效/);
  assert.deepEqual(run.route(),['1','2']);
  assert.equal(run.logs.at(-1).event.state,'error');
});

test('远程模型禁止未加密连接，Codex 模型名拒绝命令字符',()=>{
  assert.throws(()=>validate({name:'1',provider:'api',url:'http://example.org',model:'m'}));
  assert.throws(()=>validate({name:'1',provider:'codex',model:'m & exit'}));
});
const {DatabaseSync}=require('node:sqlite');
const {createMarket}=require('./market');
function memoryMarket(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec('CREATE TABLE projects(name TEXT,team TEXT)');
  const fakeStorage={isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from('test-'+s)};
  return {market:createMarket(db,fakeStorage),db};
}

test('内置市场可重复安装、卸载和跨次读取自建技能', t=>{
  const {market}=memoryMarket(t);
  const first=market.state().catalog[0];
  market.skill({action:'install',id:first.id});
  market.skill({action:'install',id:first.id});
  assert.deepEqual(market.state().installed,[first.id]);
  const id=market.skill({name:'整理',content:'按时间排序'});
  market.skill({id,name:'整理',content:'按优先级排序'});
  assert.equal(market.state().catalog.find(s=>s.id===id).content,'按优先级排序');
  market.skill({action:'remove',id:first.id});
  assert.deepEqual(market.state().installed,[id]);
  assert.throws(()=>market.skill({name:'空指令',content:' '}));
});

test('多渠道独立绑定、屏蔽密钥、更换地址不继承凭据、被引用时禁止删除',t=>{
  const {market,db}=memoryMarket(t);
  const fields={name:'A',model:'m1',preset:'custom',url:'http://localhost:11434/v1/chat/completions'};
  const a=market.channel({...fields,key:'tokenA'});
  const b=market.channel({...fields,name:'B',protocol:'anthropic',key:'tokenB'});
  const user={provider:'channel',channelId:a};
  assert.equal(market.resolve(user).protocol,'chat');
  assert.equal(market.resolve({...user,channelId:b}).protocol,'anthropic');
  assert(market.state().channels.every(c=>c.hasKey&&!c.secret&&!c.key));
  market.channel({...fields,id:a,url:'http://localhost:8000/v1/chat/completions'});
  assert.equal(market.resolve(user).secret,undefined);
  db.prepare('INSERT INTO projects VALUES(?,?)').run('测试',JSON.stringify({manager:user,workers:[]}));
  assert.throws(()=>market.channel({id:a,action:'remove'}),/仍在使用/);
  market.channel({id:b,action:'remove'});
  assert.equal(market.state().channels.length,1);
});

test('自建指令技能仅在员工提交结果时应用',async()=>{
  const skill={id:'3',kind:'instruction',name:'格式',content:'只用项目符号',always:true,enabled:true};
  const run=task({manager,workers:[{...worker,skills:[skill]}]});
  assert.match(await run.result,/格式：只用项目符号/);
  assert.deepEqual(run.route(),['1','2','3','2','1']);
});

test('Claude Messages 请求头、系统指令和文本解析',async t=>{
  const {model}=require('./engine');
  t.mock.method(global,'fetch',async(url,opts)=>{
    assert.equal(opts.headers['x-api-key'],'sample');
    assert.equal(opts.headers.Authorization,undefined);
    const body=JSON.parse(opts.body);
    assert.match(body.system,/总管/);
    assert.equal(body.messages[0].role,'user');
    return Response.json({content:[{type:'thinking',thinking:'ignored'},{type:'text',text:'你好'}]});
  });
  const a={provider:'api',name:'总管',url:'https://example.com/v1/messages',model:'example',protocol:'anthropic',secret:'placeholder'};
  assert.equal(await model(a,'test',{signal:new AbortController().signal,decrypt:()=>'sample'}),'你好');
});
const agy=require('./antigravity');
test('Antigravity 将多行中文和 shell 字符编码为单条用户事件',()=>{
  const value='你好，反重力\n" & | %PATH% 以及 `命令`';
  const line=agy.prompt(value);
  assert.equal(line.split('\n').length,1);
  assert.deepEqual(JSON.parse(line),{event:'user',message:{content:value}});
  assert.throws(()=>validate({provider:'agy',name:'总管',model:'x & exit'}));
});

test('Antigravity 只采用成功的最终回答，避免把事件日志当作派活结果',()=>{
  const answer='{"tasks":[{"worker":1,"task":"中文任务"}]}';
  const stream=[{event:'message',message:{content:'进度'}},{event:'result',result:{status:'SUCCESS',response:answer}}]
    .map(o=>JSON.stringify(o)).join('\r\n');
  assert.equal(agy.answer(stream),answer);
  assert.throws(()=>agy.answer(stream,1));
  assert.throws(()=>agy.answer('{"status":"ERROR","error":"invalid model"}',1),/invalid model/);
  assert.throws(()=>agy.answer('{"event":"message"}'));
});

test('Antigravity 解析模型清单并去重',()=>{
  const rows=agy.modelList('Available models:\ngemini-demo-high     Gemini Demo (High)\nclaude-demo\tClaude Demo\ngemini-demo-high Gemini Demo (High)');
  assert.deepEqual(rows,[{id:'gemini-demo-high',name:'Gemini Demo (High)'},{id:'claude-demo',name:'Claude Demo'}]);
});

test('安装器拒绝未知源、错误摘要和覆盖已有 CLI',async t=>{
  const fs=require('node:fs/promises'),path=require('node:path');
  const dir=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'ac-verify-'));
  const destination=path.join(dir,'agy.exe');
  t.after(async()=>{await fs.unlink(destination).catch(()=>{});await fs.rmdir(dir);});
  const payload='local-test';
  const manifest={url:'https://example.org/agy.exe',version:'test',sha512:'0'.repeat(128)};
  const fetcher=async url=>url.endsWith('json')?Response.json(manifest):new Response(payload);
  const options={fetcher,destination,arch:'x64'};
  await assert.rejects(agy.install(options),/清单/);
  manifest.url='https://storage.googleapis.com/antigravity-public/antigravity-cli/v1/windows-x64/test.exe';
  await assert.rejects(agy.install(options),/SHA-512/);
  assert.deepEqual(await fs.readdir(dir),[]);
  manifest.sha512=require('node:crypto').createHash('sha512').update(payload).digest('hex');
  assert.equal(await agy.install(options),'test');
  assert.equal(await fs.readFile(destination,'utf8'),payload);
  await assert.rejects(agy.install(options),/已安装/);
});
test('Windows 真实子进程使用 stream-json 往返，终端事件不混入回复',{skip:process.platform!=='win32'},async t=>{
  const fs=require('node:fs/promises'),path=require('node:path');
  const dir=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'ac agy '));
  const cli=path.join(dir,'agy.cmd'),stub=path.join(dir,'stub.cjs');
  t.after(async()=>{await fs.unlink(cli);await fs.unlink(stub);await fs.rmdir(dir);});
  await fs.writeFile(cli,'@echo off\r\n"'+process.execPath+'" "%~dp0stub.cjs" %*\r\n');
  await fs.writeFile(stub,`
    const assert=require('node:assert/strict');
    const args=process.argv.slice(2);
    assert.equal(args[args.indexOf('--model')+1],'demo-high');
    assert.equal(args[args.indexOf('--input-format')+1],'stream-json');
    assert.equal(args[args.indexOf('--mode')+1],'plan');
    assert.match(require('node:path').basename(process.cwd()),/^ac-chat-/);
    const policy=JSON.parse(require('node:fs').readFileSync(args[args.indexOf('--settings')+1],'utf8'));
    assert(policy.permissions.deny.includes('command(*)'));
    assert(args.includes('--sandbox'));
    assert(!args.includes('--dangerously-skip-permissions'));
    let input='';
    process.stdin.setEncoding('utf8').on('data',s=>input+=s).on('end',()=>{
      const item=JSON.parse(input);
      assert.equal(item.event,'user');
      assert(item.message.content.includes('Never call tools'));
      assert(item.message.content.includes('中文 & | %PATH%'));
      console.log(JSON.stringify({event:'message',message:{content:'progress'}}));
      console.log(JSON.stringify({event:'result',result:{status:'SUCCESS',response:'模型回答'}}));
    });
  `);
  const events=[];
  const result=await dispatch({manager:{name:'总管',id:'1',provider:'agy',model:'demo-high'},workers:[]},
    [{role:'user',text:'中文 & | %PATH%'}],
    {paths:{agy:cli},cwd:dir,signal:new AbortController().signal,notify:e=>events.push(e)});
  assert.equal(result,'模型回答');
  assert.deepEqual(events.filter(x=>x.type==='delta').map(x=>x.text),['模型回答']);
});
function simulatedTeam(t,tasks,perform,{limit,skills=[],plugin}={}){
  const events=[],inputs=[],controller=new AbortController();
  const agent=id=>({id,name:id,provider:'api',url:'https://example.org/v1/chat/completions',model:id,skills});
  const team={manager:{...agent('mgr'),maxParallel:limit},workers:tasks.map((_,i)=>agent('w'+(i+1)))};
  t.mock.method(global,'fetch',async(_url,{body,signal})=>{
    const {model,messages}=JSON.parse(body);
    const prompt=messages.at(-1).content;
    inputs.push({model,prompt});
    const content=model==='mgr'?(prompt.includes('员工表：')?JSON.stringify({tasks}):prompt):await perform(model,prompt,signal);
    return Response.json({choices:[{message:{content}}]});
  });
  const ctx={signal:controller.signal,notify:e=>events.push(e),runPlugin:plugin};
  const result=dispatch(team,[{role:'user',text:'模拟调度'}],ctx);
  return {events,inputs,controller,result};
}
const schedule=(...deps)=>deps.map((dependsOn,i)=>({worker:i+1,task:'job'+(i+1),dependsOn}));
const tick=()=>new Promise(ok=>setImmediate(ok));

test('员工可以乱序完成，依赖满足就开工，报告按计划顺序汇总',async t=>{
  const gates=new Map();
  const {result,events,inputs}=simulatedTeam(t,schedule([],[],[2],[]),id=>new Promise(ok=>gates.set(id,ok)),{limit:2});
  await tick();
  assert.deepEqual([...gates.keys()],['w1','w2']);
  gates.get('w2')('answer-2');
  await tick();
  assert.equal(inputs.at(-1).model,'w3');
  assert.match(inputs.at(-1).prompt,/answer-2/);
  gates.get('w3')('answer-3');
  await tick();
  assert.equal(inputs.at(-1).model,'w4');
  assert.doesNotMatch(inputs.at(-1).prompt,/answer-/);
  gates.get('w4')('answer-4');
  gates.get('w1')('answer-1');
  assert.match(await result,/answer-1.*answer-2.*answer-3.*answer-4/);
  const starts=events.filter(e=>e.type==='step');
  const ends=events.filter(e=>e.type==='finish');
  assert.equal(starts.length,6);
  assert.equal(ends.length,6);
  for(const e of ends)assert.equal(starts[e.event.index].event.id,e.event.id);
});

test('串行模式保留全部前序报告',async t=>{
  const run=simulatedTeam(t,schedule([],[],[]),async id=>'report-'+id,{limit:1});
  await run.result;
  assert.match(run.inputs.find(x=>x.model==='w3').prompt,/report-w1.*report-w2/);
});

test('拒绝自引用、前向引用、重复或不存在的依赖，派活前不启动任何员工',async t=>{
  for(const deps of [[2],[3],[1,1],[0],'1']){
    const run=simulatedTeam(t,schedule([],deps),async()=>{throw Error('unexpected worker');});
    await assert.rejects(run.result,/依赖无效/);
    assert.equal(run.inputs.length,1);
    t.mock.restoreAll();
  }
});

test('员工失败时停止其他请求，不启动排队任务，不用残缺的报告汇总',async t=>{
  const run=simulatedTeam(t,schedule([],[],[]),async (id,prompt,signal)=>{
    if(id==='w2')throw Error('failed worker');
    return new Promise((_,no)=>signal.addEventListener('abort',()=>no(signal.reason),{once:true}));
  },{limit:2});
  await assert.rejects(run.result,/failed worker/);
  assert.deepEqual(run.inputs.map(x=>x.model),['mgr','w1','w2']);
  assert.deepEqual(run.events.filter(e=>e.type==='finish').map(e=>e.event.state).sort(),['done','error','stopped']);
  assert.equal(run.controller.signal.aborted,false);
});

test('停止全部员工，所有已开始的步骤都有结束记录',async t=>{
  const run=simulatedTeam(t,schedule([],[],[],[]),async (id,prompt,signal)=>
    new Promise((_,no)=>signal.addEventListener('abort',()=>no(signal.reason),{once:true})));
  await tick();
  assert.equal(run.inputs.length,4);
  run.controller.abort(Error('user stop'));
  await assert.rejects(run.result,/user stop/);
  assert.equal(run.events.filter(e=>e.event?.state==='stopped').length,3);
  assert.equal(run.inputs.length,4);
});

test('必用指令省去选择模型调用，受管插件依次进入权限检查',async t=>{
  let active=0,peak=0,calls=0;
  const run=simulatedTeam(t,schedule([],[]),async (id,prompt)=>{
    assert.match(prompt,/managed-guide/);
    return id;
  },{skills:[{id:'guide',name:'guide',kind:'instruction',managed:true,enabled:true,always:true}],
    plugin:async()=>{calls++;peak=Math.max(peak,++active);await tick();active--;return 'managed-guide';}});
  await run.result;
  assert.equal(calls,2);
  assert.equal(peak,1);
  assert.equal(run.inputs.length,4);
});

test('受管插件被拒绝后不再启动排队的插件',async t=>{
  let calls=0;
  const run=simulatedTeam(t,schedule([],[]),async id=>id,{
    skills:[{id:'guide',name:'guide',kind:'instruction',managed:true,enabled:true,always:true}],
    plugin:async()=>{calls++;await tick();throw Error('denied');}});
  await assert.rejects(run.result,/denied/);
  assert.equal(calls,1);
});

test('Windows 停止并发的本机 CLI 子进程',{skip:process.platform!=='win32',timeout:13000},async()=>{
  const controller=new AbortController(),events=[];
  const mgr=local('1',()=>JSON.stringify({tasks:[{worker:1,task:'a'},{worker:2,task:'b'}]}));
  const workers=['a','b'].map(id=>({...local(id,()=>''),args:JSON.stringify(['-e',"setTimeout(()=>console.log('done'),6000)"]),skills:[]}));
  const started=Date.now();
  const result=dispatch({manager:mgr,workers},[{role:'user',text:'test'}],{
    cwd:__dirname,signal:controller.signal,notify:e=>{
      events.push(e);
      if(e.type==='step'&&e.event.id==='b')setTimeout(()=>controller.abort(Error('user stop')),250);
    }
  });
  await assert.rejects(result,/user stop/);
  assert.equal(events.filter(e=>e.event?.state==='stopped').length,2);
  assert(Date.now()-started<5500);
});
