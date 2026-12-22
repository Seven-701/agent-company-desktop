$('tasks').querySelector('span').textContent=pickText('任务中心','Task center');
$('tasks').onclick=()=>taskCenter();
async function taskCenter(attention=false,company=attention){
  if(!idle())return;
  const t=pickText,pid=S.pid;
  const status={revise:t('待完善','Needs work'),done:t('已完成','Done'),failed:t('失败','Failed'),stopped:t('已停止','Stopped'),interrupted:t('中断','Interrupted')};
  popup(t('任务中心','Task center'),`<div class="workScope"><button type="button" id="scopeProject" aria-pressed="${!company}">${t('本项目','Current project')}</button><button type="button" id="scopeCompany" aria-pressed="${company}">${t('全公司','Company')}</button><span>${esc(company?ownCompany().name:current().name)}</span></div><div id="taskView">${t('正在读取…','Loading…')}</div>`);
  const root=$('taskView');
  $('scopeProject').onclick=()=>taskCenter(attention,false);
  $('scopeCompany').onclick=()=>taskCenter(attention,true);
  const projects=new Map(S.projects.map(x=>[x.id,x.name]));
  const rows=await api.request('taskHistory',{pid,company});
  if(!root.isConnected||!modal.open||S.pid!==pid)return;
  const needs=r=>r.status!=='done'&&!r.resolved;
  const calls=rows.flatMap(r=>(r.calls||[]).map(c=>({...c,pid:r.pid})));
  const measured=calls.filter(c=>Number.isSafeInteger(c.tokens));
  const sum=measured.reduce((n,c)=>n+c.tokens,0);
  const agents=new Map();
  for(const call of calls){
    const id=call.pid+":"+(call.id||call.agent);
    const row=agents.get(id)||{name:(company?projects.get(call.pid)+' / ':'')+call.agent,total:0,elapsed:0,known:0,amount:0,tokens:0,priced:0,timed:0};
    row.total++;
    if(call.elapsed!=null){row.elapsed+=call.elapsed;row.timed++;}
    if(call.tokens!=null){row.tokens+=call.tokens;row.known++;}
    if(call.estimated!=null){row.amount+=call.estimated;row.priced++;}
    agents.set(id,row);
  }
  const money=n=>'¥'+n.toLocaleString(locale,{minimumFractionDigits:2,maximumFractionDigits:6});
  root.innerHTML=`<div class="taskStats">
    <div>${t('任务总数','Total tasks')}<b>${rows.length}</b></div>
    <div>${t('调用尝试','Attempts')}<b>${calls.length}</b></div>
    <div>${t('已报告 Token','Reported tokens')}<b>${measured.length?sum.toLocaleString():'—'}</b></div>
    </div><small>${t('有用量数据的调用','Calls with usage')} ${measured.length}/${calls.length} · ${t('旧记录与未返回用量的渠道不估算。','No estimates for missing data.')}</small>
    ${calls.length?`<details class="usageByAgent"><summary>${t('成员效率与费用','Agent usage and cost')} · ${agents.size}</summary>
    ${Array.from(agents.values(),a=>`<div class="dataRow"><b>${esc(a.name)}</b><span>${a.total} ${t('次','calls')} · ${a.timed?(a.elapsed/1000).toFixed(1)+'s':'—'} · ${a.known?a.tokens.toLocaleString():'—'} tokens</span></div>
    <small>${t('已估算','Priced')} ${a.priced}/${a.total} · ${a.priced?money(a.amount):'—'}</small>`).join('')}
    <small>${t('时间为成员调用时长之和，可能重叠。按各成员保存的综合单价估算，非账单。','Durations can overlap. Costs use saved blended rates, not invoices.')}</small></details>`:''}
    <div class="workFilters">
      <button type="button" id="onlyAttention"></button>
      <input id="taskSearch" type="search" autocomplete="off" placeholder="${t('搜索任务、会话、项目或成员','Find a task, chat, project or member')}">
      <select id="taskFilter" aria-label="${t('状态','Status')}"><option value="">${t('全部状态','All statuses')}</option>${Object.entries(status).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></div>
    <div id="taskRows"></div><button id="moreTasks" type="button">${t('显示更多','Show more')}</button>`;
  let limit=20;
  function paint(){
    const q=$('taskSearch').value.toLowerCase().trim();
    $('onlyAttention').textContent=t('待处理','Attention')+' · '+rows.filter(needs).length;
    $('onlyAttention').setAttribute('aria-pressed',String(attention));
    const list=rows.filter(r=>(!attention||needs(r))&&(!$('taskFilter').value||r.status===$('taskFilter').value)&&
      (!q||[r.text,r.title,projects.get(r.pid),...(r.calls||[]).map(c=>c.agent)].join(' ').toLowerCase().includes(q)));
    $('moreTasks').hidden=list.length<=limit;
    $('taskRows').innerHTML=list.slice(0,limit).map((r,i)=>`<section class="taskRow">
      <div class="workMeta"><span>${esc((company?projects.get(r.pid)+' / ':'')+r.title)}</span>
      <b class="${needs(r)?'attention':''}">${status[r.status]}${r.resolved?t(' · 已处理',' · Resolved'):''}</b></div>
      <small>${esc(new Date(r.at).toLocaleString(locale))} ${r.elapsed!=null?' · '+(r.elapsed/1000).toFixed(1)+' s':''}</small>
      <strong>${esc(r.text)}</strong>
      <small>${t('人工决策','Decisions')} ${r.decisions} · ${t('已验收报告','Reports checked')} ${r.reviewed} · ${t('返工复核','Rechecks')} ${r.revisions}</small>
      ${r.calls?.length?`<details><summary>${t('调用明细','Requests')} · ${r.calls.length}</summary>${r.calls.map(c=>`<small>${esc(c.agent)} · ${esc(c.model||c.provider)} · ${c.tokens??'—'} tokens</small>`).join('')}</details>`:''}
      <div>${r.status!=='done'?`<button class="resolveTask" type="button" data-resolve="${i}">${r.resolved?t('重新打开','Reopen'):t('标为已处理','Resolve')}</button>`:''}${['done','revise'].includes(r.status)?`<select data-score="${i}" aria-label="${t('交付评分','Rate delivery')}">${[0,1,2,3,4,5].map(n=>`<option value="${n}" ${n===r.score?'selected':''}>${n?'★ '+n+' / 5':t('交付评分','Rate delivery')}</option>`).join('')}</select>`:''}<button type="button" data-open="${i}">${t('打开对话','Open chat')}</button>
      ${r.status==='done'?'':`<button class="take" type="button" data-draft="${i}">${t('恢复到草稿','Restore draft')}</button>`}</div>
    </section>`).join('')||`<small>${t('暂无任务记录','No tasks yet')}</small>`;
    $('taskRows').onchange=async e=>{
      const el=e.target,row=list[el.dataset.score];
      if(!row)return;
      const score=Number(el.value);
      el.disabled=true;
      try{
        await api.request('rating',{cid:row.cid,index:row.index,at:row.at,score});
        row.score=score;
        if(S.cid===row.cid)S.messages[row.index+1].score=score;
      }catch(err){el.value=row.score;toast(err);}
      finally{el.disabled=false;}
    };
    $('taskRows').onclick=async e=>{
      const btn=e.target.closest('button');
      if(!btn||busy)return;
      if(btn.hasAttribute('data-resolve')){
        const row=list[Number(btn.dataset.resolve)];
        btn.disabled=true;
        try{
          await api.request('resolveTask',{cid:row.cid,index:row.index,at:row.at,resolved:!row.resolved});
          row.resolved=!row.resolved;
          if(S.cid===row.cid)S.messages[row.index].resolved=row.resolved;
          paint();
        }finally{btn.disabled=false;}
        return;
      }
      const r=list[Number(btn.dataset.open??btn.dataset.draft)];
      const restore=btn.hasAttribute('data-draft');
      if(restore&&(r.cid===S.cid?$('input').value:await api.request('hasDraft',{cid:r.cid}))&&!confirm(t('替换该对话的现有草稿？','Replace the existing draft?')))return;
      await change('load',{cid:r.cid});
      if(S.cid!==r.cid)return;
      if(!restore){
        while(firstMessage>r.index){
          loadPage();
          await new Promise(requestAnimationFrame);
          if(S.cid!==r.cid||busy)return;
        }
        const target=$('messages').children[r.index-firstMessage];
        if(target){
          target.scrollIntoView({block:'center'});
          target.classList.add('jumpTarget');
          setTimeout(()=>target.classList.remove('jumpTarget'),3200);
        }
      }
      if(restore&&S.cid===r.cid){
        const msg=S.messages[r.index];
        if(msg?.role!=='user'||msg.at!==r.at)return;
        $('input').value=msg.text;
        $('input').dispatchEvent(new Event('input'));
        $('input').focus();
        toast(t('仅恢复原文，检查后再发送。','Text restored. Review before sending.'));
      }
    };
  }
  $('taskSearch').oninput=()=>{limit=20;paint();};
  $('onlyAttention').onclick=()=>{attention=!attention;$('taskFilter').value='';limit=20;paint();};
  $('taskFilter').onchange=()=>{if($('taskFilter').value==='done')attention=false;limit=20;paint();};
  $('moreTasks').onclick=()=>{limit+=20;paint();};
  paint();
}
