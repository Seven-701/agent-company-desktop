// Never infer tokens from character counts. Combine cumulative partial usage for one request.
function meter(calls,agent){
  const entry={agent:agent.name,provider:agent.provider,model:agent.model||''};
  calls.push(entry);
  let input,output;
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  entry.id=agent.id;
  function report(usage){
    if(!usage)return;
    const total=usage.total_tokens??usage.totalTokens;
    if(valid(total)){entry.tokens=total;return;}
    if(valid(usage.input_tokens))input=usage.input_tokens;
    if(valid(usage.output_tokens))output=usage.output_tokens;
    if(input!=null&&output!=null)entry.tokens=input+output;
  }
  report.finish=(elapsed,ok)=>{
    entry.elapsed=elapsed;entry.ok=ok;
    if(entry.tokens!=null&&String(agent.rate??'').trim()&&Number.isFinite(Number(agent.rate))&&Number(agent.rate)>=0)
      entry.estimated=entry.tokens*Number(agent.rate)/1000000;
  };
  return report;
}

function history(rows){
  const tasks=[];
  for(const row of rows){
    const messages=JSON.parse(row.messages);
    for(let i=0;i<messages.length;i++){
      const q=messages[i],r=messages[i+1];
      if(q.role!=='user')continue;
      const reply=r?.role==='assistant'?r:null;
      const reviews=(reply?.events||[]).filter(e=>['成果验收','返工复核'].includes(e.label)&&e.state==='done');
      const verdicts=new Map();
      for(const e of reviews){try{verdicts.set(e.worker,JSON.parse(e.detail).pass);}catch{}}
      const status=!reply?'interrupted':reply.stopped||reply.error&&reply.text==='已停止本次任务'?'stopped':reply.error?'failed':[...verdicts.values()].includes(false)?'revise':'done';
      tasks.push({cid:row.id,pid:row.pid,resolved:q.resolved===true,index:i,title:row.title,at:q.at,status,text:q.text.slice(0,110),
        score:reply?.score||0,decisions:reply?.decisions?.length||0,revisions:reviews.filter(e=>e.label==='返工复核').length,reviewed:verdicts.size,
        elapsed:reply?.elapsed,steps:reply?.events?.length||0,calls:reply?.calls});
    }
  }
  return tasks.sort((a,b)=>b.at-a.at);
}
module.exports={meter,history};
