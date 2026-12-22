// Per-turn guard shared by all branches. Reserve synchronously before calling any provider.
function policy(input={}){
  const limit=Number(input.limit||0);
  if(!Number.isSafeInteger(limit)||limit<0||limit>500)throw Error('调用上限应为 0–500 / Enter 0–500 calls');
  return {review:input.review===true,limit};
}
function counter(limit,english=false){
  let used=0;
  function check(n){
    if(limit&&used+n>limit)throw Error(english?
      'Call limit: '+used+'/'+limit+'. At least '+n+' more required. Adjust project controls before retrying.':
      '本轮已用 '+used+' / '+limit+' 次，继续至少需要 '+n+' 次。请调整调度设置后再试。');
  }
  return {check,take(){check(1);return ++used;},get used(){return used;},limit};
}

async function confirmWork(tasks,workers,manager,ctx){
  const minimum=1+tasks.length*(manager.criteria?.trim()?2:1);
  ctx.calls.check(minimum);
  if(!manager.controls?.review)return;
  if(!ctx.approvePlan)throw Error('Plan confirmation unavailable');
  const rows=tasks.map(t=>{
    const w=workers[t.worker-1];
    return {name:w.name,role:t.role,task:t.task,after:t.dependsOn.map(id=>workers[id-1].name),
      skills:w.skills.filter(s=>s.enabled).map(s=>s.name)};
  });
  const texts=await ctx.approvePlan({rows,minimum,limit:ctx.calls.limit,used:ctx.calls.used},ctx.signal);
  ctx.signal.throwIfAborted();
  if(!Array.isArray(texts)||texts.length!==tasks.length||texts.some(s=>typeof s!=='string'||!s.trim()||s.length>32000))
    throw Error('Invalid task edits');
  tasks.forEach((t,i)=>{t.task=texts[i].trim();});
}

function draftStore(db){
  db.exec('CREATE TABLE IF NOT EXISTS drafts(cid TEXT PRIMARY KEY REFERENCES chats(id) ON DELETE CASCADE,body TEXT NOT NULL)');
  const put=db.prepare('INSERT OR REPLACE INTO drafts SELECT id,? FROM chats WHERE id=?');
  const del=db.prepare('DELETE FROM drafts WHERE cid=?');
  const read=db.prepare('SELECT body FROM drafts WHERE cid=?');
  const pending=new Map();
  let timer;
  function flush(){
    clearTimeout(timer);timer=null;
    for(const [id,body] of pending){
      if(body)put.run(body,id);else del.run(id);
      pending.delete(id);
    }
  }
  return {
    write(id,body){
      if(typeof id!=='string'||typeof body!=='string'||body.length>32000)throw Error('Invalid draft');
      pending.set(id,body);
      timer??=setTimeout(()=>{try{flush();}catch{console.warn('Draft write failed');}},300);
    },
    flush,
    get:id=>pending.get(id)??read.get(id)?.body??'',
    clear(id){pending.delete(id);del.run(id);}
  };
}
module.exports={policy,counter,confirmWork,draftStore};
