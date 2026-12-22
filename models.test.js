const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {PassThrough}=require('node:stream');
const {apiModels,effortFor,listCodex,normalize}=require('./models');
const {model,validate,dispatch}=require('./engine');
const {answer}=require('./antigravity');

test('Antigravity 软拒绝或缺少最终消息时给出诊断，隐藏原始日志和个人信息',()=>{
  const data=JSON.stringify({event:'result',result:{status:'SUCCESS',response:''}});
  assert.throws(()=>answer(data,0,'soft-denying tool confirmation "Bash" Bearer SECRET'),e=>
    e.message.includes('工具')&&!e.message.includes('SECRET'));
  assert.throws(()=>answer('{"event":"result","result":{"status":"ERROR","error":{"message":"User location is not supported for the API use"}}}',1),/地区/);
  assert.throws(()=>answer('{"event":"message","message":{"content":"SECRET"}}',5),e=>e.message.includes('exit 5')&&!e.message.includes('SECRET'));
  assert.throws(()=>answer('',1,'quota exceeded',true),/usage/);
  assert.equal(answer('{"event":"result","result":{"status":"SUCCESS","response":"OK"}}',0,'warning'),'OK');
});

test('旧配置中的隐藏档位不会传给其他渠道，同一模型不重复指定强度',()=>{
  assert.equal(effortFor({provider:'api',effort:'low'}),undefined);
  assert.equal(effortFor({provider:'agy',effort:'low',model:'gemini-helium-high'}),undefined);
  const a={name:'1',provider:'agy',model:'gemini-helium-high',effort:'high',effortProvider:'agy'};
  assert.equal(effortFor(a),undefined);
  assert.equal(effortFor({...a,model:''}),'high');
  assert.throws(()=>validate({...a,effort:'low'}));
  for(const provider of ['codex','agy','api','claude'])assert.throws(()=>effortFor({provider,effortProvider:provider,effort:'high & whoami'}));
  assert.equal(effortFor({provider:'claude',effortProvider:'claude',effort:'high'}),'high');
});

test('本机缓存过滤隐藏模型、未知档位、重复 ID 和无关字段',()=>{
  const a={slug:'a',visibility:'list',supported_reasoning_levels:[{effort:'low'},{effort:'xhigh'},{effort:'bad'}],secret:'secret'};
  assert.deepEqual(normalize([a,a,{slug:'b',visibility:'hide'}],'codex'),[{id:'a',name:'a',efforts:['low','xhigh'],isDefault:false}]);
});

test('Codex 目录翻页不创建线程，保留各模型独立档位',async()=>{
  const calls=[];
  const rows=await listCodex('codex.exe',()=>{
    const p=Object.assign(new EventEmitter(),{stdin:new PassThrough(),stdout:new PassThrough(),stderr:new PassThrough()});
    p.stdin.on('data',line=>{
      const msg=JSON.parse(line);
      calls.push(msg.method);
      const later=msg.params?.cursor==='next';
      if(msg.id)queueMicrotask(()=>p.stdout.write(JSON.stringify({id:msg.id,result:msg.id===1?{}:{
        data:[{id:later?'b':'a',supportedReasoningEfforts:[{reasoningEffort:later?'max':'low'}]}],
        nextCursor:later?null:'next'
      }})+'\n'));
    });
    return p;
  });
  assert.deepEqual(calls,['initialize','initialized','model/list','model/list']);
  assert.deepEqual(rows.map(x=>x.efforts),[['low'],['max']]);
});

test('API 模型目录只向原服务请求，兼容两种认证与翻页',async()=>{
  let count=0;
  const data=await apiModels({url:'https://example.org/prefix/v1/messages',protocol:'anthropic'},'key',async(url,opts)=>{
    assert.equal(url,'https://example.org/prefix/v1/models'+(count?'?after_id=a':''));
    assert.equal(opts.headers['x-api-key'],'key');
    assert.equal(opts.redirect,'error');
    count++;
    return Response.json({data:[{id:count===1?'a':'b'}],last_id:'a',has_more:count===1});
  });
  assert.equal(data.length,2);
  await apiModels({url:'http://localhost:11434/v1/chat/completions'},'key',async(url,opts)=>{
    assert.equal(url,'http://localhost:11434/v1/models');
    assert.equal(opts.headers.Authorization,'Bearer key');
    return Response.json({data:[{id:'qwen-local'}]});
  });
  await assert.rejects(apiModels({url:'https://example.org/unknown'},'key'),/Expected/);
});

test('API 总管派活、员工回复、总管汇总分别使用独立模型和推理强度',async t=>{
  const calls=[];
  t.mock.method(global,'fetch',async(url,opts)=>{
    const b=JSON.parse(opts.body);
    calls.push([b.model,b.reasoning_effort]);
    const content=calls.length===1?'{"tasks":[{"worker":1,"task":"test"}]}':'OK';
    return Response.json({choices:[{message:{content}}]});
  });
  const agent={name:'1',provider:'api',effortProvider:'api',url:'https://example.org/v1/chat/completions',model:'a',effort:'high'};
  const ctx={signal:new AbortController().signal,notify(){}};
  await dispatch({manager:agent,workers:[{...agent,name:'2',model:'b',effort:'low',skills:[]}]},[{role:'user',text:'test'}],ctx);
  assert.deepEqual(calls,[['a','high'],['b','low'],['a','high']]);
  await model({...agent,effort:'default'},'test',ctx);
  assert.equal(calls.at(-1)[1],undefined);
});
