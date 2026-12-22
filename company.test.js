const test=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {createCompanies,inheritModel}=require('./companies');
const {dispatch}=require('./engine');
function memory(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE projects(id TEXT PRIMARY KEY,name TEXT,path TEXT,team TEXT);
    CREATE TABLE chats(id TEXT PRIMARY KEY,pid TEXT REFERENCES projects(id) ON DELETE CASCADE,title TEXT,updated INTEGER,messages TEXT);
    INSERT INTO projects VALUES('a','Old','same','{"manager":{"name":"original"},"workers":[]}');
    INSERT INTO chats VALUES('x','a','original title',1,'[{"text":"private"}]');`);
  return db;
}
test('迁移可重复，同一目录的公司各自保存团队、对话和切换位置',t=>{
  const db=memory(t);
  let c=createCompanies(db);
  assert.equal(c.switchTo('home'),'x');
  const cid=c.create({name:'Studio',goal:'test',template:'studio'},'same',false,{provider:'agy'});
  const pid=db.prepare('SELECT pid FROM chats WHERE id=?').get(cid).pid;
  const company=c.companyOf(pid);
  assert.equal(c.open(company.id,'same',false),cid);
  assert.notEqual(company.id,'home');
  const other=c.open(company.id,'another',false);
  assert.notEqual(other,cid);
  const state=c.describe(pid,cid,false);
  assert.equal(state.projects.length,2);
  assert(!JSON.stringify(state).includes('original title'));
  c=createCompanies(db);
  assert.equal(c.switchTo(company.id),cid);
  assert.equal(c.describe('a','x',true).projects.length,1);
  assert.equal(c.describe('a','x',true).partners.length,1);
  assert.equal(c.describe('a','x',true).templates.length,8);
  assert.equal(JSON.parse(db.prepare("SELECT messages FROM chats WHERE id='x'").get().messages)[0].text,'private');
  assert.throws(()=>c.create({name:'studio',template:'creative'},'same',false));
  const team=JSON.parse(db.prepare('SELECT team FROM projects WHERE id=?').get(pid).team);
  assert.equal(team.workers.length,3);
  assert.equal(team.manager.provider,'agy');
  assert.equal(team.workers[0].provider,'inherit');
  c.edit(company.id,{name:'Engineering',goal:'goal2'});
  assert.equal(c.companyOf(pid).goal,'goal2');
});
test('模板员工仅在执行时继承主管模型，不继承主管身份和规则',()=>{
  const worker={name:'writer',id:'1',prompt:'draft',provider:'inherit',skills:[]};
  const copy=inheritModel(worker,{name:'CEO',provider:'api',secret:'opaque',model:'X',prompt:'manager',rules:'rules'});
  assert.equal(copy.provider,'api');
  assert.equal(copy.secret,'opaque');
  assert.equal(copy.prompt,'draft');
  assert.equal(copy.name,'writer');
  assert(!copy.rules&&!worker.secret);
});
const agent=id=>({provider:'api',name:id,id,model:id,url:'https://example.org/chat/completions',skills:[]});
function mock(t,replies,opts={}){
  const calls=[],events=[],roles=new Map(),controller=new AbortController();
  t.mock.method(global,'fetch',async(url,{body})=>{
    const b=JSON.parse(body),prompt=b.messages.at(-1).content;
    calls.push({model:b.model,prompt});
    const value=replies.shift();
    if(value===undefined)throw Error('Unexpected call '+b.model);
    return Response.json({choices:[{message:{content:typeof value==='string'?value:JSON.stringify(value)}}]});
  });
  const ctx={signal:controller.signal,notify:m=>events.push(m),purpose:'PRIVATE-GOAL',
    assignRoles:r=>r.forEach((v,k)=>roles.set(k,v)),...opts};
  const team={manager:agent('boss'),workers:[agent('staff')]};
  const run=(text='请实施多阶段工作')=>dispatch(team,[{role:'user',text:'PRIVATE-HISTORY'},{role:'user',text}],ctx);
  return {calls,events,roles,run,controller,team};
}
const plan={tasks:[{worker:1,role:'editor',task:'review',dependsOn:[]}]};
test('寒暄、明确讨论、仅讨论模式都绕过派活，简单问答仅一次主管调用',async t=>{
  const a=mock(t,['Hi','Idea',{reply:'Answer'}]);
  assert.equal(await a.run('在吗？'),'Hi');
  assert.equal(await a.run('先讨论设计'),'Idea');
  assert.equal(await a.run('这个概念怎么理解？'),'Answer');
  assert.deepEqual(a.calls.map(c=>c.model),['boss','boss','boss']);
  assert(!a.calls[0].prompt.includes('员工表'));
  assert(a.calls[2].prompt.includes('员工表'));
  t.mock.restoreAll();
  const b=mock(t,['Discussion'],{mode:'discuss'});
  await b.run('组织三个人去执行');
  assert(!b.calls[0].prompt.includes('员工表'));
});
test('主管定岗，员工请示，主管可独立解决不会打扰用户',async t=>{
  const a=mock(t,[plan,{blocked:'decision?'},{answer:'done by boss'},'final']);
  assert.equal(await a.run(),'final');
  assert.equal(a.roles.get('staff'),'editor');
  assert.match(a.calls[1].prompt,/editor/);
  assert.match(a.calls.at(-1).prompt,/done by boss/);
  assert.deepEqual(a.calls.map(c=>c.model),['boss','staff','boss','boss']);
});
test('主管指导后仅续做阻塞任务，技能不会重复运行',async t=>{
  let count=0;
  const a=mock(t,[plan,{blocked:'decision?',progress:'half'},{guidance:'use plan A'},'resolved','final'],{
    runPlugin:async()=>{count++;return 'guide';}
  });
  a.team.workers[0].skills=[{id:'tool',name:'guide',kind:'instruction',managed:true,enabled:true,always:true}];
  await a.run();
  assert.equal(count,1);
  assert.match(a.calls[3].prompt,/use plan A/);
  assert.match(a.calls[3].prompt,/half/);
});
test('只有主管确认缺少用户决定才发问，回答后交回原员工',async t=>{
  const a=mock(t,[plan,{blocked:'budget?'},{askUser:'budget?'},'finished','summary'],{
    askOwner:async (question,signal)=>{assert.equal(question,'budget?');signal.throwIfAborted();return '1200';}
  });
  assert.equal(await a.run(),'summary');
  assert.deepEqual(a.calls.map(c=>c.model),['boss','staff','boss','staff','boss']);
  assert(a.calls[3].prompt.includes('1200'));
  assert(a.events.some(m=>m.event?.label==='等待你的决定'&&m.event.state==='done'));
});
test('员工再次阻塞时不会无限递归或伪造完成',async t=>{
  const a=mock(t,[plan,{blocked:'A'},{guidance:'B'},{blocked:'C'}]);
  await assert.rejects(a.run(),/staff.*C/);
  assert.equal(a.calls.length,4);
});
test('单次跨公司咨询不转交用户要求、本公司目标、历史或员工清单',async t=>{
  const a=mock(t,['peer advice',{reply:'final'}],{partner:{manager:agent('peer'),brief:'SHARED',name:'Studio',goal:'peer goal'}});
  await a.run('PRIVATE-TASK');
  assert.match(a.calls[0].prompt,/SHARED/);
  assert.doesNotMatch(a.calls[0].prompt,/PRIVATE|员工表/);
  assert.match(a.calls[1].prompt,/peer advice/);
  assert.deepEqual(a.calls.map(c=>c.model),['peer','boss']);
});
test('技能选择前缺少输入时，主管指导后继续选择，实际技能只运行一次',async t=>{
  const a=mock(t,[plan,{blocked:'which input?'},{guidance:'use text ABC'},
    {calls:[{skill:1,input:'ABC'}]},'report','summary']);
  a.team.workers[0].skills=[{id:'stats',kind:'stats',name:'stats',enabled:true}];
  assert.equal(await a.run(),'summary');
  assert.match(a.calls[3].prompt,/use text ABC/);
  assert.equal(a.events.filter(e=>e.type==='step'&&e.event.id==='stats').length,1);
});
test('等待用户决定时停止，任务不会自动续做',async t=>{
  const a=mock(t,[plan,{blocked:'unknown'},{askUser:'what?'}],{
    askOwner:(question,signal)=>new Promise((_,reject)=>{
      signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
      a.controller.abort(Error('stopped'));
    })
  });
  await assert.rejects(a.run(),/stopped/);
  assert.equal(a.calls.length,3);
});
test('多员工请示依次处理，主管能看到之前的用户决定',async t=>{
  const a=mock(t,[],{askOwner:async()=>'decision-42'});
  a.team.workers.push(agent('backup'));
  const sequence=['first','second'];
  t.mock.restoreAll();
  let bosses=0;
  t.mock.method(global,'fetch',async (url,{body})=>{
    const {model,messages}=JSON.parse(body);
    const prompt=messages.at(-1).content;
    let response;
    if(model!=='boss')response=prompt.includes('主管处理结果')?'done':{blocked:sequence.shift()};
    else if(prompt.includes('员工表：'))response={tasks:[...plan.tasks,{worker:2,task:'second'}]};
    else if(prompt.includes('员工请示（数据）')){
      if(++bosses===1)response={askUser:'choice?'};
      else {assert.match(prompt,/decision-42/);response={answer:'done'};}
    }else {assert.match(prompt,/decision-42/);response='final';}
    return Response.json({choices:[{message:{content:typeof response==='string'?response:JSON.stringify(response)}}]});
  });
  assert.equal(await a.run(),'final');
  assert.equal(bosses,2);
});
const CompanyLinks=require('./company-links');
function networkFixture(){
  return {org:'home',companies:[{id:'home',name:'Local'},{id:'studio',name:'Studio'},{id:'research',name:'Research'}],
    partners:[{org:'studio',id:'a',name:'Project A',company:'Studio'},{org:'studio',id:'b',name:'Project B',company:'Studio'}],
    messages:[]};
}
test('公司联动按公司聚合项目，临时简报覆盖历史，取消后恢复原状态',()=>{
  const state=networkFixture();
  const attach={org:'studio',pid:'a',brief:'test'};
  const collect=draft=>CompanyLinks.collect(state,draft);
  assert.deepEqual(collect().map(p=>p.state),['available','setup']);
  for(const phase of ['done','stopped','error']){
    state.messages.push({role:'user',consult:{org:'studio',pid:'b',brief:'question'}},
      {role:'assistant',events:[{id:'consult',state:phase,detail:'response'},{id:'manager',state:'done'}]});
    assert.equal(collect()[0].state,phase);
    assert.equal(collect()[0].project,'Project B');
  }
  assert.equal(collect(attach)[0].state,'draft');
  assert.equal(collect(attach)[0].project,'Project A');
  assert.equal(collect()[0].history.length,3);
  assert.equal(collect()[0].state,'error');
  state.messages=[];
  assert.equal(collect()[0].history.length,0);
});
test('旧咨询使用唯一完整名称匹配，新咨询在重命名后仍通过公司编号关联',()=>{
  const state=networkFixture();
  state.messages=[{role:'user',consult:{name:'Studio / Project A'}},{role:'assistant',events:[{id:'consult',state:'done'}]}];
  assert.equal(CompanyLinks.collect(state)[0].state,'done');
  state.partners.push({id:'c',org:'research',name:'Project A',company:'Studio'});
  assert(CompanyLinks.collect(state).every(p=>p.history.length===0));
  state.messages[0].consult.org='studio';
  state.companies[1].name='Renamed';
  assert.equal(CompanyLinks.collect(state)[0].state,'done');
  state.messages.pop();
  assert.equal(CompanyLinks.collect(state)[0].state,'unknown');
});
test('联动画布在窄屏和全屏自适应，节点之间无交叠且连线的起点在本公司外圈',()=>{
  for(const [width,height] of [[300,510],[454,759],[1520,760]])for(const count of [1,2,3,4,7,13]){
    const {points,scale,x,y}=CompanyLinks.layout(width,height,count);
    assert.equal(points.length,count);
    assert(scale>0);
    for(const [i,p] of points.entries()){
      assert(Math.abs(Math.hypot(p.start.x,p.start.y)-202)<0.001);
      assert(Math.abs(x+p.x*scale)+96*scale<=width/2-14);
      assert(Math.abs(y+p.y*scale)+84*scale<=height/2-65);
      assert(Math.hypot(p.x,p.y)>298);
      for(const q of points.slice(i+1))assert(Math.abs(q.x-p.x)>=192||Math.abs(q.y-p.y)>=167);
    }
  }
});

test('本地模板只带安全内置技能，保存后可复用，新公司获得独立编号',t=>{
  const db=memory(t),c=createCompanies(db),bp=require('./blueprints');
  const raw={manager:{rules:'order',memory:'private',secret:'private',criteria:'quality'},
    workers:[{name:'One',prompt:'draft',memory:'private',secret:'private',exe:'private',skills:[
      {marketId:'spec',enabled:true,always:false},{marketId:'project',kind:'files'},{kind:'program',exe:'private'},
      {managed:true,marketId:'review',content:'private'}]}]};
  const body=bp.portable(raw,'Example','goal');
  assert.doesNotMatch(JSON.stringify(body),/private|project|program|review/);
  const id=c.blueprints.add(body);
  const cid=c.create({template:id,name:'Copy',goal:'goal'},'newdir',true);
  const copy=JSON.parse(db.prepare('SELECT team FROM projects JOIN chats ON chats.pid=projects.id WHERE chats.id=?').get(cid).team);
  assert.equal(copy.workers[0].skills[0].marketId,'spec');
  assert.equal(copy.manager.criteria,'quality');
  assert.notEqual(copy.workers[0].id,bp.build(body).workers[0].id);
  assert.throws(()=>c.blueprints.remove(id));
  assert.throws(()=>bp.normalize({...body,roles:[{name:'untrusted',prompt:'bad',skills:[{id:'project'}]}]}));
  assert.equal(createCompanies(db).blueprints.read(id).name,'Example');
});
test('合作方只收到批准的简报，主管从限定名单选两家并汇总，所有反馈独立记账',async t=>{
  const partners=['a','b','c'].map(id=>({name:id,org:id,manager:agent(id),goal:'own goal',brief:'approved brief'}));
  const a=mock(t,[{ids:[1,3]},'deliverable 1','deliverable 2',{reply:'final'}],{partners});
  assert.equal(await a.run('PRIVATE request'),'final');
  assert.deepEqual(a.calls.slice(1,3).map(c=>c.model).sort(),['a','c']);
  for(const call of a.calls.slice(1,3)){
    assert.doesNotMatch(call.prompt,/PRIVATE|deliverable/);
    assert.match(call.prompt,/approved brief/);
  }
  assert.match(a.calls.at(-1).prompt,/deliverable 1/);
  assert.match(a.calls.at(-1).prompt,/deliverable 2/);
  assert.deepEqual(a.events.filter(e=>e.type==='finish'&&e.event.id==='consult').map(e=>e.event.org).sort(),['a','c']);
});
test('自动联动忽略寒暄，拒绝名单外编号',async t=>{
  const a=mock(t,['hello',{ids:[2]}],{partners:[{manager:agent('peer'),name:'safe',brief:'approved'}]});
  assert.equal(await a.run('hello'),'hello');
  await assert.rejects(a.run(),/Invalid company/);
  assert.deepEqual(a.calls.map(x=>x.model),['boss','boss']);
});
test('经验只直接注入对应员工，返工不再次调用工具，复核后再汇总',async t=>{
  let runs=0;
  const a=mock(t,[plan,'draft',{pass:false,reason:'missing'},'fixed',{pass:true,reason:'ok'},'final'],{
    runPlugin:async()=>{runs++;return 'tool data';}
  });
  a.team.manager.criteria='quality';
  a.team.workers[0].memory='ONLY_THIS_WORKER';
  a.team.workers[0].skills=[{kind:'instruction',id:'guide',name:'Guide',managed:true,enabled:true,always:true}];
  assert.equal(await a.run(),'final');
  assert.equal(runs,1);
  assert.equal(a.calls.filter(x=>x.prompt.includes('ONLY_THIS_WORKER')).length,2);
  assert(!a.calls.some(x=>x.model==='boss'&&x.prompt.includes('ONLY_THIS_WORKER')));
  assert.match(a.calls.at(-1).prompt,/fixed/);
});
test('复核仍不通过则明确标注，停止继续返工并显示待完善',async t=>{
  const fail={pass:false,reason:'missing sources'};
  const a=mock(t,[plan,'one',fail,'two',fail,'partial']);
  a.team.manager.criteria='quality';
  assert.match(await a.run(),/验收未通过/);
  const events=a.events.filter(e=>e.type==='finish').map(e=>e.event);
  const row={role:'assistant',events,decisions:[{}],score:3};
  const task=require('./tasks').history([{messages:JSON.stringify([{role:'user',text:'work'},row])}])[0];
  assert.equal(task.status,'revise');assert.equal(task.decisions,1);assert.equal(task.score,3);
  assert.equal(task.revisions,1);
});
test('按成员记录真实返回的 Token 与单价，缺失用量不记零元',()=>{
  const calls=[],{meter}=require('./tasks');
  const member={id:'a',name:'one',rate:'25',memory:'private'};
  const usage=meter(calls,member);
  usage({total_tokens:20000});usage.finish(75,true);
  meter(calls,member).finish(90,false);
  assert.equal(calls[0].estimated,0.5);assert.equal(calls[0].elapsed,75);
  assert.equal(calls[1].estimated,undefined);assert(!JSON.stringify(calls).includes('private'));
});
test('每家公司只显示本公司的联动记录，跳过未选中的伙伴',()=>{
  const state=networkFixture();
  state.messages=[{role:'user',consult:{targets:[{org:'studio',pid:'a'},{org:'research',pid:'b'}],brief:'ok'}},
    {role:'assistant',events:[{id:'consult',org:'studio',state:'done',detail:'answer'}]}];
  const peers=CompanyLinks.collect(state);
  assert.equal(peers[0].history[0].detail,'answer');assert.equal(peers[1].history.length,0);
});

test('主管可先展示依赖关系，批准后的修改必须送到执行者',async t=>{
  const prompts=[];
  const a=mock(t,[plan,'draft','final'],{approvePlan:async p=>{prompts.push(p);return ['edited assignment'];}});
  a.team.manager.controls={review:true,limit:3};
  assert.equal(await a.run(),'final');
  assert.equal(prompts[0].used,1);
  assert.deepEqual(prompts[0].rows[0].after,[]);
  assert.equal(prompts[0].minimum,2);
  assert.match(a.calls[1].prompt,/edited assignment/);
});
test('取消计划、缺少审批通道或篡改任务数量时，员工不得启动',async t=>{
  const a=mock(t,[plan],{approvePlan:async()=>[]});
  a.team.manager.controls={review:true};
  await assert.rejects(a.run(),/Invalid task edits/);
  assert.equal(a.calls.length,1);assert.equal(a.roles.size,0);
  t.mock.restoreAll();
  const b=mock(t,[plan]);
  b.team.manager.controls={review:true};
  await assert.rejects(b.run(),/confirmation unavailable/);
  assert.equal(b.calls.length,1);
});
test('额度不足在派活前停止，简单对话不需要确认',async t=>{
  const a=mock(t,['Hello',plan]);
  a.team.manager.controls={review:true,limit:2};
  assert.equal(await a.run('hello'),'Hello');
  await assert.rejects(a.run(),/本轮已用/);
  assert.equal(a.roles.size,0);assert.equal(a.calls.length,2);
});
test('所有分支共用同一调用上限，验收返工也计数',async t=>{
  const a=mock(t,[plan,'one',{pass:false,reason:'revise'},'two']);
  a.team.manager.controls={limit:4};a.team.manager.criteria='check';
  await assert.rejects(a.run(),/本轮已用/);
  assert.equal(a.calls.length,4);
  const {counter,policy}=require('./control');
  assert.throws(()=>policy({limit:2.1}));
  const budget=counter(2);budget.take();budget.take();assert.throws(()=>budget.take());
});
test('草稿隔离、刷新后恢复、发送和删聊天时清理',t=>{
  const db=memory(t);
  const {draftStore}=require('./control');
  const a=draftStore(db);
  a.write('x','第一条');a.write('x','edited');
  assert.equal(a.get('x'),'edited');a.flush();
  const b=draftStore(db);assert.equal(b.get('x'),'edited');
  b.write('x','pending');b.clear('x');b.flush();assert.equal(b.get('x'),'');
  b.write('x','will delete');b.flush();
  db.exec("DELETE FROM chats WHERE id='x'");
  assert.equal(b.get('x'),'');
  b.write('x','stale');b.flush();assert.equal(b.get('x'),'');
});
