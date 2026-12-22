const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {PassThrough}=require('node:stream');
const {streamCodex,createCodexPool}=require('./codex-stream');
const {readReply}=require('./api-stream');
const {dispatch,model}=require('./engine');
const tick=()=>new Promise(r=>setImmediate(r));
function sse(){
  const stream=new PassThrough();
  return {stream,response:new Response(stream,{headers:{'content-type':'text/event-stream; charset=utf-8'}})};
}
test('OpenAI SSE emits visible content before completion across fragmented UTF-8 and CRLF',async()=>{
  const {stream,response}=sse(),out=[];
  const result=readReply(response,false,x=>out.push(x),2048);
  const bytes=Buffer.from(': ping\r\n\r\ndata: {"choices":[{"delta":{"reasoning_content":"private"}}]}\r\n\r\ndata: {"choices":[{"delta":{"content":"你好"}}]}\r\n\r\n');
  for(const b of bytes)stream.write(Buffer.from([b]));
  await tick();
  assert.deepEqual(out,['你好']);
  stream.end('data: [DONE]\n\n');
  assert.equal(await result,'你好');
});
test('Anthropic streams only text blocks, ignores thinking, waits for message_stop',async()=>{
  const {stream,response}=sse();
  stream.end(['event: ping\ndata: {"type":"ping"}',
    'data: {"type":"content_block_delta","delta":{"type":"thinking_delta","thinking":"private"}}',
    'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"hello"}}',
    'data: {"type":"message_stop"}'].join('\n\n'));
  assert.equal(await readReply(response,true,null,100),'hello');
});
test('SSE fails closed on truncated replies, provider errors and overlong content',async()=>{
  const chunk='data: {"choices":[{"delta":{"content":"partial"}}]}\n\n';
  for(const [data,max] of [[chunk,50],[chunk+'data: {"error":{}}\n\n',50],[chunk+'data: [DONE]\n\n',2]]){
    const {stream,response}=sse();
    stream.end(data);
    await assert.rejects(readReply(response,false,null,max));
  }
});
const agent=id=>({id,provider:'api',name:id,model:id,url:'https://example.org/v1/chat/completions',skills:[]});
const ctx=()=>({signal:new AbortController().signal,notify(){}});
test('API streaming is limited to visible replies and can be disabled without retries',async t=>{
  const requests=[];
  t.mock.method(global,'fetch',async(url,opt)=>{
    requests.push(JSON.parse(opt.body).stream);
    if(requests.length===4)return new Response('unsupported',{status:400});
    return Response.json({choices:[{message:{content:'OK'}}]});
  });
  await model(agent('a'),'text',ctx(),()=>{});
  await model(agent('a'),'text',ctx());
  await model({...agent('a'),noStream:true},'text',ctx(),()=>{});
  await assert.rejects(model(agent('a'),'text',ctx(),()=>{}),/400/);
  assert.deepEqual(requests,[true,false,false,true]);
});
test('Long dependency chains get scarce slots first without changing report order',async t=>{
  const tasks=[[],[],[],[3],[4]].map((dependsOn,i)=>({worker:i+1,task:'t',dependsOn}));
  const started=[],events=[];
  t.mock.method(global,'fetch',async(url,opt)=>{
    const {model,messages}=JSON.parse(opt.body);
    const prompt=messages.at(-1).content;
    started.push(model);
    const content=model==='boss'?(started.length===1?JSON.stringify({tasks}):prompt):model;
    return Response.json({choices:[{message:{content}}]});
  });
  const value=await dispatch({manager:{...agent('boss'),maxParallel:2},workers:tasks.map(t=>agent('worker'+t.worker))},
    [{text:'run'}],{...ctx(),notify:e=>events.push(e)});
  assert.deepEqual(started.slice(0,3),['boss','worker1','worker3']);
  assert.match(value,/worker1.*worker2.*worker3.*worker4.*worker5/);
  assert.deepEqual(events.find(e=>e.type==='plan').workers.at(-1).after,[4]);
  assert.equal(events.filter(e=>e.type==='reported').length,5);
});
function simulatedCodex(t){
  const pool=createCodexPool(),children=[],requests=[];
  t.after(()=>pool.clear());
  let n=0;
  function start(){
    const child=Object.assign(new EventEmitter(),{stdin:new PassThrough(),stdout:new PassThrough(),stderr:new PassThrough()});
    children.push(child);
    const post=obj=>child.stdout.write(JSON.stringify(obj)+'\n');
    child.stdin.on('data',buf=>{
      const {id,method,params}=JSON.parse(buf);
      requests.push({id,method,params});
      queueMicrotask(()=>{
        if(method==='initialize')post({id,result:{}});
        if(method==='thread/start')post({id,result:{thread:{id:'t'+(++n)},sandbox:{type:'readOnly'}}});
        if(method==='turn/start'){
          const threadId=params.threadId;
          if(params.input[0].text==='pause')return;
          const msg=(method,extra)=>post({method,params:{threadId,...extra}});
          msg('item/agentMessage/delta',{threadId:'old',itemId:'a',delta:'old chat'});
          msg('item/completed',{item:{type:'agentMessage',id:'a',text:threadId}});
          msg('turn/completed',{turn:{status:'completed'}});
        }
      });
    });
    return child;
  }
  const run=(opts={},input='ok',emit)=>streamCodex({},input,{...ctx(),paths:{codex:'mock.exe'},codexPool:pool,cwd:'project',chatId:'one',...opts},emit,start);
  return {children,run,requests,pool};
}
test('Reuse one initialized Codex only in the same chat, always with a fresh read-only thread',async t=>{
  const {children,requests,run,pool}=simulatedCodex(t);
  const chunks=[];
  assert.equal(await run(),'t1');
  assert.equal(await run({},'ok',s=>chunks.push(s)),'t2');
  assert.deepEqual(chunks,['t2']);
  assert.equal(children.length,1);
  assert.equal(requests.filter(m=>m.method==='initialize').length,1);
  assert.equal(requests.filter(m=>m.method==='thread/unsubscribe').length,2);
  for(const x of requests.filter(m=>m.method==='thread/start')){
    assert(x.params.ephemeral);
    assert.equal(x.params.sandbox,'read-only');
  }
  await run({chatId:'two'});
  assert.equal(children.length,2);
  assert(children[0].stdin.writableEnded);
  await run({chatId:'two',cwd:'different'});
  assert.equal(children.length,3);
  pool.clear();
  assert(children.every(c=>c.stdin.writableEnded));
});
test('Concurrent Codex calls keep independent processes and retain at most two idle servers',async t=>{
  const {run,children}=simulatedCodex(t);
  await Promise.all([run(),run(),run()]);
  assert.equal(children.length,3);
  assert.equal(children.filter(c=>!c.stdin.writableEnded).length,2);
});
test('Cancellation discards the active server and stale processes never receive the next prompt',async t=>{
  const {run,children}=simulatedCodex(t);
  const controller=new AbortController();
  await run();
  const result=run({signal:controller.signal},'pause');
  await tick();
  controller.abort(Error('cancel'));
  await assert.rejects(result,/cancel/);
  assert(children[0].stdin.writableEnded);
  await run();
  children[1].emit('close');
  await run();
  assert.equal(children.length,3);
});

test('Local model list combines in-flight reads, expires, refreshes and retries after failure',async()=>{
  const {modelCatalog}=require('./models');
  let n=0,time=0;
  const catalog=modelCatalog(async p=>{
    if(++n===4)throw Error('offline');
    return {source:'cli',models:[p+n]};
  },()=>time);
  await Promise.all([catalog.get('codex'),catalog.get('codex')]);
  await catalog.get('codex');
  assert.equal(n,1);
  await catalog.get('codex',true);
  time=60001;
  assert.deepEqual((await catalog.get('codex')).models,['codex3']);
  await assert.rejects(catalog.get('agy'),/offline/);
  assert.deepEqual((await catalog.get('agy')).models,['agy5']);
  catalog.invalidate('agy');
  await catalog.get('agy');
  assert.equal(n,6);
});

test('Optional skill decision can finish the report in one call but cannot skip mandatory skills',async t=>{
  const calls=[];
  t.mock.method(global,'fetch',async(url,opt)=>{
    const {model,messages}=JSON.parse(opt.body);
    calls.push(model);
    const content=model==='staff'?'{"answer":"ready"}':messages.at(-1).content.includes('员工表：')?
      '{"tasks":[{"worker":1,"task":"整理"}]}':messages.at(-1).content;
    return Response.json({choices:[{message:{content}}]});
  });
  const skill={id:'clock',name:'clock',enabled:true,kind:'stats'};
  const run=()=>dispatch({manager:agent('boss'),workers:[{...agent('staff'),skills:[skill]}]},[{text:'整理'}],ctx());
  assert.match(await run(),/ready/);
  assert.deepEqual(calls,['boss','staff','boss']);
  skill.always=true;
  await assert.rejects(run(),/技能调用列表/);
  assert.equal(calls.length,5);
});
