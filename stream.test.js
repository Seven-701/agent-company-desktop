const test=require('node:test');
const assert=require('node:assert/strict');
const {PassThrough}=require('node:stream');
const {EventEmitter}=require('node:events');
const {streamCodex}=require('./codex-stream');
const {translateLabel}=require('./locale');

function fixture(handler,config={},silent=false){
  const requests=[],output=[];
  const ctx={paths:{codex:'codex.exe'},signal:new AbortController().signal,notify(){}};
  function start(){
    const child=Object.assign(new EventEmitter(),{stdin:new PassThrough(),stdout:new PassThrough(),stderr:new PassThrough()});
    const send=o=>child.stdout.write(JSON.stringify(o)+'\n');
    child.stdin.on('data',d=>{
      const msg=JSON.parse(d);requests.push(msg);
      queueMicrotask(()=>{
        if(msg.id===1)send({id:1,result:{}});
        if(msg.id===2)send({id:2,result:{thread:{id:'abc'},sandbox:{type:'readOnly'}}});
        if(msg.id===3)handler(send);
      });
    });
    return child;
  }
  return {requests,output,result:streamCodex(config,'test',ctx,silent?undefined:s=>output.push(s),start)};
}
test('Codex 员工和内部规划步骤不显示中间输出，也会传递选择的模型及推理档位',async()=>{
  const f=fixture(send=>{
    send({method:'item/completed',params:{threadId:'abc',item:{type:'agentMessage',text:'report'}}});
    send({method:'turn/completed',params:{threadId:'abc',turn:{status:'completed'}}});
  },{model:'test-model',effort:'xhigh'},true);
  assert.equal(await f.result,'report');
  assert.equal(f.requests.at(-2).params.model,'test-model');
  assert.equal(f.requests.at(-1).params.effort,'xhigh');
  assert.deepEqual(f.output,[]);
});
test('Codex 流式通道只输出最终消息，使用低推理、临时只读会话',async()=>{
  const f=fixture(send=>{
    const post=(method,v)=>send({method,params:{threadId:'abc',...v}});
    post('item/started',{item:{id:'x',type:'agentMessage',phase:'commentary'}});
    post('item/agentMessage/delta',{itemId:'x',delta:'hidden'});
    post('item/agentMessage/delta',{itemId:'y',delta:'你'});
    post('item/agentMessage/delta',{itemId:'y',delta:'好'});
    post('item/completed',{item:{type:'agentMessage',id:'y',text:'你好'}});
    post('turn/completed',{turn:{status:'completed'}});
  });
  assert.equal(await f.result,'你好');
  assert.deepEqual(f.output,['你','好']);
  assert.equal(f.requests.at(-1).params.effort,'low');
  assert.equal(f.requests.at(-2).params.sandbox,'read-only');
  assert.equal(f.requests.at(-2).params.ephemeral,true);
});
test('发出 turn 后失败时不重试计费请求',async()=>{
  const f=fixture(send=>send({id:3,error:{message:'test'}}));
  await assert.rejects(f.result,e=>!e.beforeTurn);
});
test('切换语言保留 HTML 属性、空白和应用名称',()=>{
  assert.equal(translateLabel('<button id="name"> 选择模型 </button>'),'<button id="name"> Select a model </button>');
  assert.equal(translateLabel('Agent Company'),'Agent Company');
});
